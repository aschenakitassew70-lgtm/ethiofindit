import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  FINDIT_DEPARTMENTS,
  normalizeCityOrigin,
  parseAttributesObject,
  resolveCategorySlugFromDepartment,
  resolveDepartmentFromCategorySlug,
} from '../lib/catalogSchema.ts';
import { db } from './db.ts';

interface AuthedReq extends Request {
  user?: {
    id: number;
    name: string;
    email: string;
    role: 'buyer' | 'seller' | 'admin';
    phone?: string;
    city?: string;
    country?: string;
    seller_verified?: boolean;
    seller_profile?: {
      business_name?: string;
      application_status?: string;
    } | null;
  };
}

function safeImageUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('/src/assets/images/') || s.startsWith('/uploads/') || s.startsWith('/assets/')) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function isAllowedJijiUrl(raw: string): { ok: boolean; normalized: string; reason?: string } {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, normalized: '', reason: 'URL must use https:// or http://.' };
    }
    const host = parsed.hostname.toLowerCase();
    const allowed =
      host === 'jiji.com.et' ||
      host.endsWith('.jiji.com.et') ||
      host === 'jiji.et' ||
      host.endsWith('.jiji.et');
    if (!allowed) {
      return { ok: false, normalized: '', reason: 'Only jiji.com.et / jiji.et URLs are accepted in the Jiji Sourcing Queue.' };
    }
    parsed.hash = '';
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, normalized: '', reason: 'Invalid URL format.' };
  }
}

function ensureColumn(table: string, col: string, defSql: string): void {
  const cols = db.pragma(`table_info(${table})`) as Array<{ name: string }>;
  if (!cols.some((c) => c.name === col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${defSql}`);
  }
}

function inferDepartmentFromText(text: string): string {
  const s = String(text || '').toLowerCase();
  if (/coffee|yirgacheffe|sidamo|honey|wine|spice|berbere|tej|bunna/.test(s)) return 'Coffee, Honey & Wine';
  if (/solar|panel|inverter|battery|generator|pump|tractor|irrigation|cement|rebar|machine/.test(s)) return 'Industrial & Solar';
  if (/house|apartment|villa|condo|real estate|rent|bedroom|sqm|land|plot|office space/.test(s)) return 'Real Estate';
  if (/car|toyota|suzuki|hyundai|byd|ev|electric vehicle|motorcycle|bajaj|tvs|pulsar|scooter|bike/.test(s)) return 'Vehicles & Mobility';
  if (/iphone|samsung|laptop|macbook|hp|dell|lenovo|computer|tablet|projector|router|camera|headphone|phone/.test(s)) return 'Electronics & PC';
  if (/sofa|bed|table|chair|fridge|refrigerator|tv|washing machine|kitchen|jebena|mattress|furniture/.test(s)) return 'Home & Living';
  if (/skincare|moringa|aloe|soap|cosmetic|perfume|hair|health|shampoo|cream|household/.test(s)) return 'Health & Household';
  if (/software|pos|template|course|ebook|digital|app|ui kit|website theme|license/.test(s)) return 'Digital Products';
  if (/basket|mesob|dorze|handmade|craft|ceramic|pottery|painting|wood carving|sculpture/.test(s)) return 'Handmade Crafts';
  if (/kemis|gabi|scarf|textile|dress|shirt|shoe|leather bag|fashion|jacket|habesha/.test(s)) return 'Fashion & Textiles';
  if (/service|repair|plumb|delivery|tour|guide|design|consulting|catering|cleaning|install/.test(s)) return 'Local Services';
  return 'Home & Living';
}

function inferCityFromText(text: string): string {
  const s = String(text || '').toLowerCase();
  if (s.includes('arba minch') || s.includes('arbaminch') || s.includes('gamo') || s.includes('secha') || s.includes('sikela')) {
    return 'Arba Minch';
  }
  if (s.includes('addis') || s.includes('bole') || s.includes('cmc') || s.includes('kazanchis') || s.includes('piassa') || s.includes('gerji')) {
    return 'Addis Ababa';
  }
  if (s.includes('hawassa')) return 'Hawassa';
  if (s.includes('bahir dar')) return 'Bahir Dar';
  if (s.includes('adama')) return 'Adama';
  if (s.includes('dire dawa')) return 'Dire Dawa';
  if (s.includes('jimma')) return 'Jimma';
  if (s.includes('mekelle')) return 'Mekelle';
  return 'Addis Ababa';
}

function scrubSensitive(text: string): string {
  return String(text || '')
    .replace(/(sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{16,})/g, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 600);
}

export function logAdminErrorServer(input: {
  operation: string;
  recordId?: string | number | null;
  category?: string;
  message: string;
  actorEmail?: string;
}): void {
  try {
    db.prepare(
      `INSERT INTO admin_error_logs (operation, record_id, category, message, actor_email)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      String(input.operation || 'write_error').slice(0, 120),
      input.recordId !== undefined && input.recordId !== null ? String(input.recordId).slice(0, 80) : '',
      String(input.category || 'api').slice(0, 40),
      scrubSensitive(input.message || 'Operation failed'),
      String(input.actorEmail || '').slice(0, 120)
    );
  } catch {
    // avoid recursive failure during error logging
  }
}

function logSyncEvent(status: 'success' | 'failed', summary: string, countsJson: string, errorMessage = ''): void {
  try {
    db.prepare(
      `INSERT INTO admin_sync_logs (status, summary, counts_json, error_message)
       VALUES (?, ?, ?, ?)`
    ).run(status, summary.slice(0, 300), countsJson.slice(0, 4000), scrubSensitive(errorMessage));
  } catch {
    // ignore
  }
}

// ===========================================================================
// DEMO / STARTER INVENTORY (CLEARLY MARKED UNVERIFIED — KEPT OUT OF PUBLIC LIVE!)
// Zero fabricated personal sellers, phone numbers, or fake live availability.
// Admin can review and approve individually once matched to a real verified seller.
// ===========================================================================
interface StarterSeedItem {
  slug: string;
  title: string;
  title_am: string;
  department: string;
  subdepartment: string;
  category_slug: string;
  city_origin: 'Arba Minch' | 'Addis Ababa';
  price_etb: number;
  currency: 'ETB' | 'USD' | 'EUR';
  condition: string;
  attributes: Record<string, string>;
  image_url: string;
  description: string;
  is_digital?: boolean;
  listing_type?: 'retail' | 'classified';
}

