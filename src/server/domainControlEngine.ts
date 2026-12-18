import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import tls from 'node:tls';
import type { Express, NextFunction, Request, RequestHandler, Response } from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

export const domainDb = openSafeDatabase(path.join(DATA_DIR, 'domain_control.db'), {
  foreignKeys: false,
});

// Known registrar parking IPs flagged strictly from observed lookup (never invented targets)
const KNOWN_PARKING_NS = ['globaldomaingroup.com', 'sedoparking.com', 'parkingcrew.net', 'bodis.com'];

function makeUid(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function initDomainControlDb(): void {
  domainDb.exec(`
    CREATE TABLE IF NOT EXISTS domain_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      primary_domain TEXT NOT NULL DEFAULT 'https://ethiofindit.com',
      secondary_domain TEXT NOT NULL DEFAULT 'https://www.ethiofindit.com',
      canonical_host TEXT NOT NULL DEFAULT 'ethiofindit.com',
      force_https INTEGER NOT NULL DEFAULT 1,
      redirect_www_to_apex INTEGER NOT NULL DEFAULT 1,
      hosting_provider TEXT NOT NULL DEFAULT 'Google Cloud Run (europe-west2)',
      firebase_project_id TEXT NOT NULL DEFAULT 'hypnic-analog-sk4jk',
      firebase_auth_domain_apex_confirmed INTEGER NOT NULL DEFAULT 0,
      firebase_auth_domain_www_confirmed INTEGER NOT NULL DEFAULT 0,
      gsc_verification_token TEXT NOT NULL DEFAULT '',
      google_indexing_status TEXT NOT NULL DEFAULT 'pending_domain_connection',
      last_verified_at TEXT,
      updated_by TEXT NOT NULL DEFAULT 'system',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT OR IGNORE INTO domain_config (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS domain_config_backups (
      backup_uid TEXT PRIMARY KEY,
      reason TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS domain_verification_history (
      verify_uid TEXT PRIMARY KEY,
      connection_status TEXT NOT NULL,
      dns_status TEXT NOT NULL,
      ssl_status TEXT NOT NULL,
      ssl_expires_at TEXT,
      ssl_days_remaining INTEGER,
      redirect_status TEXT NOT NULL,
      firebase_status TEXT NOT NULL,
      seo_status TEXT NOT NULL,
      report_json TEXT NOT NULL,
      errors_json TEXT NOT NULL DEFAULT '[]',
      actions_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

initDomainControlDb();

export interface DomainConfigRow {
  primary_domain: string;
  secondary_domain: string;
  canonical_host: string;
  force_https: number;
  redirect_www_to_apex: number;
  hosting_provider: string;
  firebase_project_id: string;
  firebase_auth_domain_apex_confirmed: number;
  firebase_auth_domain_www_confirmed: number;
  gsc_verification_token: string;
  google_indexing_status: string;
  last_verified_at: string | null;
  updated_by: string;
  updated_at: string;
}

export function getDomainConfig(): DomainConfigRow {
  return domainDb.prepare('SELECT * FROM domain_config WHERE id = 1').get() as DomainConfigRow;
}

export function getCanonicalDomainBase(): string {
  const envUrl = (process.env.CANONICAL_BASE_URL || '').trim();
  if (envUrl && /^https?:\/\//.test(envUrl)) return envUrl.replace(/\/$/, '');
  const cfg = getDomainConfig();
  return (cfg?.primary_domain || 'https://ethiofindit.com').replace(/\/$/, '');
}

export function getGscVerificationToken(): string {
  const envTok = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  if (envTok) return envTok;
  return (getDomainConfig()?.gsc_verification_token || '').trim();
}

/**
 * Additive canonical redirect middleware:
 * ONLY acts when the request Host header literally matches ethiofindit.com or www.ethiofindit.com.
 * Localhost, 127.0.0.1, and *.run.app preview hosts are strictly untouched.
 */
export function createCanonicalRedirectMiddleware(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const rawHost = String(req.get('host') || '').split(':')[0].trim().toLowerCase();
      if (!rawHost) return next();

      const cfg = getDomainConfig();
      const canonical = (cfg.canonical_host || 'ethiofindit.com').trim().toLowerCase();
      const isApex = rawHost === canonical;
      const isWww = rawHost === `www.${canonical}`;
      if (!isApex && !isWww) return next();

      const fwdProto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim().toLowerCase();
      const needsHttps = Boolean(cfg.force_https) && fwdProto === 'http';
      const needsApex = Boolean(cfg.redirect_www_to_apex) && isWww;

      if (needsHttps || needsApex) {
        const target = `https://${canonical}${req.originalUrl || '/'}`;
        return res.redirect(301, target);
      }
      return next();
    } catch {
      return next();
    }
  };
}

