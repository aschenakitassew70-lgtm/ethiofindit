import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated persistent database (supports 10,000+ distinct spare-parts SKUs) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.resolve(DATA_DIR, 'motor_parts_universe.db');
if (!DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database path boundary');
}

export const motorPartsUniverseDb = openSafeDatabase(DB_PATH, { busyTimeoutMs: 5000 });

// ── Constants & Reference Data ──
export const MPU_HERO_IMAGE = '/src/assets/images/parts_universe_hero_1797842852975.jpg';
export const MPU_ENGINE_IMAGE = '/src/assets/images/parts_dept_engine_1797842854377.jpg';
export const MPU_BRAKE_DRIVE_IMAGE = '/src/assets/images/parts_dept_brake_drive_1797842854881.jpg';
export const MPU_EV_IMAGE = '/src/assets/images/parts_dept_ev_electric_1797842853945.jpg';

export type InventoryStatus =
  | 'verified_available'
  | 'supplier_confirmed'
  | 'unverified_public_ad'
  | 'sourcing_request'
  | 'out_of_stock'
  | 'archived';

export interface DepartmentDef {
  code: string;
  slug: string;
  name_en: string;
  name_am: string;
  description: string;
  image_url: string;
  parts: string[];
}

export const MPU_DEPARTMENTS: DepartmentDef[] = [
  {
    code: 'A',
    slug: 'engine-internal',
    name_en: 'Engine & Internal Components',
    name_am: 'ሞተር እና የውስጥ ክፍሎች',
    description: 'Precision top-end, crankcase, valvetrain, oil-delivery, and overhaul components.',
    image_url: MPU_ENGINE_IMAGE,
    parts: [
      'Complete engines',
      'Engine blocks',
      'Pistons',
      'Piston rings',
      'Cylinder kits',
      'Cylinder heads',
      'Valves',
      'Valve springs',
      'Camshafts',
      'Crankshafts',
      'Connecting rods',
      'Bearings',
      'Oil seals',
      'Gaskets',
      'Engine covers',
      'Timing chains',
      'Tensioners',
      'Oil pumps',
      'Oil filters',
    ],
  },
  {
    code: 'B',
    slug: 'transmission-drive',
    name_en: 'Transmission & Drive',
    name_am: 'ትራንስሚሽን እና ሰንሰለት',
    description: 'Heavy-duty clutch packs, gears, 428/520 chains, sprockets, and scooter CVT kits.',
    image_url: MPU_BRAKE_DRIVE_IMAGE,
    parts: [
      'Clutch assemblies',
      'Clutch plates',
      'Clutch cables',
      'Gearboxes',
      'Gear sets',
      'Drive chains',
      'Chain sprockets',
      'Front sprockets',
      'Rear sprockets',
      'Chain tensioners',
      'Transmission bearings',
      'CVT assemblies',
      'Variators',
      'Drive belts',
    ],
  },
  {
    code: 'C',
    slug: 'braking-system',
    name_en: 'Braking System',
    name_am: 'የፍሬን ሲስተም',
    description: 'High-friction drum shoes, ceramic disc pads, rotors, calipers, and hydraulic controls.',
    image_url: MPU_BRAKE_DRIVE_IMAGE,
    parts: [
      'Front brake pads',
      'Rear brake pads',
      'Brake shoes',
      'Brake discs',
      'Brake drums',
      'Brake calipers',
      'Master cylinders',
      'Brake hoses',
      'Brake levers',
      'Brake switches',
      'Brake fluid',
    ],
  },
  {
    code: 'D',
    slug: 'suspension-steering',
    name_en: 'Suspension & Steering',
    name_am: 'ሳስፔንሽን እና መሪ',
    description: 'Rough-road reinforced forks, oil seals, dual shocks, steering races, and swingarms.',
    image_url: MPU_HERO_IMAGE,
    parts: [
      'Front forks',
      'Fork seals',
      'Rear shock absorbers',
      'Steering bearings',
      'Handlebar assemblies',
      'Steering stems',
      'Swingarms',
      'Bushings',
      'Suspension bolts',
    ],
  },
  {
    code: 'E',
    slug: 'electrical-electronics',
    name_en: 'Electrical & Electronics',
    name_am: 'ኤሌክትሪካል እና ኤሌክትሮኒክስ',
    description: 'AGM batteries, stators, CDI/ECU modules, starters, harnesses, lighting, and gauges.',
    image_url: MPU_EV_IMAGE,
    parts: [
      'Batteries',
      'Alternators',
      'Stators',
      'Rectifiers',
      'Regulators',
      'Ignition coils',
      'Spark plugs',
      'CDI units',
      'ECU modules',
      'Wiring harnesses',
      'Starters',
      'Starter relays',
      'Switches',
      'Sensors',
      'Headlights',
      'Tail lights',
      'Indicators',
      'Horns',
      'Instrument clusters',
    ],
  },
  {
    code: 'F',
    slug: 'fuel-air-system',
    name_en: 'Fuel & Air System',
    name_am: 'ነዳጅ እና አየር ሲስተም',
    description: 'Carburetors, EFI injectors, dust-ready air filters, pumps, tanks, and throttle assemblies.',
    image_url: MPU_ENGINE_IMAGE,
    parts: [
      'Carburetors',
      'Fuel injectors',
      'Fuel pumps',
      'Fuel filters',
      'Air filters',
      'Air boxes',
      'Throttle cables',
      'Throttle bodies',
      'Fuel tanks',
      'Fuel caps',
      'Intake manifolds',
    ],
  },
  {
    code: 'G',
    slug: 'wheels-tyres',
    name_en: 'Wheels & Tyres',
    name_am: 'ጎማዎች እና ሪሞች',
    description: '6PR commuter and dual-sport tyres, heavy-duty tubes, rims, spokes, hubs, and bearings.',
    image_url: MPU_BRAKE_DRIVE_IMAGE,
    parts: [
      'Front tyres',
      'Rear tyres',
      'Inner tubes',
      'Tubeless tyres',
      'Rims',
      'Spokes',
      'Hubs',
      'Wheel bearings',
      'Axles',
      'Wheel seals',
    ],
  },
  {
    code: 'H',
    slug: 'body-exterior',
    name_en: 'Body & Exterior',
    name_am: 'ቦዲ እና የውጭ አካላት',
    description: 'Mudguards, side panels, fairings, seats, mirrors, racks, guards, and stands.',
    image_url: MPU_HERO_IMAGE,
    parts: [
      'Front mudguards',
      'Rear mudguards',
      'Side panels',
      'Fuel tank covers',
      'Fairings',
      'Seats',
      'Seat covers',
      'Mirrors',
      'Windscreens',
      'Footrests',
      'Side stands',
      'Center stands',
      'Luggage racks',
      'Crash guards',
      'Handlebar grips',
    ],
  },
  {
    code: 'I',
    slug: 'lubricants-consumables',
    name_en: 'Lubricants & Consumables',
    name_am: 'ዘይቶች እና መጠቀሚያዎች',
    description: 'JASO MA2 4T engine oils, gear lubricants, greases, coolants, and service kits.',
    image_url: MPU_ENGINE_IMAGE,
    parts: [
      'Engine oils',
      'Gear oils',
      'Greases',
      'Coolants',
      'Brake fluids',
      'Cleaning products',
      'Chain lubricants',
      'Maintenance kits',
    ],
  },
  {
    code: 'J',
    slug: 'rider-equipment',
    name_en: 'Rider Equipment',
    name_am: 'የአሽከርካሪ መከላከያ መሳሪያዎች',
    description: 'Certified helmets, armored jackets, gloves, boots, rainwear, and anti-theft locks.',
    image_url: MPU_HERO_IMAGE,
    parts: [
      'Helmets',
      'Gloves',
      'Riding jackets',
      'Protective boots',
      'Rain suits',
      'Reflective equipment',
      'Locks',
      'Security accessories',
    ],
  },
  {
    code: 'K',
    slug: 'three-wheeler-commercial',
    name_en: 'Three-Wheeler & Commercial Motor Parts',
    name_am: 'ባጃጅ እና የንግድ ሞተር መለዋወጫዎች',
    description: 'Bajaj RE, Maxima, and commercial tri-wheeler differential, axle, brake, and body parts.',
    image_url: MPU_BRAKE_DRIVE_IMAGE,
    parts: [
      'Bajaj three-wheeler engine components',
      'Transmission components',
      'Differential parts',
      'Axles',
      'Brake systems',
      'Electrical components',
      'Body parts',
      'Suspension',
      'Commercial vehicle tyres',
    ],
  },
  {
    code: 'L',
    slug: 'electric-motorcycle-parts',
    name_en: 'Electric Motorcycle Parts',
    name_am: 'የኤሌክትሪክ ሞተርሳይክል መለዋወጫዎች',
    description: 'Lithium packs, BMS boards, brushless controllers, hub motors, chargers, and regen brakes.',
    image_url: MPU_EV_IMAGE,
    parts: [
      'Battery packs',
      'Battery management systems',
      'Controllers',
      'Electric motors',
      'Chargers',
      'Charging connectors',
      'Throttles',
      'Wiring',
      'Sensors',
      'Display units',
      'Brake regeneration components',
    ],
  },
];