const DEMO_STARTER_LISTINGS: StarterSeedItem[] = [
  {
    slug: 'demo-seed-am-yirgacheffe-honey-1',
    title: '[DEMO] Gamo Highland Raw White Honey Sample (2kg Jar)',
    title_am: '[ናሙና] የጋሞ ደጋ ነጭ ማር (2 ኪ.ግ)',
    department: 'Coffee, Honey & Wine',
    subdepartment: 'Wild & White Honey',
    category_slug: 'coffee-spices',
    city_origin: 'Arba Minch',
    price_etb: 3600,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Origin: 'Gamo Highlands', Packaging: '2kg Glass Jar' },
    image_url: '/src/assets/images/market_arba_minch_honey_1796055121461.jpg',
    description: 'Demonstration starter record for Arba Minch white honey category. Assign a verified apiary seller and phone number before approving live.',
  },
  {
    slug: 'demo-seed-am-dorze-basket-1',
    title: '[DEMO] Handwoven Dorze Bamboo & Grass Basket Set',
    title_am: '[ናሙና] የዶርዜ በእጅ የተሰራ ቅርጫት ስብስብ',
    department: 'Handmade Crafts',
    subdepartment: 'Basketry & Weaving',
    category_slug: 'art-handmade',
    city_origin: 'Arba Minch',
    price_etb: 4500,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Craft: 'Dorze Weaving', Pieces: '3 Nested Baskets' },
    image_url: '/src/assets/images/ethio_craft_editorial_1795690435727.jpg',
    description: 'Demonstration starter record for Handmade Crafts in Arba Minch. Verify real artisan inventory before approving.',
  },
  {
    slug: 'demo-seed-am-traditional-textile-1',
    title: '[DEMO] Hand-Loomed Gamo Cotton Gabi & Tilet Scarf',
    title_am: '[ናሙና] የጋሞ የእጅ ሽመና ጋቢ እና ስካርፍ',
    department: 'Fashion & Textiles',
    subdepartment: 'Traditional Textiles',
    category_slug: 'fashion-clothing',
    city_origin: 'Arba Minch',
    price_etb: 3200,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Material: 'Ethiopian Cotton', Style: 'Traditional Tilet' },
    image_url: '/src/assets/images/pinterest_fashion_habesha_1796929645578.jpg',
    description: 'Demonstration starter record for Fashion & Textiles in Arba Minch. Attach verified weaver account before publication.',
  },
  {
    slug: 'demo-seed-am-solar-panel-kit-1',
    title: '[DEMO] Solar Panel & Deep-Cycle Battery Irrigation Kit (3HP)',
    title_am: '[ናሙና] የሶላር ፓነል እና ባትሪ ስብስብ (3HP)',
    department: 'Industrial & Solar',
    subdepartment: 'Solar Panels & Batteries',
    category_slug: 'industrial-equipment',
    city_origin: 'Arba Minch',
    price_etb: 145000,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Capacity: '3HP / 2.2kW', Battery: 'Lithium Deep-Cycle Ready' },
    image_url: '/src/assets/images/start_earn_solar_power_1797065645835.jpg',
    description: 'Demonstration starter record for Agricultural & Solar equipment in Arba Minch. Confirm real supplier pricing and stock before approval.',
  },
  {
    slug: 'demo-seed-am-house-rent-1',
    title: '[DEMO] 3-Bedroom Modern Villa for Rent — Secha, Arba Minch',
    title_am: '[ናሙና] 3 መኝታ ቤት ኪራይ — ሴቻ፣ አርባ ምንጭ',
    department: 'Real Estate',
    subdepartment: 'Houses for Rent',
    category_slug: 'real-estate',
    city_origin: 'Arba Minch',
    price_etb: 45000,
    currency: 'ETB',
    condition: 'Ready to Move',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Type: 'Monthly Rent', Bedrooms: '3', Zone: 'Secha' },
    image_url: '/src/assets/images/prod_modern_apartment_1795614472254.jpg',
    description: 'Demonstration starter record for Houses for Rent in Arba Minch. Replace with verified landlord documentation before publishing.',
    listing_type: 'classified',
  },
  {
    slug: 'demo-seed-am-moringa-care-1',
    title: '[DEMO] Cold-Pressed Moringa & Aloe Household Botanical Kit',
    title_am: '[ናሙና] የሞሪንጋ እና ሬት የተፈጥሮ እንክብካቤ',
    department: 'Health & Household',
    subdepartment: 'Skincare & Botanicals',
    category_slug: 'beauty-personal-care',
    city_origin: 'Arba Minch',
    price_etb: 2100,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Ingredients: 'Moringa & Aloe', Volume: '250ml' },
    image_url: '/src/assets/images/start_earn_beauty_skincare_1797065643707.jpg',
    description: 'Demonstration starter record for Health & Household in Arba Minch. Kept pending until verified partner submission.',
  },
  {
    slug: 'demo-seed-am-tour-service-1',
    title: '[DEMO] Local Guided Eco-Tour & Lake Chamo Boat Booking Service',
    title_am: '[ናሙና] የአርባ ምንጭ እና ጫሞ ሐይቅ የጉብኝት አገልግሎት',
    department: 'Local Services',
    subdepartment: 'Local Professional Services',
    category_slug: 'local-services',
    city_origin: 'Arba Minch',
    price_etb: 8000,
    currency: 'ETB',
    condition: 'Service Listing',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Duration: 'Full Day', Area: 'Arba Minch / Nech Sar' },
    image_url: '/src/assets/images/start_earn_tourism_ecotravel_1797065645570.jpg',
    description: 'Demonstration starter record for Local Services in Arba Minch. Confirm licensed guide credentials prior to publication.',
    listing_type: 'classified',
  },
  {
    slug: 'demo-seed-aa-yirgacheffe-coffee-1',
    title: '[DEMO] Yirgacheffe Grade-1 Washed Coffee (5kg Whole Bean)',
    title_am: '[ናሙና] ይርጋጨፌ ግሬድ-1 ቡና (5 ኪ.ግ)',
    department: 'Coffee, Honey & Wine',
    subdepartment: 'Specialty Coffee',
    category_slug: 'coffee-spices',
    city_origin: 'Addis Ababa',
    price_etb: 7500,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Origin: 'Yirgacheffe', Process: 'Washed', Weight: '5kg' },
    image_url: '/src/assets/images/market_yirgacheffe_coffee_1796055121453.jpg',
    description: 'Demonstration starter record for Yirgacheffe specialty coffee in Addis Ababa. Verify exporter/roaster license before going live.',
  },
  {
    slug: 'demo-seed-aa-sofa-furniture-1',
    title: '[DEMO] Traditional & Modern Hardwood 7-Seater Sofa Set',
    title_am: '[ናሙና] ባህላዊ እና ዘመናዊ 7 መቀመጫ ሶፋ ስብስብ',
    department: 'Home & Living',
    subdepartment: 'Sofas & Beds',
    category_slug: 'furniture-interior',
    city_origin: 'Addis Ababa',
    price_etb: 89000,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Material: 'Wanza Hardwood', Seating: '7 Persons' },
    image_url: '/src/assets/images/pinterest_interior_sofa_1796929646231.jpg',
    description: 'Demonstration starter record for Sofas & Traditional Furniture in Addis Ababa. Assign verified workshop before approval.',
  },
  {
    slug: 'demo-seed-aa-laptop-smartphone-1',
    title: '[DEMO] Business Workstation Laptop (Core i7 / 16GB / 512GB SSD)',
    title_am: '[ናሙና] ላፕቶፕ (Core i7 / 16GB / 512GB SSD)',
    department: 'Electronics & PC',
    subdepartment: 'Laptops & PCs',
    category_slug: 'computers-technology',
    city_origin: 'Addis Ababa',
    price_etb: 92000,
    currency: 'ETB',
    condition: 'Refurbished',
    attributes: { DemoRecord: 'Yes - Unverified Sample', CPU: 'Core i7', RAM: '16GB', Storage: '512GB NVMe' },
    image_url: '/src/assets/images/pinterest_tech_studio_1796929645953.jpg',
    description: 'Demonstration starter record for Laptops in Addis Ababa. Requires verified electronics shop serial & warranty confirmation.',
  },
  {
    slug: 'demo-seed-aa-smartphone-1',
    title: '[DEMO] Unlocked Dual-SIM 5G Smartphone (256GB)',
    title_am: '[ናሙና] 5G ስማርት ስልክ (256GB)',
    department: 'Electronics & PC',
    subdepartment: 'Smartphones',
    category_slug: 'smartphones-accessories',
    city_origin: 'Addis Ababa',
    price_etb: 64000,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Storage: '256GB', SIM: 'Dual SIM Unlocked' },
    image_url: '/src/assets/images/prod_charging_dock_1795604607987.jpg',
    description: 'Demonstration starter record for Smartphones in Addis Ababa. Kept pending until real merchant stock is confirmed.',
  },
  {
    slug: 'demo-seed-aa-motorcycle-1',
    title: '[DEMO] 150cc Fuel-Efficient Commuter Motorcycle',
    title_am: '[ናሙና] 150cc ሞተር ሳይክል',
    department: 'Vehicles & Mobility',
    subdepartment: 'Motorcycles & Bajaj',
    category_slug: 'automotive-motorcycle',
    city_origin: 'Addis Ababa',
    price_etb: 195000,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Engine: '150cc 4-Stroke', Fuel: 'Petrol' },
    image_url: '/src/assets/images/flagship_mobility_ev_1797349662859.jpg',
    description: 'Demonstration starter record for Motorcycles in Addis Ababa. Verify plate/customs papers before approval.',
    listing_type: 'classified',
  },
  {
    slug: 'demo-seed-aa-digital-pos-1',
    title: '[DEMO] Amharic/English Retail POS & Inventory Digital Suite',
    title_am: '[ናሙና] የአማርኛ/እንግሊዝኛ ሱቅ POS ዲጂታል አገልግሎት',
    department: 'Digital Products',
    subdepartment: 'Digital Services',
    category_slug: 'digital-products',
    city_origin: 'Addis Ababa',
    price_etb: 6500,
    currency: 'ETB',
    condition: 'Digital License',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Format: 'Web/Desktop Package', Language: 'EN / AM' },
    image_url: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
    description: 'Demonstration starter record for Digital Products & Services in Addis Ababa. Verify license delivery URL before publishing.',
    is_digital: true,
  },
  {
    slug: 'demo-seed-aa-house-sale-1',
    title: '[DEMO] 4-Bedroom Residential House for Sale — CMC, Addis Ababa',
    title_am: '[ናሙና] 4 መኝታ ቤት መኖሪያ ቤት ሽያጭ — CMC፣ አዲስ አበባ',
    department: 'Real Estate',
    subdepartment: 'Houses for Sale',
    category_slug: 'real-estate',
    city_origin: 'Addis Ababa',
    price_etb: 28500000,
    currency: 'ETB',
    condition: 'Ready to Move',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Type: 'For Sale', Bedrooms: '4', Zone: 'CMC' },
    image_url: '/src/assets/images/kality_commercial_building_1795778358038.jpg',
    description: 'Demonstration starter record for Houses for Sale in Addis Ababa. Verify digital title deed prior to live approval.',
    listing_type: 'classified',
  },
  {
    slug: 'demo-seed-aa-construction-1',
    title: '[DEMO] Construction Materials Starter Pallet (Steel Rebar & Cement)',
    title_am: '[ናሙና] የግንባታ ዕቃዎች (ብረት እና ሲሚንቶ)',
    department: 'Industrial & Solar',
    subdepartment: 'Construction Materials',
    category_slug: 'construction-materials',
    city_origin: 'Addis Ababa',
    price_etb: 88000,
    currency: 'ETB',
    condition: 'Brand New',
    attributes: { DemoRecord: 'Yes - Unverified Sample', Category: 'Building Supply', Grade: 'Standard Grade' },
    image_url: '/src/assets/images/iveco_generator_400kva_1795778357021.jpg',
    description: 'Demonstration starter record for Construction Materials in Addis Ababa. Verify depot availability before approval.',
  },
];