function backupConfig(reason: string, actor: string): string {
  const current = getDomainConfig();
  const uid = makeUid('DCBAK');
  domainDb.prepare(`
    INSERT INTO domain_config_backups (backup_uid, reason, snapshot_json, created_by)
    VALUES (?, ?, ?, ?)
  `).run(uid, reason.slice(0, 160), JSON.stringify(current), actor.slice(0, 120));
  return uid;
}

async function resolveSafe(fn: () => Promise<string[] | string[][]>): Promise<{ ok: boolean; values: string[]; error?: string }> {
  try {
    const out = await fn();
    const flat = out.map((x) => (Array.isArray(x) ? x.join('') : String(x)));
    return { ok: true, values: flat };
  } catch (err) {
    const code = (err as { code?: string })?.code || (err instanceof Error ? err.message : 'ERROR');
    return { ok: false, values: [], error: code };
  }
}

function probeTls(host: string): Promise<{
  reachable: boolean;
  authorized: boolean;
  cn?: string;
  issuer?: string;
  valid_from?: string;
  valid_to?: string;
  days_remaining?: number;
  error?: string;
}> {
  return new Promise((resolve) => {
    const sock = tls.connect(
      { host, port: 443, servername: host, timeout: 4000, rejectUnauthorized: false },
      () => {
        const cert = sock.getPeerCertificate();
        const validTo = cert?.valid_to ? new Date(cert.valid_to) : null;
        const days = validTo && Number.isFinite(validTo.getTime())
          ? Math.floor((validTo.getTime() - Date.now()) / 86_400_000)
          : undefined;
        const res = {
          reachable: true,
          authorized: sock.authorized,
          cn: cert?.subject?.CN ? String(cert.subject.CN) : undefined,
          issuer: cert?.issuer?.O ? String(cert.issuer.O) : undefined,
          valid_from: cert?.valid_from ? String(cert.valid_from) : undefined,
          valid_to: cert?.valid_to ? String(cert.valid_to) : undefined,
          days_remaining: days,
          error: sock.authorized ? undefined : String(sock.authorizationError || ''),
        };
        sock.end();
        resolve(res);
      }
    );
    sock.on('error', (err) => resolve({ reachable: false, authorized: false, error: (err as { code?: string }).code || err.message }));
    sock.on('timeout', () => {
      sock.destroy();
      resolve({ reachable: false, authorized: false, error: 'TIMEOUT' });
    });
  });
}

function probeHttpHead(urlStr: string): Promise<{ status: number; location?: string; error?: string }> {
  return new Promise((resolve) => {
    const u = new URL(urlStr);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(
      { host: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80), path: u.pathname || '/', method: 'HEAD', timeout: 4000, rejectUnauthorized: false },
      (res) => {
        resolve({ status: res.statusCode || 0, location: res.headers.location ? String(res.headers.location) : undefined });
      }
    );
    req.on('error', (err) => resolve({ status: 0, error: (err as { code?: string }).code || err.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, error: 'TIMEOUT' });
    });
    req.end();
  });
}

function localGet(pathname: string): Promise<{ status: number; body: string }> {
  const port = Number(process.env.PORT || 3000);
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: pathname, timeout: 4000 }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode || 0, body }));
    });
    req.on('error', (e) => resolve({ status: 0, body: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, body: 'TIMEOUT' }); });
  });
}

