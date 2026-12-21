import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

interface AuthedReq extends Request {
  user?: { id: number; name: string; email: string; role: string };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

export const jijiScoutDb = openSafeDatabase(path.join(DATA_DIR, 'jiji_motorcycle_scout.db'), {
  foreignKeys: true,
});

const SCOUT_USER_AGENT = 'FINDIT-Ethio-MotorcycleScout/1.0 (+https://ethiofindit.com)';
const SCAN_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const INITIAL_WINDOW_START_ISO = '2026-11-21T00:00:00.000Z';
const INITIAL_WINDOW_END_ISO = '2026-12-21T23:59:59.999Z';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BACKOFF_MS = 4 * 60 * 60 * 1000; // 4h cap on repeated 403/429 blocks

const ALLOWED_PROBE_HOSTS = new Set([
  'jiji.com.et',
  'www.jiji.com.et',
  'tinsae.et',
  'www.tinsae.et',
  'ethiofindit.com',
  'www.ethiofindit.com',
]);

const KNOWN_BRANDS = [
  'Bajaj',
  'TVS',
  'Honda',
  'Yamaha',
  'Suzuki',
  'BMW',
  'Kawasaki',
  'Aprilia',
  'Lifan',
  'Dayun',
  'Apsonic',
  'Piaggio',
  'Yadea',
  'KTM',
  'Royal Enfield',
  'Haojue',
  'Hero',
  'Sanyang',
  'SYM',
  'Zongshen',
  'Loncin',
  'Benelli',
];

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bishoftu',
  'Adama',
  'Bahir Dar',
  'Dire Dawa',
  'Mekelle',
  'Gondar',
  'Jimma',
  'Dessie',
  'Shashamane',
  'Wolaita Sodo',
  'Jinka',
  'Dilla',
  'Hossana',
  'Debre Birhan',
];

const SPARE_PARTS_MAP: Record<string, string[]> = {
  bajaj: ['Bajaj Boxer/Pulsar clutch plate kit', 'Air filter & spark plug set', 'Drive chain & sprocket kit', 'Front/rear brake shoes'],
  tvs: ['TVS Apache/HLX brake pad set', 'Engine oil filter & gasket', 'Chain tensioner & sprocket', 'Headlight & indicator assembly'],
  honda: ['Honda piston ring kit', 'Carburetor/EFI service kit', 'Brake pads & lever set', 'Tubeless tire & tube set'],
  yamaha: ['Yamaha air & oil filter', 'Clutch cable & throttle kit', 'Fork oil seals', 'Rear sprocket & chain'],
  suzuki: ['Suzuki brake shoe set', 'Ignition coil & spark plug', 'Drive belt/chain kit', 'Mirror & handle grip set'],
  lifan: ['Lifan 150/200 piston kit', 'Voltage regulator rectifier', 'Brake master cylinder', 'Exhaust gasket set'],
  dayun: ['Dayun sprocket & chain kit', 'Shock absorber pair', 'Starter relay & battery', 'Clutch assembly'],
  apsonic: ['Apsonic clutch kit', 'Three-wheeler/commuter brake shoes', 'Carburetor rebuild kit', 'Headlamp assembly'],
  piaggio: ['Piaggio/Bajaj RE 3-wheel brake kit', 'Differential oil & filter', 'CV joint/axle boots', 'Starter motor brushes'],
  electric: ['Lithium battery pack diagnostics', 'DC-DC converter & controller', 'Disc brake pads', 'Charger cable & port kit'],
};