export function initCatalogSyncSchema(): void {
  // 1. Add missing canonical columns to products safely (idempotent)
  ensureColumn('products', 'department', "TEXT DEFAULT ''");
  ensureColumn('products', 'subdepartment', "TEXT DEFAULT ''");
  ensureColumn('products', 'city_origin', "TEXT DEFAULT ''");
  ensureColumn('products', 'currency', "TEXT DEFAULT 'ETB'");
  ensureColumn('products', 'attributes_json', "TEXT DEFAULT '{}'");
  ensureColumn('products', 'source_type', "TEXT DEFAULT 'original'");

  // 2. Supporting operational tables
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_products_department ON products(department);
    CREATE INDEX IF NOT EXISTS idx_products_city_origin ON products(city_origin);
    CREATE INDEX IF NOT EXISTS idx_products_source_type ON products(source_type);

    CREATE TABLE IF NOT EXISTS catalog_import_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_uid TEXT NOT NULL UNIQUE,
      actor_id INTEGER DEFAULT NULL,
      actor_email TEXT NOT NULL DEFAULT '',
      actor_role TEXT NOT NULL DEFAULT '',
      format TEXT NOT NULL DEFAULT 'csv',
      total_rows INTEGER NOT NULL DEFAULT 0,
      inserted_count INTEGER NOT NULL DEFAULT 0,
      duplicate_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      errors_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS jiji_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_url TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      subdepartment TEXT NOT NULL DEFAULT '',
      city_origin TEXT NOT NULL DEFAULT 'Addis Ababa',
      price_etb REAL NOT NULL DEFAULT 0,
      raw_price_text TEXT NOT NULL DEFAULT '',
      currency TEXT NOT NULL DEFAULT 'ETB',
      condition TEXT NOT NULL DEFAULT 'Used - Good',
      description TEXT NOT NULL DEFAULT '',
      attributes_json TEXT NOT NULL DEFAULT '{}',
      submission_method TEXT NOT NULL DEFAULT 'seller_url',
      submitted_by_email TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_approval',
      availability_status TEXT NOT NULL DEFAULT 'unchecked',
      commission_rate REAL NOT NULL DEFAULT 0.08,
      potential_commission_etb REAL NOT NULL DEFAULT 0,
      duplicate_of_product_id INTEGER DEFAULT NULL,
      published_product_id INTEGER DEFAULT NULL,
      last_checked_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_error_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation TEXT NOT NULL,
      record_id TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'api',
      message TEXT NOT NULL,
      actor_email TEXT NOT NULL DEFAULT '',
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      status TEXT NOT NULL,
      summary TEXT NOT NULL,
      counts_json TEXT NOT NULL DEFAULT '{}',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // 3. Backfill blank canonical columns from existing real columns without overwriting existing data
  const needsBackfill = db
    .prepare(
      `SELECT id, category_slug, subcategory, city, origin_type, price_currency, specs_json, brand, model, sku, tag
       FROM products
       WHERE COALESCE(department, '') = ''
          OR COALESCE(city_origin, '') = ''
          OR COALESCE(currency, '') = ''
          OR COALESCE(attributes_json, '') IN ('', '{}')
          OR COALESCE(source_type, '') = ''`
    )
    .all() as Array<{
    id: number;
    category_slug: string;
    subcategory: string;
    city: string;
    origin_type: string;
    price_currency: string;
    specs_json: string;
    brand: string;
    model: string;
    sku: string;
    tag: string;
  }>;

  if (needsBackfill.length > 0) {
    const updateStmt = db.prepare(
      `UPDATE products
       SET department = CASE WHEN COALESCE(department, '') = '' THEN ? ELSE department END,
           subdepartment = CASE WHEN COALESCE(subdepartment, '') = '' THEN ? ELSE subdepartment END,
           city_origin = CASE WHEN COALESCE(city_origin, '') = '' THEN ? ELSE city_origin END,
           currency = CASE WHEN COALESCE(currency, '') = '' THEN ? ELSE currency END,
           attributes_json = CASE WHEN COALESCE(attributes_json, '') IN ('', '{}') THEN ? ELSE attributes_json END,
           source_type = CASE WHEN COALESCE(source_type, '') = '' THEN ? ELSE source_type END
       WHERE id = ?`
    );

    const tx = db.transaction((rows: typeof needsBackfill) => {
      for (const row of rows) {
        const dept = resolveDepartmentFromCategorySlug(row.category_slug);
        const subdept = String(row.subcategory || '').trim() || dept;
        const cityOrigin = normalizeCityOrigin(row.city || 'Addis Ababa');
        const currency = ['ETB', 'USD', 'EUR'].includes(String(row.price_currency || '').toUpperCase())
          ? String(row.price_currency).toUpperCase()
          : 'ETB';
        const attrs = parseAttributesObject(row.specs_json);
        if (Object.keys(attrs).length === 0) {
          if (row.brand && row.brand !== 'FINDIT Curated') attrs.Brand = row.brand;
          if (row.model) attrs.Model = row.model;
          if (row.sku) attrs.SKU = row.sku;
          if (row.tag) attrs.Highlight = row.tag;
          attrs.OriginScope = row.origin_type === 'local' ? 'Ethiopian Local' : 'Global Import';
        }
        const sourceType =
          String(row.tag || '').toLowerCase().includes('import') || row.origin_type === 'global'
            ? 'verified_discovery'
            : 'original';
        updateStmt.run(dept, subdept, cityOrigin, currency, JSON.stringify(attrs), sourceType, row.id);
      }
    });
    tx(needsBackfill);
  }

  // 4. Clean up any older auto-approved demo records if they existed, and seed clearly marked PENDING demo samples
  const checkSlug = db.prepare('SELECT id FROM products WHERE slug = ?');
  const insertDemo = db.prepare(
    `INSERT INTO products (
      slug, title, title_am, brand, model, sku, category_slug, subcategory,
      department, subdepartment, price_etb, price_currency, currency, base_price_amount,
      old_price_etb, wholesale_price_etb, moq, stock, condition, city, city_origin, country,
      origin_type, source_type, image_url, specs_json, attributes_json, delivery_options,
      emoji, tag, description, description_am, is_featured, is_sponsored, is_digital,
      digital_delivery_note, affiliate_url, approval_status, seller_id, seller_name,
      seller_verified, seller_phone, listing_type, negotiable, expires_at
    ) VALUES (
      ?, ?, ?, 'FINDIT Starter Sample', '', ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      NULL, NULL, 1, 0, ?, ?, ?, 'Ethiopia',
      'local', 'demo_sample', ?, ?, ?, 'Pending Seller Verification',
      '📦', 'DEMO SAMPLE (Pending)', ?, '', 0, 0, ?,
      '', '', 'pending', NULL, 'FINDIT Starter Catalog (Demo — Unverified)',
      0, '', ?, 1, datetime('now', '+365 days')
    )`
  );
  const insertImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 0, 1)'
  );

  for (const item of DEMO_STARTER_LISTINGS) {
    if (checkSlug.get(item.slug)) continue;
    const sku = `FE-DEMO-${crypto.createHash('sha1').update(item.slug).digest('hex').slice(0, 6).toUpperCase()}`;
    const specsArr = Object.entries(item.attributes).map(([label, value]) => ({ label, value }));
    const res = insertDemo.run(
      item.slug,
      item.title,
      item.title_am,
      sku,
      item.category_slug,
      item.subdepartment,
      item.department,
      item.subdepartment,
      item.price_etb,
      item.currency,
      item.currency,
      item.price_etb,
      item.condition,
      item.city_origin,
      item.city_origin,
      item.image_url,
      JSON.stringify(specsArr),
      JSON.stringify(item.attributes),
      item.description,
      item.is_digital ? 1 : 0,
      item.listing_type || 'retail'
    );
    insertImg.run(Number(res.lastInsertRowid), item.image_url);
  }
}