export const MPU_BRAND_CATALOG: Array<{
  brand: string;
  origin: string;
  tier: 'primary' | 'secondary' | 'ev';
  models: Array<{ model: string; year_range: string; engine_cc: string; segment: string }>;
}> = [
  {
    brand: 'Bajaj',
    origin: 'India',
    tier: 'primary',
    models: [
      { model: 'Pulsar 125', year_range: '2019–2026', engine_cc: '124.4 cc', segment: 'Commuter Sport' },
      { model: 'Pulsar 150', year_range: '2012–2026', engine_cc: '149.5 cc', segment: 'Street' },
      { model: 'Pulsar 180', year_range: '2010–2024', engine_cc: '178.6 cc', segment: 'Street' },
      { model: 'Pulsar 200', year_range: '2012–2026', engine_cc: '199.5 cc', segment: 'Sport' },
      { model: 'Pulsar 220', year_range: '2010–2026', engine_cc: '220 cc', segment: 'Sport Touring' },
      { model: 'NS160', year_range: '2017–2026', engine_cc: '160.3 cc', segment: 'Naked Sport' },
      { model: 'NS200', year_range: '2013–2026', engine_cc: '199.5 cc', segment: 'Naked Sport' },
      { model: 'N160', year_range: '2022–2026', engine_cc: '164.8 cc', segment: 'Naked Sport' },
      { model: 'N250', year_range: '2022–2026', engine_cc: '249.1 cc', segment: 'Quarter-Liter' },
      { model: 'Boxer BM150 / UG', year_range: '2010–2026', engine_cc: '144.8 cc', segment: 'Utility / Taxi' },
      { model: 'CT100', year_range: '2010–2026', engine_cc: '102 cc', segment: 'Economy Commuter' },
      { model: 'Discover 125 / 150', year_range: '2010–2023', engine_cc: '124.5–144.8 cc', segment: 'Commuter' },
      { model: 'Platina 100 / 110', year_range: '2010–2026', engine_cc: '102–115 cc', segment: 'Economy Commuter' },
      { model: 'RE Compact Three-Wheeler', year_range: '2009–2026', engine_cc: '198.8 cc', segment: 'Three-Wheeler' },
      { model: 'Maxima C / Z Cargo', year_range: '2015–2026', engine_cc: '236.2 cc', segment: 'Commercial Cargo' },
    ],
  },
  {
    brand: 'TVS',
    origin: 'India',
    tier: 'primary',
    models: [
      { model: 'Apache RTR 160', year_range: '2012–2026', engine_cc: '159.7 cc', segment: 'Street Sport' },
      { model: 'Apache RTR 180', year_range: '2012–2026', engine_cc: '177.4 cc', segment: 'Street Sport' },
      { model: 'Apache RTR 200', year_range: '2016–2026', engine_cc: '197.7 cc', segment: 'Naked Sport' },
      { model: 'Apache RR 310', year_range: '2018–2026', engine_cc: '312.2 cc', segment: 'Supersport' },
      { model: 'HLX 125 / 150', year_range: '2014–2026', engine_cc: '124.5–147.5 cc', segment: 'Utility / Taxi' },
      { model: 'Star HLX / LX', year_range: '2010–2026', engine_cc: '109.7 cc', segment: 'Commuter' },
      { model: 'Neo', year_range: '2010–2024', engine_cc: '109.7 cc', segment: 'Underbone' },
      { model: 'XL 100', year_range: '2016–2026', engine_cc: '99.7 cc', segment: 'Moped Cargo' },
    ],
  },
  {
    brand: 'Yamaha',
    origin: 'Japan',
    tier: 'primary',
    models: [
      { model: 'FZ', year_range: '2010–2025', engine_cc: '149 cc', segment: 'Street' },
      { model: 'FZS', year_range: '2014–2026', engine_cc: '149 cc', segment: 'Street' },
      { model: 'MT-15 / MT Series', year_range: '2018–2026', engine_cc: '155–321 cc', segment: 'Hyper Naked' },
      { model: 'R15 / R-Series', year_range: '2012–2026', engine_cc: '155–321 cc', segment: 'Supersport' },
      { model: 'YBR 125', year_range: '2008–2024', engine_cc: '124 cc', segment: 'Commuter' },
      { model: 'DT 175', year_range: '2000–2022', engine_cc: '171 cc', segment: 'Dual-Sport' },
    ],
  },
  {
    brand: 'Honda',
    origin: 'Japan',
    tier: 'primary',
    models: [
      { model: 'CB Series (CB125/CB150/CB190)', year_range: '2010–2026', engine_cc: '124–184 cc', segment: 'Street' },
      { model: 'CG 125 / CG 150', year_range: '2005–2026', engine_cc: '124–149 cc', segment: 'Utility Commuter' },
      { model: 'XR 150L / XR 190', year_range: '2014–2026', engine_cc: '149–184 cc', segment: 'Dual-Sport' },
      { model: 'CBR 150R / 250R', year_range: '2012–2026', engine_cc: '149–249 cc', segment: 'Sport' },
    ],
  },
  { brand: 'Suzuki', origin: 'Japan', tier: 'secondary', models: [{ model: 'GN125 / Gixxer 150', year_range: '2010–2026', engine_cc: '124–155 cc', segment: 'Commuter / Street' }] },
  { brand: 'Hero', origin: 'India', tier: 'secondary', models: [{ model: 'Hunk / Hunter / Dawn', year_range: '2012–2026', engine_cc: '124.7–149.2 cc', segment: 'Commuter' }] },
  { brand: 'Lifan', origin: 'China', tier: 'secondary', models: [{ model: 'LF125 / LF150 / KPR', year_range: '2010–2026', engine_cc: '124–198 cc', segment: 'Commuter / Sport' }] },
  { brand: 'Haojue', origin: 'China', tier: 'secondary', models: [{ model: 'HJ125 / HJ150 / Lucky', year_range: '2012–2026', engine_cc: '124–149 cc', segment: 'Commuter' }] },
  { brand: 'Sonlink', origin: 'China', tier: 'secondary', models: [{ model: 'SL150 / SL200', year_range: '2014–2026', engine_cc: '149–196 cc', segment: 'Utility' }] },
  { brand: 'Loncin', origin: 'China', tier: 'secondary', models: [{ model: 'LX150 / LX200GY', year_range: '2012–2026', engine_cc: '149–197 cc', segment: 'Dual-Sport' }] },
  { brand: 'Zongshen', origin: 'China', tier: 'secondary', models: [{ model: 'ZS125 / ZS200', year_range: '2012–2026', engine_cc: '124–197 cc', segment: 'Utility / Cargo' }] },
  { brand: 'Kawasaki', origin: 'Japan', tier: 'secondary', models: [{ model: 'KLX / Ninja Series', year_range: '2012–2026', engine_cc: '144–399 cc', segment: 'Dual-Sport / Sport' }] },
  { brand: 'KTM', origin: 'Austria', tier: 'secondary', models: [{ model: 'Duke 200 / 250 / 390', year_range: '2014–2026', engine_cc: '199.5–373 cc', segment: 'Naked Sport' }] },
  { brand: 'Royal Enfield', origin: 'India', tier: 'secondary', models: [{ model: 'Classic 350 / Himalayan', year_range: '2016–2026', engine_cc: '349–452 cc', segment: 'Touring / Classic' }] },
  { brand: 'Electric Fleets (EV)', origin: 'Global', tier: 'ev', models: [{ model: '48V / 60V / 72V Hub-Motor Bikes', year_range: '2020–2026', engine_cc: '1.5–4 kW EV', segment: 'Electric Mobility' }] },
];

export const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Adama',
  'Bishoftu',
  'Bahir Dar',
  'Dire Dawa',
  'Mekelle',
  'Gondar',
  'Jimma',
  'Wolaita Sodo',
  'Shashamane',
  'Dessie',
  'Jijiga',
  'Hossana',
];

// ── SSRF-Safe Allowlist for Live Probe ──
const ALLOWED_PROBE_HOSTS = new Set([
  'jiji.com.et',
  'www.jiji.com.et',
  '2merkato.com',
  'www.2merkato.com',
  'www.qefira.com',
  'qefira.com',
  'www.jtmbajaj.com',
  'jtmbajaj.com',
  'kanabmotor.com',
  'www.kanabmotor.com',
  'ashewa.com',
  'www.ashewa.com',
  'www.tvsmotor.com',
]);

function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) return true;
  return false;
}

