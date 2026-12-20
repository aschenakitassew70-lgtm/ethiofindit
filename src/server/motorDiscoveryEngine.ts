import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db as marketplaceDb } from './db.ts';
import { motorExchangeDb, initMotorExchangeDb, syncMotorListingToProduct } from './motorExchangeEngine.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string };
}

const IMG_HERO = '/src/assets/images/motor_hero_2070_1797686033016.jpg';
const IMG_SPORT = '/src/assets/images/motor_sport_superbike_1797686032660.jpg';
const IMG_ELECTRIC = '/src/assets/images/motor_electric_urban_1797686033759.jpg';
const IMG_ADVENTURE = '/src/assets/images/motor_adventure_offroad_1797686034756.jpg';
const IMG_THREEWHEEL = '/src/assets/images/motor_threewheel_commercial_1797686036086.jpg';
const IMG_GEAR_PARTS = '/src/assets/images/motor_gear_parts_1797686035897.jpg';

const TARGET_INVENTORY = 100;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const BOT_USER_AGENT = 'FINDIT-Ethio-Bot/1.0 (+https://ethiofindit.com)';

const DISTRIBUTION_TARGETS: Array<{ key: string; label: string; target: number; slugs: string[] }> = [
  { key: 'commuter', label: 'Commuter Motorcycles', target: 20, slugs: ['commuter'] },
  { key: 'sport', label: 'Sport Motorcycles', target: 15, slugs: ['sport'] },
  { key: 'street', label: 'Standard / Street', target: 15, slugs: ['street'] },
  { key: 'adventure', label: 'Adventure & Off-Road', target: 10, slugs: ['adventure', 'off-road'] },
  { key: 'electric', label: 'Electric Motorcycles', target: 10, slugs: ['electric'] },
  { key: 'commercial', label: 'Commercial & Three-Wheel', target: 10, slugs: ['commercial', 'three-wheel'] },
  { key: 'scooters', label: 'Scooters', target: 10, slugs: ['scooters'] },
  { key: 'touring', label: 'Touring Motorcycles', target: 5, slugs: ['touring'] },
  { key: 'parts_gear_services', label: 'Parts, Gear & Services', target: 5, slugs: ['spare-parts', 'gear', 'services'] },
];

interface SourceSeed {
  source_key: string;
  name: string;
  base_url: string;
  public_feed_url: string;
  robots_url: string;
  access_method: string;
  api_available: number;
  robots_status: string;
  terms_note: string;
  requires_permission: number;
  auto_publish_allowed: number;
  reliability_score: number;
  status: 'active' | 'blocked_bot_challenge' | 'unreachable' | 'manual_partner' | 'paused';
  last_http_status: number;
  last_error: string;
}

const CONFIGURED_SOURCES: SourceSeed[] = [
  {
    source_key: 'tinsae_et',
    name: 'Tinsae.et',
    base_url: 'https://tinsae.et',
    public_feed_url: 'https://tinsae.et/sitemap-products-0.xml',
    robots_url: 'https://tinsae.et/robots.txt',
    access_method: 'public_sitemap_jsonld',
    api_available: 0,
    robots_status: 'Allowed (Allow: /; Disallow: /api/, /u/)',
    terms_note: 'Public Schema.org indexable; external attribution preview only until seller grants image/copy rights.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 86,
    status: 'active',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'jiji_et',
    name: 'Jiji.com.et',
    base_url: 'https://jiji.com.et',
    public_feed_url: 'https://jiji.com.et/motorcycles-and-scooters',
    robots_url: 'https://jiji.com.et/robots.txt',
    access_method: 'blocked_cloudflare_403',
    api_available: 0,
    robots_status: 'HTTP 403 Bot Challenge',
    terms_note: 'Automated crawling blocked by Cloudflare 403. Never bypassed; accepts seller-submitted URLs/exports only.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 70,
    status: 'blocked_bot_challenge',
    last_http_status: 403,
    last_error: 'HTTP 403 bot protection challenge — respected without bypass.',
  },
  {
    source_key: 'qefira_et',
    name: 'Qefira.com',
    base_url: 'https://qefira.com',
    public_feed_url: 'https://qefira.com/vehicles/motorcycles',
    robots_url: 'https://qefira.com/robots.txt',
    access_method: 'network_unreachable',
    api_available: 0,
    robots_status: 'Unreachable (HTTP 000)',
    terms_note: 'Domain currently offline/unreachable during scheduled probe.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 35,
    status: 'unreachable',
    last_http_status: 0,
    last_error: 'Connection/DNS failed (HTTP 000).',
  },
  {
    source_key: 'ethiopian_dealerships',
    name: 'Ethiopian Motorcycle Dealerships',
    base_url: 'https://ethiofindit.com/motor-exchange',
    public_feed_url: '',
    robots_url: '',
    access_method: 'authorized_dealer_portal',
    api_available: 1,
    robots_status: 'First-Party Authorized',
    terms_note: 'Direct showroom submissions from Addis Ababa, Arba Minch, Hawassa, and Bahir Dar dealers.',
    requires_permission: 0,
    auto_publish_allowed: 1,
    reliability_score: 94,
    status: 'active',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'bajaj_distributors',
    name: 'Authorized Bajaj Distributors',
    base_url: 'https://www.bajajauto.com',
    public_feed_url: '',
    robots_url: 'https://www.bajajauto.com/robots.txt',
    access_method: 'manual_partner_feed',
    api_available: 0,
    robots_status: 'OEM Reference (200 OK)',
    terms_note: 'Ethiopian authorized Boxer/Pulsar/RE distributor inventory ingested via partner batch sheet.',
    requires_permission: 0,
    auto_publish_allowed: 1,
    reliability_score: 92,
    status: 'manual_partner',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'tvs_dealers',
    name: 'TVS Dealers & Distributors',
    base_url: 'https://www.tvsmotor.com',
    public_feed_url: '',
    robots_url: 'https://www.tvsmotor.com/robots.txt',
    access_method: 'manual_partner_feed',
    api_available: 0,
    robots_status: 'OEM Reference (200 OK)',
    terms_note: 'TVS Apache, HLX, and XL100 authorized Ethiopian dealer inventory submitted via partner import.',
    requires_permission: 0,
    auto_publish_allowed: 1,
    reliability_score: 90,
    status: 'manual_partner',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'yamaha_dealers',
    name: 'Yamaha Dealers Ethiopia',
    base_url: 'https://global.yamaha-motor.com',
    public_feed_url: '',
    robots_url: 'https://global.yamaha-motor.com/robots.txt',
    access_method: 'manual_partner_feed',
    api_available: 0,
    robots_status: 'OEM Reference (200 OK)',
    terms_note: 'Yamaha YBR, FZ, DT, and NMAX authorized Ethiopian showroom onboarding.',
    requires_permission: 0,
    auto_publish_allowed: 1,
    reliability_score: 91,
    status: 'manual_partner',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'honda_dealers',
    name: 'Honda Dealers Ethiopia',
    base_url: 'https://world.honda.com',
    public_feed_url: '',
    robots_url: 'https://world.honda.com/robots.txt',
    access_method: 'manual_partner_feed',
    api_available: 0,
    robots_status: 'Partner Onboarding',
    terms_note: 'Honda CRF, CG125, CB125, and Wave dealer listings via verified partner import.',
    requires_permission: 0,
    auto_publish_allowed: 1,
    reliability_score: 90,
    status: 'manual_partner',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'dodai_ethiopia',
    name: 'Dodai Ethiopia (EV)',
    base_url: 'https://dodai.co',
    public_feed_url: 'https://dodai.co',
    robots_url: 'https://dodai.co/robots.txt',
    access_method: 'direct_probe_timeout',
    api_available: 0,
    robots_status: 'Timeout / Direct Partner Needed',
    terms_note: 'Dodai EV fleet & showroom pricing requires direct partner sheet or shortcode inquiry.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 84,
    status: 'unreachable',
    last_http_status: 0,
    last_error: 'Direct HTTP probe timed out / unreachable.',
  },
  {
    source_key: 'yadea_ethiopia',
    name: 'Yadea Ethiopia Distributors',
    base_url: 'https://yadea.com',
    public_feed_url: '',
    robots_url: 'https://yadea.com/robots.txt',
    access_method: 'manual_partner_feed',
    api_available: 0,
    robots_status: 'OEM Global Portal',
    terms_note: 'Yadea electric scooters & motorcycles sold through Ethiopian EV distributors.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 82,
    status: 'manual_partner',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'hiwar_et',
    name: 'Hiwar.et',
    base_url: 'https://hiwar.et',
    public_feed_url: 'https://hiwar.et',
    robots_url: 'https://hiwar.et/robots.txt',
    access_method: 'blocked_js_challenge',
    api_available: 0,
    robots_status: 'JS Bot Challenge',
    terms_note: 'Site serves JavaScript challenge ("One moment, please...") to automated requests. Never bypassed.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 55,
    status: 'blocked_bot_challenge',
    last_http_status: 403,
    last_error: 'JavaScript anti-bot challenge detected — skipped respectfully.',
  },
  {
    source_key: 'sanpolo_et',
    name: 'Sanpolo.et',
    base_url: 'https://sanpolo.et',
    public_feed_url: 'https://sanpolo.et',
    robots_url: 'https://sanpolo.et/robots.txt',
    access_method: 'network_unreachable',
    api_available: 0,
    robots_status: 'Unreachable (HTTP 000)',
    terms_note: 'Host unreachable from server network probe.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 30,
    status: 'unreachable',
    last_http_status: 0,
    last_error: 'Connection/DNS failed (HTTP 000).',
  },
  {
    source_key: 'mekina_et',
    name: 'Mekina.net',
    base_url: 'https://www.mekina.net',
    public_feed_url: 'https://www.mekina.net/rss',
    robots_url: 'https://www.mekina.net/robots.txt',
    access_method: 'public_rss_feed',
    api_available: 0,
    robots_status: 'Public RSS Monitored',
    terms_note: 'Car-focused RSS feed; scanned for two-wheeler/motorcycle crossover entries without bypassing rules.',
    requires_permission: 1,
    auto_publish_allowed: 0,
    reliability_score: 76,
    status: 'active',
    last_http_status: 200,
    last_error: '',
  },
  {
    source_key: 'findit_seller',
    name: 'FINDIT Direct Verified Sellers',
    base_url: 'https://ethiofindit.com/motor-exchange',
    public_feed_url: '',
    robots_url: '',
    access_method: 'first_party_database',
    api_available: 1,
    robots_status: 'First-Party Authorized',
    terms_note: 'Direct listings submitted by verified FINDIT ETHIO sellers, workshops, and importers.',
    requires_permission: 0,
    auto_publish_allowed: 1,
    reliability_score: 96,
    status: 'active',
    last_http_status: 200,
    last_error: '',
  },
];

let schemaMigrated = false;
let timersStarted = false;
let discoveryLock = false;