export interface DepartmentBreakdown {
  key: string;
  label: string;
  labelAm: string;
  categorySlugsCsv: string;
  total: number;
  available: number;
  newlyAdded7d: number;
  byCity: Record<string, number>;
  byCondition: Record<string, number>;
}

export function getLiveCatalogCountsPayload() {
  const rows = db
    .prepare(
      `SELECT id, category_slug, department, subdepartment, city, city_origin, currency, price_currency,
              condition, source_type, origin_type, stock, is_digital, approval_status, created_at
       FROM products
       WHERE approval_status = 'approved'
         AND COALESCE(source_type, '') != 'demo_sample'
         AND (expires_at IS NULL OR expires_at > datetime('now'))`
    )
    .all() as Array<{
    id: number;
    category_slug: string;
    department: string;
    subdepartment: string;
    city: string;
    city_origin: string;
    currency: string;
    price_currency: string;
    condition: string;
    source_type: string;
    origin_type: string;
    stock: number;
    is_digital: number;
    approval_status: string;
    created_at: string;
  }>;

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const byDepartment: Record<string, number> = {};
  const byDepartmentSlug: Record<string, number> = {};
  const byDepartmentCsv: Record<string, number> = {};
  const departmentBreakdowns: Record<string, DepartmentBreakdown> = {};
  const byCity: Record<string, number> = {
    'Arba Minch': 0,
    'Addis Ababa': 0,
  };
  const bySourceType: Record<string, number> = {};
  const byCondition: Record<string, number> = {};
  const bySubdepartment: Record<string, number> = {};
  const byCurrency: Record<string, number> = {};

  for (const dept of FINDIT_DEPARTMENTS) {
    byDepartment[dept.label] = 0;
    byDepartmentSlug[dept.key] = 0;
    byDepartmentCsv[dept.categorySlugsCsv] = 0;
    departmentBreakdowns[dept.label] = {
      key: dept.key,
      label: dept.label,
      labelAm: dept.labelAm,
      categorySlugsCsv: dept.categorySlugsCsv,
      total: 0,
      available: 0,
      newlyAdded7d: 0,
      byCity: {},
      byCondition: {},
    };
  }

  for (const r of rows) {
    const deptLabel = String(r.department || '').trim() || resolveDepartmentFromCategorySlug(r.category_slug);
    const deptDef = FINDIT_DEPARTMENTS.find(
      (d) => d.label.toLowerCase() === deptLabel.toLowerCase() || d.categorySlugs.includes(r.category_slug)
    );
    const canonicalDept = deptDef ? deptDef.label : deptLabel;

    byDepartment[canonicalDept] = (byDepartment[canonicalDept] || 0) + 1;
    if (deptDef) {
      byDepartmentSlug[deptDef.key] = (byDepartmentSlug[deptDef.key] || 0) + 1;
      byDepartmentCsv[deptDef.categorySlugsCsv] = (byDepartmentCsv[deptDef.categorySlugsCsv] || 0) + 1;
    }

    const cityKey = normalizeCityOrigin(r.city_origin || r.city || 'Addis Ababa');
    byCity[cityKey] = (byCity[cityKey] || 0) + 1;

    const condKey = String(r.condition || 'Brand New').trim();
    byCondition[condKey] = (byCondition[condKey] || 0) + 1;

    const srcKey = String(r.source_type || (r.origin_type === 'local' ? 'original' : 'verified_discovery')).trim();
    bySourceType[srcKey] = (bySourceType[srcKey] || 0) + 1;

    const subKey = String(r.subdepartment || '').trim();
    if (subKey) bySubdepartment[subKey] = (bySubdepartment[subKey] || 0) + 1;

    const curKey = String(r.currency || r.price_currency || 'ETB').toUpperCase();
    byCurrency[curKey] = (byCurrency[curKey] || 0) + 1;

    const b = departmentBreakdowns[canonicalDept];
    if (b) {
      b.total += 1;
      if (Boolean(r.is_digital) || Number(r.stock || 0) > 0) b.available += 1;
      const createdMs = Date.parse(String(r.created_at || '').replace(' ', 'T') + (String(r.created_at || '').includes('T') ? '' : 'Z'));
      if (Number.isFinite(createdMs) && createdMs >= sevenDaysAgo) b.newlyAdded7d += 1;
      b.byCity[cityKey] = (b.byCity[cityKey] || 0) + 1;
      b.byCondition[condKey] = (b.byCondition[condKey] || 0) + 1;
    }
  }

  let totalDiscoveryApproved = 0;
  try {
    const dRow = db
      .prepare("SELECT COUNT(*) as c FROM discovery_items WHERE status = 'approved'")
      .get() as { c: number };
    totalDiscoveryApproved = Number(dRow?.c || 0);
  } catch {
    totalDiscoveryApproved = 0;
  }

  const demoPendingCount = (
    db
      .prepare("SELECT COUNT(*) as c FROM products WHERE source_type = 'demo_sample' AND approval_status = 'pending'")
      .get() as { c: number }
  ).c;

  const lastSync = db
    .prepare("SELECT created_at FROM admin_sync_logs WHERE status = 'success' ORDER BY id DESC LIMIT 1")
    .get() as { created_at: string } | undefined;

  return {
    totalApproved: rows.length,
    totalDiscoveryApproved,
    demoPendingCount,
    byDepartment,
    byDepartmentSlug,
    byDepartmentCsv,
    departmentBreakdowns,
    byCity,
    bySourceType,
    byCondition,
    bySubdepartment,
    byCurrency,
    lastSyncedAt: lastSync?.created_at || null,
    updatedAt: new Date().toISOString(),
  };
}