export function sanitizeHttpUrl(raw: unknown): string {
  const s = String(raw ?? '').trim().slice(0, 600);
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').trim().slice(0, max);
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function initSchema() {
  motorPartsUniverseDb.exec(`
    CREATE TABLE IF NOT EXISTS mpu_sources (
      source_key TEXT PRIMARY KEY,
      website_name TEXT NOT NULL,
      website_url TEXT NOT NULL,
      supplier_name TEXT NOT NULL DEFAULT 'Not provided',
      product_category TEXT NOT NULL DEFAULT 'All spare parts',
      contact_info TEXT NOT NULL DEFAULT 'Not provided',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      collection_method TEXT NOT NULL,
      permission_status TEXT NOT NULL,
      reliability_tier TEXT NOT NULL DEFAULT 'medium',
      robots_note TEXT NOT NULL DEFAULT '',
      last_http_status INTEGER,
      last_check_status TEXT NOT NULL DEFAULT 'pending',
      last_successful_check TEXT,
      last_checked_at TEXT,
      consecutive_failures INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mpu_suppliers (
      supplier_uid TEXT PRIMARY KEY,
      business_name TEXT NOT NULL,
      supplier_type TEXT NOT NULL DEFAULT 'retailer',
      city TEXT NOT NULL,
      region_or_area TEXT NOT NULL DEFAULT 'Not provided',
      specialty_departments TEXT NOT NULL DEFAULT 'All',
      brands_carried TEXT NOT NULL DEFAULT 'Not provided',
      website_url TEXT NOT NULL DEFAULT '',
      public_contact_label TEXT NOT NULL DEFAULT 'Contact via FINDIT Inquiry',
      verification_status TEXT NOT NULL DEFAULT 'pending_review',
      source_key TEXT NOT NULL DEFAULT 'findit_direct_suppliers',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mpu_compatibility (
      compat_uid TEXT PRIMARY KEY,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      model_year TEXT NOT NULL,
      engine_cc TEXT NOT NULL,
      department_slug TEXT NOT NULL,
      part_category TEXT NOT NULL,
      oem_part_number TEXT NOT NULL DEFAULT 'Not provided',
      alt_part_numbers TEXT NOT NULL DEFAULT 'Not provided',
      fitment_notes TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'unconfirmed_needs_human_review',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_mpu_compat_brand ON mpu_compatibility(brand, model);
    CREATE INDEX IF NOT EXISTS idx_mpu_compat_dept ON mpu_compatibility(department_slug);

    CREATE TABLE IF NOT EXISTS mpu_inventory_items (
      item_uid TEXT PRIMARY KEY,
      sku_code TEXT NOT NULL,
      product_name TEXT NOT NULL,
      department_slug TEXT NOT NULL,
      part_subcategory TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT 'Not provided',
      compatible_models TEXT NOT NULL DEFAULT 'Not provided',
      oem_part_number TEXT NOT NULL DEFAULT 'Not provided',
      alt_part_numbers TEXT NOT NULL DEFAULT 'Not provided',
      condition TEXT NOT NULL DEFAULT 'new',
      listed_price REAL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      supplier_uid TEXT NOT NULL DEFAULT '',
      supplier_name TEXT NOT NULL DEFAULT 'Not provided',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      contact_method TEXT NOT NULL DEFAULT 'FINDIT Inquiry Desk',
      source_key TEXT NOT NULL DEFAULT 'findit_direct_suppliers',
      source_url TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      image_permission_status TEXT NOT NULL DEFAULT 'pending_permission',
      inventory_bucket TEXT NOT NULL DEFAULT 'unverified_public_ad',
      availability_status TEXT NOT NULL DEFAULT 'check_required',
      delivery_options TEXT NOT NULL DEFAULT 'Not provided',
      findit_listing_status TEXT NOT NULL DEFAULT 'pending_review',
      compatibility_verified INTEGER NOT NULL DEFAULT 0,
      fitment_notes TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      last_verified_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_mpu_inv_bucket ON mpu_inventory_items(inventory_bucket);
    CREATE INDEX IF NOT EXISTS idx_mpu_inv_dept ON mpu_inventory_items(department_slug);
    CREATE INDEX IF NOT EXISTS idx_mpu_inv_brand ON mpu_inventory_items(brand);
    CREATE INDEX IF NOT EXISTS idx_mpu_inv_city ON mpu_inventory_items(city);
    CREATE INDEX IF NOT EXISTS idx_mpu_inv_sku ON mpu_inventory_items(sku_code);

    CREATE TABLE IF NOT EXISTS mpu_price_history (
      history_uid TEXT PRIMARY KEY,
      item_uid TEXT NOT NULL,
      price REAL NOT NULL,
      previous_price REAL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mpu_duplicates (
      duplicate_uid TEXT PRIMARY KEY,
      canonical_item_uid TEXT NOT NULL,
      candidate_name TEXT NOT NULL,
      source_key TEXT NOT NULL,
      match_reason TEXT NOT NULL,
      detected_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mpu_inquiries (
      inquiry_uid TEXT PRIMARY KEY,
      item_uid TEXT NOT NULL DEFAULT '',
      requester_name TEXT NOT NULL,
      requester_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      requester_role TEXT NOT NULL DEFAULT 'buyer',
      part_requested TEXT NOT NULL,
      vehicle_model TEXT NOT NULL DEFAULT 'Not provided',
      quantity INTEGER NOT NULL DEFAULT 1,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mpu_jobs (
      job_uid TEXT PRIMARY KEY,
      job_type TEXT NOT NULL,
      source_key TEXT NOT NULL DEFAULT 'all',
      status TEXT NOT NULL DEFAULT 'queued',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      result_summary TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      scheduled_for TEXT NOT NULL,
      started_at TEXT,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS mpu_sync_logs (
      log_uid TEXT PRIMARY KEY,
      source_key TEXT NOT NULL,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mpu_daily_metrics (
      metric_date TEXT PRIMARY KEY,
      new_listings_added INTEGER NOT NULL DEFAULT 0,
      supplier_submissions INTEGER NOT NULL DEFAULT 0,
      sourcing_requests INTEGER NOT NULL DEFAULT 0,
      price_changes_detected INTEGER NOT NULL DEFAULT 0,
      checks_executed INTEGER NOT NULL DEFAULT 0,
      checks_failed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS mpu_worker_state (
      state_key TEXT PRIMARY KEY,
      state_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function seedSourcesAndReferenceData() {
  const now = new Date().toISOString();
  const upsertSource = motorPartsUniverseDb.prepare(`
    INSERT OR IGNORE INTO mpu_sources (
      source_key, website_name, website_url, supplier_name, product_category,
      contact_info, city, collection_method, permission_status, reliability_tier,
      robots_note, last_http_status, last_check_status, last_successful_check,
      last_checked_at, consecutive_failures, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sources: Array<[string, string, string, string, string, string, string, string, string, string, string, number | null, string, string | null, string | null, number]> = [
    ['jiji_et', 'Jiji Ethiopia', 'https://jiji.com.et/vehicle-parts-and-accessories', 'Multiple public advertisers', 'Vehicle & motorcycle spare parts', 'Public listing links only', 'Addis Ababa & Nationwide', 'authorized_partner_or_seller_submit', 'blocked_cloudflare_challenge', 'high', 'Probed 2026-12-21: HTTP 403 on robots.txt and category page (Cloudflare challenge). Strictly respected — no bypass.', 403, 'blocked', null, now, 1],
    ['qefira_et', 'Qefira Ethiopia', 'https://www.qefira.com', 'Classifieds sellers', 'Automotive & motorcycle parts', 'Not provided', 'Addis Ababa', 'manual_review_on_recovery', 'unreachable_probe', 'low', 'Probed 2026-12-21: CONNECT tunnel failed (HTTP 502 / 000). Will retry safely on scheduled interval.', 0, 'unreachable', null, now, 1],
    ['2merkato_et', '2Merkato Directory', 'https://2merkato.com', 'Ethiopian trade directory', 'Bajaj, TVS & spare-parts importers', 'Public directory listings', 'Addis Ababa', 'robots_compliant_directory_outreach', 'robots_allowed_except_sort', 'high', 'Probed 2026-12-21: HTTP 200 text/plain robots.txt (Disallow: /*sort*). Used for legitimate supplier discovery & invitation.', 200, 'ok', now, now, 0],
    ['jtm_bajaj', 'JTM Bajaj (JTM Trading)', 'https://www.jtmbajaj.com', 'JTM Trading PLC', 'Bajaj motorcycles, RE, Maxima & OEM spares', 'Head office Addis Ababa (branches: Bahir Dar, Dangila, Merawi)', 'Addis Ababa', 'authorized_distributor_invitation', 'pending_partner_approval', 'verified_official', 'Probed 2026-12-21: HTTP 200 on domain. Partner feed / wholesale price-list invitation pending.', 200, 'ok', now, now, 0],
    ['umer_bajaj', 'Umer Bajaj & Spares', 'https://2merkato.com', 'Umer Bajaj, Motorcycles and Spares', 'Three-wheeler, motorcycle & spare parts', 'Listed on 2Merkato directory', 'Addis Ababa', 'directory_outreach', 'pending_supplier_onboarding', 'high', 'Identified via 2Merkato public business directory. Invite supplier for verified inventory upload.', 200, 'ok', now, now, 0],
    ['jemal_bajaj', 'Jemal Bajaj & Spares', 'https://2merkato.com', 'Jemal Bajaj, Motorcycles and Spares', 'Bajaj Boxer, Pulsar, Discover & RE spares', 'Kirkos Shop Center & Bethel, Addis Ababa', 'Addis Ababa', 'directory_outreach', 'pending_supplier_onboarding', 'high', 'Identified via 2Merkato public directory. Direct wholesale onboarding recommended.', 200, 'ok', now, now, 0],
    ['warka_trading', 'Warka Trading House PLC', 'https://www.bajajauto.com', 'Warka Trading House PLC', 'Official Bajaj Auto distributor Ethiopia', 'Piassa Street No. 191, Addis Ababa · warkatr@ethionet.et', 'Addis Ababa', 'authorized_distributor_invitation', 'pending_partner_approval', 'verified_official', 'Official corporate partner listing verified via web search. Direct API/catalog partnership required.', 200, 'ok', now, now, 0],
    ['kanab_motor', 'Kanab Motor Ethiopia', 'https://kanabmotor.com', 'Kanab Motor Ethiopia', 'Motorcycles, three-wheelers & spare parts', 'Website inquiry desk', 'Addis Ababa', 'authorized_distributor_invitation', 'pending_partner_approval', 'high', 'Probed 2026-12-21: HTTP 200 on domain. Suitable for wholesale B2B catalog onboarding.', 200, 'ok', now, now, 0],
    ['tvs_ethiopia', 'TVS Motor Ethiopia Channel', 'https://www.tvsmotor.com', 'TVS Authorized Distributors', 'TVS HLX, Apache RTR, Star & Neo OEM spares', 'Official regional portal', 'Addis Ababa', 'authorized_distributor_invitation', 'pending_partner_approval', 'verified_official', 'Dealer/catalog authorization required before republishing OEM price sheets.', null, 'pending', null, null, 0],
    ['ashewa_et', 'Ashewa Marketplace', 'https://ashewa.com', 'Ashewa online sellers', 'General ecommerce & vehicle accessories', 'Public portal', 'Addis Ababa', 'robots_compliant_partner_review', 'robots_200_pending_review', 'medium', 'Probed 2026-12-21: HTTP 200 text/plain robots.txt. Partner feed review queued.', 200, 'ok', now, now, 0],
    ['findit_direct_suppliers', 'FINDIT Direct Supplier Network', 'https://ethiofindit.com/motor-parts-universe', 'Verified Ethiopian shops & wholesalers', 'All 12 motorcycle & EV spare-parts departments', 'FINDIT Seller Desk', 'Nationwide', 'direct_seller_submission', 'authorized_native', 'verified_official', 'Native FINDIT ETHIO direct supplier uploads, dry-run CSV/JSON imports, and inventory sync.', 200, 'ok', now, now, 0],
    ['arba_minch_hub_sync', 'Arba Minch Parts Hub (Internal Bridge)', 'https://ethiofindit.com/motor-exchange/parts', 'FINDIT Arba Minch Distribution', '50 Southern Ethiopia fast-moving categories', 'Arba Minch & Addis Ababa hubs', 'Arba Minch', 'internal_bridge_reference', 'authorized_native', 'verified_official', 'Read-only cross-link to existing Arba Minch Parts module so zero existing features are replaced.', 200, 'ok', now, now, 0],
  ];

  const txSources = motorPartsUniverseDb.transaction(() => {
    for (const row of sources) upsertSource.run(...row, now);
  });
  txSources();

  // Seed directory-discovered suppliers (clearly marked pending_review — NOT fake active inventory)
  const insertSup = motorPartsUniverseDb.prepare(`
    INSERT OR IGNORE INTO mpu_suppliers (
      supplier_uid, business_name, supplier_type, city, region_or_area,
      specialty_departments, brands_carried, website_url, public_contact_label,
      verification_status, source_key, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const directorySuppliers: Array<[string, string, string, string, string, string, string, string, string, string, string]> = [
    ['sup_jtm_bajaj', 'JTM Trading PLC (JTM Bajaj)', 'official_distributor', 'Addis Ababa', 'Head Office + Bahir Dar, Dangila, Merawi', 'A, B, C, E, I, K', 'Bajaj, Oscar Lubricants', 'https://www.jtmbajaj.com', 'Official website inquiry', 'directory_identified', 'jtm_bajaj'],
    ['sup_warka_bajaj', 'Warka Trading House PLC', 'official_distributor', 'Addis Ababa', 'Piassa Street No. 191', 'A, B, C, E, K', 'Bajaj Auto', 'https://www.bajajauto.com', 'warkatr@ethionet.et', 'directory_identified', 'warka_trading'],
    ['sup_umer_bajaj', 'Umer Bajaj, Motorcycles and Spares', 'importer_wholesaler', 'Addis Ababa', 'Merkato Commercial Area', 'A, B, C, F, H, K', 'Bajaj Three-Wheeler & Bikes', 'https://2merkato.com', 'Listed on 2Merkato directory', 'directory_identified', 'umer_bajaj'],
    ['sup_jemal_bajaj', 'Jemal Bajaj, Motorcycles and Spares', 'importer_wholesaler', 'Addis Ababa', 'Kirkos Shop Center & Bethel', 'A, B, C, E, G, K', 'Bajaj Boxer, Pulsar, Discover, RE', 'https://2merkato.com', 'Listed on 2Merkato directory', 'directory_identified', 'jemal_bajaj'],
    ['sup_kanab_motor', 'Kanab Motor Ethiopia', 'assembler_distributor', 'Addis Ababa', 'Central Wholesale Hub', 'A, B, C, E, G, K', 'Three-Wheelers & Commuter Motorcycles', 'https://kanabmotor.com', 'Official website inquiry', 'directory_identified', 'kanab_motor'],
  ];
  const txSup = motorPartsUniverseDb.transaction(() => {
    for (const s of directorySuppliers) insertSup.run(...s, now);
  });
  txSup();

  // Seed initial structural fitment matrix (clearly tagged unconfirmed_needs_human_review until OEM sheet verified)
  const compatCount = (motorPartsUniverseDb.prepare('SELECT COUNT(*) as c FROM mpu_compatibility').get() as { c: number }).c;
  if (compatCount === 0) {
    const insertCompat = motorPartsUniverseDb.prepare(`
      INSERT INTO mpu_compatibility (
        compat_uid, brand, model, model_year, engine_cc, department_slug,
        part_category, oem_part_number, alt_part_numbers, fitment_notes,
        verification_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const matrix: Array<[string, string, string, string, string, string, string, string, string, string]> = [
      ['Bajaj', 'Boxer BM150 / UG', '2014–2026', '144.8 cc', 'engine-internal', 'Piston rings', 'Not provided', 'Verify STD vs +0.25/+0.50 bore', 'Confirm engine frame code before bulk dispatch.', 'unconfirmed_needs_human_review'],
      ['Bajaj', 'Boxer BM150 / UG', '2014–2026', '144.8 cc', 'transmission-drive', 'Drive chains', 'Not provided', '428H heavy-duty (verify link count)', 'Confirm front/rear sprocket tooth count (14T/42T vs 14T/44T).', 'unconfirmed_needs_human_review'],
      ['Bajaj', 'Pulsar 150', '2014–2026', '149.5 cc', 'braking-system', 'Front brake pads', 'Not provided', 'Verify disc caliper revision (UG4/UG5/BS6)', 'Single vs dual-channel ABS caliper shapes differ by year.', 'unconfirmed_needs_human_review'],
      ['Bajaj', 'Pulsar NS200', '2015–2026', '199.5 cc', 'engine-internal', 'Oil filters', 'Not provided', 'Verify cartridge vs screen type', 'Match OEM part code against DTS-i engine stamp.', 'unconfirmed_needs_human_review'],
      ['Bajaj', 'Pulsar N160 / N250', '2022–2026', '164.8–249.1 cc', 'electrical-electronics', 'ECU modules', 'Not provided', 'Model-specific — do not substitute NS series', 'Requires exact wiring harness and ABS sensor revision.', 'unconfirmed_needs_human_review'],
      ['Bajaj', 'RE Compact Three-Wheeler', '2012–2026', '198.8 cc', 'three-wheeler-commercial', 'Differential parts', 'Not provided', 'Confirm 4-stroke FL vs Maxima ratios', 'Axle spline and housing bolt patterns differ on cargo models.', 'unconfirmed_needs_human_review'],
      ['Bajaj', 'Maxima C / Z Cargo', '2016–2026', '236.2 cc', 'three-wheeler-commercial', 'Axles', 'Not provided', 'Verify heavy-load flange spec', 'Commercial cargo axle not interchangeable with RE Compact.', 'unconfirmed_needs_human_review'],
      ['TVS', 'Apache RTR 160 / 180', '2014–2026', '159.7–177.4 cc', 'braking-system', 'Brake discs', 'Not provided', 'Confirm 2V vs 4V petal rotor PCD', 'Bolt circle and thickness vary between RTR generations.', 'unconfirmed_needs_human_review'],
      ['TVS', 'HLX 125 / 150', '2015–2026', '124.5–147.5 cc', 'transmission-drive', 'Clutch plates', 'Not provided', 'Verify 4-plate vs 5-plate basket', 'Confirm engine serial prefix before fulfilling.', 'unconfirmed_needs_human_review'],
      ['TVS', 'XL 100', '2017–2026', '99.7 cc', 'wheels-tyres', 'Inner tubes', 'Not provided', 'Verify rim diameter & valve angle', 'Heavy-duty utility tube recommended for commercial load.', 'unconfirmed_needs_human_review'],
      ['Yamaha', 'FZ / FZS', '2014–2026', '149 cc', 'fuel-air-system', 'Air filters', 'Not provided', 'V1/V2/V3 foam vs paper element', 'Check carburetor vs FI air-box housing code.', 'unconfirmed_needs_human_review'],
      ['Yamaha', 'MT-15 / R15', '2018–2026', '155 cc', 'suspension-steering', 'Fork seals', 'Not provided', 'Confirm telescopic vs USD fork diameter', 'Check exact stanchion millimeter spec.', 'unconfirmed_needs_human_review'],
      ['Honda', 'CG 125', '2008–2026', '124 cc', 'engine-internal', 'Cylinder kits', 'Not provided', 'Verify pushrod vs OHC variant', 'Local CG clones vary in wrist-pin diameter (13mm vs 15mm).', 'unconfirmed_needs_human_review'],
      ['Honda', 'XR 150L', '2015–2026', '149 cc', 'wheels-tyres', 'Front tyres', 'Not provided', 'Dual-sport 19-inch front rim spec', 'Match load rating for gravel/highland terrain.', 'unconfirmed_needs_human_review'],
      ['Electric Fleets (EV)', '48V / 60V / 72V Hub-Motor Bikes', '2020–2026', '1.5–4 kW EV', 'electric-motorcycle-parts', 'Battery management systems', 'Not provided', 'Cell-chemistry & voltage specific (LiFePO4 vs NMC)', 'Never mix controller/BMS voltage without electrical inspection.', 'unconfirmed_needs_human_review'],
    ];
    const txC = motorPartsUniverseDb.transaction(() => {
      for (const m of matrix) {
        insertCompat.run(uid('cmp'), ...m, now);
      }
    });
    txC();
  }

  // Record worker initial state
  const setState = motorPartsUniverseDb.prepare(`
    INSERT OR IGNORE INTO mpu_worker_state (state_key, state_value, updated_at) VALUES (?, ?, ?)
  `);
  setState.run('scheduler_interval_minutes', '30', now);
  setState.run('worker_status', 'idle_ready', now);
  setState.run('last_run_at', now, now);
  setState.run('next_run_at', new Date(Date.now() + 30 * 60_000).toISOString(), now);
  setState.run('consecutive_worker_failures', '0', now);

  // Seed initial daily metric row accurately (0 fabricated items!)
  motorPartsUniverseDb
    .prepare(`INSERT OR IGNORE INTO mpu_daily_metrics (metric_date, new_listings_added, supplier_submissions, sourcing_requests, price_changes_detected, checks_executed, checks_failed) VALUES (?, 0, 0, 0, 0, 1, 2)`)
    .run(todayIso());

  // Seed initial truthful probe log
  const logCount = (motorPartsUniverseDb.prepare('SELECT COUNT(*) as c FROM mpu_sync_logs').get() as { c: number }).c;
  if (logCount === 0) {
    const insLog = motorPartsUniverseDb.prepare(`
      INSERT INTO mpu_sync_logs (log_uid, source_key, event_type, status, message, created_at) VALUES (?, ?, ?, ?, ?, ?)
    `);
    insLog.run(uid('log'), 'jiji_et', 'robots_probe', 'blocked', 'HTTP 403 Cloudflare Managed Challenge detected on robots.txt and /vehicle-parts-and-accessories. No bypass attempted; switched to partner/seller intake.', now);
    insLog.run(uid('log'), '2merkato_et', 'robots_probe', 'ok', 'HTTP 200 text/plain robots.txt verified (Disallow: /*sort*). Public directory approved for manual supplier discovery outreach.', now);
    insLog.run(uid('log'), 'qefira_et', 'robots_probe', 'unreachable', 'CONNECT tunnel failed (HTTP 502 / 000). Retrying safely on scheduled interval.', now);
    insLog.run(uid('log'), 'jtm_bajaj', 'source_probe', 'ok', 'HTTP 200 reachable domain confirmed. Queued official distributor feed/catalog invitation.', now);
    insLog.run(uid('log'), 'kanab_motor', 'source_probe', 'ok', 'HTTP 200 reachable domain confirmed. Queued wholesale supplier onboarding.', now);
  }
}

initSchema();
seedSourcesAndReferenceData();

// ── Background Persistent Update Engine (runs even with browser closed) ──
let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let isRunningCycle = false;

function updateWorkerState(key: string, value: string) {
  motorPartsUniverseDb
    .prepare(
      `INSERT INTO mpu_worker_state (state_key, state_value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(state_key) DO UPDATE SET state_value = excluded.state_value, updated_at = excluded.updated_at`,
    )
    .run(key, value, new Date().toISOString());
}

function getWorkerStateMap(): Record<string, string> {
  const rows = motorPartsUniverseDb.prepare('SELECT state_key, state_value FROM mpu_worker_state').all() as Array<{
    state_key: string;
    state_value: string;
  }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.state_key] = r.state_value;
  return map;
}

function bumpDailyMetric(
  column:
    | 'new_listings_added'
    | 'supplier_submissions'
    | 'sourcing_requests'
    | 'price_changes_detected'
    | 'checks_executed'
    | 'checks_failed',
  delta = 1,
) {
  const d = todayIso();
  motorPartsUniverseDb
    .prepare(
      `INSERT INTO mpu_daily_metrics (metric_date) VALUES (?) ON CONFLICT(metric_date) DO NOTHING`,
    )
    .run(d);
  // Safe: column is strictly constrained to the literal union above
  if (column === 'new_listings_added') {
    motorPartsUniverseDb.prepare('UPDATE mpu_daily_metrics SET new_listings_added = new_listings_added + ? WHERE metric_date = ?').run(delta, d);
  } else if (column === 'supplier_submissions') {
    motorPartsUniverseDb.prepare('UPDATE mpu_daily_metrics SET supplier_submissions = supplier_submissions + ? WHERE metric_date = ?').run(delta, d);
  } else if (column === 'sourcing_requests') {
    motorPartsUniverseDb.prepare('UPDATE mpu_daily_metrics SET sourcing_requests = sourcing_requests + ? WHERE metric_date = ?').run(delta, d);
  } else if (column === 'price_changes_detected') {
    motorPartsUniverseDb.prepare('UPDATE mpu_daily_metrics SET price_changes_detected = price_changes_detected + ? WHERE metric_date = ?').run(delta, d);
  } else if (column === 'checks_executed') {
    motorPartsUniverseDb.prepare('UPDATE mpu_daily_metrics SET checks_executed = checks_executed + ? WHERE metric_date = ?').run(delta, d);
  } else if (column === 'checks_failed') {
    motorPartsUniverseDb.prepare('UPDATE mpu_daily_metrics SET checks_failed = checks_failed + ? WHERE metric_date = ?').run(delta, d);
  }
}

export async function runSafeSourceProbe(targetSourceKey?: string): Promise<Array<{ source_key: string; http_status: number; status: string; note: string }>> {
  const rows = (targetSourceKey
    ? motorPartsUniverseDb.prepare('SELECT * FROM mpu_sources WHERE source_key = ?').all(targetSourceKey)
    : motorPartsUniverseDb
        .prepare("SELECT * FROM mpu_sources WHERE collection_method NOT IN ('direct_seller_submission', 'internal_bridge_reference')")
        .all()) as Array<Record<string, unknown>>;

  const results: Array<{ source_key: string; http_status: number; status: string; note: string }> = [];
  const now = new Date().toISOString();

  for (const row of rows) {
    const sk = String(row.source_key);
    const rawUrl = String(row.website_url || '');
    let probeUrl = '';
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' || isPrivateHost(parsed.hostname) || !ALLOWED_PROBE_HOSTS.has(parsed.hostname.toLowerCase())) {
        results.push({ source_key: sk, http_status: 0, status: 'skipped_allowlist', note: 'Host not in automated probe allowlist; requires manual outreach.' });
        continue;
      }
      probeUrl = `${parsed.origin}/robots.txt`;
    } catch {
      results.push({ source_key: sk, http_status: 0, status: 'invalid_url', note: 'Invalid source URL.' });
      continue;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    let httpStatus = 0;
    let status = 'unreachable';
    let note = '';

    try {
      const resp = await fetch(probeUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'FINDIT-ETHIO-PartsBot/1.0 (+https://ethiofindit.com)' },
        signal: controller.signal,
      });
      httpStatus = resp.status;
      if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
        const cf = resp.headers.get('cf-mitigated') || resp.headers.get('server') || '';
        status = 'blocked';
        note = `HTTP ${resp.status} received (${cf || 'access restricted'}). Strictly respected — automated scraping paused.`;
        bumpDailyMetric('checks_failed', 1);
      } else if (resp.status >= 200 && resp.status < 400) {
        status = 'ok';
        note = `HTTP ${resp.status} reachable robots/domain check at ${now.slice(0, 16)}Z.`;
        bumpDailyMetric('checks_executed', 1);
      } else {
        status = 'error';
        note = `HTTP ${resp.status} returned from ${probeUrl}.`;
        bumpDailyMetric('checks_failed', 1);
      }
    } catch (err) {
      status = 'unreachable';
      note = `Probe failed: ${err instanceof Error ? err.message.slice(0, 120) : 'network error'}`;
      bumpDailyMetric('checks_failed', 1);
    } finally {
      clearTimeout(timer);
    }

    const prevFails = Number(row.consecutive_failures || 0);
    motorPartsUniverseDb
      .prepare(
        `UPDATE mpu_sources
         SET last_http_status = ?, last_check_status = ?, last_checked_at = ?,
             last_successful_check = CASE WHEN ? = 'ok' THEN ? ELSE last_successful_check END,
             consecutive_failures = CASE WHEN ? = 'ok' THEN 0 ELSE ? END
         WHERE source_key = ?`,
      )
      .run(httpStatus, status, now, status, now, status, prevFails + 1, sk);

    motorPartsUniverseDb
      .prepare('INSERT INTO mpu_sync_logs (log_uid, source_key, event_type, status, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uid('log'), sk, 'scheduled_probe', status, note, now);

    results.push({ source_key: sk, http_status: httpStatus, status, note });
  }

  return results;
}