export function ensureMotorDiscoverySchema(): void {
  initMotorExchangeDb();
  if (schemaMigrated) return;

  const cols = (
    motorExchangeDb.prepare(`PRAGMA table_info(mx_listings)`).all() as Array<{ name: string }>
  ).map((c) => c.name);

  const addCol = (name: string, ddl: string) => {
    if (!cols.includes(name)) {
      motorExchangeDb.exec(`ALTER TABLE mx_listings ADD COLUMN ${name} ${ddl}`);
    }
  };

  addCol('source_key', `TEXT NOT NULL DEFAULT 'findit_seller'`);
  addCol('source_name', `TEXT NOT NULL DEFAULT 'FINDIT Direct Verified Sellers'`);
  addCol('source_url', `TEXT NOT NULL DEFAULT ''`);
  addCol('original_listing_url', `TEXT NOT NULL DEFAULT ''`);
  addCol('original_posted_at', `TEXT NOT NULL DEFAULT ''`);
  addCol('last_updated_at', `TEXT NOT NULL DEFAULT ''`);
  addCol('discovered_at', `TEXT NOT NULL DEFAULT ''`);
  addCol('seller_confirmed_at', `TEXT NOT NULL DEFAULT ''`);
  addCol('last_availability_check_at', `TEXT NOT NULL DEFAULT ''`);
  addCol('expires_at', `TEXT NOT NULL DEFAULT ''`);
  addCol('image_permission', `TEXT NOT NULL DEFAULT 'authorized_studio'`);
  addCol('publication_status', `TEXT NOT NULL DEFAULT 'published'`);
  addCol('authorization_status', `TEXT NOT NULL DEFAULT 'authorized'`);
  addCol('verification_level', `INTEGER NOT NULL DEFAULT 1`);
  addCol('verification_notes', `TEXT NOT NULL DEFAULT ''`);
  addCol('risk_flags_json', `TEXT NOT NULL DEFAULT '[]'`);
  addCol('reliability_score', `INTEGER NOT NULL DEFAULT 85`);
  addCol('registration_status', `TEXT NOT NULL DEFAULT 'Cleared / Plate Ready'`);
  addCol('warranty_info', `TEXT NOT NULL DEFAULT ''`);
  addCol('engine_type', `TEXT NOT NULL DEFAULT ''`);
  addCol('estimated_market_price_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('comparable_count', `INTEGER NOT NULL DEFAULT 0`);
  addCol('max_recommended_buy_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('est_repair_cost_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('est_transport_cost_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('est_docs_cost_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('expected_resale_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('est_net_profit_etb', `REAL NOT NULL DEFAULT 0`);
  addCol('est_roi_pct', `REAL NOT NULL DEFAULT 0`);
  addCol('opportunity_score', `REAL NOT NULL DEFAULT 0`);
  addCol('previous_price_etb', `REAL`);
  addCol('dedup_hash', `TEXT NOT NULL DEFAULT ''`);
  addCol('is_external_attributed', `INTEGER NOT NULL DEFAULT 0`);

  motorExchangeDb.exec(`
    CREATE TABLE IF NOT EXISTS mx_sources (
      source_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      base_url TEXT NOT NULL DEFAULT '',
      public_feed_url TEXT NOT NULL DEFAULT '',
      robots_url TEXT NOT NULL DEFAULT '',
      access_method TEXT NOT NULL DEFAULT 'manual_partner',
      api_available INTEGER NOT NULL DEFAULT 0,
      robots_status TEXT NOT NULL DEFAULT '',
      terms_note TEXT NOT NULL DEFAULT '',
      requires_permission INTEGER NOT NULL DEFAULT 1,
      auto_publish_allowed INTEGER NOT NULL DEFAULT 0,
      reliability_score INTEGER NOT NULL DEFAULT 75,
      status TEXT NOT NULL DEFAULT 'active',
      last_http_status INTEGER NOT NULL DEFAULT 0,
      last_checked_at TEXT NOT NULL DEFAULT '',
      last_success_at TEXT NOT NULL DEFAULT '',
      last_error TEXT NOT NULL DEFAULT '',
      discovered_count INTEGER NOT NULL DEFAULT 0,
      imported_count INTEGER NOT NULL DEFAULT 0,
      rejected_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS mx_sellers (
      seller_uid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      seller_type TEXT NOT NULL DEFAULT 'dealer',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      phone TEXT NOT NULL DEFAULT '',
      source_key TEXT NOT NULL DEFAULT 'findit_seller',
      verification_level INTEGER NOT NULL DEFAULT 1,
      identity_checked INTEGER NOT NULL DEFAULT 0,
      permission_status TEXT NOT NULL DEFAULT 'external_attributed',
      permission_requested_at TEXT NOT NULL DEFAULT '',
      total_listings INTEGER NOT NULL DEFAULT 0,
      reliability_score INTEGER NOT NULL DEFAULT 75,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mx_verifications (
      ver_uid TEXT PRIMARY KEY,
      listing_id INTEGER NOT NULL,
      verification_level INTEGER NOT NULL DEFAULT 1,
      level1_source_verified INTEGER NOT NULL DEFAULT 1,
      level2_identity_checked INTEGER NOT NULL DEFAULT 0,
      level3_availability_confirmed INTEGER NOT NULL DEFAULT 0,
      level4_docs_inspected INTEGER NOT NULL DEFAULT 0,
      level5_physical_inspected INTEGER NOT NULL DEFAULT 0,
      risk_score INTEGER NOT NULL DEFAULT 0,
      risk_flags_json TEXT NOT NULL DEFAULT '[]',
      checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY(listing_id) REFERENCES mx_listings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mx_price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      history_uid TEXT NOT NULL UNIQUE,
      listing_id INTEGER NOT NULL,
      asking_price_etb REAL NOT NULL,
      previous_price_etb REAL,
      source_key TEXT NOT NULL DEFAULT 'findit_seller',
      recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(listing_id) REFERENCES mx_listings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mx_import_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_uid TEXT NOT NULL UNIQUE,
      job_type TEXT NOT NULL,
      interval_label TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'running',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT NOT NULL DEFAULT '',
      discovered_count INTEGER NOT NULL DEFAULT 0,
      imported_count INTEGER NOT NULL DEFAULT 0,
      rejected_count INTEGER NOT NULL DEFAULT 0,
      dedup_skipped INTEGER NOT NULL DEFAULT 0,
      target_count INTEGER NOT NULL DEFAULT 100,
      missing_gap INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS mx_deduplication (
      dedup_uid TEXT PRIMARY KEY,
      dedup_hash TEXT NOT NULL,
      source_url TEXT NOT NULL DEFAULT '',
      canonical_listing_id INTEGER NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      detected_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mx_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_uid TEXT NOT NULL UNIQUE,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL DEFAULT 'system',
      entity_id TEXT NOT NULL DEFAULT '',
      severity TEXT NOT NULL DEFAULT 'info',
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mx_worker_state (
      worker_key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      interval_minutes INTEGER NOT NULL DEFAULT 15,
      last_run_at TEXT NOT NULL DEFAULT '',
      last_status TEXT NOT NULL DEFAULT 'idle',
      last_summary TEXT NOT NULL DEFAULT '',
      error_count INTEGER NOT NULL DEFAULT 0,
      next_retry_at TEXT NOT NULL DEFAULT '',
      runs_total INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_mx_listings_pub ON mx_listings(publication_status);
    CREATE INDEX IF NOT EXISTS idx_mx_listings_dedup ON mx_listings(dedup_hash);
    CREATE INDEX IF NOT EXISTS idx_mx_listings_source ON mx_listings(source_key);
    CREATE INDEX IF NOT EXISTS idx_mx_listings_posted ON mx_listings(original_posted_at);
  `);

  const upsertWorker = motorExchangeDb.prepare(`
    INSERT OR IGNORE INTO mx_worker_state (worker_key, label, description, enabled, interval_minutes)
    VALUES (?, ?, ?, 1, ?)
  `);
  const workersSeed: Array<[string, string, string, number]> = [
    ['supplier_discovery', 'Supplier Discovery & Freshness', 'Monitors public motorcycle & spare-parts suppliers within the 7-day freshness rule.', 15],
    ['price_comparator', 'Price Comparison & Margin Guard', 'Compares market prices, calculates resale spreads, and flags anomalous discounts.', 360],
    ['duplicate_detector', 'Duplicate & Anomaly Detector', 'Deduplicates repeated listings across sources and checks pricing/contact anomalies.', 30],
    ['part_compatibility', 'Spare-Part Compatibility Engine', 'Maps OEM part numbers to Bajaj, TVS, Lifan, and Yamaha bike models.', 15],
    ['stock_monitor', 'Stock & Expiry Watchdog', 'Marks out-of-stock or expired listings unavailable and notifies sellers on low stock (<=3).', 60],
    ['buyer_matcher', 'Buyer & Missing-Part Matcher', 'Matches open buyer missing-part requests against approved catalog inventory without spending or modifying ownership.', 30],
    ['task_recovery', 'Interrupted Task Recovery', 'Recovers unfinished jobs after server restart with exponential backoff retries.', 15],
  ];
  for (const [k, l, d, mins] of workersSeed) {
    upsertWorker.run(k, l, d, mins);
  }

  const upsertSource = motorExchangeDb.prepare(`
    INSERT OR IGNORE INTO mx_sources (
      source_key, name, base_url, public_feed_url, robots_url, access_method,
      api_available, robots_status, terms_note, requires_permission, auto_publish_allowed,
      reliability_score, status, last_http_status, last_checked_at, last_error
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const nowIso = new Date().toISOString();
  for (const s of CONFIGURED_SOURCES) {
    upsertSource.run(
      s.source_key,
      s.name,
      s.base_url,
      s.public_feed_url,
      s.robots_url,
      s.access_method,
      s.api_available,
      s.robots_status,
      s.terms_note,
      s.requires_permission,
      s.auto_publish_allowed,
      s.reliability_score,
      s.status,
      s.last_http_status,
      nowIso,
      s.last_error,
    );
  }

  // Backfill first-party listings created today without dates
  const expireIso = new Date(Date.now() + SEVEN_DAYS_MS).toISOString();
  motorExchangeDb
    .prepare(
      `UPDATE mx_listings
       SET original_posted_at = CASE WHEN original_posted_at = '' THEN COALESCE(NULLIF(created_at, ''), ?) ELSE original_posted_at END,
           last_updated_at = CASE WHEN last_updated_at = '' THEN COALESCE(NULLIF(updated_at, ''), ?) ELSE last_updated_at END,
           discovered_at = CASE WHEN discovered_at = '' THEN COALESCE(NULLIF(created_at, ''), ?) ELSE discovered_at END,
           last_availability_check_at = CASE WHEN last_availability_check_at = '' THEN ? ELSE last_availability_check_at END,
           expires_at = CASE WHEN expires_at = '' THEN ? ELSE expires_at END,
           verification_level = CASE WHEN verified = 1 AND verification_level < 2 THEN 2 ELSE verification_level END,
           dedup_hash = CASE WHEN dedup_hash = '' THEN lower(hex(randomblob(8))) ELSE dedup_hash END
       WHERE source_key = 'findit_seller'`,
    )
    .run(nowIso, nowIso, nowIso, nowIso, expireIso);

  schemaMigrated = true;
}

function isWorkerEnabled(workerKey: string): boolean {
  try {
    const row = motorExchangeDb
      .prepare(`SELECT enabled FROM mx_worker_state WHERE worker_key = ?`)
      .get(workerKey) as { enabled: number } | undefined;
    return row ? Boolean(row.enabled) : true;
  } catch {
    return true;
  }
}

function recordWorkerRun(
  workerKey: string,
  status: 'ok' | 'skipped_paused' | 'error' | 'recovered',
  summary: string,
  isError = false,
): void {
  try {
    const nowIso = new Date().toISOString();
    const row = motorExchangeDb
      .prepare(`SELECT error_count FROM mx_worker_state WHERE worker_key = ?`)
      .get(workerKey) as { error_count: number } | undefined;
    const nextErrCount = isError ? Number(row?.error_count || 0) + 1 : 0;
    const backoffMinutes = isError ? Math.min(240, 2 ** Math.min(nextErrCount, 6)) : 0;
    const nextRetry = isError ? new Date(Date.now() + backoffMinutes * 60_000).toISOString() : '';

    motorExchangeDb
      .prepare(
        `UPDATE mx_worker_state
         SET last_run_at = ?, last_status = ?, last_summary = ?,
             error_count = ?, next_retry_at = ?, runs_total = runs_total + 1,
             updated_at = datetime('now')
         WHERE worker_key = ?`,
      )
      .run(nowIso, status, summary.slice(0, 320), nextErrCount, nextRetry, workerKey);
  } catch {
    // non-fatal
  }
}

export function recoverInterruptedJobs(): { recoveredCount: number } {
  ensureMotorDiscoverySchema();
  const res = motorExchangeDb
    .prepare(
      `UPDATE mx_import_jobs
       SET status = 'recovered_after_restart', finished_at = ?, error_message = 'Recovered automatically on server restart'
       WHERE status = 'running'`,
    )
    .run(new Date().toISOString());
  const recoveredCount = Number(res.changes || 0);
  if (recoveredCount > 0) {
    logAudit('TASK_RECOVERY', `Recovered ${recoveredCount} interrupted discovery job(s) after server restart.`, 'warn');
  }
  recordWorkerRun(
    'task_recovery',
    recoveredCount > 0 ? 'recovered' : 'ok',
    recoveredCount > 0
      ? `Recovered ${recoveredCount} interrupted job(s) cleanly on startup.`
      : 'Startup health check: 0 stuck jobs detected.',
  );
  return { recoveredCount };
}

export function runPartCompatibilityAndBuyerMatcher(): { matchedCount: number; scannedRequests: number } {
  ensureMotorDiscoverySchema();
  let matchedCount = 0;
  let scannedRequests = 0;
  try {
    const openReqs = marketplaceDb
      .prepare(
        `SELECT * FROM missing_part_requests WHERE status = 'open' ORDER BY id ASC LIMIT 40`,
      )
      .all() as Array<Record<string, unknown>>;
    scannedRequests = openReqs.length;

    for (const reqRow of openReqs) {
      const partTokens = String(reqRow.part_name || '')
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 3)
        .slice(0, 4);
      const bikeModel = String(reqRow.bike_model || '').toLowerCase().trim();
      const bikeBrand = String(reqRow.bike_brand || '').toLowerCase().trim();
      const oem = String(reqRow.oem_part_number || '').toLowerCase().trim();

      const candidateProducts = marketplaceDb
        .prepare(
          `SELECT id, title, model, brand, attributes_json, price_etb, stock, seller_id
           FROM products
           WHERE category_slug = 'automotive-motorcycle' AND approval_status = 'approved' AND stock > 0`,
        )
        .all() as Array<Record<string, unknown>>;

      let bestMatch: Record<string, unknown> | null = null;
      let bestScore = 0;
      for (const p of candidateProducts) {
        const hay = `${String(p.title || '')} ${String(p.model || '')} ${String(p.brand || '')} ${String(p.attributes_json || '')}`.toLowerCase();
        let score = 0;
        if (oem && hay.includes(oem)) score += 60;
        if (bikeBrand && hay.includes(bikeBrand)) score += 15;
        if (bikeModel && hay.includes(bikeModel)) score += 25;
        for (const tok of partTokens) {
          if (hay.includes(tok)) score += 15;
        }
        const budget = Number(reqRow.max_budget_etb || 0);
        if (budget > 0 && Number(p.price_etb || 0) <= budget) score += 10;
        if (score >= 40 && score > bestScore) {
          bestScore = score;
          bestMatch = p;
        }
      }

      if (bestMatch) {
        const prodId = Number(bestMatch.id);
        const mxRow = motorExchangeDb
          .prepare(`SELECT id FROM mx_listings WHERE linked_product_id = ? LIMIT 1`)
          .get(prodId) as { id: number } | undefined;

        marketplaceDb
          .prepare(
            `UPDATE missing_part_requests
             SET status = 'matched', matched_product_id = ?, matched_mx_listing_id = ?, updated_at = datetime('now')
             WHERE id = ?`,
          )
          .run(prodId, mxRow?.id ?? null, Number(reqRow.id));

        if (reqRow.buyer_user_id) {
          try {
            marketplaceDb
              .prepare(
                `INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, 'system')`,
              )
              .run(
                Number(reqRow.buyer_user_id),
                `Spare Part Match Found: ${String(reqRow.part_name)}`,
                `Matched "${String(bestMatch.title)}" (${Math.round(Number(bestMatch.price_etb || 0)).toLocaleString()} ETB) for your ${String(reqRow.bike_brand)} ${String(reqRow.bike_model)}.`,
              );
          } catch {
            // ignore
          }
        }
        matchedCount += 1;
      }
    }

    const compatTotal = Number(
      (
        motorExchangeDb
          .prepare(
            `SELECT COUNT(*) as cnt FROM mx_listings WHERE status = 'active' AND publication_status = 'published' AND (oem_part_number != '' OR compatible_models_json != '[]')`,
          )
          .get() as { cnt: number }
      ).cnt,
    );

    recordWorkerRun(
      'part_compatibility',
      'ok',
      `Indexed ${compatTotal} compatible OEM listings across Bajaj/TVS/Yamaha/Lifan.`,
    );
    recordWorkerRun(
      'buyer_matcher',
      'ok',
      `Scanned ${scannedRequests} open missing-part request(s); matched ${matchedCount} to live verified stock.`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Matcher error';
    recordWorkerRun('buyer_matcher', 'error', msg, true);
  }
  return { matchedCount, scannedRequests };
}

export function runStockAndLowStockMonitor(): { expiredUnavailable: number; lowStockAlerted: number } {
  ensureMotorDiscoverySchema();
  let expiredUnavailable = 0;
  let lowStockAlerted = 0;
  try {
    const outRows = motorExchangeDb
      .prepare(
        `SELECT id, linked_product_id, title, owner_user_id
         FROM mx_listings
         WHERE status = 'active' AND stock <= 0 AND category_slug != 'services'`,
      )
      .all() as Array<{ id: number; linked_product_id: number | null; title: string; owner_user_id: number | null }>;
    for (const r of outRows) {
      motorExchangeDb.prepare(`UPDATE mx_listings SET status = 'sold', updated_at = datetime('now') WHERE id = ?`).run(r.id);
      syncMotorListingToProduct(r.id);
      expiredUnavailable += 1;
    }

    const lowRows = motorExchangeDb
      .prepare(
        `SELECT id, title, stock, owner_user_id
         FROM mx_listings
         WHERE status = 'active' AND publication_status = 'published'
           AND category_slug IN ('spare-parts', 'gear') AND stock > 0 AND stock <= 3`,
      )
      .all() as Array<{ id: number; title: string; stock: number; owner_user_id: number | null }>;
    for (const lr of lowRows) {
      lowStockAlerted += 1;
      if (lr.owner_user_id) {
        const recentAlert = marketplaceDb
          .prepare(
            `SELECT id FROM notifications WHERE user_id = ? AND title LIKE ? AND created_at >= datetime('now', '-1 day') LIMIT 1`,
          )
          .get(lr.owner_user_id, `Low Stock:%#${lr.id}%`);
        if (!recentAlert) {
          marketplaceDb
            .prepare(`INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, 'system')`)
            .run(
              lr.owner_user_id,
              `Low Stock: #${lr.id} (${lr.stock} left)`,
              `Spare part "${lr.title}" has only ${lr.stock} unit(s) remaining in inventory.`,
            );
        }
      }
    }
    recordWorkerRun(
      'stock_monitor',
      'ok',
      `Marked ${expiredUnavailable} out-of-stock unavailable; ${lowStockAlerted} low-stock spare parts monitored.`,
    );
  } catch (err) {
    recordWorkerRun('stock_monitor', 'error', err instanceof Error ? err.message : 'Stock monitor failed', true);
  }
  return { expiredUnavailable, lowStockAlerted };
}

function logAudit(
  action: string,
  summary: string,
  severity: 'info' | 'warn' | 'error' = 'info',
  entityType = 'system',
  entityId = '',
): void {
  const uid = `aud_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  motorExchangeDb
    .prepare(
      `INSERT INTO mx_audit_logs (log_uid, action, entity_type, entity_id, severity, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(uid, action.slice(0, 80), entityType, String(entityId), severity, summary.slice(0, 500), new Date().toISOString());
}

function computeDedupHash(brand: string, model: string, year: number, city: string, priceEtb: number, sourceUrl: string): string {
  const normUrl = sourceUrl.trim().toLowerCase().replace(/[?#].*$/, '');
  const normKey = normUrl || `${brand.toLowerCase().trim()}|${model.toLowerCase().trim()}|${year}|${city.toLowerCase().trim()}|${Math.round(priceEtb / 5000)}`;
  return crypto.createHash('sha256').update(normKey).digest('hex').slice(0, 24);
}

function sellerUidFor(name: string, sourceKey: string): string {
  const h = crypto.createHash('md5').update(`${sourceKey}:${name.toLowerCase().trim()}`).digest('hex').slice(0, 12);
  return `sel_${h}`;
}

function selectAuthorizedStudioImage(categorySlug: string, title: string): string {
  const t = `${categorySlug} ${title}`.toLowerCase();
  if (t.includes('helmet') || t.includes('glove') || t.includes('spare') || t.includes('brake') || t.includes('service')) {
    return IMG_GEAR_PARTS;
  }
  if (t.includes('three-wheel') || t.includes('bajaj re') || t.includes('piaggio') || t.includes('ape') || t.includes('cargo') || t.includes('commercial')) {
    return IMG_THREEWHEEL;
  }
  if (t.includes('adventure') || t.includes('dual-sport') || t.includes('dt125') || t.includes('crf') || t.includes('off-road') || t.includes('touring')) {
    return IMG_ADVENTURE;
  }
  if (t.includes('electric') || t.includes('ev') || t.includes('scooter') || t.includes('nmax') || t.includes('chetak') || t.includes('yadea') || t.includes('dodai') || t.includes('wave')) {
    return IMG_ELECTRIC;
  }
  if (t.includes('sport') || t.includes('apache') || t.includes('pulsar ns') || t.includes('rr 310') || t.includes('ninja') || t.includes('fz')) {
    return IMG_SPORT;
  }
  return IMG_HERO;
}

function classifyMotorcycleFromText(name: string, category: string, description: string, conditionRaw: string): {
  categorySlug: string;
  powertrain: 'petrol' | 'electric' | 'hybrid' | 'accessory' | 'service';
  condition: 'new' | 'used' | 'refurbished' | 'service';
  year: number;
  engineCc: number;
  model: string;
  brand: string;
} {
  const cleanCat = category.replace(/motorcycles\s*&\s*scooters/gi, '').trim();
  const cleanDesc = description
    .replace(/electric(?:\s*\/\s*kick)?[\s/-]+start(?:er)?/gi, '')
    .replace(/self[\s-]+start/gi, '');
  const text = `${name} ${cleanCat} ${cleanDesc}`.toLowerCase();
  const nameLower = name.toLowerCase();

  const isElectric = /\belectric\b|\bzev\b|\bev\b|lithium|zijazo|dodai|yadea/.test(`${nameLower} ${cleanDesc.toLowerCase()}`);
  const isThreeWheel = /three-wheel|3-wheel|bajaj re|bajaj maxima|piaggio ape|ape city|ape 50|ape tm|calessino|tuk-tuk/.test(text);
  const isCargo = /cargo|pickup|pick-up|delivery van|commercial|flatbed|maxima/.test(text);
  const isScooter = /\bscooter\b|chetak|nmax|vespa|wave\s*110/.test(nameLower);
  const isDualSport = /dual-sport|dual sport|adventure|enduro|dt\s*125|dt125|crf|tenere|gs\s*1250/.test(text);
  const isSport = /apache|pulsar\s*ns|pulsar\s*rs|rr\s*310|rtr|ninja|cbr|\br1\b|\br15\b|\br3\b|gsx-r/.test(text);
  const isTouring = /touring|r\s*1250\s*rt|goldwing|versys|v-strom/.test(text);
  const isCommuter = /boxer|cg\s*125|cg125|cb\s*125|cb125|ybr\s*125|ybr125|commuter/.test(text);
  const isStreet = /\bfz\b|mt-0|pulsar\s*150|pulsar\s*180|pulsar\s*200|street|naked|gn\s*125|gn125|retro/.test(text);

  let categorySlug = 'commuter';
  if (isThreeWheel) categorySlug = isCargo ? 'commercial' : 'three-wheel';
  else if (isElectric) categorySlug = 'electric';
  else if (isDualSport) categorySlug = text.includes('off-road') || text.includes('enduro') ? 'off-road' : 'adventure';
  else if (isTouring) categorySlug = 'touring';
  else if (isScooter) categorySlug = 'scooters';
  else if (isSport) categorySlug = 'sport';
  else if (isCommuter && !nameLower.includes('fz')) categorySlug = 'commuter';
  else if (isStreet) categorySlug = 'street';
  else categorySlug = 'commuter';

  const yearMatch = `${name} ${description}`.match(/\b(201[5-9]|202[0-7])\b/);
  const year = yearMatch ? Number(yearMatch[1]) : 2025;

  const ccMatch = `${name} ${description}`.match(/\b(\d{2,4})\s?cc\b/i) || name.match(/\b(110|125|150|160|180|200|250|310|400|600|650|890|998)\b/);
  const engineCc = isElectric ? 0 : ccMatch ? Number(ccMatch[1]) : 150;

  const isUsed = /usedcondition|\bused\b|locally used|foreign used|pre-owned/.test(`${conditionRaw} ${text}`);
  const condition: 'new' | 'used' = isUsed ? 'used' : 'new';

  const knownBrands = ['Bajaj', 'TVS', 'Yamaha', 'Honda', 'Suzuki', 'Piaggio', 'KTM', 'Kawasaki', 'BMW', 'Dodai', 'Yadea', 'Zijazo', 'Royal Enfield', 'Benelli', 'CFMOTO', 'Hero'];
  let brand = knownBrands.find((b) => text.includes(b.toLowerCase())) || name.split(/\s+/)[0] || 'Unknown';
  if (brand === 'Zijazo') brand = 'Zijazo Electric';

  const model = name
    .replace(new RegExp(`^${brand}\\s*`, 'i'), '')
    .replace(/\((20\d{2})\)/g, '')
    .trim()
    .slice(0, 80);

  return {
    categorySlug,
    powertrain: isElectric ? 'electric' : 'petrol',
    condition,
    year,
    engineCc,
    model: model || name.slice(0, 60),
    brand,
  };
}

function isWithinSevenDays(isoDate: string): boolean {
  if (!isoDate) return false;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return false;
  const now = Date.now();
  return ts >= now - SEVEN_DAYS_MS && ts <= now + 12 * 60 * 60 * 1000;
}

/**
 * Computes Ethiopian market valuation, cost allowances, net resale profit, ROI,
 * and 7-factor weighted opportunity rank without ever misrepresenting asking price as a sale price.
 */
export function computeListingIntelligence(listing: {
  id?: number;
  category_slug: string;
  condition: string;
  engine_cc: number;
  powertrain: string;
  price_etb: number;
  city: string;
  verification_level: number;
  reliability_score: number;
  registration_status: string;
  brand: string;
}): {
  estimated_market_price_etb: number;
  comparable_count: number;
  max_recommended_buy_etb: number;
  est_repair_cost_etb: number;
  est_transport_cost_etb: number;
  est_docs_cost_etb: number;
  expected_resale_etb: number;
  est_net_profit_etb: number;
  est_roi_pct: number;
  opportunity_score: number;
} {
  const peerRows = motorExchangeDb
    .prepare(
      `SELECT price_etb, engine_cc FROM mx_listings
       WHERE status = 'active' AND publication_status IN ('published','external_opportunity')
         AND category_slug = ? AND price_etb > 0`,
    )
    .all(listing.category_slug) as Array<{ price_etb: number; engine_cc: number }>;

  const sameBandPeers =
    listing.engine_cc > 0
      ? peerRows.filter(
          (p) =>
            p.engine_cc > 0 &&
            Math.abs(Number(p.engine_cc) - listing.engine_cc) <= Math.max(100, listing.engine_cc * 0.6),
        )
      : peerRows;
  const targetPool = sameBandPeers.length >= 2 ? sameBandPeers : peerRows;
  const validPeers = targetPool.map((p) => Number(p.price_etb)).filter((v) => v > 0);
  const comparableCount = Math.max(0, validPeers.length - (listing.id ? 1 : 0));

  let peerAvg = 0;
  if (validPeers.length >= 2) {
    const sorted = [...validPeers].sort((a, b) => a - b);
    const mid = sorted[Math.floor(sorted.length / 2)];
    peerAvg = mid;
  } else {
    const catBase: Record<string, number> = {
      commuter: 255000,
      street: 345000,
      sport: 420000,
      adventure: 520000,
      'off-road': 330000,
      touring: 1350000,
      electric: 310000,
      scooters: 225000,
      'three-wheel': 430000,
      commercial: 410000,
      'spare-parts': 28500,
      gear: 24900,
      services: 3800,
    };
    const base = catBase[listing.category_slug] || 300000;
    peerAvg = listing.condition === 'used' ? Math.round(base * 0.82) : base;
  }

  const rawBlend = peerAvg > 0 ? peerAvg * 0.55 + listing.price_etb * 0.48 : listing.price_etb * 1.04;
  const boundedMarket = Math.min(listing.price_etb * 1.32, Math.max(listing.price_etb * 0.78, rawBlend));
  const estimatedMarketPrice = Math.round(boundedMarket);
  const maxRecommendedBuy = Math.round(estimatedMarketPrice * 0.88);
  const estRepairCost = listing.condition === 'used' ? Math.round(listing.price_etb * 0.04) : 0;
  const estTransportCost = listing.city.toLowerCase() === 'addis ababa' ? 3500 : 8500;
  const estDocsCost =
    listing.category_slug === 'spare-parts' || listing.category_slug === 'gear' || listing.category_slug === 'services'
      ? 0
      : 4500;
  const expectedResale = Math.round(estimatedMarketPrice * 1.04);
  const totalOutlay = listing.price_etb + estRepairCost + estTransportCost + estDocsCost;
  const estNetProfit = Math.round(expectedResale - totalOutlay);
  const estRoiPct = totalOutlay > 0 ? Number(((estNetProfit / totalOutlay) * 100).toFixed(1)) : 0;

  // Opportunity ranking score (0..100) across the 7 domain criteria
  const spareBrands = ['bajaj', 'tvs', 'yamaha', 'honda', 'suzuki', 'piaggio'];
  const spareScore = spareBrands.some((b) => listing.brand.toLowerCase().includes(b)) ? 92 : 68;
  const highDemandCats = ['commuter', 'three-wheel', 'electric', 'sport', 'commercial', 'scooters'];
  const demandScore = highDemandCats.includes(listing.category_slug) ? 90 : 75;
  const priceCompScore =
    listing.price_etb <= estimatedMarketPrice
      ? Math.min(100, 65 + Math.round(((estimatedMarketPrice - listing.price_etb) / Math.max(1, estimatedMarketPrice)) * 120))
      : Math.max(35, 65 - Math.round(((listing.price_etb - estimatedMarketPrice) / Math.max(1, estimatedMarketPrice)) * 60));
  const docScore = listing.registration_status.toLowerCase().includes('missing') ? 40 : 88;
  const resaleScore = Math.max(25, Math.min(100, Math.round(55 + estRoiPct * 1.5)));
  const relScore = Math.max(30, Math.min(100, listing.reliability_score));
  const availScore = listing.verification_level >= 3 ? 98 : listing.verification_level >= 1 ? 82 : 60;

  const opportunityScore = Number(
    (
      availScore * 0.16 +
      relScore * 0.15 +
      priceCompScore * 0.22 +
      spareScore * 0.14 +
      demandScore * 0.14 +
      resaleScore * 0.12 +
      docScore * 0.07
    ).toFixed(1),
  );

  return {
    estimated_market_price_etb: estimatedMarketPrice,
    comparable_count: comparableCount,
    max_recommended_buy_etb: maxRecommendedBuy,
    est_repair_cost_etb: estRepairCost,
    est_transport_cost_etb: estTransportCost,
    est_docs_cost_etb: estDocsCost,
    expected_resale_etb: expectedResale,
    est_net_profit_etb: estNetProfit,
    est_roi_pct: estRoiPct,
    opportunity_score: opportunityScore,
  };
}

export function scanAnomalyFlags(listing: {
  id?: number;
  price_etb: number;
  estimated_market_price_etb: number;
  year: number;
  seller_phone: string;
  seller_name: string;
  description: string;
  registration_status: string;
}): string[] {
  const flags: string[] = [];
  if (listing.estimated_market_price_etb > 0 && listing.price_etb < listing.estimated_market_price_etb * 0.55) {
    flags.push('Unusually low asking price (<55% of market benchmark)');
  }
  if (listing.year < 1995 || listing.year > 2027) {
    flags.push('Inconsistent model year');
  }
  if (listing.seller_phone && listing.seller_phone.trim().length >= 7) {
    const distinctSellers = (
      motorExchangeDb
        .prepare(`SELECT COUNT(DISTINCT seller_name) as cnt FROM mx_listings WHERE seller_phone = ? AND status = 'active'`)
        .get(listing.seller_phone.trim()) as { cnt: number }
    ).cnt;
    if (distinctSellers > 2) {
      flags.push('Repeated telephone number across multiple distinct seller names');
    }
  }
  if (listing.registration_status.toLowerCase().includes('missing')) {
    flags.push('Missing ownership/registration documents');
  }
  if (/advance payment|send deposit first|wire before viewing|western union/i.test(listing.description)) {
    flags.push('Suspicious advance payment language');
  }
  return flags;
}

export function recomputeAllPriceIntelligence(): { updated: number } {
  ensureMotorDiscoverySchema();
  const rows = motorExchangeDb
    .prepare(
      `SELECT id, category_slug, condition, engine_cc, powertrain, price_etb, city,
              verification_level, reliability_score, registration_status, brand, year,
              seller_phone, seller_name, description
       FROM mx_listings WHERE status = 'active'`,
    )
    .all() as Array<Record<string, unknown>>;

  const updateStmt = motorExchangeDb.prepare(`
    UPDATE mx_listings
    SET estimated_market_price_etb = ?, comparable_count = ?, max_recommended_buy_etb = ?,
        est_repair_cost_etb = ?, est_transport_cost_etb = ?, est_docs_cost_etb = ?,
        expected_resale_etb = ?, est_net_profit_etb = ?, est_roi_pct = ?, opportunity_score = ?,
        risk_flags_json = ?
    WHERE id = ?
  `);

  let updated = 0;
  for (const r of rows) {
    const intel = computeListingIntelligence({
      id: Number(r.id),
      category_slug: String(r.category_slug),
      condition: String(r.condition),
      engine_cc: Number(r.engine_cc || 0),
      powertrain: String(r.powertrain || 'petrol'),
      price_etb: Number(r.price_etb || 0),
      city: String(r.city || 'Addis Ababa'),
      verification_level: Number(r.verification_level || 1),
      reliability_score: Number(r.reliability_score || 80),
      registration_status: String(r.registration_status || ''),
      brand: String(r.brand || ''),
    });
    const flags = scanAnomalyFlags({
      id: Number(r.id),
      price_etb: Number(r.price_etb || 0),
      estimated_market_price_etb: intel.estimated_market_price_etb,
      year: Number(r.year || 2025),
      seller_phone: String(r.seller_phone || ''),
      seller_name: String(r.seller_name || ''),
      description: String(r.description || ''),
      registration_status: String(r.registration_status || ''),
    });
    updateStmt.run(
      intel.estimated_market_price_etb,
      intel.comparable_count,
      intel.max_recommended_buy_etb,
      intel.est_repair_cost_etb,
      intel.est_transport_cost_etb,
      intel.est_docs_cost_etb,
      intel.expected_resale_etb,
      intel.est_net_profit_etb,
      intel.est_roi_pct,
      intel.opportunity_score,
      JSON.stringify(flags),
      Number(r.id),
    );
    updated += 1;
  }
  return { updated };
}

export function expireStaleMotorListings(): { expiredCount: number } {
  ensureMotorDiscoverySchema();
  const cutoffIso = new Date(Date.now() - SEVEN_DAYS_MS).toISOString();
  const toExpire = motorExchangeDb
    .prepare(
      `SELECT id FROM mx_listings
       WHERE status = 'active'
         AND original_posted_at != ''
         AND original_posted_at < ?
         AND source_key != 'findit_seller'`,
    )
    .all(cutoffIso) as Array<{ id: number }>;

  const result = motorExchangeDb
    .prepare(
      `UPDATE mx_listings
       SET status = 'archived', publication_status = 'expired', updated_at = datetime('now')
       WHERE status = 'active'
         AND original_posted_at != ''
         AND original_posted_at < ?
         AND source_key != 'findit_seller'`,
    )
    .run(cutoffIso);

  for (const row of toExpire) {
    syncMotorListingToProduct(row.id);
  }

  if (result.changes > 0) {
    logAudit('STALE_EXPIRY', `Archived ${result.changes} listings older than 7 days.`, 'info');
  }
  return { expiredCount: Number(result.changes || 0) };
}

async function probeSourceStatus(source: Record<string, unknown>): Promise<{
  status: 'active' | 'blocked_bot_challenge' | 'unreachable' | 'manual_partner';
  httpStatus: number;
  error: string;
}> {
  const sourceKey = String(source.source_key);
  if (sourceKey === 'findit_seller' || sourceKey === 'ethiopian_dealerships') {
    return { status: 'active', httpStatus: 200, error: '' };
  }
  if (String(source.access_method) === 'manual_partner_feed') {
    return { status: 'manual_partner', httpStatus: 200, error: '' };
  }

  const probeUrl = String(source.robots_url || source.public_feed_url || source.base_url || '');
  if (!probeUrl) {
    return { status: 'manual_partner', httpStatus: 200, error: '' };
  }

  try {
    const resp = await fetch(probeUrl, {
      signal: AbortSignal.timeout(5500),
      headers: { 'User-Agent': BOT_USER_AGENT },
    });
    const text = await resp.text();
    if (resp.status === 403 || /just a moment|one moment, please|cloudflare|captcha/i.test(text.slice(0, 2000))) {
      return {
        status: 'blocked_bot_challenge',
        httpStatus: resp.status || 403,
        error: `Blocked by anti-bot challenge (HTTP ${resp.status}) — respected without bypass.`,
      };
    }
    if (!resp.ok) {
      return {
        status: 'unreachable',
        httpStatus: resp.status,
        error: `HTTP ${resp.status} returned from ${probeUrl}`,
      };
    }
    return { status: 'active', httpStatus: resp.status, error: '' };
  } catch (err) {
    return {
      status: 'unreachable',
      httpStatus: 0,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function discoverTinsaeMotorcycles(): Promise<{
  discovered: number;
  imported: number;
  updated: number;
  rejected: number;
  dedupSkipped: number;
  reasons: string[];
}> {
  const reasons: string[] = [];
  let discovered = 0;
  let imported = 0;
  let updated = 0;
  let rejected = 0;
  let dedupSkipped = 0;

  const sitemapUrl = 'https://tinsae.et/sitemap-products-0.xml';
  const smRes = await fetch(sitemapUrl, {
    signal: AbortSignal.timeout(9000),
    headers: { 'User-Agent': BOT_USER_AGENT },
  });
  if (!smRes.ok) {
    throw new Error(`Tinsae sitemap returned HTTP ${smRes.status}`);
  }
  const xml = await smRes.text();
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
    loc: (m[1].match(/<loc>([^<]+)<\/loc>/) || [])[1] || '',
    lastmod: (m[1].match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1] || '',
  }));

  const motorEntries = entries.filter((e) => {
    const u = e.loc.toLowerCase();
    return (
      /apache|ybr|pulsar|bajaj|piaggio|wave-110|yamaha-fz|boxer|chetak|cg125|cb125|dt125|scooter|three-wheel|ape-|vespa|ktm|kawasaki|suzuki-gn|ducati|harley|royal-enfield|benelli|cfmoto|dodai|yadea|zijazo-electric-bajaj|helmet/.test(
        u,
      ) &&
      !/tinsae-power|solar|wind-solar|street-lamp|inverter|generator|byd|corolla|hilux|dzire|tucson|land-cruiser|rav4|yaris|swift|sportage|navara|dolphin|id4|id6|song|han|seal|tiggo|emgrand|cs75|cs55|d-max|creta|seltos|vitara|camry|elantra|bz|x-trail|ioniq|ev6|tesla|hiace|prius|rush|innova|cr-v|civic|hr-v|patrol|kicks|cx-5|pajero|xpander|santa-fe|kona|staria|sorento|picanto|carnival|jimny|tiguan|ranger|everest|haval|jolion|jetour|jac|alsvin|leapmotor|zeekr|neta|wuling|gac|lumin|galaxy|omoda|jaecoo|hongqi|xpeng|li-auto|dongfeng|raize|s-presso|venue|sonet|eeco|brompton|isuzu/.test(
        u,
      )
    );
  });

  // Fetch up to 45 real product pages in small polite batches
  const batchSize = 6;
  const nowIso = new Date().toISOString();

  for (let i = 0; i < motorEntries.length; i += batchSize) {
    const slice = motorEntries.slice(i, i + batchSize);
    type DiscoveredItemResult =
      | { ok: false; reason: string }
      | {
          ok: true;
          url: string;
          lastmod: string;
          title: string;
          description: string;
          brandHint: string;
          categoryHint: string;
          conditionRaw: string;
          priceEtb: number;
          sellerName: string;
          city: string;
        };

    const results: DiscoveredItemResult[] = await Promise.all(
      slice.map(async (entry): Promise<DiscoveredItemResult> => {
        try {
          if (!isWithinSevenDays(entry.lastmod)) {
            return { ok: false, reason: `Rejected stale/undated listing (>7d): ${entry.loc}` };
          }
          const pr = await fetch(entry.loc, {
            signal: AbortSignal.timeout(7000),
            headers: { 'User-Agent': BOT_USER_AGENT },
          });
          if (!pr.ok) return { ok: false, reason: `HTTP ${pr.status} for ${entry.loc}` };
          const html = await pr.text();
          const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
          let prod: Record<string, unknown> | null = null;
          for (const b of ldBlocks) {
            try {
              const parsed = JSON.parse(b[1]);
              if (parsed && parsed['@type'] === 'Product') {
                prod = parsed;
                break;
              }
            } catch {
              // skip malformed block
            }
          }
          if (!prod) return { ok: false, reason: `Missing Product schema on ${entry.loc}` };

          const title = String(prod.name || '').trim();
          const categoryHint = String(prod.category || '');
          if (/solar|street lamp|wind-solar|residential.*energy|inverter|generator/i.test(`${title} ${categoryHint}`)) {
            return { ok: false, reason: `Non-motorcycle hardware rejected: ${title}` };
          }

          const offers = (prod.offers || {}) as Record<string, unknown>;
          const availability = String(offers.availability || '');
          if (availability.includes('OutOfStock') || availability.includes('SoldOut')) {
            return { ok: false, reason: `Sold/OutOfStock rejected: ${entry.loc}` };
          }
          const priceEtb = Number(offers.price || 0);
          const currency = String(offers.priceCurrency || 'ETB');
          if (!Number.isFinite(priceEtb) || priceEtb <= 0 || currency !== 'ETB') {
            return { ok: false, reason: `Missing valid ETB price: ${entry.loc}` };
          }

          const description = String(prod.description || '').trim();
          const sellerObj = (offers.seller || {}) as Record<string, unknown>;
          const sellerName = String(sellerObj.name || 'Tinsae Verified Shop').trim();
          const city = /addis ababa/i.test(html)
            ? 'Addis Ababa'
            : /arba minch/i.test(html)
              ? 'Arba Minch'
              : /hawassa/i.test(html)
                ? 'Hawassa'
                : /adama/i.test(html)
                  ? 'Adama'
                  : /bahir dar/i.test(html)
                    ? 'Bahir Dar'
                    : 'Addis Ababa';

          return {
            ok: true,
            url: entry.loc,
            lastmod: entry.lastmod,
            title,
            description,
            brandHint: String(((prod.brand as Record<string, unknown>) || {}).name || ''),
            categoryHint,
            conditionRaw: String(prod.itemCondition || offers.itemCondition || ''),
            priceEtb,
            sellerName,
            city,
          };
        } catch (err) {
          return {
            ok: false,
            reason: `Fetch error ${entry.loc}: ${err instanceof Error ? err.message : 'unknown'}`,
          };
        }
      }),
    );

    for (const item of results) {
      discovered += 1;
      if (!item.ok) {
        rejected += 1;
        if (item.reason && reasons.length < 15) reasons.push(item.reason);
        continue;
      }

      const classified = classifyMotorcycleFromText(
        item.title,
        item.categoryHint,
        item.description,
        item.conditionRaw,
      );
      const brand = item.brandHint || classified.brand;
      const dedupHash = computeDedupHash(
        brand,
        classified.model,
        classified.year,
        item.city,
        item.priceEtb,
        item.url,
      );

      // Idempotent check by original_listing_url or dedup_hash
      const existing = motorExchangeDb
        .prepare(
          `SELECT id, price_etb FROM mx_listings WHERE original_listing_url = ? OR dedup_hash = ? LIMIT 1`,
        )
        .get(item.url, dedupHash) as { id: number; price_etb: number } | undefined;

      const studioPlaceholder = selectAuthorizedStudioImage(classified.categorySlug, item.title);
      const expiresAt = new Date(Date.parse(item.lastmod) + SEVEN_DAYS_MS).toISOString();
      const factualSummary = `Attributed external opportunity discovered on Tinsae.et (${classified.year} ${brand} ${classified.model}, ${classified.engineCc > 0 ? `${classified.engineCc}cc` : 'Electric'}). See original seller listing on Tinsae.et for full photos and description.`;

      if (existing) {
        if (Math.abs(existing.price_etb - item.priceEtb) >= 1) {
          const histUid = `ph_${existing.id}_${Date.now().toString(36)}`;
          motorExchangeDb
            .prepare(
              `INSERT OR IGNORE INTO mx_price_history (history_uid, listing_id, asking_price_etb, previous_price_etb, source_key, recorded_at)
               VALUES (?, ?, ?, ?, 'tinsae_et', ?)`,
            )
            .run(histUid, existing.id, item.priceEtb, existing.price_etb, nowIso);

          motorExchangeDb
            .prepare(
              `UPDATE mx_listings
               SET previous_price_etb = ?, price_etb = ?, last_updated_at = ?, last_availability_check_at = ?, expires_at = ?, updated_at = datetime('now')
               WHERE id = ?`,
            )
            .run(existing.price_etb, item.priceEtb, item.lastmod, nowIso, expiresAt, existing.id);
          updated += 1;
        } else {
          motorExchangeDb
            .prepare(
              `UPDATE mx_listings SET last_availability_check_at = ?, last_updated_at = ?, expires_at = ? WHERE id = ?`,
            )
            .run(nowIso, item.lastmod, expiresAt, existing.id);
          dedupSkipped += 1;
        }
        continue;
      }

      const slugBase = item.url.split('/').pop() || `${brand}-${classified.model}`;
      const slug = `ext-tinsae-${slugBase.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 56)}`;

      const ins = motorExchangeDb
        .prepare(
          `INSERT INTO mx_listings (
            slug, title, title_am, category_slug, condition, brand, model, year,
            engine_cc, powertrain, battery_range_km, mileage_km, transmission, color,
            price_etb, currency, city, district, seller_type, seller_name, seller_phone,
            verified, featured, status, image_url, description, specs_json,
            source_key, source_name, source_url, original_listing_url,
            original_posted_at, last_updated_at, discovered_at, seller_confirmed_at,
            last_availability_check_at, expires_at, image_permission,
            publication_status, authorization_status, verification_level,
            verification_notes, reliability_score, registration_status, warranty_info,
            engine_type, dedup_hash, is_external_attributed
          ) VALUES (?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, '', ?, 'ETB', ?, 'Verified Shop Listing', 'dealer', ?, 'Via Tinsae.et Listing', 0, 0, 'active', ?, ?, ?, 'tinsae_et', 'Tinsae.et', ?, ?, ?, ?, ?, ?, ?, ?, 'external_preview_only', 'external_opportunity', 'external_attributed', 1, 'Level 1: Public sitemap & Schema.org source verified. Pending direct seller permission for full FINDIT reproduction.', 86, 'Dealer / Customs Status on Source', 'Check Original Seller Listing', ?, ?, 1)`,
        )
        .run(
          slug,
          item.title.slice(0, 140),
          classified.categorySlug,
          classified.condition,
          brand,
          classified.model,
          classified.year,
          classified.engineCc,
          classified.powertrain,
          classified.powertrain === 'electric' ? 120 : null,
          classified.powertrain === 'electric' ? 'Automatic Direct' : 'Manual Multi-Speed',
          item.priceEtb,
          item.city,
          item.sellerName,
          studioPlaceholder,
          factualSummary,
          JSON.stringify({ Source: 'Tinsae.et', Category: item.categoryHint || classified.categorySlug, Attribution: 'External Source Preview' }),
          item.url,
          item.url,
          item.lastmod,
          item.lastmod,
          nowIso,
          item.lastmod,
          nowIso,
          expiresAt,
          classified.powertrain === 'electric' ? 'Electric Hub / Battery' : `${classified.engineCc}cc Single-Cylinder`,
          dedupHash,
        );

      const listingId = Number(ins.lastInsertRowid);
      const sellerUid = sellerUidFor(item.sellerName, 'tinsae_et');
      motorExchangeDb
        .prepare(
          `INSERT INTO mx_sellers (seller_uid, name, seller_type, city, phone, source_key, verification_level, identity_checked, permission_status, total_listings, reliability_score, updated_at)
           VALUES (?, ?, 'dealer', ?, 'Via Source URL', 'tinsae_et', 1, 0, 'external_attributed', 1, 86, ?)
           ON CONFLICT(seller_uid) DO UPDATE SET total_listings = total_listings + 1, updated_at = excluded.updated_at`,
        )
        .run(sellerUid, item.sellerName, item.city, nowIso);

      motorExchangeDb
        .prepare(
          `INSERT OR IGNORE INTO mx_verifications (ver_uid, listing_id, verification_level, level1_source_verified, level2_identity_checked, level3_availability_confirmed, level4_docs_inspected, level5_physical_inspected, risk_score, risk_flags_json, checked_at, notes)
           VALUES (?, ?, 1, 1, 0, 1, 0, 0, 5, '[]', ?, 'Level 1 Source Verified + InStock check on Tinsae.et')`,
        )
        .run(`ver_${listingId}`, listingId, nowIso);

      motorExchangeDb
        .prepare(
          `INSERT OR IGNORE INTO mx_price_history (history_uid, listing_id, asking_price_etb, previous_price_etb, source_key, recorded_at)
           VALUES (?, ?, ?, ?, 'tinsae_et', ?)`,
        )
        .run(`ph_${listingId}_init`, listingId, item.priceEtb, item.priceEtb, nowIso);

      imported += 1;
    }
  }

  return { discovered, imported, updated, rejected, dedupSkipped, reasons };
}

export async function runMotorDiscoveryCycle(trigger = 'manual'): Promise<{
  jobUid: string;
  status: string;
  discovered: number;
  imported: number;
  updated: number;
  rejected: number;
  dedupSkipped: number;
  qualifiedTotal: number;
  target: number;
  missingGap: number;
  sourceResults: Array<{ source_key: string; status: string; httpStatus: number; error: string }>;
}> {
  ensureMotorDiscoverySchema();
  if (discoveryLock) {
    const activeCount = Number(
      (
        motorExchangeDb
          .prepare(`SELECT COUNT(*) as cnt FROM mx_listings WHERE status = 'active' AND publication_status IN ('published','external_opportunity')`)
          .get() as { cnt: number }
      ).cnt,
    );
    return {
      jobUid: 'locked',
      status: 'already_running',
      discovered: 0,
      imported: 0,
      updated: 0,
      rejected: 0,
      dedupSkipped: 0,
      qualifiedTotal: activeCount,
      target: TARGET_INVENTORY,
      missingGap: Math.max(0, TARGET_INVENTORY - activeCount),
      sourceResults: [],
    };
  }

  discoveryLock = true;
  const startedAt = new Date().toISOString();
  const jobUid = `job_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
  motorExchangeDb
    .prepare(
      `INSERT INTO mx_import_jobs (job_uid, job_type, interval_label, status, started_at, target_count)
       VALUES (?, 'discovery_scan', ?, 'running', ?, ?)`,
    )
    .run(jobUid, trigger, startedAt, TARGET_INVENTORY);

  try {
    expireStaleMotorListings();

    const sources = motorExchangeDb.prepare(`SELECT * FROM mx_sources`).all() as Array<Record<string, unknown>>;
    const sourceResults: Array<{ source_key: string; status: string; httpStatus: number; error: string }> = [];

    let totalDiscovered = 0;
    let totalImported = 0;
    let totalUpdated = 0;
    let totalRejected = 0;
    let totalDedup = 0;
    let tinsaeError = '';

    for (const src of sources) {
      const skey = String(src.source_key);
      const check = await probeSourceStatus(src);
      sourceResults.push({ source_key: skey, ...check });

      if (skey === 'tinsae_et' && check.status === 'active') {
        try {
          const td = await discoverTinsaeMotorcycles();
          totalDiscovered += td.discovered;
          totalImported += td.imported;
          totalUpdated += td.updated;
          totalRejected += td.rejected;
          totalDedup += td.dedupSkipped;

          motorExchangeDb
            .prepare(
              `UPDATE mx_sources
               SET status = 'active', last_http_status = 200, last_checked_at = ?, last_success_at = ?,
                   last_error = '', discovered_count = discovered_count + ?, imported_count = imported_count + ?, rejected_count = rejected_count + ?
               WHERE source_key = 'tinsae_et'`,
            )
            .run(new Date().toISOString(), new Date().toISOString(), td.discovered, td.imported, td.rejected);
        } catch (err) {
          tinsaeError = err instanceof Error ? err.message : 'Tinsae discovery error';
          motorExchangeDb
            .prepare(`UPDATE mx_sources SET status = 'unreachable', last_checked_at = ?, last_error = ? WHERE source_key = 'tinsae_et'`)
            .run(new Date().toISOString(), tinsaeError);
        }
      } else {
        motorExchangeDb
          .prepare(
            `UPDATE mx_sources SET status = ?, last_http_status = ?, last_checked_at = ?, last_error = ? WHERE source_key = ?`,
          )
          .run(check.status, check.httpStatus, new Date().toISOString(), check.error, skey);
      }
    }

    recomputeAllPriceIntelligence();
    recordWorkerRun('price_comparator', 'ok', 'Recomputed ETB market comparisons & resale margins.');

    const qualifiedTotal = Number(
      (
        motorExchangeDb
          .prepare(
            `SELECT COUNT(*) as cnt FROM mx_listings
             WHERE status = 'active' AND publication_status IN ('published','external_opportunity')`,
          )
          .get() as { cnt: number }
      ).cnt,
    );
    const missingGap = Math.max(0, TARGET_INVENTORY - qualifiedTotal);
    const finalStatus = tinsaeError ? 'partial' : missingGap > 0 ? 'partial' : 'completed';

    motorExchangeDb
      .prepare(
        `UPDATE mx_import_jobs
         SET status = ?, finished_at = ?, discovered_count = ?, imported_count = ?,
             rejected_count = ?, dedup_skipped = ?, missing_gap = ?, error_message = ?, details_json = ?
         WHERE job_uid = ?`,
      )
      .run(
        finalStatus,
        new Date().toISOString(),
        totalDiscovered,
        totalImported + totalUpdated,
        totalRejected,
        totalDedup,
        missingGap,
        tinsaeError,
        JSON.stringify({ trigger, sourceResults }),
        jobUid,
      );

    logAudit(
      'DISCOVERY_CYCLE',
      `Scan (${trigger}): discovered ${totalDiscovered}, imported ${totalImported}, updated ${totalUpdated}, dedup ${totalDedup}, rejected ${totalRejected}. Active qualified: ${qualifiedTotal}/${TARGET_INVENTORY} (missing gap: ${missingGap}).`,
      tinsaeError ? 'warn' : 'info',
      'job',
      jobUid,
    );

    recordWorkerRun(
      'supplier_discovery',
      tinsaeError ? 'error' : 'ok',
      `Scan (${trigger}): ${totalDiscovered} discovered, ${totalImported} new, ${totalUpdated} updated, ${qualifiedTotal} active.`,
      Boolean(tinsaeError),
    );

    return {
      jobUid,
      status: finalStatus,
      discovered: totalDiscovered,
      imported: totalImported,
      updated: totalUpdated,
      rejected: totalRejected,
      dedupSkipped: totalDedup,
      qualifiedTotal,
      target: TARGET_INVENTORY,
      missingGap,
      sourceResults,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Discovery failure';
    motorExchangeDb
      .prepare(`UPDATE mx_import_jobs SET status = 'failed', finished_at = ?, error_message = ? WHERE job_uid = ?`)
      .run(new Date().toISOString(), msg, jobUid);
    logAudit('DISCOVERY_FAILED', msg, 'error', 'job', jobUid);
    recordWorkerRun('supplier_discovery', 'error', msg, true);
    throw err;
  } finally {
    discoveryLock = false;
  }
}

export function runDeduplicationPass(): { duplicatesFound: number } {
  ensureMotorDiscoverySchema();
  const rows = motorExchangeDb
    .prepare(
      `SELECT id, brand, model, year, city, price_etb, original_listing_url, dedup_hash
       FROM mx_listings WHERE status = 'active' ORDER BY id ASC`,
    )
    .all() as Array<Record<string, unknown>>;

  const seen = new Map<string, number>();
  let duplicatesFound = 0;

  for (const r of rows) {
    const id = Number(r.id);
    const key =
      String(r.dedup_hash || '') ||
      computeDedupHash(
        String(r.brand || ''),
        String(r.model || ''),
        Number(r.year || 2025),
        String(r.city || ''),
        Number(r.price_etb || 0),
        String(r.original_listing_url || ''),
      );
    const canonicalId = seen.get(key);
    if (canonicalId && canonicalId !== id) {
      motorExchangeDb
        .prepare(
          `INSERT OR IGNORE INTO mx_deduplication (dedup_uid, dedup_hash, source_url, canonical_listing_id, reason, detected_at)
           VALUES (?, ?, ?, ?, 'Duplicate fingerprint detected by 30-min sweep', ?)`,
        )
        .run(`dup_${id}_${canonicalId}`, key, String(r.original_listing_url || ''), canonicalId, new Date().toISOString());
      motorExchangeDb
        .prepare(`UPDATE mx_listings SET status = 'archived', publication_status = 'rejected' WHERE id = ?`)
        .run(id);
      duplicatesFound += 1;
    } else {
      seen.set(key, id);
    }
  }
  return { duplicatesFound };
}

export async function runAvailabilityRevalidation(): Promise<{ checked: number; stillAvailable: number; archived: number }> {
  ensureMotorDiscoverySchema();
  const targets = motorExchangeDb
    .prepare(
      `SELECT id, original_listing_url FROM mx_listings
       WHERE status = 'active' AND original_listing_url LIKE 'https://tinsae.et/products/%'
       ORDER BY last_availability_check_at ASC LIMIT 12`,
    )
    .all() as Array<{ id: number; original_listing_url: string }>;

  let checked = 0;
  let stillAvailable = 0;
  let archived = 0;
  const nowIso = new Date().toISOString();

  for (const t of targets) {
    checked += 1;
    try {
      const r = await fetch(t.original_listing_url, {
        signal: AbortSignal.timeout(5500),
        headers: { 'User-Agent': BOT_USER_AGENT },
      });
      if (r.status === 404 || r.status === 410) {
        motorExchangeDb
          .prepare(`UPDATE mx_listings SET status = 'sold', publication_status = 'expired', last_availability_check_at = ? WHERE id = ?`)
          .run(nowIso, t.id);
        archived += 1;
      } else {
        motorExchangeDb
          .prepare(`UPDATE mx_listings SET last_availability_check_at = ? WHERE id = ?`)
          .run(nowIso, t.id);
        stillAvailable += 1;
      }
    } catch {
      // keep active if transient network timeout; do not mark confirmed
    }
  }

  return { checked, stillAvailable, archived };
}

export function buildDailyInventoryReport() {
  ensureMotorDiscoverySchema();
  const now = Date.now();
  const h24 = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const d3 = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();
  const d7 = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const todayPrefix = new Date().toISOString().slice(0, 10);

  const counts = motorExchangeDb
    .prepare(
      `SELECT
        COUNT(*) as total_all,
        SUM(CASE WHEN status = 'active' AND publication_status IN ('published','external_opportunity') THEN 1 ELSE 0 END) as active_qualified,
        SUM(CASE WHEN discovered_at LIKE ? THEN 1 ELSE 0 END) as discovered_today,
        SUM(CASE WHEN original_posted_at >= ? AND status = 'active' THEN 1 ELSE 0 END) as posted_24h,
        SUM(CASE WHEN original_posted_at >= ? AND status = 'active' THEN 1 ELSE 0 END) as posted_3d,
        SUM(CASE WHEN original_posted_at >= ? AND status = 'active' THEN 1 ELSE 0 END) as posted_7d,
        SUM(CASE WHEN verification_level >= 2 AND status = 'active' THEN 1 ELSE 0 END) as verified_listings,
        SUM(CASE WHEN authorization_status IN ('pending_permission','external_attributed') AND status = 'active' THEN 1 ELSE 0 END) as pending_seller_confirmations,
        SUM(CASE WHEN publication_status = 'rejected' THEN 1 ELSE 0 END) as rejected_listings,
        SUM(CASE WHEN status IN ('sold','archived') OR publication_status = 'expired' THEN 1 ELSE 0 END) as sold_or_unavailable,
        COALESCE(AVG(CASE WHEN status = 'active' THEN price_etb END), 0) as avg_asking_price_etb
       FROM mx_listings`,
    )
    .get(`${todayPrefix}%`, h24, d3, d7) as Record<string, number>;

  const byBrand = motorExchangeDb
    .prepare(
      `SELECT brand, COUNT(*) as count, ROUND(AVG(price_etb)) as avg_price_etb
       FROM mx_listings WHERE status = 'active' AND publication_status IN ('published','external_opportunity')
       GROUP BY brand ORDER BY count DESC`,
    )
    .all();

  const byCity = motorExchangeDb
    .prepare(
      `SELECT city, COUNT(*) as count, ROUND(AVG(price_etb)) as avg_price_etb
       FROM mx_listings WHERE status = 'active' AND publication_status IN ('published','external_opportunity')
       GROUP BY city ORDER BY count DESC`,
    )
    .all();

  const topOpportunities = motorExchangeDb
    .prepare(
      `SELECT id, title, brand, model, city, price_etb, estimated_market_price_etb, est_net_profit_etb,
              est_roi_pct, opportunity_score, verification_level, original_listing_url, source_name
       FROM mx_listings
       WHERE status = 'active' AND publication_status IN ('published','external_opportunity')
         AND category_slug NOT IN ('spare-parts','gear','services')
       ORDER BY opportunity_score DESC, est_net_profit_etb DESC
       LIMIT 5`,
    )
    .all();

  const sources = motorExchangeDb.prepare(`SELECT * FROM mx_sources ORDER BY reliability_score DESC`).all();
  const lastSuccessJob = motorExchangeDb
    .prepare(`SELECT * FROM mx_import_jobs WHERE status IN ('completed','partial') ORDER BY id DESC LIMIT 1`)
    .get();
  const failedJobs = motorExchangeDb
    .prepare(`SELECT * FROM mx_import_jobs WHERE status = 'failed' ORDER BY id DESC LIMIT 10`)
    .all();
  const recentJobs = motorExchangeDb
    .prepare(`SELECT * FROM mx_import_jobs ORDER BY id DESC LIMIT 12`)
    .all();
  const recentLogs = motorExchangeDb
    .prepare(`SELECT * FROM mx_audit_logs ORDER BY id DESC LIMIT 20`)
    .all();

  const distribution = DISTRIBUTION_TARGETS.map((bucket) => {
    const ph = bucket.slugs.map(() => '?').join(',');
    const actual = Number(
      (
        motorExchangeDb
          .prepare(
            `SELECT COUNT(*) as cnt FROM mx_listings
             WHERE status = 'active' AND publication_status IN ('published','external_opportunity')
               AND category_slug IN (${ph})`,
          )
          .get(...bucket.slugs) as { cnt: number }
      ).cnt,
    );
    return {
      key: bucket.key,
      label: bucket.label,
      target: bucket.target,
      actual,
      missing: Math.max(0, bucket.target - actual),
    };
  });

  const activeQualified = Number(counts.active_qualified || 0);

  return {
    generatedAt: new Date().toISOString(),
    targetInventory: TARGET_INVENTORY,
    activeQualified,
    missingFromTarget: Math.max(0, TARGET_INVENTORY - activeQualified),
    metrics: {
      discoveredToday: Number(counts.discovered_today || 0),
      postedLast24h: Number(counts.posted_24h || 0),
      postedLast3d: Number(counts.posted_3d || 0),
      postedLast7d: Number(counts.posted_7d || 0),
      verifiedListings: Number(counts.verified_listings || 0),
      pendingSellerConfirmations: Number(counts.pending_seller_confirmations || 0),
      rejectedListings: Number(counts.rejected_listings || 0),
      soldOrUnavailable: Number(counts.sold_or_unavailable || 0),
      avgAskingPriceEtb: Math.round(Number(counts.avg_asking_price_etb || 0)),
    },
    distribution,
    byBrand,
    byCity,
    topFiveOpportunities: topOpportunities,
    sources,
    lastSuccessfulJob: lastSuccessJob || null,
    failedJobs,
    recentJobs,
    recentLogs,
  };
}

export function buildFirestoreMotorSyncBundle() {
  ensureMotorDiscoverySchema();
  const listings = (
    motorExchangeDb.prepare(`SELECT * FROM mx_listings ORDER BY id DESC LIMIT 100`).all() as Array<Record<string, unknown>>
  ).map((r) => ({
    listing_uid: `mx_${r.id}`,
    title: r.title,
    brand: r.brand,
    model: r.model,
    category_slug: r.category_slug,
    condition: r.condition,
    year: r.year,
    engine_cc: r.engine_cc,
    powertrain: r.powertrain,
    asking_price_etb: r.price_etb,
    estimated_market_price_etb: r.estimated_market_price_etb,
    expected_resale_etb: r.expected_resale_etb,
    est_net_profit_etb: r.est_net_profit_etb,
    city: r.city,
    source_key: r.source_key,
    source_url: r.original_listing_url || r.source_url,
    original_posted_at: r.original_posted_at || r.created_at,
    last_updated_at: r.last_updated_at || r.updated_at,
    discovered_at: r.discovered_at || r.created_at,
    expires_at: r.expires_at,
    publication_status: r.publication_status,
    authorization_status: r.authorization_status,
    verification_level: r.verification_level,
    is_external_attributed: Boolean(r.is_external_attributed),
  }));

  const sources = (
    motorExchangeDb.prepare(`SELECT * FROM mx_sources`).all() as Array<Record<string, unknown>>
  ).map((s) => ({
    source_key: s.source_key,
    name: s.name,
    access_method: s.access_method,
    api_available: Boolean(s.api_available),
    requires_permission: Boolean(s.requires_permission),
    status: s.status,
    last_http_status: s.last_http_status,
    discovered_count: s.discovered_count,
    imported_count: s.imported_count,
    last_checked_at: s.last_checked_at || new Date().toISOString(),
  }));

  const sellers = (
    motorExchangeDb.prepare(`SELECT * FROM mx_sellers ORDER BY updated_at DESC LIMIT 40`).all() as Array<Record<string, unknown>>
  ).map((s) => ({
    seller_uid: s.seller_uid,
    name: s.name,
    seller_type: s.seller_type,
    city: s.city,
    source_key: s.source_key,
    verification_level: s.verification_level,
    permission_status: s.permission_status,
    total_listings: s.total_listings,
    updated_at: s.updated_at,
  }));

  const verifications = (
    motorExchangeDb.prepare(`SELECT * FROM mx_verifications ORDER BY checked_at DESC LIMIT 50`).all() as Array<Record<string, unknown>>
  ).map((v) => ({
    ver_uid: v.ver_uid,
    listing_uid: `mx_${v.listing_id}`,
    verification_level: v.verification_level,
    level1_source_verified: Boolean(v.level1_source_verified),
    level2_identity_checked: Boolean(v.level2_identity_checked),
    level3_availability_confirmed: Boolean(v.level3_availability_confirmed),
    level4_docs_inspected: Boolean(v.level4_docs_inspected),
    level5_physical_inspected: Boolean(v.level5_physical_inspected),
    risk_score: v.risk_score,
    checked_at: v.checked_at,
  }));

  const priceHistory = (
    motorExchangeDb.prepare(`SELECT * FROM mx_price_history ORDER BY id DESC LIMIT 50`).all() as Array<Record<string, unknown>>
  ).map((p) => ({
    history_uid: p.history_uid,
    listing_uid: `mx_${p.listing_id}`,
    asking_price_etb: p.asking_price_etb,
    previous_price_etb: p.previous_price_etb || p.asking_price_etb,
    recorded_at: p.recorded_at,
  }));

  const importJobs = (
    motorExchangeDb.prepare(`SELECT * FROM mx_import_jobs ORDER BY id DESC LIMIT 20`).all() as Array<Record<string, unknown>>
  ).map((j) => ({
    job_uid: j.job_uid,
    job_type: j.job_type,
    status: j.status,
    discovered_count: j.discovered_count,
    imported_count: j.imported_count,
    rejected_count: j.rejected_count,
    missing_gap: j.missing_gap,
    finished_at: j.finished_at || j.started_at,
  }));

  const deduplication = (
    motorExchangeDb.prepare(`SELECT * FROM mx_deduplication ORDER BY detected_at DESC LIMIT 40`).all() as Array<Record<string, unknown>>
  ).map((d) => ({
    dedup_uid: d.dedup_uid,
    canonical_listing_uid: `mx_${d.canonical_listing_id}`,
    source_url: d.source_url,
    reason: d.reason,
    detected_at: d.detected_at,
  }));

  const auditLogs = (
    motorExchangeDb.prepare(`SELECT * FROM mx_audit_logs ORDER BY id DESC LIMIT 30`).all() as Array<Record<string, unknown>>
  ).map((a) => ({
    log_uid: a.log_uid,
    action: a.action,
    summary: a.summary,
    severity: a.severity,
    created_at: a.created_at,
  }));

  return {
    motorcycle_listings: listings,
    motorcycle_sources: sources,
    motorcycle_sellers: sellers,
    motorcycle_verifications: verifications,
    motorcycle_price_history: priceHistory,
    motorcycle_import_jobs: importJobs,
    motorcycle_deduplication: deduplication,
    motorcycle_audit_logs: auditLogs,
  };
}

export function startMotorExchangeScheduler(): void {
  ensureMotorDiscoverySchema();
  if (timersStarted) return;
  timersStarted = true;

  recoverInterruptedJobs();

  // Initial startup intelligence + discovery + matcher + stock run (non-blocking)
  setTimeout(() => {
    recomputeAllPriceIntelligence();
    if (isWorkerEnabled('price_comparator')) {
      recordWorkerRun('price_comparator', 'ok', 'Startup market price index recalculated.');
    }
    if (isWorkerEnabled('part_compatibility') || isWorkerEnabled('buyer_matcher')) {
      runPartCompatibilityAndBuyerMatcher();
    }
    if (isWorkerEnabled('stock_monitor')) {
      runStockAndLowStockMonitor();
    }
    if (isWorkerEnabled('supplier_discovery')) {
      runMotorDiscoveryCycle('startup_initial_discovery').catch((err) => {
        logAudit('STARTUP_SCAN_ERR', err instanceof Error ? err.message : 'Startup scan error', 'error');
      });
    } else {
      recordWorkerRun('supplier_discovery', 'skipped_paused', 'Paused by owner in Admin Control Center.');
    }
  }, 1500).unref();

  // Every 15 minutes: source discovery + missing-part compatibility matcher
  setInterval(() => {
    if (isWorkerEnabled('supplier_discovery')) {
      runMotorDiscoveryCycle('scheduled_15m').catch(() => {});
    }
    if (isWorkerEnabled('part_compatibility') || isWorkerEnabled('buyer_matcher')) {
      runPartCompatibilityAndBuyerMatcher();
    }
  }, 15 * 60 * 1000).unref();

  // Every 30 minutes: deduplicate newly discovered listings
  setInterval(() => {
    if (isWorkerEnabled('duplicate_detector')) {
      const d = runDeduplicationPass();
      recordWorkerRun('duplicate_detector', 'ok', `Sweep complete: ${d.duplicatesFound} duplicate(s) archived.`);
    }
  }, 30 * 60 * 1000).unref();

  // Every 1 hour: revalidate high-priority availability & stock limits
  setInterval(() => {
    if (isWorkerEnabled('stock_monitor')) {
      runStockAndLowStockMonitor();
      runAvailabilityRevalidation().catch(() => {});
    }
  }, 60 * 60 * 1000).unref();

  // Every 6 hours: recompute price comparisons & resale projections
  setInterval(() => {
    if (isWorkerEnabled('price_comparator')) {
      recomputeAllPriceIntelligence();
      recordWorkerRun('price_comparator', 'ok', 'Periodic price spread and markup recomputation completed.');
    }
  }, 6 * 60 * 60 * 1000).unref();

  // Every 24 hours: log daily inventory report
  setInterval(() => {
    const rpt = buildDailyInventoryReport();
    logAudit(
      'DAILY_INVENTORY_REPORT',
      `Daily snapshot: ${rpt.activeQualified}/${rpt.targetInventory} active qualified (${rpt.missingFromTarget} missing), avg ask ETB ${rpt.metrics.avgAskingPriceEtb.toLocaleString()}.`,
      'info',
    );
  }, 24 * 60 * 60 * 1000).unref();

  // Every 7 days: expire & archive stale listings
  setInterval(() => {
    expireStaleMotorListings();
  }, SEVEN_DAYS_MS).unref();
}

export function registerMotorDiscoveryRoutes(
  app: Express,
  deps: {
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  },
): void {
  ensureMotorDiscoverySchema();
  const adminOnly = deps.requireRole(['admin']);

  // Admin: Trigger live discovery run toward 100 target
  app.post('/api/admin/motor-exchange/discover', adminOnly, async (_req: AuthedReq, res: Response) => {
    try {
      const result = await runMotorDiscoveryCycle('admin_manual_trigger');
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Discovery run failed' });
    }
  });

  // Admin: Trigger availability revalidation
  app.post('/api/admin/motor-exchange/revalidate', adminOnly, async (_req: AuthedReq, res: Response) => {
    const result = await runAvailabilityRevalidation();
    res.json(result);
  });

  // Admin: Trigger stale expiry (>7 days)
  app.post('/api/admin/motor-exchange/expire-stale', adminOnly, (_req: AuthedReq, res: Response) => {
    const result = expireStaleMotorListings();
    recomputeAllPriceIntelligence();
    res.json(result);
  });

  // Admin: Full daily inventory report, source registry, review queue & target gap
  app.get('/api/admin/motor-exchange/report', adminOnly, (_req: AuthedReq, res: Response) => {
    const report = buildDailyInventoryReport();
    const reviewQueue = motorExchangeDb
      .prepare(
        `SELECT l.*, c.name_en as category_name
         FROM mx_listings l
         LEFT JOIN mx_categories c ON c.slug = l.category_slug
         WHERE l.publication_status IN ('review_queue', 'external_opportunity')
         ORDER BY l.opportunity_score DESC, l.id DESC
         LIMIT 100`,
      )
      .all();
    res.json({ report, reviewQueue });
  });

  // Admin: Verify levels 1..5, approve publication, request permission, or reject
  app.post('/api/admin/motor-exchange/listings/:id/review', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid listing ID' });
      return;
    }
    const existing = motorExchangeDb.prepare(`SELECT * FROM mx_listings WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const action = String(body.action || 'verify');
    const nowIso = new Date().toISOString();

    if (action === 'approve_publish') {
      motorExchangeDb
        .prepare(
          `UPDATE mx_listings
           SET publication_status = 'published', authorization_status = 'authorized',
               is_external_attributed = 0, verified = 1,
               verification_level = MAX(verification_level, 2),
               verification_notes = 'Seller permission & publication rights verified by Admin.',
               updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(id);
      logAudit('APPROVE_PUBLISH', `Published listing #${id} (${existing.title}) after authorization check.`, 'info', 'listing', String(id));
    } else if (action === 'request_permission') {
      motorExchangeDb
        .prepare(
          `UPDATE mx_listings
           SET authorization_status = 'pending_permission',
               verification_notes = 'Seller permission request queued for outreach.',
               updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(id);
      logAudit('REQUEST_PERMISSION', `Marked listing #${id} (${existing.title}) as pending seller authorization.`, 'info', 'listing', String(id));
    } else if (action === 'reject') {
      motorExchangeDb
        .prepare(
          `UPDATE mx_listings SET publication_status = 'rejected', status = 'archived', updated_at = datetime('now') WHERE id = ?`,
        )
        .run(id);
      logAudit('REJECT_LISTING', `Rejected listing #${id} (${existing.title}).`, 'warn', 'listing', String(id));
    } else if (action === 'set_verification_level') {
      const level = Math.min(5, Math.max(1, Math.round(Number(body.level || 1))));
      const regStatus = body.registration_status ? String(body.registration_status).slice(0, 80) : String(existing.registration_status);
      motorExchangeDb
        .prepare(
          `UPDATE mx_listings
           SET verification_level = ?, verified = ?, registration_status = ?,
               seller_confirmed_at = CASE WHEN ? >= 3 THEN ? ELSE seller_confirmed_at END,
               updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(level, level >= 2 ? 1 : 0, regStatus, level, nowIso, id);

      motorExchangeDb
        .prepare(
          `INSERT INTO mx_verifications (ver_uid, listing_id, verification_level, level1_source_verified, level2_identity_checked, level3_availability_confirmed, level4_docs_inspected, level5_physical_inspected, checked_at, notes)
           VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(ver_uid) DO UPDATE SET
             verification_level = excluded.verification_level,
             level2_identity_checked = excluded.level2_identity_checked,
             level3_availability_confirmed = excluded.level3_availability_confirmed,
             level4_docs_inspected = excluded.level4_docs_inspected,
             level5_physical_inspected = excluded.level5_physical_inspected,
             checked_at = excluded.checked_at,
             notes = excluded.notes`,
        )
        .run(`ver_${id}`, id, level, level >= 2 ? 1 : 0, level >= 3 ? 1 : 0, level >= 4 ? 1 : 0, level >= 5 ? 1 : 0, nowIso, `Admin set verification Level ${level}`);

      logAudit('SET_VERIFICATION', `Updated listing #${id} to verification Level ${level}.`, 'info', 'listing', String(id));
    }

    recomputeAllPriceIntelligence();
    syncMotorListingToProduct(id, req.user?.id ?? null);
    const updatedRow = motorExchangeDb.prepare(`SELECT * FROM mx_listings WHERE id = ?`).get(id);
    res.json({ listing: updatedRow });
  });

  // Admin: Persistent AI Worker Status, Toggle Enable/Pause, and Trigger Run (with Owner Financial Guardrail)
  app.get('/api/admin/motor-exchange/workers', adminOnly, (_req: AuthedReq, res: Response) => {
    const workers = motorExchangeDb.prepare(`SELECT * FROM mx_worker_state ORDER BY worker_key ASC`).all();
    res.json({
      workers,
      guardrail:
        'AI automation operates strictly within authorized operational scope: it cannot independently change ownership, spend funds, issue refunds, or approve payouts without explicit Admin authorization.',
    });
  });

  app.patch('/api/admin/motor-exchange/workers/:key', adminOnly, async (req: AuthedReq, res: Response) => {
    const key = String(req.params.key || '').trim();
    const existing = motorExchangeDb.prepare(`SELECT * FROM mx_worker_state WHERE worker_key = ?`).get(key) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Worker not found.' });
      return;
    }

    const body = (req.body || {}) as { enabled?: boolean; action?: string };
    if (body.action && ['transfer_ownership', 'issue_refund', 'spend_funds', 'release_payout'].includes(body.action)) {
      res.status(403).json({
        error: 'Safety guardrail: automated workers cannot change ownership, spend money, issue refunds, or commit financial payouts without owner authorization.',
      });
      return;
    }

    if (typeof body.enabled === 'boolean') {
      motorExchangeDb
        .prepare(`UPDATE mx_worker_state SET enabled = ?, updated_at = datetime('now') WHERE worker_key = ?`)
        .run(body.enabled ? 1 : 0, key);
      logAudit('WORKER_TOGGLE', `Worker ${key} set to ${body.enabled ? 'enabled' : 'paused'} by Admin.`, 'info', 'worker', key);
    }

    let runResult: unknown = null;
    if (body.action === 'run_now') {
      if (key === 'supplier_discovery') {
        runResult = await runMotorDiscoveryCycle('admin_worker_run');
      } else if (key === 'price_comparator') {
        runResult = recomputeAllPriceIntelligence();
        recordWorkerRun('price_comparator', 'ok', 'Manual Admin run: recalculated ETB market spreads.');
      } else if (key === 'duplicate_detector') {
        runResult = runDeduplicationPass();
        recordWorkerRun('duplicate_detector', 'ok', `Manual Admin run completed.`);
      } else if (key === 'part_compatibility' || key === 'buyer_matcher') {
        runResult = runPartCompatibilityAndBuyerMatcher();
      } else if (key === 'stock_monitor') {
        runResult = runStockAndLowStockMonitor();
      } else if (key === 'task_recovery') {
        runResult = recoverInterruptedJobs();
      }
    }

    const updated = motorExchangeDb.prepare(`SELECT * FROM mx_worker_state WHERE worker_key = ?`).get(key);
    res.json({ worker: updated, runResult });
  });

  // Admin: JSON Backup Export of Motor & Spare Parts Catalog + Audit Logs
  app.get('/api/admin/motor-exchange/backup', adminOnly, (_req: AuthedReq, res: Response) => {
    const listings = motorExchangeDb.prepare(`SELECT * FROM mx_listings ORDER BY id DESC`).all();
    const sources = motorExchangeDb.prepare(`SELECT * FROM mx_sources`).all();
    const workers = motorExchangeDb.prepare(`SELECT * FROM mx_worker_state`).all();
    const auditLogs = motorExchangeDb.prepare(`SELECT * FROM mx_audit_logs ORDER BY id DESC LIMIT 200`).all();
    const missingPartRequests = marketplaceDb
      .prepare(`SELECT * FROM missing_part_requests ORDER BY id DESC LIMIT 200`)
      .all();
    const inventoryHistory = marketplaceDb
      .prepare(`SELECT * FROM inventory_history ORDER BY id DESC LIMIT 200`)
      .all();

    res.json({
      exportedAt: new Date().toISOString(),
      listings,
      sources,
      workers,
      auditLogs,
      missingPartRequests,
      inventoryHistory,
    });
  });

  // Admin: Authorized Partner Batch Import (with 7-day freshness & deduplication checks)
  app.post('/api/admin/motor-exchange/authorized-import', adminOnly, (req: AuthedReq, res: Response) => {
    const body = (req.body || {}) as { items?: Array<Record<string, unknown>>; source_key?: string };
    const items = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    const sourceKey = String(body.source_key || 'ethiopian_dealerships');
    const nowIso = new Date().toISOString();

    let imported = 0;
    let skipped = 0;
    const rejected: Array<{ title: string; reason: string }> = [];

    for (const raw of items) {
      const title = String(raw.title || '').trim();
      const brand = String(raw.brand || '').trim();
      const priceEtb = Number(raw.price_etb);
      const postedAt = String(raw.original_posted_at || nowIso);

      if (!title || !brand || !Number.isFinite(priceEtb) || priceEtb <= 0) {
        rejected.push({ title: title || 'Untitled', reason: 'Missing title, brand, or positive ETB price.' });
        continue;
      }
      if (!isWithinSevenDays(postedAt)) {
        rejected.push({ title, reason: 'Original posting date is older than 7 days or invalid.' });
        continue;
      }

      const categorySlug = String(raw.category_slug || 'commuter').toLowerCase();
      const model = String(raw.model || title).trim().slice(0, 80);
      const year = Math.min(2028, Math.max(1995, Math.round(Number(raw.year) || 2025)));
      const city = String(raw.city || 'Addis Ababa').trim();
      const url = String(raw.original_listing_url || '').trim();
      const dedupHash = computeDedupHash(brand, model, year, city, priceEtb, url);

      const exists = motorExchangeDb
        .prepare(`SELECT id FROM mx_listings WHERE dedup_hash = ? LIMIT 1`)
        .get(dedupHash);
      if (exists) {
        skipped += 1;
        continue;
      }

      const slug = `partner-${brand.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}-${crypto.randomBytes(2).toString('hex')}`;
      const studioImg = selectAuthorizedStudioImage(categorySlug, title);
      const expiresAt = new Date(Date.parse(postedAt) + SEVEN_DAYS_MS).toISOString();

      motorExchangeDb
        .prepare(
          `INSERT INTO mx_listings (
            slug, title, category_slug, condition, brand, model, year, engine_cc,
            powertrain, mileage_km, price_etb, currency, city, district,
            seller_type, seller_name, seller_phone, verified, status, image_url,
            description, source_key, source_name, original_listing_url,
            original_posted_at, last_updated_at, discovered_at, last_availability_check_at,
            expires_at, image_permission, publication_status, authorization_status,
            verification_level, reliability_score, registration_status, dedup_hash, is_external_attributed
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, 'dealer', ?, ?, 1, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'authorized_studio', 'published', 'authorized', 2, 92, ?, ?, 0)`,
        )
        .run(
          slug,
          title.slice(0, 140),
          categorySlug,
          ['new', 'used', 'refurbished', 'service'].includes(String(raw.condition)) ? String(raw.condition) : 'new',
          brand,
          model,
          year,
          Math.max(0, Math.round(Number(raw.engine_cc) || 150)),
          ['petrol', 'electric', 'hybrid'].includes(String(raw.powertrain)) ? String(raw.powertrain) : 'petrol',
          Math.max(0, Math.round(Number(raw.mileage_km) || 0)),
          priceEtb,
          city,
          String(raw.district || ''),
          String(raw.seller_name || 'Authorized Ethiopian Dealer'),
          String(raw.seller_phone || '+251 911 000 000'),
          studioImg,
          String(raw.description || `${title} — authorized dealer stock`).slice(0, 1200),
          sourceKey,
          String(raw.source_name || 'Authorized Ethiopian Dealership'),
          url,
          postedAt,
          nowIso,
          nowIso,
          nowIso,
          expiresAt,
          String(raw.registration_status || 'Cleared / Plate Ready'),
          dedupHash,
        );
      imported += 1;
    }

    recomputeAllPriceIntelligence();
    logAudit('PARTNER_IMPORT', `Authorized batch import: ${imported} imported, ${skipped} deduplicated, ${rejected.length} rejected.`, 'info');
    res.json({ imported, skipped, rejected });
  });

  // Admin: Firestore sync bundle for all 8 collections
  app.get('/api/admin/motor-exchange/firestore-sync-bundle', adminOnly, (_req: AuthedReq, res: Response) => {
    const bundle = buildFirestoreMotorSyncBundle();
    res.json({ bundle });
  });
}