export function runCatalogSyncJob(): { ok: boolean; totalApproved: number; error?: string } {
  try {
    const counts = getLiveCatalogCountsPayload();
    logSyncEvent(
      'success',
      `Synchronized ${counts.totalApproved} live verified listings across ${FINDIT_DEPARTMENTS.length} departments.`,
      JSON.stringify({
        totalApproved: counts.totalApproved,
        byCity: counts.byCity,
        byDepartment: counts.byDepartment,
      })
    );
    return { ok: true, totalApproved: counts.totalApproved };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Catalog sync job failed';
    logSyncEvent('failed', 'Scheduled catalog sync failed', '{}', message);
    logAdminErrorServer({
      operation: 'catalog_sync_job',
      category: 'sync',
      message,
    });
    return { ok: false, totalApproved: 0, error: message };
  }
}

let syncTimer: ReturnType<typeof setInterval> | null = null;
export function startCatalogBackgroundSync(): void {
  if (syncTimer) return;
  runCatalogSyncJob();
  // Real server-side background sync every 15 minutes
  syncTimer = setInterval(() => {
    runCatalogSyncJob();
  }, 15 * 60 * 1000);
  if (typeof syncTimer.unref === 'function') syncTimer.unref();
}

// RFC-4180 compliant minimal CSV parser
export function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  const out: Array<Record<string, string>> = [];
  for (let r = 1; r < rows.length; r++) {
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) obj[headers[c]] = rows[r][c] ?? '';
    }
    out.push(obj);
  }
  return out;
}