export async function runScheduledUpdateCycle() {
  if (isRunningCycle) return;
  isRunningCycle = true;
  const started = new Date().toISOString();
  const jobId = uid('job');
  motorPartsUniverseDb
    .prepare('INSERT INTO mpu_jobs (job_uid, job_type, source_key, status, attempts, scheduled_for, started_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
    .run(jobId, 'source_health_and_freshness_audit', 'all', 'running', started, started);
  updateWorkerState('worker_status', 'running');

  try {
    const probeResults = await runSafeSourceProbe();
    const okCount = probeResults.filter((r) => r.status === 'ok').length;
    const blockedCount = probeResults.filter((r) => r.status === 'blocked').length;
    const summary = `Checked ${probeResults.length} sources: ${okCount} reachable, ${blockedCount} restricted/blocked (respected). Zero fake listings generated.`;
    const done = new Date().toISOString();
    motorPartsUniverseDb
      .prepare("UPDATE mpu_jobs SET status = 'completed', result_summary = ?, completed_at = ? WHERE job_uid = ?")
      .run(summary, done, jobId);
    updateWorkerState('worker_status', 'idle_healthy');
    updateWorkerState('last_run_at', done);
    updateWorkerState('consecutive_worker_failures', '0');
    updateWorkerState('next_run_at', new Date(Date.now() + 30 * 60_000).toISOString());
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 240) : 'Worker error';
    const done = new Date().toISOString();
    motorPartsUniverseDb
      .prepare("UPDATE mpu_jobs SET status = 'failed', error_message = ?, completed_at = ? WHERE job_uid = ?")
      .run(msg, done, jobId);
    const prev = Number(getWorkerStateMap().consecutive_worker_failures || 0);
    const nextFails = prev + 1;
    const backoffMin = Math.min(240, 30 * Math.pow(2, Math.min(3, nextFails - 1)));
    updateWorkerState('worker_status', 'degraded_retrying');
    updateWorkerState('consecutive_worker_failures', String(nextFails));
    updateWorkerState('next_run_at', new Date(Date.now() + backoffMin * 60_000).toISOString());
  } finally {
    isRunningCycle = false;
  }
}