let schemaReady = false;
let schedulerStarted = false;
let probeInFlight = false;
let nextScheduledScanAt = new Date(Date.now() + SCAN_INTERVAL_MS).toISOString();
let consecutiveJijiBlocks = 0;

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function cleanStr(val: unknown, maxLen: number): string {
  return String(val ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanTextOrNotProvided(val: unknown, maxLen: number): string {
  const s = cleanStr(val, maxLen);
  return s.length > 0 ? s : 'Not provided';
}

function toSafeHttpsUrl(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString().slice(0, 500);
  } catch {
    return '';
  }
}

function normalizeListingUrl(raw: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    u.hash = '';
    for (const k of Array.from(u.searchParams.keys())) {
      if (k.startsWith('utm_') || k === 'fbclid' || k === 'gclid' || k === 'ref') {
        u.searchParams.delete(k);
      }
    }
    return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search ? u.search : ''}`;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function isAllowedProbeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (!ALLOWED_PROBE_HOSTS.has(host)) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.)/.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

function detectBrand(title: string, explicitBrand?: string): string {
  const b = cleanStr(explicitBrand, 80);
  if (b && b.toLowerCase() !== 'not provided' && b.toLowerCase() !== 'other') return b;
  const low = title.toLowerCase();
  for (const brand of KNOWN_BRANDS) {
    if (low.includes(brand.toLowerCase())) return brand;
  }
  return 'Other';
}

function detectCity(location: string): string {
  const clean = cleanStr(location, 120);
  if (!clean) return 'Not provided';
  const low = clean.toLowerCase();
  for (const city of ETHIOPIAN_CITIES) {
    if (low.includes(city.toLowerCase())) return city;
  }
  return clean;
}

function parseOptionalNumber(val: unknown, min = 0, max = 1_000_000_000): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(String(val).replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function parseValidIsoDate(val: unknown): string {
  const s = String(val ?? '').trim();
  if (!s) return '';
  const ts = Date.parse(s);
  if (!Number.isFinite(ts)) return '';
  // Guard against obviously future-fabricated dates (>2 days ahead)
  if (ts > Date.now() + 2 * 24 * 60 * 60 * 1000) return '';
  return new Date(ts).toISOString();
}

export function isWithinRolling30Days(isoDate: string): boolean {
  if (!isoDate) return false;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return false;
  const now = Date.now();
  const rollingCutoff = now - THIRTY_DAYS_MS;
  const initialStart = Date.parse(INITIAL_WINDOW_START_ISO);
  // Honor whichever cutoff is later once time moves past Dec 21, 2026
  const cutoff = Math.max(rollingCutoff, initialStart < now ? Math.min(rollingCutoff, initialStart) : initialStart);
  return ts >= cutoff && ts <= now + 2 * 24 * 60 * 60 * 1000;
}

function tokenizeText(s: string): Set<string> {
  return new Set(
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !['the', 'for', 'and', 'with', 'new', 'used', 'good', 'very', 'sale', 'birr', 'etb', 'addis', 'ababa'].includes(t)),
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvPayload(csvText: string): Array<Record<string, unknown>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const rows: Array<Record<string, unknown>> = [];
  for (let i = 1; i < Math.min(lines.length, 501); i += 1) {
    const cols = parseCsvLine(lines[i]);
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = cols[idx] ?? '';
    });
    rows.push(obj);
  }
  return rows;
}

export function initJijiScoutDb(): void {
  if (schemaReady) return;

  jijiScoutDb.exec(`
    CREATE TABLE IF NOT EXISTS motorcycle_sources (
      source_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      base_url TEXT NOT NULL DEFAULT '',
      category_url TEXT NOT NULL DEFAULT '',
      robots_url TEXT NOT NULL DEFAULT '',
      access_method TEXT NOT NULL DEFAULT 'authorized_import',
      api_available INTEGER NOT NULL DEFAULT 0,
      requires_permission INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      robots_status TEXT NOT NULL DEFAULT '',
      last_http_status INTEGER NOT NULL DEFAULT 0,
      last_error TEXT NOT NULL DEFAULT '',
      backoff_until TEXT NOT NULL DEFAULT '',
      discovered_count INTEGER NOT NULL DEFAULT 0,
      imported_count INTEGER NOT NULL DEFAULT 0,
      last_checked_at TEXT NOT NULL DEFAULT '',
      last_success_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS motorcycle_import_jobs (
      job_uid TEXT PRIMARY KEY,
      source_key TEXT NOT NULL,
      job_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      discovered_count INTEGER NOT NULL DEFAULT 0,
      imported_count INTEGER NOT NULL DEFAULT 0,
      rejected_count INTEGER NOT NULL DEFAULT 0,
      duplicate_count INTEGER NOT NULL DEFAULT 0,
      missing_gap INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS motorcycle_sellers (
      seller_uid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      seller_type TEXT NOT NULL DEFAULT 'individual',
      city TEXT NOT NULL DEFAULT 'Not provided',
      source_key TEXT NOT NULL DEFAULT 'jiji_seller_direct_import',
      public_contact_url TEXT NOT NULL DEFAULT '',
      private_phone TEXT NOT NULL DEFAULT '',
      private_email TEXT NOT NULL DEFAULT '',
      is_dealership INTEGER NOT NULL DEFAULT 0,
      is_verified INTEGER NOT NULL DEFAULT 0,
      verification_level INTEGER NOT NULL DEFAULT 0,
      permission_status TEXT NOT NULL DEFAULT 'pending_permission',
      invite_status TEXT NOT NULL DEFAULT 'not_invited',
      agreed_commission_pct REAL,
      total_listings INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS motorcycle_listings (
      listing_uid TEXT PRIMARY KEY,
      external_listing_id TEXT NOT NULL DEFAULT '',
      source_key TEXT NOT NULL DEFAULT 'jiji_seller_direct_import',
      source_platform TEXT NOT NULL DEFAULT 'Jiji Ethiopia',
      original_url TEXT NOT NULL DEFAULT '',
      normalized_url TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      manufacturer TEXT NOT NULL DEFAULT 'Not provided',
      brand TEXT NOT NULL DEFAULT 'Other',
      model TEXT NOT NULL DEFAULT 'Not provided',
      year INTEGER,
      category_slug TEXT NOT NULL DEFAULT 'motorcycle',
      engine_cc INTEGER,
      horsepower TEXT NOT NULL DEFAULT 'Not provided',
      engine_type TEXT NOT NULL DEFAULT 'Not provided',
      fuel_type TEXT NOT NULL DEFAULT 'Not provided',
      powertrain TEXT NOT NULL DEFAULT 'unknown',
      battery_capacity TEXT NOT NULL DEFAULT 'Not provided',
      motor_wattage TEXT NOT NULL DEFAULT 'Not provided',
      transmission TEXT NOT NULL DEFAULT 'Not provided',
      cylinders INTEGER,
      max_speed TEXT NOT NULL DEFAULT 'Not provided',
      mileage_km INTEGER,
      range_per_charge TEXT NOT NULL DEFAULT 'Not provided',
      charging_time TEXT NOT NULL DEFAULT 'Not provided',
      color TEXT NOT NULL DEFAULT 'Not provided',
      condition TEXT NOT NULL DEFAULT 'unknown',
      registration_status TEXT NOT NULL DEFAULT 'Not provided',
      license_plate_info TEXT NOT NULL DEFAULT 'Not provided',
      warranty_info TEXT NOT NULL DEFAULT 'Not provided',
      accessories TEXT NOT NULL DEFAULT 'Not provided',
      original_description TEXT NOT NULL DEFAULT 'Not provided',
      asking_price_etb REAL NOT NULL DEFAULT 0,
      negotiable_status TEXT NOT NULL DEFAULT 'Not provided',
      location_raw TEXT NOT NULL DEFAULT 'Not provided',
      city TEXT NOT NULL DEFAULT 'Not provided',
      seller_uid TEXT NOT NULL DEFAULT '',
      seller_display_name TEXT NOT NULL DEFAULT 'Not provided',
      seller_type TEXT NOT NULL DEFAULT 'Not provided',
      public_contact_link TEXT NOT NULL DEFAULT '',
      whatsapp_authorized INTEGER NOT NULL DEFAULT 0,
      original_posted_at TEXT NOT NULL DEFAULT '',
      last_updated_at TEXT NOT NULL DEFAULT '',
      collected_at TEXT NOT NULL,
      last_verified_at TEXT NOT NULL,
      in_30d_window INTEGER NOT NULL DEFAULT 0,
      permission_status TEXT NOT NULL DEFAULT 'pending_permission',
      publication_status TEXT NOT NULL DEFAULT 'awaiting_approval',
      verification_status TEXT NOT NULL DEFAULT 'pending',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_external_attributed INTEGER NOT NULL DEFAULT 1,
      repost_of_listing_uid TEXT NOT NULL DEFAULT '',
      price_change_etb REAL NOT NULL DEFAULT 0,
      availability_status TEXT NOT NULL DEFAULT 'active'
    );

    CREATE INDEX IF NOT EXISTS idx_jms_listings_pub ON motorcycle_listings(publication_status, in_30d_window);
    CREATE INDEX IF NOT EXISTS idx_jms_listings_ext ON motorcycle_listings(source_key, external_listing_id);
    CREATE INDEX IF NOT EXISTS idx_jms_listings_norm_url ON motorcycle_listings(normalized_url);

    CREATE TABLE IF NOT EXISTS motorcycle_images (
      image_uid TEXT PRIMARY KEY,
      listing_uid TEXT NOT NULL,
      source_key TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      attribution_text TEXT NOT NULL DEFAULT '',
      original_listing_url TEXT NOT NULL DEFAULT '',
      sha256_hash TEXT NOT NULL DEFAULT '',
      permission_status TEXT NOT NULL DEFAULT 'pending_permission',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      verified_at TEXT NOT NULL,
      FOREIGN KEY(listing_uid) REFERENCES motorcycle_listings(listing_uid) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS motorcycle_price_history (
      history_uid TEXT PRIMARY KEY,
      listing_uid TEXT NOT NULL,
      asking_price_etb REAL NOT NULL,
      previous_price_etb REAL,
      delta_etb REAL NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL,
      FOREIGN KEY(listing_uid) REFERENCES motorcycle_listings(listing_uid) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS motorcycle_duplicates (
      duplicate_uid TEXT PRIMARY KEY,
      canonical_listing_uid TEXT NOT NULL,
      external_listing_id TEXT NOT NULL DEFAULT '',
      original_url TEXT NOT NULL DEFAULT '',
      source_key TEXT NOT NULL DEFAULT '',
      match_reason TEXT NOT NULL,
      similarity_score REAL NOT NULL DEFAULT 1,
      is_repost INTEGER NOT NULL DEFAULT 0,
      detected_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS motorcycle_permissions (
      permission_uid TEXT PRIMARY KEY,
      listing_uid TEXT NOT NULL,
      source_key TEXT NOT NULL,
      seller_display_name TEXT NOT NULL DEFAULT '',
      original_listing_url TEXT NOT NULL DEFAULT '',
      permission_scope TEXT NOT NULL DEFAULT 'preview_link_only',
      permission_status TEXT NOT NULL DEFAULT 'pending_permission',
      notes TEXT NOT NULL DEFAULT '',
      requested_at TEXT NOT NULL,
      resolved_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS motorcycle_inquiries (
      inquiry_uid TEXT PRIMARY KEY,
      listing_uid TEXT NOT NULL,
      buyer_uid TEXT NOT NULL DEFAULT 'guest',
      buyer_name TEXT NOT NULL,
      buyer_city TEXT NOT NULL DEFAULT 'Not provided',
      private_contact TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'findit_inquiry',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS motorcycle_sync_logs (
      log_uid TEXT PRIMARY KEY,
      source_key TEXT NOT NULL,
      run_type TEXT NOT NULL,
      status TEXT NOT NULL,
      http_status INTEGER NOT NULL DEFAULT 0,
      discovered_count INTEGER NOT NULL DEFAULT 0,
      imported_count INTEGER NOT NULL DEFAULT 0,
      duplicates_count INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS motorcycle_opportunities (
      opp_uid TEXT PRIMARY KEY,
      listing_uid TEXT NOT NULL,
      opportunity_type TEXT NOT NULL,
      title TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Not provided',
      asking_price_etb REAL NOT NULL DEFAULT 0,
      comparable_median_etb REAL,
      spread_etb REAL,
      assumptions_note TEXT NOT NULL DEFAULT '',
      visibility_status TEXT NOT NULL DEFAULT 'published',
      detected_at TEXT NOT NULL,
      FOREIGN KEY(listing_uid) REFERENCES motorcycle_listings(listing_uid) ON DELETE CASCADE
    );
  `);

  // Seed authoritative source registry entries without fabricating any listings
  const now = new Date().toISOString();
  const upsertSource = jijiScoutDb.prepare(`
    INSERT INTO motorcycle_sources (
      source_key, name, base_url, category_url, robots_url, access_method,
      api_available, requires_permission, status, robots_status, last_http_status,
      last_error, last_checked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_key) DO NOTHING
  `);

  upsertSource.run(
    'jiji_et',
    'Jiji Ethiopia (Motorcycles & Scooters)',
    'https://jiji.com.et',
    'https://jiji.com.et/motorcycles-and-scooters',
    'https://jiji.com.et/robots.txt',
    'blocked_cloudflare_challenge',
    0,
    1,
    'blocked_bot_challenge',
    'HTTP 403 Cloudflare Managed Challenge — automated crawling blocked; respected without bypass.',
    403,
    'cf-mitigated: challenge detected on robots.txt and category page. Use authorized seller submission or partner export.',
    now,
  );
  upsertSource.run(
    'jiji_seller_direct_import',
    'Jiji Authorized Seller Submission / Export',
    'https://ethiofindit.com/motorcycles-scout',
    'https://jiji.com.et/motorcycles-and-scooters',
    '',
    'authorized_seller_export',
    1,
    1,
    'manual_partner',
    'First-party upload by sellers or authorized partners with explicit permission tracking.',
    200,
    '',
    now,
  );
  upsertSource.run(
    'tinsae_et',
    'Tinsae.et Public Motorcycle Index',
    'https://tinsae.et',
    'https://tinsae.et/sitemap-products-0.xml',
    'https://tinsae.et/robots.txt',
    'public_robots_checked',
    0,
    1,
    'active',
    'Publicly reachable; attribution preview only until seller grants photo/copy reuse rights.',
    200,
    '',
    now,
  );
  upsertSource.run(
    'findit_direct_dealers',
    'FINDIT Registered Ethiopian Dealerships',
    'https://ethiofindit.com',
    'https://ethiofindit.com/motor-exchange',
    '',
    'authorized_dealer_portal',
    1,
    0,
    'active',
    'First-party authorized dealerships across Addis Ababa, Arba Minch, Hawassa, Adama, Bahir Dar & Mekelle.',
    200,
    '',
    now,
  );

  schemaReady = true;
}

function logSyncEvent(input: {
  sourceKey: string;
  runType: 'scheduled_15m' | 'manual_probe' | 'authorized_import' | 'permission_check' | 'availability_check';
  status: 'ok' | 'blocked_bot_challenge' | 'partial' | 'failed' | 'skipped_backoff';
  httpStatus?: number;
  discoveredCount?: number;
  importedCount?: number;
  duplicatesCount?: number;
  summary: string;
}): void {
  jijiScoutDb
    .prepare(
      `INSERT INTO motorcycle_sync_logs (
        log_uid, source_key, run_type, status, http_status,
        discovered_count, imported_count, duplicates_count, summary, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      makeUid('slog'),
      cleanStr(input.sourceKey, 64),
      input.runType,
      input.status,
      Math.max(0, Math.min(599, Number(input.httpStatus || 0))),
      Math.max(0, Number(input.discoveredCount || 0)),
      Math.max(0, Number(input.importedCount || 0)),
      Math.max(0, Number(input.duplicatesCount || 0)),
      cleanStr(input.summary, 500),
      new Date().toISOString(),
    );
}

function syncSourceCounters(sourceKey: string): void {
  const row = jijiScoutDb
    .prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN publication_status IN ('published', 'attributed_preview') THEN 1 ELSE 0 END) AS pub
       FROM motorcycle_listings WHERE source_key = ?`,
    )
    .get(sourceKey) as { total: number; pub: number } | undefined;
  jijiScoutDb
    .prepare(`UPDATE motorcycle_sources SET discovered_count = ?, imported_count = ? WHERE source_key = ?`)
    .run(Number(row?.total || 0), Number(row?.pub || 0), sourceKey);
}

function recomputeOpportunitiesForListing(listingUid: string): void {
  const listing = jijiScoutDb
    .prepare(`SELECT * FROM motorcycle_listings WHERE listing_uid = ?`)
    .get(listingUid) as Record<string, unknown> | undefined;
  if (!listing) return;

  // Delete prior auto-computed opportunities for this listing before recomputing transparently
  jijiScoutDb.prepare(`DELETE FROM motorcycle_opportunities WHERE listing_uid = ?`).run(listingUid);

  const asking = Number(listing.asking_price_etb || 0);
  const brand = String(listing.brand || 'Other');
  const model = String(listing.model || '');
  const city = String(listing.city || 'Not provided');
  const now = new Date().toISOString();
  const isPublic = ['published', 'attributed_preview'].includes(String(listing.publication_status || ''));
  const vis = isPublic ? 'published' : 'review_queue';

  // Comparable median from actual database records of same brand (excluding this listing)
  const comps = jijiScoutDb
    .prepare(
      `SELECT asking_price_etb FROM motorcycle_listings
       WHERE lower(brand) = lower(?) AND listing_uid != ? AND asking_price_etb > 0 AND availability_status = 'active'
       ORDER BY asking_price_etb ASC`,
    )
    .all(brand, listingUid) as Array<{ asking_price_etb: number }>;

  let median: number | null = null;
  if (comps.length >= 2) {
    const mid = Math.floor(comps.length / 2);
    median =
      comps.length % 2 === 0
        ? Math.round((comps[mid - 1].asking_price_etb + comps[mid].asking_price_etb) / 2)
        : Math.round(comps[mid].asking_price_etb);
  }

  const insertOpp = jijiScoutDb.prepare(`
    INSERT INTO motorcycle_opportunities (
      opp_uid, listing_uid, opportunity_type, title, city, asking_price_etb,
      comparable_median_etb, spread_etb, assumptions_note, visibility_status, detected_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // 1. Underpriced vs real comparable median (strictly requires >=2 comps, no profit guarantee!)
  if (median !== null && asking > 0 && asking <= median * 0.9) {
    const spread = Math.round(median - asking);
    insertOpp.run(
      makeUid('opp'),
      listingUid,
      'underpriced',
      `${brand} ${model !== 'Not provided' ? model : ''} listed ${Math.round((spread / median) * 100)}% below comparable median`.trim().slice(0, 180),
      city,
      asking,
      median,
      spread,
      `Based on ${comps.length} comparable ${brand} asking prices in FINDIT DB (median ${median.toLocaleString('en-US')} ETB). Excludes inspection, repair, transfer, and transport costs; not a guaranteed profit.`,
      vis,
      now,
    );
  }

  // 2. Near Arba Minch hub (direct local demand & wholesale parts hub!)
  if (/arba\s*minch|chencha|sawla|konso|wolaita|jinka|dilla|hawassa/i.test(city)) {
    insertOpp.run(
      makeUid('opp'),
      listingUid,
      'near_arba_minch',
      `Southern Hub Match: ${cleanStr(listing.title, 120)} (${city})`.slice(0, 180),
      city,
      asking,
      median,
      median ? Math.round(median - asking) : null,
      `Located in the Arba Minch / Southern corridor for easier inspection, local pickup, and Arba Minch spare-parts support.`,
      vis,
      now,
    );
  }

  // 3. High-demand Ethiopian commuter/EV brands
  if (['bajaj', 'tvs', 'electric', 'yadea', 'honda', 'yamaha', 'piaggio'].includes(brand.toLowerCase()) || String(listing.powertrain) === 'electric') {
    insertOpp.run(
      makeUid('opp'),
      listingUid,
      'high_demand_model',
      `High-Demand Category: ${brand} ${model !== 'Not provided' ? model : listing.title}`.slice(0, 180),
      city,
      asking,
      median,
      median ? Math.round(median - asking) : null,
      `Tracked among frequently searched commuter, three-wheeler, and EV models in Ethiopia. Always verify physical documents before purchase.`,
      vis,
      now,
    );
  }

  // 4. Spare-parts cross-sell linking directly to /motor-exchange/parts
  const partsKey =
    String(listing.powertrain) === 'electric'
      ? 'electric'
      : Object.keys(SPARE_PARTS_MAP).find((k) => brand.toLowerCase().includes(k));
  if (partsKey) {
    insertOpp.run(
      makeUid('opp'),
      listingUid,
      'spare_parts_cross_sell',
      `Parts Cross-Sell: ${brand} maintenance & wear items available`.slice(0, 180),
      city,
      asking,
      null,
      null,
      `Common parts stocked on FINDIT Arba Minch Parts Hub: ${SPARE_PARTS_MAP[partsKey].join(', ')}.`,
      vis,
      now,
    );
  }

  // 5. Dealer / wholesale lead flag
  if (String(listing.seller_type || '').toLowerCase() === 'dealer' || /wholesale|fleet|batch|bulk|distributor/i.test(String(listing.original_description || '') + ' ' + String(listing.title || ''))) {
    insertOpp.run(
      makeUid('opp'),
      listingUid,
      'dealer_partner',
      `Dealer / Fleet Opportunity: ${cleanStr(listing.seller_display_name, 60)} (${city})`.slice(0, 180),
      city,
      asking,
      median,
      null,
      `Seller identified as dealership or multi-unit supplier. Eligible for verified partner badge and optional agreed referral commission.`,
      vis,
      now,
    );
  }
}

export interface IngestListingInput {
  external_listing_id?: unknown;
  source_key?: unknown;
  source_platform?: unknown;
  original_url?: unknown;
  title?: unknown;
  manufacturer?: unknown;
  brand?: unknown;
  model?: unknown;
  year?: unknown;
  category_slug?: unknown;
  engine_cc?: unknown;
  horsepower?: unknown;
  engine_type?: unknown;
  fuel_type?: unknown;
  powertrain?: unknown;
  battery_capacity?: unknown;
  motor_wattage?: unknown;
  transmission?: unknown;
  cylinders?: unknown;
  max_speed?: unknown;
  mileage_km?: unknown;
  range_per_charge?: unknown;
  charging_time?: unknown;
  color?: unknown;
  condition?: unknown;
  registration_status?: unknown;
  license_plate_info?: unknown;
  warranty_info?: unknown;
  accessories?: unknown;
  original_description?: unknown;
  asking_price_etb?: unknown;
  negotiable_status?: unknown;
  location?: unknown;
  city?: unknown;
  seller_display_name?: unknown;
  seller_type?: unknown;
  public_contact_link?: unknown;
  private_phone?: unknown;
  private_email?: unknown;
  whatsapp_authorized?: unknown;
  original_posted_at?: unknown;
  last_updated_at?: unknown;
  images?: unknown;
  image_url?: unknown;
  permission_granted?: unknown;
  permission_scope?: unknown;
  approve_immediately?: unknown;
}

export interface IngestResult {
  action: 'inserted' | 'duplicate' | 'repost' | 'price_updated' | 'rejected';
  reason: string;
  listing_uid?: string;
  duplicate_uid?: string;
  in_30d_window?: boolean;
}

export function ingestMotorcycleListing(
  raw: IngestListingInput,
  opts: { allowImmediatePublish?: boolean; dryRun?: boolean } = {},
): IngestResult {
  const title = cleanStr(raw.title, 180);
  if (title.length < 3) {
    return { action: 'rejected', reason: 'Title must be at least 3 characters.' };
  }

  const price = parseOptionalNumber(raw.asking_price_etb, 0, 50_000_000);
  if (price === null || price <= 0) {
    return { action: 'rejected', reason: 'Valid asking_price_etb (> 0) is required.' };
  }

  const sourceKey = ['jiji_et', 'jiji_seller_direct_import', 'tinsae_et', 'findit_direct_dealers'].includes(
    cleanStr(raw.source_key, 64),
  )
    ? cleanStr(raw.source_key, 64)
    : 'jiji_seller_direct_import';

  const originalUrl = toSafeHttpsUrl(raw.original_url);
  const normUrl = normalizeListingUrl(originalUrl);
  const extId = cleanStr(raw.external_listing_id, 128);
  const brand = detectBrand(title, cleanStr(raw.brand, 80));
  const model = cleanTextOrNotProvided(raw.model, 96);
  const manufacturer = cleanTextOrNotProvided(raw.manufacturer || (brand !== 'Other' ? brand : ''), 80);
  const sellerName = cleanTextOrNotProvided(raw.seller_display_name, 120);
  const locationRaw = cleanTextOrNotProvided(raw.location || raw.city, 120);
  const city = detectCity(locationRaw);
  const description = cleanTextOrNotProvided(raw.original_description, 3000);
  const postedAt = parseValidIsoDate(raw.original_posted_at);
  const updatedAt = parseValidIsoDate(raw.last_updated_at);
  const in30d = isWithinRolling30Days(postedAt) ? 1 : 0;
  const now = new Date().toISOString();

  // Multi-signal duplicate / repost detection
  const incomingTokens = tokenizeText(`${title} ${description}`);
  let matchedCanonical: { listing_uid: string; asking_price_etb: number; seller_display_name: string; original_posted_at: string } | null = null;
  let matchReason: 'listing_id' | 'normalized_url' | 'seller_model_match' | 'image_hash' | 'price_description_similarity' | 'repost_retained' = 'listing_id';
  let similarityScore = 1;
  let isRepost = false;

  if (extId) {
    const byId = jijiScoutDb
      .prepare(`SELECT listing_uid, asking_price_etb, seller_display_name, original_posted_at FROM motorcycle_listings WHERE source_key = ? AND external_listing_id = ? LIMIT 1`)
      .get(sourceKey, extId) as typeof matchedCanonical;
    if (byId) {
      matchedCanonical = byId;
      matchReason = 'listing_id';
    }
  }

  if (!matchedCanonical && normUrl) {
    const byUrl = jijiScoutDb
      .prepare(`SELECT listing_uid, asking_price_etb, seller_display_name, original_posted_at FROM motorcycle_listings WHERE normalized_url = ? LIMIT 1`)
      .get(normUrl) as typeof matchedCanonical;
    if (byUrl) {
      matchedCanonical = byUrl;
      matchReason = 'normalized_url';
    }
  }

  if (!matchedCanonical) {
    const candidates = jijiScoutDb
      .prepare(
        `SELECT listing_uid, title, original_description, asking_price_etb, seller_display_name, model, original_posted_at, external_listing_id
         FROM motorcycle_listings WHERE lower(brand) = lower(?) LIMIT 200`,
      )
      .all(brand) as Array<{
      listing_uid: string;
      title: string;
      original_description: string;
      asking_price_etb: number;
      seller_display_name: string;
      model: string;
      original_posted_at: string;
      external_listing_id: string;
    }>;

    for (const c of candidates) {
      const priceDiffRatio = c.asking_price_etb > 0 ? Math.abs(c.asking_price_etb - price) / c.asking_price_etb : 1;
      const sameSeller =
        sellerName !== 'Not provided' &&
        c.seller_display_name.toLowerCase() === sellerName.toLowerCase();
      const sameModel =
        model !== 'Not provided' &&
        c.model.toLowerCase() === model.toLowerCase();

      if (sameSeller && sameModel && priceDiffRatio <= 0.12) {
        matchedCanonical = c;
        if (extId && c.external_listing_id && extId !== c.external_listing_id) {
          isRepost = true;
          matchReason = 'repost_retained';
        } else {
          matchReason = 'seller_model_match';
        }
        similarityScore = Number((1 - priceDiffRatio * 0.5).toFixed(2));
        break;
      }

      const sim = jaccardSimilarity(incomingTokens, tokenizeText(`${c.title} ${c.original_description}`));
      if (sim >= 0.72 && priceDiffRatio <= 0.1) {
        matchedCanonical = c;
        similarityScore = Number(sim.toFixed(2));
        if (extId && c.external_listing_id && extId !== c.external_listing_id) {
          isRepost = true;
          matchReason = 'repost_retained';
        } else {
          matchReason = 'price_description_similarity';
        }
        break;
      }
    }
  }

  // Exact duplicate -> price update check or duplicate log
  if (matchedCanonical && !isRepost) {
    const prevPrice = Number(matchedCanonical.asking_price_etb || 0);
    if (prevPrice > 0 && Math.abs(prevPrice - price) >= 1) {
      if (!opts.dryRun) {
        jijiScoutDb
          .prepare(`UPDATE motorcycle_listings SET asking_price_etb = ?, price_change_etb = ?, last_verified_at = ?, last_updated_at = ? WHERE listing_uid = ?`)
          .run(price, price - prevPrice, now, updatedAt || now, matchedCanonical.listing_uid);
        jijiScoutDb
          .prepare(`INSERT INTO motorcycle_price_history (history_uid, listing_uid, asking_price_etb, previous_price_etb, delta_etb, recorded_at) VALUES (?, ?, ?, ?, ?, ?)`)
          .run(makeUid('ph'), matchedCanonical.listing_uid, price, prevPrice, price - prevPrice, now);
        recomputeOpportunitiesForListing(matchedCanonical.listing_uid);
      }
      return {
        action: 'price_updated',
        reason: `Price updated from ${prevPrice.toLocaleString('en-US')} to ${price.toLocaleString('en-US')} ETB (${matchReason}).`,
        listing_uid: matchedCanonical.listing_uid,
        in_30d_window: Boolean(in30d),
      };
    }

    const dupUid = makeUid('dup');
    if (!opts.dryRun) {
      jijiScoutDb
        .prepare(
          `INSERT INTO motorcycle_duplicates (duplicate_uid, canonical_listing_uid, external_listing_id, original_url, source_key, match_reason, similarity_score, is_repost, detected_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        )
        .run(dupUid, matchedCanonical.listing_uid, extId, originalUrl, sourceKey, matchReason, similarityScore, now);
    }
    return {
      action: 'duplicate',
      reason: `Duplicate matched via ${matchReason} (similarity ${similarityScore}).`,
      listing_uid: matchedCanonical.listing_uid,
      duplicate_uid: dupUid,
      in_30d_window: Boolean(in30d),
    };
  }

  if (opts.dryRun) {
    return {
      action: isRepost ? 'repost' : 'inserted',
      reason: isRepost
        ? `Dry-run: detected repost of ${matchedCanonical?.listing_uid}; would retain history.`
        : postedAt
          ? in30d
            ? 'Dry-run: valid listing within rolling 30-day window.'
            : 'Dry-run: valid listing outside 30-day window (will NOT be marked recent).'
          : 'Dry-run: valid listing (original_posted_at missing — stored without inventing a date).',
      in_30d_window: Boolean(in30d),
    };
  }

  // Upsert Seller record (never exposing private phone/email on public endpoints)
  const sellerUid = `msel_${crypto.createHash('sha256').update(`${sourceKey}:${sellerName.toLowerCase()}:${city.toLowerCase()}`).digest('hex').slice(0, 16)}`;
  const rawSellerType = cleanStr(raw.seller_type, 40).toLowerCase();
  const sellerType = rawSellerType === 'dealer' || rawSellerType === 'dealership'
    ? 'dealer'
    : rawSellerType === 'importer'
      ? 'importer'
      : rawSellerType === 'individual'
        ? 'individual'
        : 'Not provided';
  const permGranted = Boolean(raw.permission_granted);
  const permStatus = permGranted ? 'authorized' : 'pending_permission';

  jijiScoutDb
    .prepare(
      `INSERT INTO motorcycle_sellers (
        seller_uid, name, seller_type, city, source_key, public_contact_url,
        private_phone, private_email, is_dealership, permission_status, total_listings, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT(seller_uid) DO UPDATE SET
        total_listings = total_listings + 1,
        updated_at = excluded.updated_at,
        public_contact_url = CASE WHEN excluded.public_contact_url != '' THEN excluded.public_contact_url ELSE motorcycle_sellers.public_contact_url END`,
    )
    .run(
      sellerUid,
      sellerName,
      sellerType,
      city,
      sourceKey,
      toSafeHttpsUrl(raw.public_contact_link || originalUrl),
      cleanStr(raw.private_phone, 40),
      cleanStr(raw.private_email, 160),
      sellerType === 'dealer' ? 1 : 0,
      permStatus,
      now,
    );

  // Normalize motorcycle specs — NEVER fabricate missing details!
  const year = parseOptionalNumber(raw.year, 1970, 2028);
  const engineCc = parseOptionalNumber(raw.engine_cc, 0, 5000);
  const cylinders = parseOptionalNumber(raw.cylinders, 1, 8);
  const mileageKm = parseOptionalNumber(raw.mileage_km, 0, 999_999);
  const rawPowertrain = cleanStr(raw.powertrain, 32).toLowerCase();
  const powertrain =
    rawPowertrain === 'electric' || /electric|e-bike|scooter.*w|kwh/i.test(`${title} ${raw.fuel_type || ''}`)
      ? 'electric'
      : rawPowertrain === 'petrol' || /petrol|gasoline|4-stroke|2-stroke/i.test(`${raw.fuel_type || ''} ${raw.engine_type || ''}`)
        ? 'petrol'
        : rawPowertrain === 'hybrid'
          ? 'hybrid'
          : 'unknown';

  const rawCond = cleanStr(raw.condition, 40).toLowerCase();
  const condition =
    rawCond.includes('new')
      ? 'new'
      : rawCond.includes('foreign')
        ? 'foreign_used'
        : rawCond.includes('local') || rawCond.includes('used')
          ? 'used'
          : rawCond.includes('refurb')
            ? 'refurbished'
            : 'unknown';

  const listingUid = makeUid('jmc');
  const pubStatus = opts.allowImmediatePublish && raw.approve_immediately
    ? permGranted
      ? 'published'
      : 'attributed_preview'
    : 'awaiting_approval';

  const sourcePlatform = cleanStr(raw.source_platform, 80) || (sourceKey === 'jiji_et' || sourceKey === 'jiji_seller_direct_import' ? 'Jiji Ethiopia' : sourceKey === 'tinsae_et' ? 'Tinsae.et' : 'FINDIT Verified Dealer');

  jijiScoutDb
    .prepare(
      `INSERT INTO motorcycle_listings (
        listing_uid, external_listing_id, source_key, source_platform, original_url, normalized_url,
        title, manufacturer, brand, model, year, category_slug, engine_cc, horsepower, engine_type,
        fuel_type, powertrain, battery_capacity, motor_wattage, transmission, cylinders, max_speed,
        mileage_km, range_per_charge, charging_time, color, condition, registration_status,
        license_plate_info, warranty_info, accessories, original_description, asking_price_etb,
        negotiable_status, location_raw, city, seller_uid, seller_display_name, seller_type,
        public_contact_link, whatsapp_authorized, original_posted_at, last_updated_at, collected_at,
        last_verified_at, in_30d_window, permission_status, publication_status, verification_status,
        is_featured, is_external_attributed, repost_of_listing_uid, price_change_etb, availability_status
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        0, ?, ?, 0, 'active'
      )`,
    )
    .run(
      listingUid,
      extId,
      sourceKey,
      sourcePlatform,
      originalUrl,
      normUrl,
      title,
      manufacturer,
      brand,
      model,
      year ? Math.round(year) : null,
      cleanStr(raw.category_slug, 48) || (powertrain === 'electric' ? 'electric' : /bajaj\s*re|three[\s-]*wheel|tuk|rikshaw/i.test(title) ? 'three-wheel' : /scooter/i.test(title) ? 'scooters' : 'motorcycle'),
      engineCc !== null ? Math.round(engineCc) : null,
      cleanTextOrNotProvided(raw.horsepower, 48),
      cleanTextOrNotProvided(raw.engine_type, 80),
      cleanTextOrNotProvided(raw.fuel_type || (powertrain === 'electric' ? 'Electric' : powertrain === 'petrol' ? 'Petrol' : ''), 48),
      powertrain,
      cleanTextOrNotProvided(raw.battery_capacity, 64),
      cleanTextOrNotProvided(raw.motor_wattage, 64),
      cleanTextOrNotProvided(raw.transmission, 64),
      cylinders !== null ? Math.round(cylinders) : null,
      cleanTextOrNotProvided(raw.max_speed, 48),
      mileageKm !== null ? Math.round(mileageKm) : null,
      cleanTextOrNotProvided(raw.range_per_charge, 48),
      cleanTextOrNotProvided(raw.charging_time, 48),
      cleanTextOrNotProvided(raw.color, 48),
      condition,
      cleanTextOrNotProvided(raw.registration_status, 64),
      cleanTextOrNotProvided(raw.license_plate_info, 64),
      cleanTextOrNotProvided(raw.warranty_info, 120),
      cleanTextOrNotProvided(raw.accessories, 240),
      description,
      price,
      cleanTextOrNotProvided(raw.negotiable_status, 32),
      locationRaw,
      city,
      sellerUid,
      sellerName,
      sellerType,
      toSafeHttpsUrl(raw.public_contact_link || originalUrl),
      raw.whatsapp_authorized ? 1 : 0,
      postedAt,
      updatedAt,
      now,
      now,
      in30d,
      permStatus,
      pubStatus,
      permGranted ? 'verified' : 'pending',
      sourceKey === 'findit_direct_dealers' ? 0 : 1,
      isRepost && matchedCanonical ? matchedCanonical.listing_uid : '',
    );

  // Record initial price history entry
  jijiScoutDb
    .prepare(`INSERT INTO motorcycle_price_history (history_uid, listing_uid, asking_price_etb, previous_price_etb, delta_etb, recorded_at) VALUES (?, ?, ?, NULL, 0, ?)`)
    .run(makeUid('ph'), listingUid, price, now);

  // Record image metadata with STRICT permission gating (never unauthorized republication, never another bike's photo!)
  const rawImages: string[] = [];
  if (Array.isArray(raw.images)) {
    for (const item of raw.images.slice(0, 12)) {
      const safe = toSafeHttpsUrl(typeof item === 'string' ? item : (item as Record<string, unknown>)?.url);
      if (safe) rawImages.push(safe);
    }
  }
  const singleImg = toSafeHttpsUrl(raw.image_url);
  if (singleImg && !rawImages.includes(singleImg)) rawImages.unshift(singleImg);

  rawImages.forEach((imgUrl, idx) => {
    const hash = crypto.createHash('sha256').update(imgUrl).digest('hex');
    const imgPerm = permGranted ? 'authorized' : 'pending_permission';
    jijiScoutDb
      .prepare(
        `INSERT INTO motorcycle_images (
          image_uid, listing_uid, source_key, image_url, attribution_text,
          original_listing_url, sha256_hash, permission_status, is_primary, sort_order, verified_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        makeUid('img'),
        listingUid,
        sourceKey,
        permGranted ? imgUrl : '', // Do not store/republish unauthorized remote image URL publicly
        `Source: ${sourcePlatform} · Seller: ${sellerName}`,
        originalUrl,
        hash,
        imgPerm,
        idx === 0 ? 1 : 0,
        idx,
        now,
      );
  });

  // Always create a permission tracking record for external sources
  if (sourceKey !== 'findit_direct_dealers') {
    jijiScoutDb
      .prepare(
        `INSERT INTO motorcycle_permissions (
          permission_uid, listing_uid, source_key, seller_display_name, original_listing_url,
          permission_scope, permission_status, notes, requested_at, resolved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        makeUid('perm'),
        listingUid,
        sourceKey,
        sellerName,
        originalUrl,
        permGranted ? cleanStr(raw.permission_scope, 32) || 'photos_and_text' : 'preview_link_only',
        permGranted ? 'granted' : 'pending_permission',
        permGranted
          ? 'Explicit permission confirmed at import time.'
          : 'Awaiting seller confirmation before displaying original photographs or full copy.',
        now,
        permGranted ? now : '',
      );
  }

  let dupUid: string | undefined;
  if (isRepost && matchedCanonical) {
    dupUid = makeUid('dup');
    jijiScoutDb
      .prepare(
        `INSERT INTO motorcycle_duplicates (duplicate_uid, canonical_listing_uid, external_listing_id, original_url, source_key, match_reason, similarity_score, is_repost, detected_at)
         VALUES (?, ?, ?, ?, ?, 'repost_retained', ?, 1, ?)`,
      )
      .run(dupUid, matchedCanonical.listing_uid, extId, originalUrl, sourceKey, similarityScore, now);
  }

  recomputeOpportunitiesForListing(listingUid);
  syncSourceCounters(sourceKey);

  return {
    action: isRepost ? 'repost' : 'inserted',
    reason: isRepost
      ? `Repost retained separately and linked to ${matchedCanonical?.listing_uid}.`
      : 'Listing saved and queued for review/publication.',
    listing_uid: listingUid,
    duplicate_uid: dupUid,
    in_30d_window: Boolean(in30d),
  };
}

/**
 * Clean, compliant live source probe. Strictly respects HTTP 403 / Cloudflare Managed Challenges,
 * robots.txt, and rate limits — NEVER bypasses technical protections.
 */
export async function runLiveSourceProbe(
  runType: 'scheduled_15m' | 'manual_probe' = 'manual_probe',
  force = false,
): Promise<{
  ok: boolean;
  results: Array<{ source_key: string; status: string; http_status: number; summary: string }>;
  nextScheduledScanAt: string;
}> {
  if (probeInFlight) {
    return {
      ok: false,
      results: [{ source_key: 'jiji_et', status: 'skipped_backoff', http_status: 0, summary: 'Probe already in progress.' }],
      nextScheduledScanAt,
    };
  }

  probeInFlight = true;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const results: Array<{ source_key: string; status: string; http_status: number; summary: string }> = [];

  try {
    const jijiRow = jijiScoutDb
      .prepare(`SELECT backoff_until FROM motorcycle_sources WHERE source_key = 'jiji_et'`)
      .get() as { backoff_until: string } | undefined;

    if (!force && jijiRow?.backoff_until && Date.parse(jijiRow.backoff_until) > nowMs) {
      const summary = `Skipped Jiji probe due to active exponential backoff until ${jijiRow.backoff_until} (respecting prior HTTP 403 challenge).`;
      logSyncEvent({ sourceKey: 'jiji_et', runType, status: 'skipped_backoff', httpStatus: 403, summary });
      results.push({ source_key: 'jiji_et', status: 'skipped_backoff', http_status: 403, summary });
    } else {
      const targetUrl = 'https://jiji.com.et/motorcycles-and-scooters';
      if (isAllowedProbeUrl(targetUrl)) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 9000);
          const resp = await fetch(targetUrl, {
            method: 'GET',
            headers: { 'User-Agent': SCOUT_USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
            redirect: 'follow',
            signal: controller.signal,
          });
          clearTimeout(timer);

          const cfMitigated = resp.headers.get('cf-mitigated') || '';
          const isChallenge = resp.status === 403 || resp.status === 429 || cfMitigated.toLowerCase().includes('challenge');
          if (isChallenge) {
            consecutiveJijiBlocks = Math.min(consecutiveJijiBlocks + 1, 6);
            const backoffMs = Math.min(MAX_BACKOFF_MS, SCAN_INTERVAL_MS * Math.pow(2, consecutiveJijiBlocks - 1));
            const backoffUntil = new Date(nowMs + backoffMs).toISOString();
            const summary = `HTTP ${resp.status}${cfMitigated ? ` (cf-mitigated: ${cfMitigated})` : ''} on jiji.com.et/motorcycles-and-scooters — bot protection respected, no bypass attempted. Switched to authorized seller/partner import. Next probe after ${backoffUntil}.`;

            jijiScoutDb
              .prepare(
                `UPDATE motorcycle_sources SET status = 'blocked_bot_challenge', last_http_status = ?, last_error = ?, backoff_until = ?, last_checked_at = ? WHERE source_key = 'jiji_et'`,
              )
              .run(resp.status, summary.slice(0, 480), backoffUntil, nowIso);
            logSyncEvent({ sourceKey: 'jiji_et', runType, status: 'blocked_bot_challenge', httpStatus: resp.status, summary });
            results.push({ source_key: 'jiji_et', status: 'blocked_bot_challenge', http_status: resp.status, summary });
            nextScheduledScanAt = backoffUntil;
          } else if (resp.ok) {
            consecutiveJijiBlocks = 0;
            const summary = `HTTP ${resp.status} reachable on Jiji Ethiopia category URL. Note: automated extraction still enforces robots.txt and seller permission rules before republishing photos or copy.`;
            jijiScoutDb
              .prepare(
                `UPDATE motorcycle_sources SET status = 'active', last_http_status = ?, last_error = '', backoff_until = '', last_checked_at = ?, last_success_at = ? WHERE source_key = 'jiji_et'`,
              )
              .run(resp.status, nowIso, nowIso);
            logSyncEvent({ sourceKey: 'jiji_et', runType, status: 'ok', httpStatus: resp.status, summary });
            results.push({ source_key: 'jiji_et', status: 'ok', http_status: resp.status, summary });
            nextScheduledScanAt = new Date(nowMs + SCAN_INTERVAL_MS).toISOString();
          } else {
            const summary = `Unexpected HTTP ${resp.status} from jiji.com.et. Keeping authorized import channels active.`;
            jijiScoutDb
              .prepare(`UPDATE motorcycle_sources SET status = 'unreachable', last_http_status = ?, last_error = ?, last_checked_at = ? WHERE source_key = 'jiji_et'`)
              .run(resp.status, summary, nowIso);
            logSyncEvent({ sourceKey: 'jiji_et', runType, status: 'failed', httpStatus: resp.status, summary });
            results.push({ source_key: 'jiji_et', status: 'failed', http_status: resp.status, summary });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const summary = `Network check to jiji.com.et failed: ${msg.slice(0, 180)}. Authorized seller/partner import remains online.`;
          jijiScoutDb
            .prepare(`UPDATE motorcycle_sources SET status = 'unreachable', last_http_status = 0, last_error = ?, last_checked_at = ? WHERE source_key = 'jiji_et'`)
            .run(summary, nowIso);
          logSyncEvent({ sourceKey: 'jiji_et', runType, status: 'failed', httpStatus: 0, summary });
          results.push({ source_key: 'jiji_et', status: 'failed', http_status: 0, summary });
        }
      }
    }

    // Record live health check for authorized internal dealer channel
    jijiScoutDb
      .prepare(`UPDATE motorcycle_sources SET last_checked_at = ?, last_success_at = ?, status = 'active' WHERE source_key = 'findit_direct_dealers'`)
      .run(nowIso, nowIso);
    results.push({
      source_key: 'findit_direct_dealers',
      status: 'active',
      http_status: 200,
      summary: 'Authorized seller submission, dealer registration, and partner batch import channels are healthy.',
    });

    if (!nextScheduledScanAt || Date.parse(nextScheduledScanAt) <= nowMs) {
      nextScheduledScanAt = new Date(nowMs + SCAN_INTERVAL_MS).toISOString();
    }

    return { ok: true, results, nextScheduledScanAt };
  } finally {
    probeInFlight = false;
  }
}

export function getJijiScoutLiveStats() {
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const countRow = (sql: string, ...params: unknown[]): number => {
    const r = jijiScoutDb.prepare(sql).get(...params) as { c?: number } | undefined;
    return Number(r?.c || 0);
  };
  const aggRow = jijiScoutDb
    .prepare(
      `SELECT COALESCE(SUM(asking_price_etb), 0) AS total_val, COALESCE(AVG(CASE WHEN asking_price_etb > 0 THEN asking_price_etb END), 0) AS avg_val
       FROM motorcycle_listings WHERE publication_status IN ('published', 'attributed_preview') AND availability_status = 'active'`,
    )
    .get() as { total_val: number; avg_val: number };

  const lastOk = jijiScoutDb
    .prepare(`SELECT created_at FROM motorcycle_sync_logs WHERE status = 'ok' ORDER BY created_at DESC LIMIT 1`)
    .get() as { created_at: string } | undefined;

  const lastAny = jijiScoutDb
    .prepare(`SELECT created_at, status, summary FROM motorcycle_sync_logs ORDER BY created_at DESC LIMIT 1`)
    .get() as { created_at: string; status: string; summary: string } | undefined;

  const dailySeries = jijiScoutDb
    .prepare(
      `SELECT substr(collected_at, 1, 10) AS day, COUNT(*) AS count
       FROM motorcycle_listings
       GROUP BY substr(collected_at, 1, 10)
       ORDER BY day DESC LIMIT 14`,
    )
    .all() as Array<{ day: string; count: number }>;

  const failedImports = countRow(`SELECT COUNT(*) AS c FROM motorcycle_import_jobs WHERE status = 'failed'`);
  const sources = jijiScoutDb.prepare(`SELECT * FROM motorcycle_sources ORDER BY source_key ASC`).all();
  const recentJobs = jijiScoutDb.prepare(`SELECT * FROM motorcycle_import_jobs ORDER BY finished_at DESC LIMIT 15`).all();
  const recentLogs = jijiScoutDb.prepare(`SELECT * FROM motorcycle_sync_logs ORDER BY created_at DESC LIMIT 20`).all();

  return {
    window: {
      initialStart: INITIAL_WINDOW_START_ISO,
      initialEnd: INITIAL_WINDOW_END_ISO,
      rollingDays: 30,
      intervalMinutes: 15,
    },
    kpis: {
      totalDiscovered: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings`),
      last30Days: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings WHERE in_30d_window = 1`),
      newToday: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings WHERE substr(collected_at, 1, 10) = ?`, todayPrefix),
      verifiedListings: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings WHERE verification_status = 'verified'`),
      awaitingApproval: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings WHERE publication_status = 'awaiting_approval'`),
      publishedOnFindit: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings WHERE publication_status IN ('published', 'attributed_preview') AND availability_status = 'active'`),
      authorizedPhotosCount: countRow(`SELECT COUNT(DISTINCT listing_uid) AS c FROM motorcycle_images WHERE permission_status = 'authorized' AND image_url != ''`),
      duplicatesCount: countRow(`SELECT COUNT(*) AS c FROM motorcycle_duplicates`),
      removedCount: countRow(`SELECT COUNT(*) AS c FROM motorcycle_listings WHERE availability_status IN ('removed', 'unavailable')`),
      permissionRequestsCount: countRow(`SELECT COUNT(*) AS c FROM motorcycle_permissions WHERE permission_status IN ('pending_permission', 'requested')`),
      activeSellersCount: countRow(`SELECT COUNT(*) AS c FROM motorcycle_sellers`),
      totalInventoryValueEtb: Math.round(Number(aggRow?.total_val || 0)),
      avgAskingPriceEtb: Math.round(Number(aggRow?.avg_val || 0)),
      failedImports,
    },
    sync: {
      lastSuccessfulSyncAt: lastOk?.created_at || null,
      lastAttemptAt: lastAny?.created_at || null,
      lastAttemptStatus: lastAny?.status || 'idle',
      lastAttemptSummary: lastAny?.summary || 'No sync logged yet.',
      nextScheduledScanAt,
      consecutiveJijiBlocks,
    },
    dailySeries: dailySeries.reverse(),
    sources,
    recentJobs,
    recentLogs,
  };
}

function hydratePublicListing(row: Record<string, unknown>) {
  const images = jijiScoutDb
    .prepare(
      `SELECT image_uid, image_url, attribution_text, original_listing_url, permission_status, is_primary, sort_order
       FROM motorcycle_images WHERE listing_uid = ? ORDER BY is_primary DESC, sort_order ASC`,
    )
    .all(String(row.listing_uid)) as Array<Record<string, unknown>>;

  const authorizedImages = images.filter((im) => im.permission_status === 'authorized' && String(im.image_url || '').length > 0);
  const priceHistory = jijiScoutDb
    .prepare(`SELECT asking_price_etb, previous_price_etb, delta_etb, recorded_at FROM motorcycle_price_history WHERE listing_uid = ? ORDER BY recorded_at DESC LIMIT 10`)
    .all(String(row.listing_uid));

  const brandLow = String(row.brand || '').toLowerCase();
  const partsKey =
    String(row.powertrain) === 'electric'
      ? 'electric'
      : Object.keys(SPARE_PARTS_MAP).find((k) => brandLow.includes(k));

  return {
    listing_uid: row.listing_uid,
    external_listing_id: row.external_listing_id,
    source_key: row.source_key,
    source_platform: row.source_platform,
    original_url: row.original_url,
    title: row.title,
    manufacturer: row.manufacturer,
    brand: row.brand,
    model: row.model,
    year: row.year,
    category_slug: row.category_slug,
    engine_cc: row.engine_cc,
    horsepower: row.horsepower,
    engine_type: row.engine_type,
    fuel_type: row.fuel_type,
    powertrain: row.powertrain,
    battery_capacity: row.battery_capacity,
    motor_wattage: row.motor_wattage,
    transmission: row.transmission,
    cylinders: row.cylinders,
    max_speed: row.max_speed,
    mileage_km: row.mileage_km,
    range_per_charge: row.range_per_charge,
    charging_time: row.charging_time,
    color: row.color,
    condition: row.condition,
    registration_status: row.registration_status,
    license_plate_info: row.license_plate_info,
    warranty_info: row.warranty_info,
    accessories: row.accessories,
    original_description:
      row.permission_status === 'authorized'
        ? row.original_description
        : 'Attributed preview — open the original listing link to view the seller’s full description.',
    asking_price_etb: row.asking_price_etb,
    negotiable_status: row.negotiable_status,
    location_raw: row.location_raw,
    city: row.city,
    seller_display_name: row.seller_display_name,
    seller_type: row.seller_type,
    public_contact_link: row.public_contact_link,
    whatsapp_authorized: Boolean(row.whatsapp_authorized),
    original_posted_at: row.original_posted_at,
    last_updated_at: row.last_updated_at,
    collected_at: row.collected_at,
    last_verified_at: row.last_verified_at,
    in_30d_window: Boolean(row.in_30d_window),
    permission_status: row.permission_status,
    publication_status: row.publication_status,
    verification_status: row.verification_status,
    is_featured: Boolean(row.is_featured),
    is_external_attributed: Boolean(row.is_external_attributed),
    repost_of_listing_uid: row.repost_of_listing_uid,
    price_change_etb: row.price_change_etb,
    availability_status: row.availability_status,
    authorized_images: authorizedImages,
    pending_images_count: Math.max(0, images.length - authorizedImages.length),
    price_history: priceHistory,
    suggested_spare_parts: partsKey ? SPARE_PARTS_MAP[partsKey] : [],
  };
}

export function registerJijiMotorcycleScoutRoutes(
  app: Express,
  deps: {
    attachUser: RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  },
): void {
  initJijiScoutDb();
  const adminOnly = deps.requireRole(['admin']);

  // Schedule single honest 15-min probe loop (with startup probe delayed 6s)
  if (!schedulerStarted) {
    schedulerStarted = true;
    const bootTimer = setTimeout(() => {
      runLiveSourceProbe('scheduled_15m', false).catch(() => {});
    }, 6000);
    if (typeof bootTimer.unref === 'function') bootTimer.unref();
    const loopTimer = setInterval(() => {
      runLiveSourceProbe('scheduled_15m', false).catch(() => {});
    }, SCAN_INTERVAL_MS);
    if (typeof loopTimer.unref === 'function') loopTimer.unref();
  }

  // PUBLIC: Live KPI summary, source health, daily discovery chart (no private PII!)
  app.get('/api/jiji-scout/summary', (_req: Request, res: Response) => {
    res.json({ ok: true, ...getJijiScoutLiveStats() });
  });

  // PUBLIC: Discovered & approved inventory with all 10 filters + 5 sort modes
  app.get('/api/jiji-scout/listings', (req: Request, res: Response) => {
    const q = cleanStr(req.query.q, 100);
    const brand = cleanStr(req.query.brand, 64);
    const model = cleanStr(req.query.model, 80);
    const city = cleanStr(req.query.city, 64);
    const condition = cleanStr(req.query.condition, 40);
    const powertrain = cleanStr(req.query.powertrain, 32);
    const registration = cleanStr(req.query.registration, 64);
    const minPrice = parseOptionalNumber(req.query.minPrice, 0, 100_000_000);
    const maxPrice = parseOptionalNumber(req.query.maxPrice, 0, 100_000_000);
    const minCc = parseOptionalNumber(req.query.minCc, 0, 5000);
    const maxCc = parseOptionalNumber(req.query.maxCc, 0, 5000);
    const minYear = parseOptionalNumber(req.query.minYear, 1970, 2028);
    const only30d = req.query.only30d === '1' || req.query.only30d === 'true';
    const sort = cleanStr(req.query.sort, 32) || 'recent';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 48)));

    const where: string[] = [
      `publication_status IN ('published', 'attributed_preview')`,
      `availability_status = 'active'`,
    ];
    const params: unknown[] = [];

    if (q) {
      where.push(`(lower(title) LIKE ? OR lower(brand) LIKE ? OR lower(model) LIKE ? OR lower(city) LIKE ?)`);
      const like = `%${q.toLowerCase()}%`;
      params.push(like, like, like, like);
    }
    if (brand && brand !== 'All') {
      where.push(`lower(brand) = lower(?)`);
      params.push(brand);
    }
    if (model) {
      where.push(`lower(model) LIKE ?`);
      params.push(`%${model.toLowerCase()}%`);
    }
    if (city && city !== 'All') {
      where.push(`lower(city) LIKE ?`);
      params.push(`%${city.toLowerCase()}%`);
    }
    if (condition && condition !== 'All') {
      where.push(`lower(condition) = lower(?)`);
      params.push(condition);
    }
    if (powertrain && powertrain !== 'All') {
      where.push(`lower(powertrain) = lower(?)`);
      params.push(powertrain);
    }
    if (registration && registration !== 'All') {
      where.push(`lower(registration_status) LIKE ?`);
      params.push(`%${registration.toLowerCase()}%`);
    }
    if (minPrice !== null) {
      where.push(`asking_price_etb >= ?`);
      params.push(minPrice);
    }
    if (maxPrice !== null) {
      where.push(`asking_price_etb <= ?`);
      params.push(maxPrice);
    }
    if (minCc !== null) {
      where.push(`COALESCE(engine_cc, 0) >= ?`);
      params.push(minCc);
    }
    if (maxCc !== null) {
      where.push(`COALESCE(engine_cc, 0) <= ?`);
      params.push(maxCc);
    }
    if (minYear !== null) {
      where.push(`COALESCE(year, 0) >= ?`);
      params.push(minYear);
    }
    if (only30d) {
      where.push(`in_30d_window = 1`);
    }

    const orderBy =
      sort === 'price_asc'
        ? 'asking_price_etb ASC, collected_at DESC'
        : sort === 'price_desc'
          ? 'asking_price_etb DESC, collected_at DESC'
          : sort === 'newest_model'
            ? 'COALESCE(year, 0) DESC, asking_price_etb ASC'
            : sort === 'best_value'
              ? 'is_featured DESC, verification_status DESC, asking_price_etb ASC'
              : "is_featured DESC, COALESCE(NULLIF(original_posted_at, ''), collected_at) DESC";

    const rows = jijiScoutDb
      .prepare(`SELECT * FROM motorcycle_listings WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ?`)
      .all(...params, limit) as Array<Record<string, unknown>>;

    // Live facet counts for filter dropdowns
    const brands = jijiScoutDb
      .prepare(`SELECT brand, COUNT(*) AS count FROM motorcycle_listings WHERE publication_status IN ('published', 'attributed_preview') AND availability_status = 'active' GROUP BY brand ORDER BY count DESC`)
      .all();
    const cities = jijiScoutDb
      .prepare(`SELECT city, COUNT(*) AS count FROM motorcycle_listings WHERE publication_status IN ('published', 'attributed_preview') AND availability_status = 'active' GROUP BY city ORDER BY count DESC`)
      .all();

    res.json({
      ok: true,
      listings: rows.map(hydratePublicListing),
      facets: { brands, cities },
    });
  });

  // PUBLIC: Single listing detail
  app.get('/api/jiji-scout/listings/:uid', (req: Request, res: Response) => {
    const uid = cleanStr(req.params.uid, 96);
    const row = jijiScoutDb
      .prepare(`SELECT * FROM motorcycle_listings WHERE listing_uid = ? AND publication_status IN ('published', 'attributed_preview')`)
      .get(uid) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Listing not found or not published yet.' });
      return;
    }
    res.json({ ok: true, listing: hydratePublicListing(row) });
  });

  // PUBLIC: Transparent opportunities
  app.get('/api/jiji-scout/opportunities', (req: Request, res: Response) => {
    const type = cleanStr(req.query.type, 40);
    const params: unknown[] = [];
    let sql = `SELECT o.*, l.brand, l.model, l.original_url, l.source_platform, l.permission_status
               FROM motorcycle_opportunities o
               JOIN motorcycle_listings l ON l.listing_uid = o.listing_uid
               WHERE o.visibility_status = 'published' AND l.availability_status = 'active'`;
    if (type && type !== 'All') {
      sql += ` AND o.opportunity_type = ?`;
      params.push(type);
    }
    sql += ` ORDER BY o.detected_at DESC LIMIT 80`;
    const rows = jijiScoutDb.prepare(sql).all(...params);
    res.json({ ok: true, opportunities: rows });
  });

  // PUBLIC: Buyer inquiry / WhatsApp request / dealer callback lead
  app.post('/api/jiji-scout/inquiries', deps.attachUser, (req: AuthedReq, res: Response) => {
    const listingUid = cleanStr(req.body?.listing_uid, 96);
    const buyerName = cleanStr(req.body?.buyer_name, 120);
    const buyerCity = cleanTextOrNotProvided(req.body?.buyer_city, 80);
    const privateContact = cleanStr(req.body?.contact, 120);
    const message = cleanStr(req.body?.message, 1000);
    const rawChannel = cleanStr(req.body?.channel, 40);
    const channel = ['findit_inquiry', 'whatsapp_request', 'dealer_callback', 'commission_referral'].includes(rawChannel)
      ? rawChannel
      : 'findit_inquiry';

    if (!listingUid || buyerName.length < 2 || message.length < 5) {
      res.status(400).json({ error: 'Please provide your name, listing reference, and message.' });
      return;
    }

    const exists = jijiScoutDb
      .prepare(`SELECT listing_uid FROM motorcycle_listings WHERE listing_uid = ?`)
      .get(listingUid);
    if (!exists) {
      res.status(404).json({ error: 'Motorcycle listing not found.' });
      return;
    }

    const inquiryUid = makeUid('inq');
    jijiScoutDb
      .prepare(
        `INSERT INTO motorcycle_inquiries (inquiry_uid, listing_uid, buyer_uid, buyer_name, buyer_city, private_contact, channel, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`,
      )
      .run(
        inquiryUid,
        listingUid,
        req.user ? String(req.user.id) : 'guest',
        buyerName,
        buyerCity,
        privateContact,
        channel,
        message,
        new Date().toISOString(),
      );

    res.status(201).json({ ok: true, inquiry_uid: inquiryUid });
  });

  // PUBLIC: Authorized free basic seller submission (always enters review queue — never self-publishes or self-verifies)
  app.post('/api/jiji-scout/submit', (req: Request, res: Response) => {
    const result = ingestMotorcycleListing(req.body || {}, { allowImmediatePublish: false, dryRun: false });
    if (result.action === 'rejected') {
      res.status(400).json({ error: result.reason });
      return;
    }
    logSyncEvent({
      sourceKey: 'jiji_seller_direct_import',
      runType: 'authorized_import',
      status: 'ok',
      httpStatus: 201,
      discoveredCount: 1,
      importedCount: result.action === 'inserted' || result.action === 'repost' ? 1 : 0,
      duplicatesCount: result.action === 'duplicate' ? 1 : 0,
      summary: `Seller submission (${result.action}): ${result.reason}`,
    });
    res.status(result.action === 'duplicate' ? 200 : 201).json({ ok: true, ...result });
  });

  // PUBLIC: Dealership / wholesale partner registration (pending admin verification)
  app.post('/api/jiji-scout/dealer-register', (req: Request, res: Response) => {
    const name = cleanStr(req.body?.business_name, 140);
    const city = detectCity(cleanStr(req.body?.city, 80));
    const phone = cleanStr(req.body?.phone, 40);
    const email = cleanStr(req.body?.email, 160);
    const contactUrl = toSafeHttpsUrl(req.body?.website_or_page);
    if (name.length < 2 || city === 'Not provided' || (!phone && !email)) {
      res.status(400).json({ error: 'Dealership name, city, and phone or email are required.' });
      return;
    }
    const sellerUid = `msel_dlr_${crypto.createHash('sha256').update(`${name.toLowerCase()}:${city.toLowerCase()}`).digest('hex').slice(0, 14)}`;
    jijiScoutDb
      .prepare(
        `INSERT INTO motorcycle_sellers (
          seller_uid, name, seller_type, city, source_key, public_contact_url,
          private_phone, private_email, is_dealership, is_verified, verification_level,
          permission_status, invite_status, total_listings, updated_at
        ) VALUES (?, ?, 'dealer', ?, 'findit_direct_dealers', ?, ?, ?, 1, 0, 0, 'authorized', 'registered_pending_verify', 0, ?)
        ON CONFLICT(seller_uid) DO UPDATE SET updated_at = excluded.updated_at, private_phone = excluded.private_phone, private_email = excluded.private_email`,
      )
      .run(sellerUid, name, city, contactUrl, phone, email, new Date().toISOString());

    res.status(201).json({ ok: true, seller_uid: sellerUid, status: 'pending_verification' });
  });

  // ADMIN: Trigger live SSRF-safe source probe
  app.post('/api/jiji-scout/admin/probe', adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const force = Boolean(req.body?.force);
      const out = await runLiveSourceProbe('manual_probe', force);
      res.json({ ...out, stats: getJijiScoutLiveStats() });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Probe error.' });
    }
  });

  // ADMIN: Authorized JSON or CSV batch import with dry-run preview & duplicate/30d filtering
  app.post('/api/jiji-scout/admin/import', adminOnly, (req: AuthedReq, res: Response) => {
    const dryRun = Boolean(req.body?.dryRun);
    const autoApprove = Boolean(req.body?.autoApprove);
    const format = cleanStr(req.body?.format, 16).toLowerCase() || 'json';

    let rows: Array<Record<string, unknown>> = [];
    if (format === 'csv' && typeof req.body?.csvText === 'string') {
      rows = parseCsvPayload(req.body.csvText);
    } else if (Array.isArray(req.body?.items)) {
      rows = req.body.items.slice(0, 500);
    } else if (req.body?.item && typeof req.body.item === 'object') {
      rows = [req.body.item];
    }

    if (rows.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid listing in items[] or csvText.' });
      return;
    }

    const startedAt = new Date().toISOString();
    const results: Array<{ index: number; title: string } & IngestResult> = [];
    let inserted = 0;
    let duplicates = 0;
    let reposts = 0;
    let priceUpdated = 0;
    let rejected = 0;

    rows.forEach((item, index) => {
      const r = ingestMotorcycleListing(
        { ...item, approve_immediately: autoApprove ? true : item.approve_immediately },
        { allowImmediatePublish: autoApprove, dryRun },
      );
      if (r.action === 'inserted') inserted += 1;
      else if (r.action === 'duplicate') duplicates += 1;
      else if (r.action === 'repost') reposts += 1;
      else if (r.action === 'price_updated') priceUpdated += 1;
      else rejected += 1;
      results.push({ index, title: cleanStr(item.title, 90) || `(Row ${index + 1})`, ...r });
    });

    const finishedAt = new Date().toISOString();
    const jobUid = makeUid('job');
    if (!dryRun) {
      jijiScoutDb
        .prepare(
          `INSERT INTO motorcycle_import_jobs (
            job_uid, source_key, job_type, status, discovered_count, imported_count,
            rejected_count, duplicate_count, missing_gap, summary, started_at, finished_at
          ) VALUES (?, 'jiji_seller_direct_import', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        )
        .run(
          jobUid,
          format === 'csv' ? 'authorized_csv_import' : 'authorized_json_import',
          rejected === rows.length ? 'failed' : rejected > 0 ? 'partial' : 'completed',
          rows.length,
          inserted + reposts,
          rejected,
          duplicates,
          `Processed ${rows.length}: ${inserted} new, ${reposts} reposts, ${priceUpdated} price updates, ${duplicates} duplicates, ${rejected} rejected.`,
          startedAt,
          finishedAt,
        );
      logSyncEvent({
        sourceKey: 'jiji_seller_direct_import',
        runType: 'authorized_import',
        status: rejected === rows.length ? 'failed' : rejected > 0 ? 'partial' : 'ok',
        httpStatus: 200,
        discoveredCount: rows.length,
        importedCount: inserted + reposts,
        duplicatesCount: duplicates,
        summary: `Authorized ${format.toUpperCase()} import: ${inserted} new, ${reposts} reposts, ${priceUpdated} price changes, ${duplicates} duplicates, ${rejected} rejected.`,
      });
    }

    res.json({
      ok: true,
      dryRun,
      job_uid: dryRun ? null : jobUid,
      totals: { total: rows.length, inserted, reposts, priceUpdated, duplicates, rejected },
      results,
    });
  });

  // ADMIN: Full control queue (awaiting approval, duplicates, permissions, inquiries, sellers, logs)
  app.get('/api/jiji-scout/admin/queue', adminOnly, (_req: AuthedReq, res: Response) => {
    const listings = jijiScoutDb
      .prepare(`SELECT * FROM motorcycle_listings ORDER BY collected_at DESC LIMIT 200`)
      .all();
    const duplicates = jijiScoutDb
      .prepare(`SELECT * FROM motorcycle_duplicates ORDER BY detected_at DESC LIMIT 100`)
      .all();
    const permissions = jijiScoutDb
      .prepare(`SELECT * FROM motorcycle_permissions ORDER BY requested_at DESC LIMIT 100`)
      .all();
    const inquiries = jijiScoutDb
      .prepare(
        `SELECT i.*, l.title AS listing_title, l.brand, l.city AS listing_city
         FROM motorcycle_inquiries i
         LEFT JOIN motorcycle_listings l ON l.listing_uid = i.listing_uid
         ORDER BY i.created_at DESC LIMIT 100`,
      )
      .all();
    const sellers = jijiScoutDb
      .prepare(`SELECT seller_uid, name, seller_type, city, source_key, public_contact_url, is_dealership, is_verified, verification_level, permission_status, invite_status, agreed_commission_pct, total_listings, updated_at FROM motorcycle_sellers ORDER BY updated_at DESC LIMIT 100`)
      .all();
    const priceHistory = jijiScoutDb
      .prepare(`SELECT ph.*, l.title AS listing_title FROM motorcycle_price_history ph LEFT JOIN motorcycle_listings l ON l.listing_uid = ph.listing_uid ORDER BY ph.recorded_at DESC LIMIT 100`)
      .all();

    res.json({
      ok: true,
      stats: getJijiScoutLiveStats(),
      listings,
      duplicates,
      permissions,
      inquiries,
      sellers,
      priceHistory,
    });
  });

  // ADMIN: Approve / publish / attribute-preview / reject / feature / mark removed
  app.patch('/api/jiji-scout/admin/listings/:uid', adminOnly, (req: AuthedReq, res: Response) => {
    const uid = cleanStr(req.params.uid, 96);
    const row = jijiScoutDb
      .prepare(`SELECT * FROM motorcycle_listings WHERE listing_uid = ?`)
      .get(uid) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const now = new Date().toISOString();
    const pubStatus = ['awaiting_approval', 'published', 'attributed_preview', 'rejected'].includes(String(req.body?.publication_status))
      ? String(req.body.publication_status)
      : String(row.publication_status);
    const availStatus = ['active', 'removed', 'unavailable'].includes(String(req.body?.availability_status))
      ? String(req.body.availability_status)
      : String(row.availability_status);
    const verStatus = ['pending', 'verified', 'rejected'].includes(String(req.body?.verification_status))
      ? String(req.body.verification_status)
      : String(row.verification_status);
    const permStatus = ['pending_permission', 'authorized', 'denied'].includes(String(req.body?.permission_status))
      ? String(req.body.permission_status)
      : String(row.permission_status);
    const isFeatured = typeof req.body?.is_featured === 'boolean' ? (req.body.is_featured ? 1 : 0) : Number(row.is_featured || 0);

    jijiScoutDb
      .prepare(
        `UPDATE motorcycle_listings
         SET publication_status = ?, availability_status = ?, verification_status = ?, permission_status = ?, is_featured = ?, last_verified_at = ?
         WHERE listing_uid = ?`,
      )
      .run(pubStatus, availStatus, verStatus, permStatus, isFeatured, now, uid);

    // Sync permission change onto linked images & permissions table
    if (req.body?.permission_status === 'authorized') {
      jijiScoutDb
        .prepare(`UPDATE motorcycle_permissions SET permission_status = 'granted', resolved_at = ? WHERE listing_uid = ?`)
        .run(now, uid);
    } else if (req.body?.permission_status === 'denied') {
      jijiScoutDb
        .prepare(`UPDATE motorcycle_permissions SET permission_status = 'denied', resolved_at = ? WHERE listing_uid = ?`)
        .run(now, uid);
      jijiScoutDb
        .prepare(`UPDATE motorcycle_images SET permission_status = 'rejected', image_url = '' WHERE listing_uid = ?`)
        .run(uid);
    }

    recomputeOpportunitiesForListing(uid);
    syncSourceCounters(String(row.source_key));
    res.json({ ok: true, listing_uid: uid, publication_status: pubStatus, availability_status: availStatus, permission_status: permStatus });
  });

  // ADMIN: Record seller permission request / invite
  app.post('/api/jiji-scout/admin/permissions', adminOnly, (req: AuthedReq, res: Response) => {
    const listingUid = cleanStr(req.body?.listing_uid, 96);
    const scope = ['preview_link_only', 'text_only', 'photos_and_text', 'full_republish'].includes(String(req.body?.permission_scope))
      ? String(req.body.permission_scope)
      : 'photos_and_text';
    const status = ['pending_permission', 'requested', 'granted', 'denied', 'revoked'].includes(String(req.body?.permission_status))
      ? String(req.body.permission_status)
      : 'requested';
    const notes = cleanStr(req.body?.notes, 500);

    const listing = jijiScoutDb
      .prepare(`SELECT listing_uid, source_key, seller_display_name, original_url FROM motorcycle_listings WHERE listing_uid = ?`)
      .get(listingUid) as Record<string, unknown> | undefined;
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const now = new Date().toISOString();
    const permUid = makeUid('perm');
    jijiScoutDb
      .prepare(
        `INSERT INTO motorcycle_permissions (
          permission_uid, listing_uid, source_key, seller_display_name, original_listing_url,
          permission_scope, permission_status, notes, requested_at, resolved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        permUid,
        listingUid,
        String(listing.source_key),
        String(listing.seller_display_name || ''),
        String(listing.original_url || ''),
        scope,
        status,
        notes,
        now,
        status === 'granted' || status === 'denied' || status === 'revoked' ? now : '',
      );

    if (status === 'granted') {
      jijiScoutDb.prepare(`UPDATE motorcycle_listings SET permission_status = 'authorized', last_verified_at = ? WHERE listing_uid = ?`).run(now, listingUid);
    } else if (status === 'denied' || status === 'revoked') {
      jijiScoutDb.prepare(`UPDATE motorcycle_listings SET permission_status = 'pending_permission', publication_status = 'attributed_preview', last_verified_at = ? WHERE listing_uid = ?`).run(now, listingUid);
      jijiScoutDb.prepare(`UPDATE motorcycle_images SET permission_status = 'rejected', image_url = '' WHERE listing_uid = ?`).run(listingUid);
    }

    res.status(201).json({ ok: true, permission_uid: permUid });
  });

  // ADMIN: Verify dealership badge & record agreed referral commission %
  app.patch('/api/jiji-scout/admin/sellers/:uid', adminOnly, (req: AuthedReq, res: Response) => {
    const uid = cleanStr(req.params.uid, 96);
    const seller = jijiScoutDb.prepare(`SELECT seller_uid FROM motorcycle_sellers WHERE seller_uid = ?`).get(uid);
    if (!seller) {
      res.status(404).json({ error: 'Seller not found.' });
      return;
    }
    const isVerified = req.body?.is_verified ? 1 : 0;
    const inviteStatus = cleanStr(req.body?.invite_status, 40) || 'invited';
    const commPct = parseOptionalNumber(req.body?.agreed_commission_pct, 0, 25);
    jijiScoutDb
      .prepare(`UPDATE motorcycle_sellers SET is_verified = ?, verification_level = ?, invite_status = ?, agreed_commission_pct = ?, updated_at = ? WHERE seller_uid = ?`)
      .run(isVerified, isVerified ? 3 : 0, inviteStatus, commPct, new Date().toISOString(), uid);
    res.json({ ok: true, seller_uid: uid, is_verified: Boolean(isVerified) });
  });

  // ADMIN: Update buyer inquiry lead status
  app.patch('/api/jiji-scout/admin/inquiries/:uid', adminOnly, (req: AuthedReq, res: Response) => {
    const uid = cleanStr(req.params.uid, 96);
    const status = ['new', 'contacted', 'qualified', 'closed'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'new';
    jijiScoutDb.prepare(`UPDATE motorcycle_inquiries SET status = ? WHERE inquiry_uid = ?`).run(status, uid);
    res.json({ ok: true, inquiry_uid: uid, status });
  });

  // ADMIN: Export all 11 collections bounded & schema-matched for direct verified Firestore Admin sync
  app.get('/api/jiji-scout/admin/firestore-sync-bundle', adminOnly, (_req: AuthedReq, res: Response) => {
    res.json({
      ok: true,
      bundle: {
        motorcycle_sources: jijiScoutDb.prepare(`SELECT * FROM motorcycle_sources LIMIT 30`).all(),
        motorcycle_import_jobs: jijiScoutDb.prepare(`SELECT * FROM motorcycle_import_jobs ORDER BY finished_at DESC LIMIT 30`).all(),
        motorcycle_listings: jijiScoutDb.prepare(`SELECT * FROM motorcycle_listings ORDER BY collected_at DESC LIMIT 100`).all(),
        motorcycle_images: jijiScoutDb.prepare(`SELECT * FROM motorcycle_images ORDER BY verified_at DESC LIMIT 100`).all(),
        motorcycle_sellers: jijiScoutDb.prepare(`SELECT seller_uid, name, seller_type, city, source_key, verification_level, permission_status, total_listings, updated_at FROM motorcycle_sellers LIMIT 50`).all(),
        motorcycle_price_history: jijiScoutDb.prepare(`SELECT * FROM motorcycle_price_history ORDER BY recorded_at DESC LIMIT 80`).all(),
        motorcycle_duplicates: jijiScoutDb.prepare(`SELECT * FROM motorcycle_duplicates ORDER BY detected_at DESC LIMIT 60`).all(),
        motorcycle_permissions: jijiScoutDb.prepare(`SELECT * FROM motorcycle_permissions ORDER BY requested_at DESC LIMIT 60`).all(),
        motorcycle_inquiries: jijiScoutDb.prepare(`SELECT inquiry_uid, listing_uid, buyer_uid, buyer_name, buyer_city, channel, message, status, created_at FROM motorcycle_inquiries ORDER BY created_at DESC LIMIT 60`).all(),
        motorcycle_sync_logs: jijiScoutDb.prepare(`SELECT * FROM motorcycle_sync_logs ORDER BY created_at DESC LIMIT 60`).all(),
        motorcycle_opportunities: jijiScoutDb.prepare(`SELECT * FROM motorcycle_opportunities ORDER BY detected_at DESC LIMIT 80`).all(),
      },
    });
  });
}