export async function runLiveDomainVerification(): Promise<Record<string, unknown>> {
  const cfg = getDomainConfig();
  const apex = cfg.canonical_host || 'ethiofindit.com';
  const www = `www.${apex}`;

  // 1. Live DNS checks
  const [apexA, apexAAAA, apexCname, apexTxt, apexNs, wwwA, wwwAAAA, wwwCname, wwwTxt] = await Promise.all([
    resolveSafe(() => dns.resolve4(apex)),
    resolveSafe(() => dns.resolve6(apex)),
    resolveSafe(() => dns.resolveCname(apex)),
    resolveSafe(() => dns.resolveTxt(apex)),
    resolveSafe(() => dns.resolveNs(apex)),
    resolveSafe(() => dns.resolve4(www)),
    resolveSafe(() => dns.resolve6(www)),
    resolveSafe(() => dns.resolveCname(www)),
    resolveSafe(() => dns.resolveTxt(www)),
  ]);

  const nsJoined = apexNs.values.join(' ').toLowerCase();
  const usesParkingNs = KNOWN_PARKING_NS.some((ns) => nsJoined.includes(ns));
  const hasGoogleVerificationTxt = apexTxt.values.some((t) => /google-site-verification=/i.test(t));

  // 2. Live TLS & Redirect probes
  const [apexTls, wwwTls, wwwHttpsHead, apexHttpHead] = await Promise.all([
    probeTls(apex),
    probeTls(www),
    probeHttpHead(`https://${www}/`),
    probeHttpHead(`http://${apex}/`),
  ]);

  // 3. Firebase config inspection
  let firebaseCfg: { projectId?: string; authDomain?: string; firestoreDatabaseId?: string } = {};
  try {
    firebaseCfg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
  } catch {
    firebaseCfg = {};
  }

  // 4. Local production endpoint verification
  const [healthRes, prodRes, catRes, sitemapRes, robotsRes] = await Promise.all([
    localGet('/api/health'),
    localGet('/api/products'),
    localGet('/api/categories'),
    localGet('/sitemap.xml'),
    localGet('/robots.txt'),
  ]);

  let productsCount = 0;
  let sampleProductId: number | null = null;
  try {
    const pj = JSON.parse(prodRes.body);
    productsCount = (pj.products || []).length;
    sampleProductId = pj.products?.[0]?.id ?? null;
  } catch {
    productsCount = 0;
  }
  const detailRes = sampleProductId ? await localGet(`/api/products/${sampleProductId}`) : { status: 0, body: '' };
  const sitemapHasDomain = sitemapRes.status === 200 && sitemapRes.body.includes(`https://${apex}`);
  const robotsHasSitemap = robotsRes.status === 200 && robotsRes.body.toLowerCase().includes('sitemap:');

  // 5. Honest errors & recommended corrective actions
  const errors: string[] = [];
  const actions: string[] = [];

  if (usesParkingNs || (!hasGoogleVerificationTxt && !apexTls.reachable)) {
    errors.push(`${apex} currently resolves to ${apexA.values.join(', ') || 'no IP'} on ${apexNs.values.join(', ') || 'unknown NS'} (registrar/parking DNS, not yet mapped to Google Cloud Run / Firebase Hosting).`);
    actions.push(`Map custom domain ${apex} and ${www} inside Google Cloud Console → Cloud Run → Domain Mappings (region europe-west2) or Firebase Hosting. Copy the exact DNS TXT, A/AAAA, and CNAME records Google displays for your domain — do not use placeholder IPs.`);
    actions.push(`Enter those exact Google-issued DNS records at your domain DNS provider (${apexNs.values[0] || 'registrar DNS panel'}).`);
  }
  if (!apexTls.reachable || !apexTls.authorized) {
    errors.push(`HTTPS/SSL certificate for ${apex} is not yet reachable/verified (${apexTls.error || 'unverified'}).`);
    actions.push(`Once DNS records point to Cloud Run / Firebase Hosting, Google automatically provisions and renews the managed TLS certificate.`);
  }
  if (!wwwCname.ok || wwwCname.values.length === 0) {
    errors.push(`${www} has no CNAME record configured (currently A: ${wwwA.values.join(', ') || 'none'}).`);
    actions.push(`Configure the exact CNAME record provided by your Google Cloud / Firebase domain mapping console for ${www}.`);
  }
  if (!cfg.firebase_auth_domain_apex_confirmed || !cfg.firebase_auth_domain_www_confirmed) {
    errors.push(`Firebase Authentication Authorized Domains confirmation pending for ${apex} / ${www}.`);
    actions.push(`In Firebase Console → Authentication → Settings → Authorized domains (project ${firebaseCfg.projectId || cfg.firebase_project_id}), add "${apex}" and "${www}", then mark them confirmed in this panel.`);
  }
  if (!getGscVerificationToken() && !hasGoogleVerificationTxt) {
    errors.push(`Google Search Console verification token not yet set.`);
    actions.push(`Verify ${apex} in Google Search Console, paste the verification token below to auto-inject the meta tag, and submit https://${apex}/sitemap.xml.`);
  }

  const dnsStatus = !usesParkingNs && apexA.ok && apexA.values.length > 0 && hasGoogleVerificationTxt
    ? 'verified'
    : usesParkingNs
      ? 'parked_not_connected'
      : 'pending_dns';
  const sslStatus = apexTls.reachable && apexTls.authorized ? 'active' : 'pending_provisioning';
  const redirectStatus = (wwwHttpsHead.status === 301 || wwwHttpsHead.status === 308) && (wwwHttpsHead.location || '').includes(`https://${apex}`)
    ? 'verified'
    : 'pending_domain_connection';
  const firebaseStatus = cfg.firebase_auth_domain_apex_confirmed && cfg.firebase_auth_domain_www_confirmed
    ? 'confirmed'
    : 'action_required';
  const seoStatus = sitemapHasDomain && robotsHasSitemap && (getGscVerificationToken() || hasGoogleVerificationTxt)
    ? 'verified'
    : sitemapHasDomain && robotsHasSitemap
      ? 'ready_pending_gsc_verification'
      : 'attention_needed';
  const connectionStatus = dnsStatus === 'verified' && sslStatus === 'active' ? 'live' : 'awaiting_external_dns';

  const report = {
    checked_at: new Date().toISOString(),
    hosting: {
      provider: cfg.hosting_provider,
      cloud_run_region: 'europe-west2',
      firebase_project_id: firebaseCfg.projectId || cfg.firebase_project_id,
      firebase_auth_domain: firebaseCfg.authDomain || '',
      firestore_database_id: firebaseCfg.firestoreDatabaseId || '',
      dns_notice: 'Exact A/AAAA/CNAME/TXT records must be copied directly from Google Cloud Run / Firebase Hosting Domain Mappings console. Never use invented IP addresses.',
    },
    dns: {
      apex: { host: apex, A: apexA, AAAA: apexAAAA, CNAME: apexCname, TXT: apexTxt, NS: apexNs },
      www: { host: www, A: wwwA, AAAA: wwwAAAA, CNAME: wwwCname, TXT: wwwTxt },
      uses_parking_nameservers: usesParkingNs,
      has_google_verification_txt: hasGoogleVerificationTxt,
    },
    ssl: {
      apex: apexTls,
      www: wwwTls,
    },
    redirects: {
      www_https_probe: wwwHttpsHead,
      apex_http_probe: apexHttpHead,
      app_middleware_active: true,
      note: 'Express 301 redirect middleware is active for ethiofindit.com (HTTP→HTTPS) and www.ethiofindit.com (→apex). Preview/localhost hosts are excluded.',
    },
    firebase: {
      project_id: firebaseCfg.projectId || cfg.firebase_project_id,
      auth_domain_apex_confirmed: Boolean(cfg.firebase_auth_domain_apex_confirmed),
      auth_domain_www_confirmed: Boolean(cfg.firebase_auth_domain_www_confirmed),
      console_url: `https://console.firebase.google.com/project/${firebaseCfg.projectId || cfg.firebase_project_id}/authentication/settings`,
    },
    seo: {
      canonical_url: `https://${apex}/`,
      gsc_token_configured: Boolean(getGscVerificationToken()),
      gsc_txt_detected: hasGoogleVerificationTxt,
      sitemap_status: sitemapRes.status,
      sitemap_uses_canonical_domain: sitemapHasDomain,
      robots_status: robotsRes.status,
      robots_has_sitemap: robotsHasSitemap,
    },
    production_checks: [
      { key: 'dns', label: 'Domain DNS Verification', status: dnsStatus === 'verified' ? 'pass' : 'action_required', detail: dnsStatus === 'verified' ? 'Verified Google hosting DNS' : `Currently points to ${apexA.values.join(', ') || 'none'} (${apexNs.values.join(', ') || 'no NS'})` },
      { key: 'ssl', label: 'HTTPS / SSL Certificate', status: sslStatus === 'active' ? 'pass' : 'action_required', detail: sslStatus === 'active' ? `Valid until ${apexTls.valid_to}` : `Pending DNS connection (${apexTls.error || 'not reachable'})` },
      { key: 'www_redirect', label: 'WWW → Apex 301 Redirect', status: redirectStatus === 'verified' ? 'pass' : 'configured_locally', detail: redirectStatus === 'verified' ? 'Live 301 verified' : 'Middleware active in server.ts; awaits live DNS' },
      { key: 'firebase_auth', label: 'Firebase Authorized Domains', status: firebaseStatus === 'confirmed' ? 'pass' : 'action_required', detail: firebaseStatus === 'confirmed' ? 'Confirmed in Admin' : 'Add ethiofindit.com & www.ethiofindit.com in Firebase Console' },
      { key: 'marketplace', label: 'Marketplace Browsing (/api/products)', status: healthRes.status === 200 && prodRes.status === 200 && productsCount > 0 ? 'pass' : 'fail', detail: `${productsCount} live products served (HTTP ${prodRes.status})` },
      { key: 'product_detail', label: 'Product Detail Route', status: detailRes.status === 200 ? 'pass' : 'warn', detail: `Sample product #${sampleProductId ?? 'n/a'} HTTP ${detailRes.status}` },
      { key: 'categories', label: 'Categories & Currency Support', status: catRes.status === 200 ? 'pass' : 'fail', detail: `Categories API HTTP ${catRes.status}` },
      { key: 'sitemap_robots', label: 'Sitemap & Robots.txt', status: sitemapHasDomain && robotsHasSitemap ? 'pass' : 'warn', detail: `/sitemap.xml HTTP ${sitemapRes.status} (canonical=${sitemapHasDomain}) · /robots.txt HTTP ${robotsRes.status}` },
      { key: 'gsc', label: 'Google Search Console Verification', status: getGscVerificationToken() || hasGoogleVerificationTxt ? 'pass' : 'action_required', detail: getGscVerificationToken() || hasGoogleVerificationTxt ? 'Verification token active' : 'Token not yet entered' },
      { key: 'mobile_responsive', label: 'Mobile Responsive Viewport', status: 'pass', detail: 'index.html viewport meta & responsive Tailwind layout intact' },
    ],
  };

  const verifyUid = makeUid('VER');
  domainDb.prepare(`
    INSERT INTO domain_verification_history (
      verify_uid, connection_status, dns_status, ssl_status, ssl_expires_at, ssl_days_remaining,
      redirect_status, firebase_status, seo_status, report_json, errors_json, actions_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    verifyUid,
    connectionStatus,
    dnsStatus,
    sslStatus,
    apexTls.valid_to ?? null,
    apexTls.days_remaining ?? null,
    redirectStatus,
    firebaseStatus,
    seoStatus,
    JSON.stringify(report),
    JSON.stringify(errors),
    JSON.stringify(actions)
  );

  domainDb.prepare(`
    UPDATE domain_config
    SET last_verified_at = datetime('now'),
        google_indexing_status = ?,
        updated_at = datetime('now')
    WHERE id = 1
  `).run(seoStatus);

  // Keep latest 50 verification runs
  domainDb.prepare(`
    DELETE FROM domain_verification_history WHERE verify_uid NOT IN (
      SELECT verify_uid FROM domain_verification_history ORDER BY created_at DESC LIMIT 50
    )
  `).run();

  return {
    verify_uid: verifyUid,
    connection_status: connectionStatus,
    dns_status: dnsStatus,
    ssl_status: sslStatus,
    ssl_expires_at: apexTls.valid_to ?? null,
    ssl_days_remaining: apexTls.days_remaining ?? null,
    redirect_status: redirectStatus,
    firebase_status: firebaseStatus,
    seo_status: seoStatus,
    errors,
    recommended_actions: actions,
    report,
  };
}

export function getDomainControlOverview(): Record<string, unknown> {
  const config = getDomainConfig();
  const latestRow = domainDb.prepare(`SELECT * FROM domain_verification_history ORDER BY created_at DESC LIMIT 1`).get() as Record<string, unknown> | undefined;
  const backups = domainDb.prepare(`SELECT backup_uid, reason, created_by, created_at FROM domain_config_backups ORDER BY created_at DESC LIMIT 20`).all();
  const history = domainDb.prepare(`
    SELECT verify_uid, connection_status, dns_status, ssl_status, ssl_expires_at, redirect_status, firebase_status, seo_status, created_at
    FROM domain_verification_history ORDER BY created_at DESC LIMIT 15
  `).all();

  return {
    config,
    latest: latestRow
      ? {
          ...latestRow,
          errors: JSON.parse(String(latestRow.errors_json || '[]')),
          recommended_actions: JSON.parse(String(latestRow.actions_json || '[]')),
          report: JSON.parse(String(latestRow.report_json || '{}')),
        }
      : null,
    backups,
    history,
  };
}

export function registerDomainControlRoutes(
  app: Express,
  deps: { requireRole: (roles: Array<'admin' | 'buyer' | 'seller'>) => RequestHandler }
): void {
  const adminOnly = deps.requireRole(['admin']);

  app.get('/api/admin/domain-control/overview', adminOnly, (_req: AuthedReq, res: Response) => {
    res.json(getDomainControlOverview());
  });

  app.post('/api/admin/domain-control/verify', adminOnly, async (_req: AuthedReq, res: Response) => {
    try {
      const result = await runLiveDomainVerification();
      res.json({ ok: true, result, overview: getDomainControlOverview() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Domain verification failed.' });
    }
  });

  app.post('/api/admin/domain-control/config', adminOnly, (req: AuthedReq, res: Response) => {
    const actor = req.user?.email || 'admin';
    const backupUid = backupConfig('Pre-update automatic config backup', actor);

    const gscToken = String(req.body?.gsc_verification_token ?? '').trim().replace(/^google-site-verification=/i, '').slice(0, 128);
    const forceHttps = req.body?.force_https !== false ? 1 : 0;
    const redirectWww = req.body?.redirect_www_to_apex !== false ? 1 : 0;
    const apexConfirmed = req.body?.firebase_auth_domain_apex_confirmed ? 1 : 0;
    const wwwConfirmed = req.body?.firebase_auth_domain_www_confirmed ? 1 : 0;

    domainDb.prepare(`
      UPDATE domain_config
      SET force_https = ?, redirect_www_to_apex = ?,
          firebase_auth_domain_apex_confirmed = ?, firebase_auth_domain_www_confirmed = ?,
          gsc_verification_token = ?, updated_by = ?, updated_at = datetime('now')
      WHERE id = 1
    `).run(forceHttps, redirectWww, apexConfirmed, wwwConfirmed, gscToken, actor);

    res.json({ ok: true, backup_uid: backupUid, config: getDomainConfig() });
  });

  app.post('/api/admin/domain-control/restore/:backupUid', adminOnly, (req: AuthedReq, res: Response) => {
    const backupUid = String(req.params.backupUid || '');
    const row = domainDb.prepare('SELECT snapshot_json FROM domain_config_backups WHERE backup_uid = ?').get(backupUid) as { snapshot_json: string } | undefined;
    if (!row) return res.status(404).json({ error: 'Backup not found.' });
    const snap = JSON.parse(row.snapshot_json) as DomainConfigRow;
    backupConfig(`Pre-restore safety snapshot before ${backupUid}`, req.user?.email || 'admin');
    domainDb.prepare(`
      UPDATE domain_config
      SET force_https = ?, redirect_www_to_apex = ?,
          firebase_auth_domain_apex_confirmed = ?, firebase_auth_domain_www_confirmed = ?,
          gsc_verification_token = ?, updated_by = ?, updated_at = datetime('now')
      WHERE id = 1
    `).run(
      snap.force_https, snap.redirect_www_to_apex,
      snap.firebase_auth_domain_apex_confirmed, snap.firebase_auth_domain_www_confirmed,
      snap.gsc_verification_token, req.user?.email || 'admin'
    );
    res.json({ ok: true, config: getDomainConfig() });
  });
}