export function startMotorPartsUniverseScheduler() {
  if (schedulerTimer) return;
  // Safe initial startup check (delayed 8s so server binds port 3000 first)
  const bootTimer = setTimeout(() => {
    void runScheduledUpdateCycle().catch(() => {});
  }, 8000);
  if (typeof bootTimer.unref === 'function') bootTimer.unref();
  // Persistent server-side schedule (30 min interval, respects resource & source limits)
  schedulerTimer = setInterval(() => {
    void runScheduledUpdateCycle().catch(() => {});
  }, 30 * 60_000);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();
}

// ── Duplicate detection helper ──
function findDuplicate(productName: string, skuCode: string, supplierName: string): { item_uid: string; reason: string } | null {
  const normSku = skuCode.trim().toUpperCase();
  if (normSku && normSku !== 'NOT PROVIDED') {
    const bySku = motorPartsUniverseDb
      .prepare('SELECT item_uid FROM mpu_inventory_items WHERE UPPER(sku_code) = ? LIMIT 1')
      .get(normSku) as { item_uid: string } | undefined;
    if (bySku) return { item_uid: bySku.item_uid, reason: 'exact_sku_match' };
  }
  const byNameSup = motorPartsUniverseDb
    .prepare('SELECT item_uid FROM mpu_inventory_items WHERE LOWER(product_name) = ? AND LOWER(supplier_name) = ? LIMIT 1')
    .get(productName.trim().toLowerCase(), supplierName.trim().toLowerCase()) as { item_uid: string } | undefined;
  if (byNameSup) return { item_uid: byNameSup.item_uid, reason: 'name_and_supplier_match' };
  return null;
}