export function registerCatalogSyncRoutes(
  app: Express,
  deps: {
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
    rates?: { USD: number; EUR: number };
  }
): void {
  initCatalogSyncSchema();
  startCatalogBackgroundSync();

  const adminOnly = deps.requireRole(['admin']);
  const sellerOrAdmin = deps.requireRole(['admin', 'seller']);

  // 1. Live DB Counts & Breakdowns (Public read-only, zero fabricated counts)
  app.get('/api/catalog/live-counts', (_req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json(getLiveCatalogCountsPayload());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to compute live catalog counts.';
      logAdminErrorServer({ operation: 'live_counts_fetch', category: 'db', message: msg });
      res.status(500).json({ error: msg });
    }
  });

  // 2. Downloadable Partner CSV/JSON Import Template
  app.get('/api/products/import-template', (req: Request, res: Response) => {
    const format = String(req.query.format || 'csv').toLowerCase();
    const sampleRows = [
      {
        title: 'Partner Product Example — Arba Minch Organic Spice Pack',
        department: 'Coffee, Honey & Wine',
        subdepartment: 'Spices & Produce',
        city_origin: 'Arba Minch',
        price_etb: 650,
        currency: 'ETB',
        condition: 'Brand New',
        attributes_json: '{"Weight":"500g","Organic":"Yes"}',
        seller_name: 'Your Authorized Store Name',
        seller_phone: '0716904480',
        source_type: 'partner_approved',
        description: 'Replace with your authorized product description.',
        image_url: '',
      },
    ];
    if (format === 'json') {
      res.setHeader('Content-Disposition', 'attachment; filename="findit-partner-import-template.json"');
      res.json(sampleRows);
      return;
    }
    const headers = Object.keys(sampleRows[0]);
    const lines = [
      headers.join(','),
      ...sampleRows.map((row) =>
        headers
          .map((h) => {
            const val = String((row as Record<string, unknown>)[h] ?? '');
            return val.includes(',') || val.includes('"') || val.includes('\n')
              ? `"${val.replace(/"/g, '""')}"`
              : val;
          })
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="findit-partner-import-template.csv"');
    res.send(lines.join('\n'));
  });

  // 3. Authorized CSV / JSON Batch Import with Column Mapping, Duplicate Detection & History
  app.post('/api/products/batch-import', sellerOrAdmin, (req: AuthedReq, res: Response) => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.role === 'seller' && user.seller_profile?.application_status !== 'approved') {
      const msg = 'Only approved seller accounts, authorized partners, or administrators can batch-import listings.';
      logAdminErrorServer({ operation: 'batch_import_forbidden', category: 'import', message: msg, actorEmail: user.email });
      res.status(403).json({ error: msg });
      return;
    }

    const { format, csvText, items, columnMap, partnerApprovedConfirmed } = (req.body || {}) as {
      format?: string;
      csvText?: string;
      items?: unknown[];
      columnMap?: Record<string, string>;
      partnerApprovedConfirmed?: boolean;
    };

    if (partnerApprovedConfirmed === false) {
      res.status(400).json({ error: 'Please confirm listings are original or authorized partner-approved inventory.' });
      return;
    }

    let rawRows: Array<Record<string, unknown>> = [];
    const effectiveFormat = format === 'csv' || (typeof csvText === 'string' && csvText.trim()) ? 'csv' : 'json';

    if (effectiveFormat === 'csv') {
      if (typeof csvText !== 'string' || !csvText.trim()) {
        res.status(400).json({ error: 'CSV payload is empty.' });
        return;
      }
      if (csvText.length > 600_000) {
        res.status(400).json({ error: 'CSV payload exceeds 600KB batch limit.' });
        return;
      }
      rawRows = parseCsvRows(csvText);
    } else if (Array.isArray(items)) {
      rawRows = items.filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object');
    } else {
      res.status(400).json({ error: 'Provide either csvText (CSV string) or items (JSON array).' });
      return;
    }

    if (rawRows.length === 0) {
      res.status(400).json({ error: 'No data rows detected. Check CSV headers or JSON array formatting.' });
      return;
    }
    if (rawRows.length > 200) {
      res.status(400).json({ error: `Batch has ${rawRows.length} rows. Maximum allowed is 200 rows per import.` });
      return;
    }

    const mapField = (row: Record<string, unknown>, targetField: string): unknown => {
      const mappedKey = columnMap?.[targetField];
      if (mappedKey && row[mappedKey] !== undefined) return row[mappedKey];
      if (mappedKey && row[mappedKey.toLowerCase()] !== undefined) return row[mappedKey.toLowerCase()];
      return row[targetField];
    };

    const usdRate = deps.rates?.USD || 125;
    const eurRate = deps.rates?.EUR || 135;
    const approvalStatus = user.role === 'admin' ? 'approved' : 'pending';
    const validCategories = new Set(
      (db.prepare('SELECT slug FROM categories').all() as Array<{ slug: string }>).map((c) => c.slug)
    );
    const dupCheck = db.prepare(
      'SELECT id FROM products WHERE LOWER(TRIM(title)) = LOWER(TRIM(?)) AND LOWER(TRIM(city_origin)) = LOWER(TRIM(?)) LIMIT 1'
    );

    const insertProduct = db.prepare(
      `INSERT INTO products (
        slug, title, title_am, brand, model, sku, category_slug, subcategory,
        department, subdepartment, price_etb, price_currency, currency, base_price_amount,
        old_price_etb, wholesale_price_etb, moq, stock, condition, city, city_origin, country,
        origin_type, source_type, image_url, specs_json, attributes_json, delivery_options,
        emoji, tag, description, description_am, is_featured, is_sponsored, is_digital,
        digital_delivery_note, affiliate_url, approval_status, seller_id, seller_name,
        seller_verified, seller_phone, listing_type, negotiable, expires_at
      ) VALUES (
        ?, ?, ?, ?, '', ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        NULL, ?, ?, ?, ?, ?, ?, 'Ethiopia',
        ?, ?, ?, ?, ?, ?,
        '📦', ?, ?, '', 0, 0, ?,
        '', '', ?, ?, ?,
        ?, ?, ?, 1, datetime('now', '+60 days')
      )`
    );
    const insertImg = db.prepare(
      'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 0, 1)'
    );

    const inserted: Array<{ row: number; id: number; title: string; department: string; city_origin: string; approval_status: string }> = [];
    const errors: Array<{ row: number; title: string; error: string; duplicate?: boolean; raw: Record<string, unknown> }> = [];
    let duplicateCount = 0;

    rawRows.forEach((raw, idx) => {
      const rowNum = idx + 1;
      const title = String(mapField(raw, 'title') ?? '').trim();
      const rawDept = String(mapField(raw, 'department') ?? '').trim();
      const rawCat = String(mapField(raw, 'category_slug') ?? '').trim().toLowerCase();
      const department = rawDept || (rawCat ? resolveDepartmentFromCategorySlug(rawCat) : inferDepartmentFromText(title));
      const subdepartment = String(mapField(raw, 'subdepartment') ?? raw.subcategory ?? department).trim().slice(0, 100);
      const cityOrigin = normalizeCityOrigin(String(mapField(raw, 'city_origin') ?? raw.city ?? '').trim());
      const currencyRaw = String(mapField(raw, 'currency') ?? raw.price_currency ?? 'ETB').trim().toUpperCase();
      const currency = ['ETB', 'USD', 'EUR'].includes(currencyRaw) ? currencyRaw : '';
      const rawPrice = Number(mapField(raw, 'price_etb') ?? raw.price ?? 0);
      const condition = String(mapField(raw, 'condition') ?? 'Brand New').trim().slice(0, 80);
      const sellerName = String(mapField(raw, 'seller_name') ?? user.seller_profile?.business_name ?? user.name ?? '').trim().slice(0, 120);
      const sellerPhone = String(mapField(raw, 'seller_phone') ?? user.phone ?? '').trim().slice(0, 40);
      const sourceType = String(mapField(raw, 'source_type') ?? 'partner_import').trim().toLowerCase().slice(0, 40);
      const description = String(mapField(raw, 'description') ?? `${title} — submitted via partner batch import (${cityOrigin}).`).trim().slice(0, 4000);
      const categorySlug = validCategories.has(rawCat) ? rawCat : resolveCategorySlugFromDepartment(department);

      const rowErrors: string[] = [];
      if (title.length < 3) rowErrors.push('title is required (min 3 chars)');
      if (!FINDIT_DEPARTMENTS.some((d) => d.label.toLowerCase() === department.toLowerCase())) {
        rowErrors.push(`department "${department}" is invalid`);
      }
      if (!cityOrigin) rowErrors.push('city_origin is required');
      if (!Number.isFinite(rawPrice) || rawPrice <= 0) rowErrors.push('price_etb must be > 0');
      if (!currency) rowErrors.push('currency must be ETB, USD, or EUR');
      if (!sellerName) rowErrors.push('seller_name is required');
      if (!sellerPhone || sellerPhone.length < 7) rowErrors.push('seller_phone is required (min 7 chars)');

      let attrsObj: Record<string, string> = {};
      const rawAttrs = mapField(raw, 'attributes_json');
      if (rawAttrs !== undefined && rawAttrs !== null && String(rawAttrs).trim() !== '') {
        if (typeof rawAttrs === 'string') {
          try {
            attrsObj = parseAttributesObject(JSON.parse(rawAttrs));
          } catch {
            rowErrors.push('attributes_json must be valid JSON');
          }
        } else {
          attrsObj = parseAttributesObject(rawAttrs);
        }
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNum, title: title || '(untitled)', error: rowErrors.join('; '), raw });
        return;
      }

      const existingDup = dupCheck.get(title, cityOrigin) as { id: number } | undefined;
      if (existingDup) {
        duplicateCount += 1;
        errors.push({
          row: rowNum,
          title,
          error: `Duplicate listing already exists (product #${existingDup.id} in ${cityOrigin})`,
          duplicate: true,
          raw,
        });
        return;
      }

      const priceEtb =
        currency === 'USD'
          ? Math.round(rawPrice * usdRate)
          : currency === 'EUR'
            ? Math.round(rawPrice * eurRate)
            : Math.round(rawPrice);

      const slugBase = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 64);
      const slug = `${slugBase || 'listing'}-${Date.now().toString(36)}-${rowNum}-${crypto.randomBytes(2).toString('hex')}`;
      const sku = `FE-IMP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const imgUrl = safeImageUrl(mapField(raw, 'image_url'));
      const isDigital = department === 'Digital Products' ? 1 : 0;
      const listingType = ['Real Estate', 'Vehicles & Mobility', 'Local Services'].includes(department)
        ? 'classified'
        : 'retail';
      const specsArr = Object.entries(attrsObj).map(([label, value]) => ({ label, value }));

      try {
        const result = insertProduct.run(
          slug,
          title.slice(0, 160),
          String(raw.title_am || '').trim().slice(0, 180),
          sellerName,
          sku,
          categorySlug,
          subdepartment,
          department,
          subdepartment,
          priceEtb,
          currency,
          currency,
          rawPrice,
          raw.wholesale_price_etb ? Number(raw.wholesale_price_etb) || null : null,
          Math.max(1, Number(raw.moq) || 1),
          Math.max(0, Number(raw.stock) || 1),
          condition,
          cityOrigin,
          cityOrigin,
          raw.origin_type === 'global' ? 'global' : 'local',
          sourceType || 'partner_import',
          imgUrl,
          JSON.stringify(specsArr),
          JSON.stringify(attrsObj),
          `${cityOrigin} Pickup & Regional Delivery`,
          sourceType === 'partner_approved' ? 'Partner Approved' : 'Partner Import',
          description,
          isDigital,
          approvalStatus,
          user.id,
          sellerName,
          user.seller_verified || user.role === 'admin' ? 1 : 0,
          sellerPhone,
          listingType
        );
        const productId = Number(result.lastInsertRowid);
        if (imgUrl) insertImg.run(productId, imgUrl);
        inserted.push({ row: rowNum, id: productId, title, department, city_origin: cityOrigin, approval_status: approvalStatus });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Database insert failed';
        errors.push({ row: rowNum, title, error: msg, raw });
        logAdminErrorServer({
          operation: 'batch_import_row',
          recordId: `row-${rowNum}`,
          category: 'import',
          message: msg,
          actorEmail: user.email,
        });
      }
    });

    const batchUid = `IMP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const batchStatus = inserted.length === 0 ? 'failed' : errors.length > 0 ? 'partial' : 'completed';

    try {
      db.prepare(
        `INSERT INTO catalog_import_history
         (batch_uid, actor_id, actor_email, actor_role, format, total_rows, inserted_count, duplicate_count, failed_count, errors_json, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        batchUid,
        user.id,
        user.email,
        user.role,
        effectiveFormat,
        rawRows.length,
        inserted.length,
        duplicateCount,
        errors.length,
        JSON.stringify(errors.slice(0, 50).map(({ row, title, error, duplicate }) => ({ row, title, error, duplicate }))),
        batchStatus
      );
    } catch (histErr) {
      logAdminErrorServer({
        operation: 'import_history_write',
        recordId: batchUid,
        category: 'db',
        message: histErr instanceof Error ? histErr.message : 'Failed to log import history',
        actorEmail: user.email,
      });
    }

    if (inserted.length === 0) {
      logAdminErrorServer({
        operation: 'batch_import',
        recordId: batchUid,
        category: 'import',
        message: `All ${errors.length} row(s) failed validation or were duplicates.`,
        actorEmail: user.email,
      });
      res.status(400).json({
        ok: false,
        batchUid,
        insertedCount: 0,
        duplicateCount,
        failedCount: errors.length,
        inserted,
        errors,
        error: `Import failed for all ${errors.length} row(s): ${errors[0]?.error || 'Validation failed'}`,
      });
      return;
    }

    runCatalogSyncJob();
    res.status(errors.length > 0 ? 207 : 201).json({
      ok: true,
      batchUid,
      insertedCount: inserted.length,
      duplicateCount,
      failedCount: errors.length,
      inserted,
      errors,
      approvalStatus,
      liveCounts: getLiveCatalogCountsPayload(),
    });
  });

  // 4. Import History (Seller sees own, Admin sees all)
  app.get('/api/products/import-history', sellerOrAdmin, (req: AuthedReq, res: Response) => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const rows =
      user.role === 'admin'
        ? db.prepare('SELECT * FROM catalog_import_history ORDER BY id DESC LIMIT 50').all()
        : db.prepare('SELECT * FROM catalog_import_history WHERE actor_id = ? ORDER BY id DESC LIMIT 30').all(user.id);
    res.json({ history: rows });
  });

  // 5. Admin Approve / Remove Demo Sample Listing
  app.post('/api/admin/catalog/demo/:id/delete', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid listing ID.' });
      return;
    }
    const row = db.prepare("SELECT id, source_type FROM products WHERE id = ?").get(id) as { id: number; source_type: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    runCatalogSyncJob();
    res.json({ ok: true, deletedId: id, liveCounts: getLiveCatalogCountsPayload() });
  });

  // ===========================================================================
  // 6. JIJI MARKETPLACE OPPORTUNITY & SOURCING INTEGRATION (Authorized / Terms-Safe)
  // ===========================================================================
  app.get('/api/sourcing/jiji/overview', sellerOrAdmin, (_req: AuthedReq, res: Response) => {
    const items = db
      .prepare('SELECT * FROM jiji_opportunities ORDER BY id DESC LIMIT 150')
      .all() as Array<Record<string, unknown>>;

    const stats = {
      discovered: items.length,
      pending_approval: 0,
      approved: 0,
      rejected: 0,
      duplicate: 0,
      unavailable: 0,
      potential_commission_etb: 0,
    };
    for (const it of items) {
      const st = String(it.status || 'pending_approval');
      if (st === 'pending_approval') stats.pending_approval += 1;
      else if (st === 'approved' || st === 'published') stats.approved += 1;
      else if (st === 'rejected') stats.rejected += 1;
      else if (st === 'duplicate') stats.duplicate += 1;
      if (String(it.availability_status || '') === 'unavailable') stats.unavailable += 1;
      if (st !== 'rejected' && st !== 'duplicate') {
        stats.potential_commission_etb += Number(it.potential_commission_etb || 0);
      }
    }

    res.json({
      integrationMode: 'Authorized partner feed, CSV/JSON upload & seller-submitted Jiji URLs (no unauthorized scraping)',
      stats,
      items,
    });
  });

  app.post('/api/sourcing/jiji/submit-url', sellerOrAdmin, (req: AuthedReq, res: Response) => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const {
      source_url,
      title,
      department,
      subdepartment,
      city_origin,
      price_etb,
      currency = 'ETB',
      condition = 'Used - Good',
      description = '',
      attributes_json,
      image_url = '',
    } = (req.body || {}) as Record<string, unknown>;

    const urlCheck = isAllowedJijiUrl(String(source_url || ''));
    if (!urlCheck.ok) {
      logAdminErrorServer({
        operation: 'jiji_submit_url',
        category: 'jiji',
        message: urlCheck.reason || 'Invalid Jiji URL',
        actorEmail: user.email,
      });
      res.status(400).json({ error: urlCheck.reason });
      return;
    }

    const cleanTitle = String(title || '').trim();
    if (cleanTitle.length < 3) {
      res.status(400).json({ error: 'Listing title is required (min 3 characters).' });
      return;
    }

    const dupUrl = db.prepare('SELECT id FROM jiji_opportunities WHERE source_url = ? LIMIT 1').get(urlCheck.normalized) as { id: number } | undefined;
    if (dupUrl) {
      res.status(409).json({ error: `Duplicate Jiji URL already queued (opportunity #${dupUrl.id}).` });
      return;
    }

    const resolvedDept = String(department || '').trim() || inferDepartmentFromText(`${cleanTitle} ${description}`);
    const resolvedCity = normalizeCityOrigin(String(city_origin || '').trim() || inferCityFromText(`${cleanTitle} ${description}`));
    const rawCur = String(currency || 'ETB').toUpperCase();
    const validCur = ['ETB', 'USD', 'EUR'].includes(rawCur) ? rawCur : 'ETB';
    const rawNum = Number(price_etb || 0);
    const usdRate = deps.rates?.USD || 125;
    const eurRate = deps.rates?.EUR || 135;
    const normalizedPriceEtb =
      !Number.isFinite(rawNum) || rawNum <= 0
        ? 0
        : validCur === 'USD'
          ? Math.round(rawNum * usdRate)
          : validCur === 'EUR'
            ? Math.round(rawNum * eurRate)
            : Math.round(rawNum);

    const dupCatalog = db
      .prepare('SELECT id FROM products WHERE LOWER(TRIM(title)) = LOWER(TRIM(?)) LIMIT 1')
      .get(cleanTitle) as { id: number } | undefined;

    const commRow = db
      .prepare('SELECT commission_rate FROM categories WHERE slug = ? LIMIT 1')
      .get(resolveCategorySlugFromDepartment(resolvedDept)) as { commission_rate: number } | undefined;
    const commRate = Number(commRow?.commission_rate || 0.08);
    const potentialComm = Math.round(normalizedPriceEtb * commRate);
    const attrs = parseAttributesObject(attributes_json);
    const initialStatus = dupCatalog ? 'duplicate' : 'pending_approval';

    try {
      const r = db
        .prepare(
          `INSERT INTO jiji_opportunities (
            source_url, title, department, subdepartment, city_origin, price_etb, raw_price_text,
            currency, condition, description, attributes_json, submission_method, submitted_by_email,
            image_url, status, availability_status, commission_rate, potential_commission_etb,
            duplicate_of_product_id, last_checked_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'seller_url', ?, ?, ?, 'pending_check', ?, ?, ?, datetime('now'))`
        )
        .run(
          urlCheck.normalized,
          cleanTitle.slice(0, 180),
          resolvedDept,
          String(subdepartment || resolvedDept).slice(0, 100),
          resolvedCity,
          normalizedPriceEtb,
          rawNum > 0 ? `${rawNum} ${validCur}` : 'Not provided',
          validCur,
          String(condition || 'Used - Good').slice(0, 60),
          String(description || '').slice(0, 2000),
          JSON.stringify(attrs),
          user.email,
          safeImageUrl(image_url),
          initialStatus,
          commRate,
          potentialComm,
          dupCatalog?.id ?? null
        );
      res.status(201).json({
        ok: true,
        opportunityId: Number(r.lastInsertRowid),
        status: initialStatus,
        department: resolvedDept,
        city_origin: resolvedCity,
        price_etb: normalizedPriceEtb,
        potential_commission_etb: potentialComm,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Jiji opportunity';
      logAdminErrorServer({ operation: 'jiji_submit_url', category: 'jiji', message: msg, actorEmail: user.email });
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/sourcing/jiji/:id/status', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!Number.isInteger(id) || id <= 0 || !['pending_approval', 'approved', 'rejected', 'duplicate'].includes(status)) {
      res.status(400).json({ error: 'Invalid opportunity ID or status.' });
      return;
    }
    const r = db
      .prepare("UPDATE jiji_opportunities SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, id);
    if (r.changes === 0) {
      res.status(404).json({ error: 'Jiji opportunity not found.' });
      return;
    }
    res.json({ ok: true, id, status });
  });

  app.post('/api/sourcing/jiji/:id/check', sellerOrAdmin, async (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT id, source_url FROM jiji_opportunities WHERE id = ?').get(id) as
      | { id: number; source_url: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Jiji opportunity not found.' });
      return;
    }
    const urlCheck = isAllowedJijiUrl(row.source_url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: 'Blocked non-Jiji host.' });
      return;
    }
    let availability = 'unchecked';
    let statusCode = 0;
    try {
      const resp = await fetch(urlCheck.normalized, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      });
      statusCode = resp.status;
      availability = resp.status >= 200 && resp.status < 400 ? 'available' : resp.status === 404 || resp.status === 410 ? 'unavailable' : 'restricted_check';
    } catch {
      availability = 'unreachable';
    }
    db.prepare("UPDATE jiji_opportunities SET availability_status = ?, last_checked_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(
      availability,
      id
    );
    res.json({ ok: true, id, availability, statusCode });
  });

  app.post('/api/sourcing/jiji/:id/publish', adminOnly, (req: AuthedReq, res: Response) => {
    const user = req.user;
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM jiji_opportunities WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Jiji opportunity not found.' });
      return;
    }
    const priceEtb = Number(row.price_etb || 0);
    if (priceEtb <= 0) {
      res.status(400).json({ error: 'Cannot publish without a positive normalized ETB price.' });
      return;
    }
    const title = String(row.title || 'Jiji Opportunity');
    const dept = String(row.department || 'Home & Living');
    const city = normalizeCityOrigin(String(row.city_origin || 'Addis Ababa'));
    const catSlug = resolveCategorySlugFromDepartment(dept);
    const attrs = parseAttributesObject(row.attributes_json);
    attrs.SourceURL = String(row.source_url || '');
    const specsArr = Object.entries(attrs).map(([label, value]) => ({ label, value }));
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-jiji-${id}-${crypto.randomBytes(2).toString('hex')}`;
    const img = safeImageUrl(row.image_url);
    try {
      const ins = db
        .prepare(
          `INSERT INTO products (
            slug, title, title_am, brand, model, sku, category_slug, subcategory,
            department, subdepartment, price_etb, price_currency, currency, base_price_amount,
            old_price_etb, wholesale_price_etb, moq, stock, condition, city, city_origin, country,
            origin_type, source_type, image_url, specs_json, attributes_json, delivery_options,
            emoji, tag, description, description_am, is_featured, is_sponsored, is_digital,
            digital_delivery_note, affiliate_url, approval_status, seller_id, seller_name,
            seller_verified, seller_phone, listing_type, negotiable, expires_at
          ) VALUES (
            ?, ?, '', 'Partner Sourced (Jiji)', '', ?, ?, ?,
            ?, ?, ?, 'ETB', 'ETB', ?,
            NULL, NULL, 1, 1, ?, ?, ?, 'Ethiopia',
            'local', 'jiji_approved', ?, ?, ?, 'Contact via FINDIT Escrow Desk',
            '🔗', 'Jiji Approved', ?, '', 0, 0, 0,
            '', ?, 'approved', ?, 'Authorized Jiji Partner Submission',
            0, '', 'classified', 1, datetime('now', '+30 days')
          )`
        )
        .run(
          slug,
          title,
          `FE-JIJI-${id}`,
          catSlug,
          String(row.subdepartment || dept),
          dept,
          String(row.subdepartment || dept),
          priceEtb,
          priceEtb,
          String(row.condition || 'Used - Good'),
          city,
          city,
          img,
          JSON.stringify(specsArr),
          JSON.stringify(attrs),
          String(row.description || title),
          String(row.source_url || ''),
          user?.id ?? null
        );
      const productId = Number(ins.lastInsertRowid);
      if (img) {
        db.prepare('INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 0, 1)').run(productId, img);
      }
      db.prepare("UPDATE jiji_opportunities SET status = 'published', published_product_id = ?, updated_at = datetime('now') WHERE id = ?").run(productId, id);
      runCatalogSyncJob();
      res.status(201).json({ ok: true, opportunityId: id, productId, liveCounts: getLiveCatalogCountsPayload() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to publish Jiji opportunity';
      logAdminErrorServer({ operation: 'jiji_publish', recordId: id, category: 'jiji', message: msg, actorEmail: user?.email });
      res.status(500).json({ error: msg });
    }
  });

  // ===========================================================================
  // 7. ADMIN SYSTEM HEALTH, SYNC NOW & PERSISTENT ERROR LOGS
  // ===========================================================================
  app.get('/api/admin/system-health', adminOnly, (_req: AuthedReq, res: Response) => {
    let dbOk = false;
    let dbErr = '';
    try {
      const check = db.prepare('SELECT 1 as ok').get() as { ok: number };
      dbOk = check?.ok === 1;
    } catch (err) {
      dbErr = err instanceof Error ? err.message : 'DB unreachable';
    }

    const counts = getLiveCatalogCountsPayload();
    const createdToday = (
      db
        .prepare("SELECT COUNT(*) as c FROM products WHERE date(created_at) = date('now') AND COALESCE(source_type, '') != 'demo_sample'")
        .get() as { c: number }
    ).c;
    const pendingImports = (
      db
        .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'pending' AND COALESCE(source_type, '') != 'demo_sample'")
        .get() as { c: number }
    ).c;
    const pendingJiji = (
      db.prepare("SELECT COUNT(*) as c FROM jiji_opportunities WHERE status = 'pending_approval'").get() as { c: number }
    ).c;
    const failedWrites = (
      db.prepare("SELECT COUNT(*) as c FROM admin_error_logs WHERE resolved = 0").get() as { c: number }
    ).c;
    const imageUploadFailures = (
      db.prepare("SELECT COUNT(*) as c FROM admin_error_logs WHERE resolved = 0 AND LOWER(operation) LIKE '%image%'").get() as { c: number }
    ).c;
    const lastSuccessSync = db
      .prepare("SELECT created_at, summary FROM admin_sync_logs WHERE status = 'success' ORDER BY id DESC LIMIT 1")
      .get() as { created_at: string; summary: string } | undefined;
    const lastFailedSync = db
      .prepare("SELECT created_at, error_message FROM admin_sync_logs WHERE status = 'failed' ORDER BY id DESC LIMIT 1")
      .get() as { created_at: string; error_message: string } | undefined;
    const lastDbWrite = db
      .prepare("SELECT created_at FROM products ORDER BY id DESC LIMIT 1")
      .get() as { created_at: string } | undefined;
    const recentErrors = db
      .prepare('SELECT id, operation, record_id, category, message, resolved, created_at FROM admin_error_logs ORDER BY id DESC LIMIT 25')
      .all();

    res.json({
      databaseConnected: dbOk,
      databaseError: dbErr || null,
      apiConnected: true,
      lastSuccessfulSync: lastSuccessSync?.created_at || null,
      lastSuccessfulSyncSummary: lastSuccessSync?.summary || null,
      lastFailedSync: lastFailedSync?.created_at || null,
      lastFailedSyncError: lastFailedSync?.error_message || null,
      totalActiveListings: counts.totalApproved,
      demoPendingCount: counts.demoPendingCount,
      listingsCreatedToday: createdToday,
      pendingImports: pendingImports + pendingJiji,
      failedWrites,
      imageUploadFailures,
      lastSuccessfulDbWrite: lastDbWrite?.created_at || null,
      recentErrors,
      checkedAt: new Date().toISOString(),
    });
  });

  app.post('/api/admin/catalog/sync-now', adminOnly, (_req: AuthedReq, res: Response) => {
    const result = runCatalogSyncJob();
    if (!result.ok) {
      res.status(500).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, liveCounts: getLiveCatalogCountsPayload() });
  });

  app.get('/api/admin/error-logs', adminOnly, (_req: AuthedReq, res: Response) => {
    const logs = db
      .prepare('SELECT id, operation, record_id, category, message, resolved, created_at FROM admin_error_logs ORDER BY id DESC LIMIT 100')
      .all();
    res.json({ logs });
  });

  app.post('/api/admin/error-logs', adminOnly, (req: AuthedReq, res: Response) => {
    const { operation, recordId, category, message } = (req.body || {}) as Record<string, unknown>;
    logAdminErrorServer({
      operation: String(operation || 'client_write_error'),
      recordId: recordId !== undefined && recordId !== null ? String(recordId) : '',
      category: String(category || 'client'),
      message: String(message || 'Write failed'),
      actorEmail: req.user?.email || '',
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/admin/error-logs/clear', adminOnly, (_req: AuthedReq, res: Response) => {
    db.prepare('UPDATE admin_error_logs SET resolved = 1 WHERE resolved = 0').run();
    res.json({ ok: true });
  });
}