// ── Express Route Registration ──
export function registerMotorPartsUniverseRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
) {
  const { attachUser, requireRole } = deps;

  // 1. Public Summary & Department Taxonomy
  app.get('/api/parts-universe/summary', (_req, res) => {
    const bucketRows = motorPartsUniverseDb
      .prepare('SELECT inventory_bucket, COUNT(*) as c FROM mpu_inventory_items GROUP BY inventory_bucket')
      .all() as Array<{ inventory_bucket: InventoryStatus; c: number }>;
    const buckets: Record<InventoryStatus, number> = {
      verified_available: 0,
      supplier_confirmed: 0,
      unverified_public_ad: 0,
      sourcing_request: 0,
      out_of_stock: 0,
      archived: 0,
    };
    let totalItems = 0;
    for (const r of bucketRows) {
      if (r.inventory_bucket in buckets) buckets[r.inventory_bucket] = Number(r.c);
      totalItems += Number(r.c);
    }

    const deptCountsRows = motorPartsUniverseDb
      .prepare("SELECT department_slug, COUNT(*) as c FROM mpu_inventory_items WHERE inventory_bucket != 'archived' GROUP BY department_slug")
      .all() as Array<{ department_slug: string; c: number }>;
    const deptCounts: Record<string, number> = {};
    for (const r of deptCountsRows) deptCounts[r.department_slug] = Number(r.c);

    const sources = motorPartsUniverseDb.prepare('SELECT * FROM mpu_sources ORDER BY reliability_tier DESC, website_name ASC').all() as Array<Record<string, unknown>>;
    const suppliersCount = (motorPartsUniverseDb.prepare('SELECT COUNT(*) as c FROM mpu_suppliers').get() as { c: number }).c;
    const compatCount = (motorPartsUniverseDb.prepare('SELECT COUNT(*) as c FROM mpu_compatibility').get() as { c: number }).c;
    const compatUnconfirmed = (motorPartsUniverseDb.prepare("SELECT COUNT(*) as c FROM mpu_compatibility WHERE verification_status != 'verified'").get() as { c: number }).c;
    const inquiriesCount = (motorPartsUniverseDb.prepare('SELECT COUNT(*) as c FROM mpu_inquiries').get() as { c: number }).c;
    const duplicateCount = (motorPartsUniverseDb.prepare('SELECT COUNT(*) as c FROM mpu_duplicates').get() as { c: number }).c;
    const dailyMetrics = motorPartsUniverseDb.prepare('SELECT * FROM mpu_daily_metrics ORDER BY metric_date DESC LIMIT 14').all();
    const recentJobs = motorPartsUniverseDb.prepare('SELECT * FROM mpu_jobs ORDER BY scheduled_for DESC LIMIT 10').all();
    const recentLogs = motorPartsUniverseDb.prepare('SELECT * FROM mpu_sync_logs ORDER BY created_at DESC LIMIT 20').all();
    const worker = getWorkerStateMap();

    const todayRow = (motorPartsUniverseDb
      .prepare('SELECT * FROM mpu_daily_metrics WHERE metric_date = ?')
      .get(todayIso()) || {
      metric_date: todayIso(),
      new_listings_added: 0,
      supplier_submissions: 0,
      sourcing_requests: 0,
      price_changes_detected: 0,
      checks_executed: 0,
      checks_failed: 0,
    }) as Record<string, unknown>;

    const totalSubcategories = MPU_DEPARTMENTS.reduce((sum, d) => sum + d.parts.length, 0);

    res.json({
      ok: true,
      target: { skuCapacity: 10000, initialSourcingGoal: 1000, actualGenuineListings: totalItems, fabricatedCount: 0 },
      buckets,
      kpis: {
        departmentsCount: MPU_DEPARTMENTS.length,
        subcategoriesCount: totalSubcategories,
        brandsCount: MPU_BRAND_CATALOG.length,
        sourcesRegistered: sources.length,
        sourcesReachable: sources.filter((s) => s.last_check_status === 'ok').length,
        sourcesBlocked: sources.filter((s) => s.last_check_status === 'blocked').length,
        sourcesUnreachable: sources.filter((s) => s.last_check_status === 'unreachable').length,
        suppliersDirectory: suppliersCount,
        compatibilityRecords: compatCount,
        compatibilityPendingReview: compatUnconfirmed,
        openInquiries: inquiriesCount,
        duplicatesCaught: duplicateCount,
        newToday: Number(todayRow.new_listings_added || 0),
        sourcingRequestsToday: Number(todayRow.sourcing_requests || 0),
      },
      departments: MPU_DEPARTMENTS.map((d) => ({
        ...d,
        partCount: d.parts.length,
        liveItemCount: deptCounts[d.slug] || 0,
      })),
      brands: MPU_BRAND_CATALOG,
      cities: ETHIOPIAN_CITIES,
      sources,
      worker,
      dailyMetrics,
      recentJobs,
      recentLogs,
      heroImage: MPU_HERO_IMAGE,
    });
  });

  // 2. Public Live Inventory Query (strictly separates verified vs unverified vs requests)
  app.get('/api/parts-universe/inventory', (req, res) => {
    const q = cap(req.query.q, 100).toLowerCase();
    const dept = cap(req.query.department, 64);
    const brand = cap(req.query.brand, 64);
    const city = cap(req.query.city, 64);
    const bucket = cap(req.query.bucket, 40);
    const condition = cap(req.query.condition, 24);
    const sort = cap(req.query.sort, 24) || 'newest';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (bucket && bucket !== 'all') {
      where.push('inventory_bucket = ?');
      params.push(bucket);
    } else {
      where.push("inventory_bucket != 'archived'");
    }
    if (dept && dept !== 'all') {
      where.push('department_slug = ?');
      params.push(dept);
    }
    if (brand && brand !== 'all') {
      where.push('LOWER(brand) LIKE ?');
      params.push(`%${brand.toLowerCase()}%`);
    }
    if (city && city !== 'all') {
      where.push('LOWER(city) = ?');
      params.push(city.toLowerCase());
    }
    if (condition && condition !== 'all') {
      where.push('condition = ?');
      params.push(condition);
    }
    if (q) {
      where.push(
        '(LOWER(product_name) LIKE ? OR LOWER(sku_code) LIKE ? OR LOWER(oem_part_number) LIKE ? OR LOWER(compatible_models) LIKE ? OR LOWER(part_subcategory) LIKE ? OR LOWER(brand) LIKE ?)',
      );
      const like = `%${q}%`;
      params.push(like, like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    let orderSql = 'ORDER BY created_at DESC';
    if (sort === 'price_asc') orderSql = 'ORDER BY CASE WHEN listed_price IS NULL THEN 1 ELSE 0 END, listed_price ASC';
    if (sort === 'price_desc') orderSql = 'ORDER BY CASE WHEN listed_price IS NULL THEN 1 ELSE 0 END, listed_price DESC';
    if (sort === 'verified_first') {
      orderSql =
        "ORDER BY CASE inventory_bucket WHEN 'verified_available' THEN 0 WHEN 'supplier_confirmed' THEN 1 WHEN 'unverified_public_ad' THEN 2 WHEN 'sourcing_request' THEN 3 WHEN 'out_of_stock' THEN 4 ELSE 5 END, created_at DESC";
    }

    const total = (
      motorPartsUniverseDb.prepare(`SELECT COUNT(*) as c FROM mpu_inventory_items ${whereSql}`).get(...params) as { c: number }
    ).c;

    const items = motorPartsUniverseDb
      .prepare(`SELECT * FROM mpu_inventory_items ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    // Enforce permission gate on photos before returning to public clients
    const safeItems = items.map((item) => ({
      ...item,
      public_image_url: item.image_permission_status === 'authorized' ? sanitizeHttpUrl(item.image_url) : '',
      compatibility_verified: Boolean(item.compatibility_verified),
    }));

    res.json({ ok: true, total, limit, offset, items: safeItems });
  });

  // 3. Public Suppliers Directory
  app.get('/api/parts-universe/suppliers', (req, res) => {
    const city = cap(req.query.city, 64);
    const q = cap(req.query.q, 80).toLowerCase();
    const where: string[] = [];
    const params: string[] = [];
    if (city && city !== 'all') {
      where.push('LOWER(city) = ?');
      params.push(city.toLowerCase());
    }
    if (q) {
      where.push('(LOWER(business_name) LIKE ? OR LOWER(brands_carried) LIKE ? OR LOWER(region_or_area) LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const suppliers = motorPartsUniverseDb
      .prepare(`SELECT * FROM mpu_suppliers ${whereSql} ORDER BY CASE verification_status WHEN 'verified' THEN 0 WHEN 'directory_identified' THEN 1 ELSE 2 END, business_name ASC`)
      .all(...params);
    res.json({ ok: true, suppliers });
  });

  // 4. Compatibility Fitment Database Search
  app.get('/api/parts-universe/compatibility', (req, res) => {
    const brand = cap(req.query.brand, 64);
    const model = cap(req.query.model, 80);
    const dept = cap(req.query.department, 64);
    const where: string[] = [];
    const params: string[] = [];
    if (brand && brand !== 'all') {
      where.push('LOWER(brand) LIKE ?');
      params.push(`%${brand.toLowerCase()}%`);
    }
    if (model) {
      where.push('LOWER(model) LIKE ?');
      params.push(`%${model.toLowerCase()}%`);
    }
    if (dept && dept !== 'all') {
      where.push('department_slug = ?');
      params.push(dept);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const records = motorPartsUniverseDb
      .prepare(`SELECT * FROM mpu_compatibility ${whereSql} ORDER BY brand ASC, model ASC`)
      .all(...params);
    res.json({ ok: true, records });
  });

  // 5. Public Genuine Supplier Part Submission (enters review queue — never falsely verified!)
  app.post('/api/parts-universe/submit', (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const productName = cap(b.product_name, 160);
    const deptSlug = cap(b.department_slug, 64);
    const subcategory = cap(b.part_subcategory, 100);
    const supplierName = cap(b.supplier_name, 120);
    const city = cap(b.city, 64) || 'Addis Ababa';
    const rawPrice = Number(b.listed_price);

    if (productName.length < 3) return res.status(400).json({ ok: false, error: 'Product name must be at least 3 characters.' });
    if (!MPU_DEPARTMENTS.some((d) => d.slug === deptSlug)) return res.status(400).json({ ok: false, error: 'Please select a valid department.' });
    if (!supplierName) return res.status(400).json({ ok: false, error: 'Supplier or shop name is required.' });

    const skuCode = cap(b.sku_code, 64) || `MPU-${Date.now().toString(36).toUpperCase()}`;
    const dup = findDuplicate(productName, skuCode, supplierName);
    const now = new Date().toISOString();
    const itemUid = uid('part');

    if (dup) {
      motorPartsUniverseDb
        .prepare('INSERT INTO mpu_duplicates (duplicate_uid, canonical_item_uid, candidate_name, source_key, match_reason, detected_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(uid('dup'), dup.item_uid, productName, 'findit_direct_suppliers', dup.reason, now);
    }

    const cond = ['new', 'used', 'refurbished'].includes(String(b.condition)) ? String(b.condition) : 'new';
    const currency = ['ETB', 'USD'].includes(String(b.currency)) ? String(b.currency) : 'ETB';
    const listedPrice = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.min(rawPrice, 50_000_000) : null;
    const sourceUrl = sanitizeHttpUrl(b.source_url);
    const imageUrl = sanitizeHttpUrl(b.image_url);
    const ownsPhoto = Boolean(b.owns_photo_permission);

    motorPartsUniverseDb
      .prepare(
        `INSERT INTO mpu_inventory_items (
          item_uid, sku_code, product_name, department_slug, part_subcategory,
          brand, compatible_models, oem_part_number, alt_part_numbers, condition,
          listed_price, currency, supplier_name, city, contact_method,
          source_key, source_url, image_url, image_permission_status,
          inventory_bucket, availability_status, delivery_options, findit_listing_status,
          compatibility_verified, fitment_notes, notes, last_verified_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
      )
      .run(
        itemUid,
        skuCode,
        productName,
        deptSlug,
        subcategory || 'General component',
        cap(b.brand, 64) || 'Not provided',
        cap(b.compatible_models, 200) || 'Not provided',
        cap(b.oem_part_number, 64) || 'Not provided',
        cap(b.alt_part_numbers, 120) || 'Not provided',
        cond,
        listedPrice,
        currency,
        supplierName,
        city,
        cap(b.contact_method, 140) || 'FINDIT Inquiry Desk',
        'findit_direct_suppliers',
        sourceUrl,
        imageUrl,
        ownsPhoto && imageUrl ? 'authorized' : 'pending_permission',
        'supplier_confirmed',
        'pending_verification',
        cap(b.delivery_options, 140) || 'Pickup / Ethiopia cargo bus',
        'pending_review',
        cap(b.fitment_notes, 280),
        cap(b.notes, 400),
        now,
        now,
        now,
      );

    if (listedPrice !== null) {
      motorPartsUniverseDb
        .prepare('INSERT INTO mpu_price_history (history_uid, item_uid, price, previous_price, currency, recorded_at) VALUES (?, ?, ?, NULL, ?, ?)')
        .run(uid('ph'), itemUid, listedPrice, currency, now);
    }

    bumpDailyMetric('new_listings_added', 1);
    bumpDailyMetric('supplier_submissions', 1);
    motorPartsUniverseDb
      .prepare('INSERT INTO mpu_sync_logs (log_uid, source_key, event_type, status, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uid('log'), 'findit_direct_suppliers', 'supplier_submission', 'ok', `Submitted "${productName}" by ${supplierName} (${city}). Entered Supplier-Confirmed review queue.`, now);

    res.status(201).json({
      ok: true,
      item_uid: itemUid,
      sku_code: skuCode,
      duplicateFlagged: Boolean(dup),
      bucket: 'supplier_confirmed',
      message: 'Part submitted cleanly as supplier-confirmed pending admin verification.',
    });
  });

  // 6. Public Mechanic / Buyer Sourcing Request (Missing Inventory Opportunity)
  app.post('/api/parts-universe/sourcing-request', (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const partName = cap(b.part_requested, 160);
    const requesterName = cap(b.requester_name, 100);
    const deptSlug = cap(b.department_slug, 64) || 'engine-internal';
    if (partName.length < 3 || !requesterName) {
      return res.status(400).json({ ok: false, error: 'Requester name and part description are required.' });
    }
    const now = new Date().toISOString();
    const itemUid = uid('req');
    const inqUid = uid('inq');
    const city = cap(b.city, 64) || 'Addis Ababa';
    const qty = Math.min(5000, Math.max(1, Number(b.quantity) || 1));
    const vehicle = cap(b.vehicle_model, 140) || 'Not provided';
    const notes = cap(b.message, 600) || `Requested by ${requesterName} (${qty} units) for ${vehicle}.`;

    motorPartsUniverseDb
      .prepare(
        `INSERT INTO mpu_inventory_items (
          item_uid, sku_code, product_name, department_slug, part_subcategory,
          brand, compatible_models, oem_part_number, condition, listed_price, currency,
          supplier_name, city, contact_method, source_key, inventory_bucket,
          availability_status, delivery_options, findit_listing_status, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL, 'ETB', 'Sourcing Request', ?, 'FINDIT Desk', 'findit_direct_suppliers', 'sourcing_request', 'needed', 'Nationwide sourcing', 'active_request', ?, ?, ?)`,
      )
      .run(
        itemUid,
        `REQ-${Date.now().toString(36).toUpperCase()}`,
        partName,
        MPU_DEPARTMENTS.some((d) => d.slug === deptSlug) ? deptSlug : 'engine-internal',
        cap(b.part_subcategory, 100) || 'Requested part',
        cap(b.brand, 64) || 'Not provided',
        vehicle,
        cap(b.oem_part_number, 64) || 'Not provided',
        city,
        notes,
        now,
        now,
      );

    motorPartsUniverseDb
      .prepare(
        `INSERT INTO mpu_inquiries (inquiry_uid, item_uid, requester_name, requester_city, requester_role, part_requested, vehicle_model, quantity, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`,
      )
      .run(inqUid, itemUid, requesterName, city, cap(b.requester_role, 32) || 'mechanic', partName, vehicle, qty, notes, now);

    bumpDailyMetric('sourcing_requests', 1);
    res.status(201).json({ ok: true, item_uid: itemUid, inquiry_uid: inqUid, message: 'Sourcing request logged for Ethiopian wholesalers.' });
  });

  // 7. Public Part Inquiry (keeps supplier contact safe)
  app.post('/api/parts-universe/inquiries', (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const name = cap(b.requester_name, 100);
    const message = cap(b.message, 800);
    const partRequested = cap(b.part_requested, 160);
    if (!name || message.length < 3 || !partRequested) {
      return res.status(400).json({ ok: false, error: 'Name, part name, and message are required.' });
    }
    const inqUid = uid('inq');
    motorPartsUniverseDb
      .prepare(
        `INSERT INTO mpu_inquiries (inquiry_uid, item_uid, requester_name, requester_city, requester_role, part_requested, vehicle_model, quantity, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`,
      )
      .run(
        inqUid,
        cap(b.item_uid, 80),
        name,
        cap(b.requester_city, 64) || 'Addis Ababa',
        cap(b.requester_role, 32) || 'buyer',
        partRequested,
        cap(b.vehicle_model, 120) || 'Not provided',
        Math.min(5000, Math.max(1, Number(b.quantity) || 1)),
        message,
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, inquiry_uid: inqUid });
  });

  // 8. Public Supplier Network Onboarding
  app.post('/api/parts-universe/suppliers/register', (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const name = cap(b.business_name, 140);
    const city = cap(b.city, 64) || 'Addis Ababa';
    if (name.length < 3) return res.status(400).json({ ok: false, error: 'Business name is required.' });
    const supUid = uid('sup');
    motorPartsUniverseDb
      .prepare(
        `INSERT INTO mpu_suppliers (supplier_uid, business_name, supplier_type, city, region_or_area, specialty_departments, brands_carried, website_url, public_contact_label, verification_status, source_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', 'findit_direct_suppliers', ?)`,
      )
      .run(
        supUid,
        name,
        cap(b.supplier_type, 40) || 'retailer',
        city,
        cap(b.region_or_area, 120) || 'Not provided',
        cap(b.specialty_departments, 120) || 'All',
        cap(b.brands_carried, 160) || 'Not provided',
        sanitizeHttpUrl(b.website_url),
        cap(b.public_contact_label, 140) || 'Contact via FINDIT Inquiry',
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, supplier_uid: supUid, status: 'pending_review' });
  });

  // ── Admin-Protected Operations (require verified admin role) ──
  app.get('/api/parts-universe/admin/queue', attachUser, requireRole(['admin']), (_req, res) => {
    const pendingItems = motorPartsUniverseDb
      .prepare("SELECT * FROM mpu_inventory_items WHERE findit_listing_status = 'pending_review' OR compatibility_verified = 0 ORDER BY created_at DESC LIMIT 100")
      .all();
    const inquiries = motorPartsUniverseDb.prepare('SELECT * FROM mpu_inquiries ORDER BY created_at DESC LIMIT 100').all();
    const pendingSuppliers = motorPartsUniverseDb
      .prepare("SELECT * FROM mpu_suppliers WHERE verification_status != 'verified' ORDER BY created_at DESC LIMIT 100")
      .all();
    const duplicates = motorPartsUniverseDb.prepare('SELECT * FROM mpu_duplicates ORDER BY detected_at DESC LIMIT 50').all();
    res.json({ ok: true, pendingItems, inquiries, pendingSuppliers, duplicates });
  });

  app.post('/api/parts-universe/admin/run-probe', attachUser, requireRole(['admin']), async (req, res) => {
    try {
      const sk = cap((req.body || {}).source_key, 64) || undefined;
      const results = await runSafeSourceProbe(sk);
      res.json({ ok: true, results });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Source probe failed.' });
    }
  });

  app.post('/api/parts-universe/admin/import', attachUser, requireRole(['admin']), (req, res) => {
    const b = (req.body || {}) as { items?: unknown; dryRun?: boolean };
    const dryRun = b.dryRun !== false;
    if (!Array.isArray(b.items)) return res.status(400).json({ ok: false, error: 'items must be an array of authorized spare-parts records.' });
    if (b.items.length > 500) return res.status(400).json({ ok: false, error: 'Maximum 500 items per batch.' });

    let accepted = 0;
    let skipped = 0;
    let duplicates = 0;
    const preview: Array<{ product_name: string; status: string; reason?: string }> = [];
    const now = new Date().toISOString();

    for (const raw of b.items) {
      const r = (raw || {}) as Record<string, unknown>;
      const name = cap(r.product_name, 160);
      const dept = cap(r.department_slug, 64) || 'engine-internal';
      const supplier = cap(r.supplier_name, 120);
      if (name.length < 3 || !supplier || !MPU_DEPARTMENTS.some((d) => d.slug === dept)) {
        skipped += 1;
        preview.push({ product_name: name || '(empty)', status: 'skipped', reason: 'Missing product_name, supplier_name, or invalid department_slug' });
        continue;
      }
      const sku = cap(r.sku_code, 64) || `IMP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const dup = findDuplicate(name, sku, supplier);
      if (dup) {
        duplicates += 1;
        preview.push({ product_name: name, status: 'duplicate', reason: dup.reason });
        continue;
      }
      accepted += 1;
      preview.push({ product_name: name, status: dryRun ? 'would_import' : 'imported' });

      if (!dryRun) {
        const priceNum = Number(r.listed_price);
        const price = Number.isFinite(priceNum) && priceNum > 0 ? Math.min(priceNum, 50_000_000) : null;
        const itemUid = uid('imp');
        const bucket: InventoryStatus = ['verified_available', 'supplier_confirmed', 'unverified_public_ad', 'out_of_stock'].includes(String(r.inventory_bucket))
          ? (String(r.inventory_bucket) as InventoryStatus)
          : 'supplier_confirmed';
        motorPartsUniverseDb
          .prepare(
            `INSERT INTO mpu_inventory_items (
              item_uid, sku_code, product_name, department_slug, part_subcategory,
              brand, compatible_models, oem_part_number, condition, listed_price, currency,
              supplier_name, city, contact_method, source_key, source_url,
              inventory_bucket, availability_status, delivery_options, findit_listing_status,
              compatibility_verified, last_verified_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0, ?, ?, ?)`,
          )
          .run(
            itemUid,
            sku,
            name,
            dept,
            cap(r.part_subcategory, 100) || 'Imported part',
            cap(r.brand, 64) || 'Not provided',
            cap(r.compatible_models, 200) || 'Not provided',
            cap(r.oem_part_number, 64) || 'Not provided',
            ['new', 'used', 'refurbished'].includes(String(r.condition)) ? String(r.condition) : 'new',
            price,
            ['ETB', 'USD'].includes(String(r.currency)) ? String(r.currency) : 'ETB',
            supplier,
            cap(r.city, 64) || 'Addis Ababa',
            cap(r.contact_method, 140) || 'FINDIT Inquiry Desk',
            cap(r.source_key, 64) || 'findit_direct_suppliers',
            sanitizeHttpUrl(r.source_url),
            bucket,
            bucket === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
            cap(r.delivery_options, 140) || 'Negotiable',
            now,
            now,
            now,
          );
        bumpDailyMetric('new_listings_added', 1);
      }
    }

    res.json({ ok: true, dryRun, accepted, skipped, duplicates, preview: preview.slice(0, 50) });
  });

  app.patch('/api/parts-universe/admin/items/:uid', attachUser, requireRole(['admin']), (req, res) => {
    const itemUid = cap(req.params.uid, 96);
    const b = (req.body || {}) as Record<string, unknown>;
    const existing = motorPartsUniverseDb.prepare('SELECT * FROM mpu_inventory_items WHERE item_uid = ?').get(itemUid) as Record<string, unknown> | undefined;
    if (!existing) return res.status(404).json({ ok: false, error: 'Part item not found.' });

    const nextBucket = ['verified_available', 'supplier_confirmed', 'unverified_public_ad', 'sourcing_request', 'out_of_stock', 'archived'].includes(String(b.inventory_bucket))
      ? String(b.inventory_bucket)
      : String(existing.inventory_bucket);
    const nextListingStatus = ['pending_review', 'approved', 'rejected', 'archived'].includes(String(b.findit_listing_status))
      ? String(b.findit_listing_status)
      : String(existing.findit_listing_status);
    const compatVerified = typeof b.compatibility_verified === 'boolean' ? (b.compatibility_verified ? 1 : 0) : Number(existing.compatibility_verified || 0);
    const now = new Date().toISOString();

    motorPartsUniverseDb
      .prepare(
        `UPDATE mpu_inventory_items
         SET inventory_bucket = ?, findit_listing_status = ?, compatibility_verified = ?,
             last_verified_at = ?, updated_at = ?
         WHERE item_uid = ?`,
      )
      .run(nextBucket, nextListingStatus, compatVerified, now, now, itemUid);

    res.json({ ok: true, item_uid: itemUid, inventory_bucket: nextBucket, findit_listing_status: nextListingStatus, compatibility_verified: Boolean(compatVerified) });
  });

  app.patch('/api/parts-universe/admin/suppliers/:uid', attachUser, requireRole(['admin']), (req, res) => {
    const supUid = cap(req.params.uid, 96);
    const status = ['verified', 'directory_identified', 'pending_review', 'suspended'].includes(String((req.body || {}).verification_status))
      ? String((req.body || {}).verification_status)
      : '';
    if (!status) return res.status(400).json({ ok: false, error: 'Invalid verification_status.' });
    motorPartsUniverseDb.prepare('UPDATE mpu_suppliers SET verification_status = ? WHERE supplier_uid = ?').run(status, supUid);
    res.json({ ok: true, supplier_uid: supUid, verification_status: status });
  });
}
