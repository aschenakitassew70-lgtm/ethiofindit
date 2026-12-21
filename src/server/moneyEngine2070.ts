import crypto from 'node:crypto';
import { db } from './db.ts';
import { getAiControlStatus, runOrchestratedAi } from './aiEngine.ts';

export interface MoneySector {
  slug: string;
  name: string;
  nameAm: string;
  defaultCommissionPct: number;
  exampleSource: string;
}

export const MONEY_SECTORS: MoneySector[] = [
  { slug: 'motorcycles-spare-parts', name: 'Motorcycles & Spare Parts', nameAm: 'ሞተር ሳይክል እና መለዋወጫ', defaultCommissionPct: 8, exampleSource: 'Arba Minch & Addis parts catalog' },
  { slug: 'cars-vehicle-accessories', name: 'Cars & Vehicle Accessories', nameAm: 'መኪና እና መለዋወጫ', defaultCommissionPct: 5, exampleSource: 'Marketplace vehicle listings' },
  { slug: 'real-estate-sales', name: 'Houses, Apartments & Land', nameAm: 'ቤት፣ አፓርትመንት እና መሬት', defaultCommissionPct: 2, exampleSource: 'Property sales catalog' },
  { slug: 'property-rentals', name: 'House & Commercial Rentals', nameAm: 'የቤት እና የንግድ ኪራይ', defaultCommissionPct: 10, exampleSource: 'Rental inquiry board' },
  { slug: 'construction-machinery', name: 'Construction Materials & Machinery', nameAm: 'የግንባታ እቃዎች እና ማሽነሪ', defaultCommissionPct: 6, exampleSource: 'B2B RFQ submissions' },
  { slug: 'electronics-computers', name: 'Electronics, Phones & Computers', nameAm: 'ኤሌክትሮኒክስ፣ ስልክ እና ኮምፒውተር', defaultCommissionPct: 7, exampleSource: 'Verified electronics sellers' },
  { slug: 'agriculture-coffee-honey', name: 'Agriculture, Coffee, Honey & Livestock', nameAm: 'ግብርና፣ ቡና፣ ማር እና እንስሳት', defaultCommissionPct: 6, exampleSource: 'Arba Minch & Yirgacheffe corridor' },
  { slug: 'furniture-appliances', name: 'Furniture & Home Appliances', nameAm: 'የቤት እቃዎች እና መገልገያዎች', defaultCommissionPct: 8, exampleSource: 'Retail marketplace inventory' },
  { slug: 'jobs-services-contractors', name: 'Jobs, Services & Contractors', nameAm: 'ስራ፣ አገልግሎት እና ተቋራጮች', defaultCommissionPct: 12, exampleSource: 'Service & trade directory' },
  { slug: 'wholesale-retail', name: 'Wholesale & Retail Products', nameAm: 'ጅምላ እና ችርቻሮ ምርቶች', defaultCommissionPct: 5, exampleSource: 'Wholesale RFQ desk' },
  { slug: 'digital-software', name: 'Digital Products & Software', nameAm: 'ዲጂታል ምርቶች እና ሶፍትዌር', defaultCommissionPct: 15, exampleSource: 'Digital store catalog' },
  { slug: 'export-import', name: 'Export & Import Opportunities', nameAm: 'ኤክስፖርት እና ኢምፖርት', defaultCommissionPct: 4, exampleSource: 'Trade corridor listings' },
  { slug: 'transport-logistics', name: 'Transport & Logistics', nameAm: 'ትራንስፖርት እና ሎጅስቲክስ', defaultCommissionPct: 8, exampleSource: 'Regional delivery routes' },
  { slug: 'tourism-accommodation', name: 'Tourism & Accommodation', nameAm: 'ቱሪዝም እና ማረፊያ', defaultCommissionPct: 10, exampleSource: 'Arba Minch & Rift Valley hosts' },
  { slug: 'partnerships-investment', name: 'Business Partnerships & Investment', nameAm: 'የንግድ አጋርነት እና ኢንቨስትመንት', defaultCommissionPct: 3, exampleSource: 'Owner-reviewed proposals' },
];

export interface MoneyWorkerDef {
  key: string;
  name: string;
  role: string;
  sectorScope: string;
}

export const TEN_MONEY_WORKERS: MoneyWorkerDef[] = [
  { key: 'opportunity_scout', name: 'Opportunity Scout', role: 'Discovers real demand from marketplace inquiries, RFQs, and catalog gaps.', sectorScope: 'All 15 sectors' },
  { key: 'supplier_scout', name: 'Supplier Scout', role: 'Identifies existing verified sellers and parts suppliers without fabricating contacts.', sectorScope: 'All 15 sectors' },
  { key: 'buyer_finder', name: 'Buyer Finder', role: 'Indexes genuine buyer requests and high-intent inquiries for follow-up.', sectorScope: 'All 15 sectors' },
  { key: 'price_intelligence', name: 'Price Intelligence Agent', role: 'Compares available seller prices, costs, and realistic gross margins.', sectorScope: 'All 15 sectors' },
  { key: 'motor_parts_agent', name: 'Motor Parts Agent', role: 'Monitors Arba Minch motorcycle spare parts margin and demand opportunities.', sectorScope: 'Motorcycles & Spare Parts' },
  { key: 'property_agent', name: 'Property Agent', role: 'Tracks verified house/land sales and commercial rental commission leads.', sectorScope: 'Real Estate & Rentals' },
  { key: 'wholesale_agent', name: 'Wholesale Agent', role: 'Spots multi-unit bulk purchasing and B2B sourcing opportunities.', sectorScope: 'Wholesale & Import' },
  { key: 'marketing_agent', name: 'Marketing Agent', role: 'Prepares grounded bilingual EN/AM promotional copy pending owner approval.', sectorScope: 'All 15 sectors' },
  { key: 'sales_assistant', name: 'Sales Assistant', role: 'Drafts quotations and buyer-supplier intro messages for human approval.', sectorScope: 'All 15 sectors' },
  { key: 'revenue_auditor', name: 'Revenue Auditor', role: 'Verifies commissions, payment references, expenses, and net profit ledger.', sectorScope: 'Finance & Audit' },
];

export interface RevenueModelDef {
  key: string;
  name: string;
  proposedFee: string;
  payer: string;
  conditions: string;
  confirmed: boolean;
}

export const REVENUE_MODELS: RevenueModelDef[] = [
  { key: 'referral_commission', name: 'Referral Commission', proposedFee: '5% – 10% of closed deal', payer: 'Seller / Service Provider', conditions: 'Payable only after buyer payment clears and delivery is confirmed.', confirmed: false },
  { key: 'supplier_subscription', name: 'Supplier Subscription', proposedFee: '500 – 2,500 ETB / month', payer: 'Verified Supplier', conditions: 'Optional monthly catalog hosting and RFQ alert tier.', confirmed: false },
  { key: 'featured_placement', name: 'Featured Supplier Placement', proposedFee: '1,000 – 3,500 ETB / month', payer: 'Supplier / Dealer', conditions: 'Highlighted category placement after seller verification.', confirmed: false },
  { key: 'verified_advertising', name: 'Verified Business Advertising', proposedFee: '2,500 – 15,000 ETB / campaign', payer: 'Business Advertiser', conditions: 'Sponsored slot approved by owner before publishing.', confirmed: false },
  { key: 'qualified_lead_fee', name: 'Qualified Lead Generation Fee', proposedFee: '150 – 1,000 ETB / verified lead', payer: 'B2B Supplier / Broker', conditions: 'Charged only for consented, phone-verified buyer inquiries.', confirmed: false },
  { key: 'wholesale_sourcing', name: 'Wholesale Sourcing Commission', proposedFee: '3% – 6% of invoice value', payer: 'Buyer or Importer (agreed upfront)', conditions: 'Requires written quotation acceptance prior to procurement.', confirmed: false },
  { key: 'motor_parts_margin', name: 'Motorcycle Parts Distribution Margin', proposedFee: '12% – 35% markup over landed cost', payer: 'Retail / Reseller Buyer', conditions: 'Applies only to physically received Arba Minch stock or quoted POs.', confirmed: false },
  { key: 'authorized_sales_commission', name: 'Authorized Product Sales Commission', proposedFee: '5% – 12% per confirmed order', payer: 'Authorized Seller', conditions: 'Settled after verified Telebirr/CBE/Bank payment evidence.', confirmed: false },
  { key: 'premium_promotion', name: 'Premium Business Promotion', proposedFee: '3,000 – 20,000 ETB / package', payer: 'Brand / Enterprise', conditions: 'Custom multi-channel EN/AM launch package with owner sign-off.', confirmed: false },
];

export function makeMoneyUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function tableExists(tableName: string): boolean {
  try {
    const row = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1")
      .get(tableName) as { name: string } | undefined;
    return Boolean(row?.name);
  } catch {
    return false;
  }
}

function mapCategoryToSector(raw: string): string {
  const s = String(raw || '').toLowerCase();
  if (s.includes('motor') || s.includes('bajaj') || s.includes('spare')) return 'motorcycles-spare-parts';
  if (s.includes('car') || s.includes('auto') || s.includes('vehicle') || s.includes('ev')) return 'cars-vehicle-accessories';
  if (s.includes('rent')) return 'property-rentals';
  if (s.includes('real') || s.includes('house') || s.includes('land') || s.includes('apartment')) return 'real-estate-sales';
  if (s.includes('construct') || s.includes('machin') || s.includes('tool')) return 'construction-machinery';
  if (s.includes('electr') || s.includes('phone') || s.includes('laptop') || s.includes('solar')) return 'electronics-computers';
  if (s.includes('coffee') || s.includes('honey') || s.includes('agri') || s.includes('spice') || s.includes('wine')) return 'agriculture-coffee-honey';
  if (s.includes('furn') || s.includes('home') || s.includes('applian')) return 'furniture-appliances';
  if (s.includes('job') || s.includes('service') || s.includes('repair')) return 'jobs-services-contractors';
  if (s.includes('digital') || s.includes('soft')) return 'digital-software';
  if (s.includes('export') || s.includes('import')) return 'export-import';
  if (s.includes('transp') || s.includes('logist') || s.includes('deliver')) return 'transport-logistics';
  if (s.includes('tour') || s.includes('hotel')) return 'tourism-accommodation';
  if (s.includes('partner') || s.includes('invest')) return 'partnerships-investment';
  return 'wholesale-retail';
}

export function ensureMoneyEngine2070Schema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS money_opportunities (
      opportunity_uid TEXT PRIMARY KEY,
      sector_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      customer_need TEXT NOT NULL,
      demand_source TEXT NOT NULL,
      source_ref TEXT NOT NULL DEFAULT '',
      potential_supplier TEXT NOT NULL DEFAULT '',
      supplier_contact TEXT NOT NULL DEFAULT '',
      market_price_etb REAL NOT NULL DEFAULT 0,
      market_price_source TEXT NOT NULL DEFAULT '',
      selling_price_etb REAL NOT NULL DEFAULT 0,
      estimated_margin_etb REAL NOT NULL DEFAULT 0,
      commission_rate_pct REAL NOT NULL DEFAULT 0,
      revenue_model_key TEXT NOT NULL DEFAULT 'referral_commission',
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      next_action TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending',
      fingerprint_hash TEXT UNIQUE,
      last_checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_buyers (
      buyer_uid TEXT PRIMARY KEY,
      sector_slug TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Arba Minch',
      requirement TEXT NOT NULL,
      budget_etb REAL NOT NULL DEFAULT 0,
      source_label TEXT NOT NULL DEFAULT 'manual_entry',
      consent_status TEXT NOT NULL DEFAULT 'pending',
      lead_status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_suppliers (
      supplier_uid TEXT PRIMARY KEY,
      sector_slug TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      delivery_capability TEXT NOT NULL DEFAULT '',
      products_summary TEXT NOT NULL DEFAULT '',
      unit_price_etb REAL NOT NULL DEFAULT 0,
      reliability_score INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'pending_verification',
      source_label TEXT NOT NULL DEFAULT 'manual_entry',
      lead_status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_matches (
      match_uid TEXT PRIMARY KEY,
      opportunity_uid TEXT NOT NULL DEFAULT '',
      buyer_uid TEXT NOT NULL,
      supplier_uid TEXT NOT NULL,
      sector_slug TEXT NOT NULL,
      match_score INTEGER NOT NULL DEFAULT 0,
      match_reason TEXT NOT NULL,
      estimated_deal_etb REAL NOT NULL DEFAULT 0,
      estimated_commission_etb REAL NOT NULL DEFAULT 0,
      suggested_intro_message TEXT NOT NULL,
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      status TEXT NOT NULL DEFAULT 'proposed',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_quotations (
      quotation_uid TEXT PRIMARY KEY,
      match_uid TEXT NOT NULL DEFAULT '',
      opportunity_uid TEXT NOT NULL DEFAULT '',
      buyer_name TEXT NOT NULL,
      supplier_name TEXT NOT NULL DEFAULT '',
      item_summary TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      cost_unit_etb REAL NOT NULL DEFAULT 0,
      sell_unit_etb REAL NOT NULL DEFAULT 0,
      total_sell_etb REAL NOT NULL DEFAULT 0,
      commission_etb REAL NOT NULL DEFAULT 0,
      revenue_model_key TEXT NOT NULL DEFAULT 'referral_commission',
      terms_note TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      send_status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_transactions (
      tx_uid TEXT PRIMARY KEY,
      quotation_uid TEXT NOT NULL DEFAULT '',
      opportunity_uid TEXT NOT NULL DEFAULT '',
      buyer_name TEXT NOT NULL,
      description TEXT NOT NULL,
      revenue_model_key TEXT NOT NULL DEFAULT 'referral_commission',
      gross_amount_etb REAL NOT NULL DEFAULT 0,
      commission_amount_etb REAL NOT NULL DEFAULT 0,
      amount_received_etb REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'telebirr_manual',
      payment_reference TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'pending_verification',
      status TEXT NOT NULL DEFAULT 'pending',
      verified_by TEXT NOT NULL DEFAULT '',
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_commissions (
      commission_uid TEXT PRIMARY KEY,
      tx_uid TEXT NOT NULL,
      revenue_model_key TEXT NOT NULL,
      payer TEXT NOT NULL,
      amount_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      agreement_confirmed INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_expenses (
      expense_uid TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_etb REAL NOT NULL DEFAULT 0,
      paid_to TEXT NOT NULL DEFAULT '',
      reference_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_tasks (
      task_uid TEXT PRIMARY KEY,
      idempotency_key TEXT UNIQUE,
      worker_key TEXT NOT NULL,
      task_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      priority INTEGER NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'queued',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      last_error TEXT NOT NULL DEFAULT '',
      result_summary TEXT NOT NULL DEFAULT '',
      scheduled_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_worker_logs (
      log_uid TEXT PRIMARY KEY,
      task_uid TEXT NOT NULL DEFAULT '',
      worker_key TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      ai_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      actor TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS money_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const setDefault = db.prepare(
    'INSERT OR IGNORE INTO money_settings (setting_key, setting_value) VALUES (?, ?)',
  );
  setDefault.run('scheduler_enabled', '1');
  setDefault.run('scheduler_interval_minutes', '15');
  setDefault.run('max_tasks_per_run', '5');
  setDefault.run('daily_ai_budget_usd', '1.00');
  setDefault.run('last_successful_run', '');
  setDefault.run('next_scheduled_run', '');
  setDefault.run('deployment_mode', 'in_process_server');

  // Crash recovery: convert any stuck running tasks back to failed safely
  db.prepare(
    "UPDATE money_tasks SET status = 'failed', last_error = 'Recovered after server restart' WHERE status = 'running'",
  ).run();
}

export function getMoneySetting(key: string, fallback = ''): string {
  ensureMoneyEngine2070Schema();
  const row = db
    .prepare('SELECT setting_value FROM money_settings WHERE setting_key = ? LIMIT 1')
    .get(key) as { setting_value: string } | undefined;
  return row?.setting_value ?? fallback;
}

export function setMoneySetting(key: string, value: string): void {
  ensureMoneyEngine2070Schema();
  db.prepare(
    `INSERT INTO money_settings (setting_key, setting_value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`,
  ).run(key, value);
}

export function logWorkerEvent(params: {
  taskUid?: string;
  workerKey: string;
  action: string;
  status: 'info' | 'completed' | 'failed' | 'approved' | 'audit';
  message: string;
  aiTokens?: number;
  estimatedCostUsd?: number;
  actor?: string;
}): void {
  db.prepare(
    `INSERT INTO money_worker_logs (log_uid, task_uid, worker_key, action, status, message, ai_tokens, estimated_cost_usd, actor)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    makeMoneyUid('mlog'),
    params.taskUid || '',
    params.workerKey,
    params.action,
    params.status,
    params.message.slice(0, 500),
    Number(params.aiTokens || 0),
    Number(params.estimatedCostUsd || 0),
    params.actor || 'system',
  );
}

function makeFingerprint(parts: string[]): string {
  return crypto
    .createHash('sha256')
    .update(parts.map((p) => String(p || '').trim().toLowerCase()).join('|'))
    .digest('hex')
    .slice(0, 32);
}

/**
 * Discovers REAL opportunities strictly from existing database records
 * (wholesale_rfqs, inquiries, products, amp_orders, amp_suppliers, etc.).
 * Never invents fake buyers, suppliers, phones, prices, or revenue.
 */
export function discoverRealOpportunitiesFromCatalog(actor = 'opportunity_scout'): {
  opportunitiesAdded: number;
  buyersAdded: number;
  suppliersAdded: number;
  sourcesChecked: string[];
} {
  ensureMoneyEngine2070Schema();
  let opportunitiesAdded = 0;
  let buyersAdded = 0;
  let suppliersAdded = 0;
  const sourcesChecked: string[] = [];

  const insOpp = db.prepare(
    `INSERT OR IGNORE INTO money_opportunities (
      opportunity_uid, sector_slug, title, customer_need, demand_source, source_ref,
      potential_supplier, supplier_contact, market_price_etb, market_price_source,
      selling_price_etb, estimated_margin_etb, commission_rate_pct, revenue_model_key,
      verification_status, next_action, approval_status, fingerprint_hash, last_checked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, datetime('now'))`,
  );

  const insBuyer = db.prepare(
    `INSERT OR IGNORE INTO money_buyers (
      buyer_uid, sector_slug, buyer_name, contact_phone, contact_email, city,
      requirement, budget_etb, source_label, consent_status, lead_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
  );

  const insSupplier = db.prepare(
    `INSERT OR IGNORE INTO money_suppliers (
      supplier_uid, sector_slug, supplier_name, contact_phone, contact_email, city,
      delivery_capability, products_summary, unit_price_etb, reliability_score,
      verification_status, source_label, lead_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
  );

  // 1. Existing Wholesale RFQs (real buyer demand!)
  if (tableExists('wholesale_rfqs')) {
    try {
      sourcesChecked.push('wholesale_rfqs');
      const rfqs = db
        .prepare(
          `SELECT r.id, r.product_id, r.company_name, r.contact_phone, r.contact_email,
                  r.quantity, r.target_price_etb, r.destination_country, r.notes,
                  p.title AS product_title
           FROM wholesale_rfqs r
           LEFT JOIN products p ON p.id = r.product_id
           ORDER BY r.id DESC LIMIT 20`,
        )
        .all() as Array<Record<string, unknown>>;
      for (const r of rfqs) {
        const title = String(r.product_title || r.notes || `Wholesale RFQ #${r.id}`).trim().slice(0, 120);
        if (!title) continue;
        const sector = mapCategoryToSector(title);
        const qty = Math.max(1, Number(r.quantity || 1));
        const unitTarget = Number(r.target_price_etb || 0);
        const dealValue = unitTarget > 0 ? unitTarget * qty : 0;
        const commPct = MONEY_SECTORS.find((s) => s.slug === sector)?.defaultCommissionPct ?? 5;
        const dest = String(r.destination_country || 'Ethiopia');
        const fp = makeFingerprint(['rfq', String(r.id), title]);
        const res = insOpp.run(
          makeMoneyUid('mopp'),
          sector,
          `RFQ: ${title} (${qty} units)`,
          `${String(r.company_name || 'Buyer')} requested ${qty} units (${dest}).`,
          'FINDIT Wholesale RFQ Board',
          `wholesale_rfqs:${r.id}`,
          '',
          '',
          dealValue,
          unitTarget > 0 ? 'Buyer RFQ target price' : 'Awaiting supplier quote',
          dealValue,
          dealValue > 0 ? Number(((dealValue * commPct) / 100).toFixed(2)) : 0,
          commPct,
          'wholesale_sourcing',
          'needs_supplier_match',
          'Identify verified supplier with stock and prepare quotation for owner approval.',
          fp,
        );
        if (res.changes > 0) opportunitiesAdded += 1;

        const bUid = `mbuy_rfq_${r.id}`;
        const bRes = insBuyer.run(
          bUid,
          sector,
          String(r.company_name || `RFQ Buyer #${r.id}`),
          String(r.contact_phone || ''),
          String(r.contact_email || ''),
          dest,
          `${title} — Qty: ${qty}`,
          dealValue,
          `wholesale_rfqs:${r.id}`,
          'submitted_on_platform',
        );
        if (bRes.changes > 0) buyersAdded += 1;
      }
    } catch {
      // non-fatal per source
    }
  }

  // 2. Existing Customer Inquiries
  if (tableExists('inquiries')) {
    try {
      sourcesChecked.push('inquiries');
      const inqs = db
        .prepare('SELECT id, product_id, buyer_name, buyer_contact, message FROM inquiries ORDER BY id DESC LIMIT 20')
        .all() as Array<Record<string, unknown>>;
      for (const q of inqs) {
        const msg = String(q.message || '').trim();
        if (!msg) continue;
        const sector = mapCategoryToSector(msg);
        const contact = String(q.buyer_contact || '').trim();
        const isEmail = contact.includes('@');
        const fp = makeFingerprint(['inquiry', String(q.id), msg.slice(0, 60)]);
        const res = insOpp.run(
          makeMoneyUid('mopp'),
          sector,
          `Buyer Inquiry: ${msg.slice(0, 60)}`,
          msg.slice(0, 260),
          'FINDIT Product Inquiry',
          `inquiries:${q.id}`,
          '',
          '',
          0,
          'Awaiting quote verification',
          0,
          0,
          MONEY_SECTORS.find((s) => s.slug === sector)?.defaultCommissionPct ?? 7,
          'qualified_lead_fee',
          'needs_verification',
          'Verify buyer requirement and connect with a verified seller after approval.',
          fp,
        );
        if (res.changes > 0) opportunitiesAdded += 1;

        const bRes = insBuyer.run(
          `mbuy_inq_${q.id}`,
          sector,
          String(q.buyer_name || `Inquiry Buyer #${q.id}`),
          isEmail ? '' : contact,
          isEmail ? contact : '',
          'Ethiopia',
          msg.slice(0, 260),
          0,
          `inquiries:${q.id}`,
          'submitted_on_platform',
        );
        if (bRes.changes > 0) buyersAdded += 1;
      }
    } catch {
      // non-fatal per source
    }
  }

  // 3. Existing Verified Marketplace Products & Sellers (real suppliers!)
  if (tableExists('products')) {
    sourcesChecked.push('products');
    const prods = db
      .prepare(
        `SELECT id, title, category_slug, price_etb, wholesale_price_etb, stock, city,
                seller_name, seller_phone, seller_verified
         FROM products
         WHERE approval_status = 'approved' AND price_etb > 0
         ORDER BY seller_verified DESC, sales_count DESC, id DESC
         LIMIT 25`,
      )
      .all() as Array<Record<string, unknown>>;
    for (const p of prods) {
      const sector = mapCategoryToSector(String(p.category_slug || p.title));
      const retail = Number(p.price_etb || 0);
      const wholesale = Number(p.wholesale_price_etb || 0);
      const commPct = MONEY_SECTORS.find((s) => s.slug === sector)?.defaultCommissionPct ?? 6;
      const estMargin = wholesale > 0 && retail > wholesale
        ? Number((retail - wholesale).toFixed(2))
        : Number(((retail * commPct) / 100).toFixed(2));
      const sellerName = String(p.seller_name || 'FINDIT Seller').trim();
      const sUid = `msup_prod_${makeFingerprint([sellerName, String(p.city || '')]).slice(0, 14)}`;

      const sRes = insSupplier.run(
        sUid,
        sector,
        sellerName,
        String(p.seller_phone || ''),
        '',
        String(p.city || 'Addis Ababa'),
        'Local pickup / courier (verify per order)',
        String(p.title || '').slice(0, 140),
        wholesale > 0 ? wholesale : retail,
        Number(p.seller_verified || 0) === 1 ? 80 : 50,
        Number(p.seller_verified || 0) === 1 ? 'verified_contact' : 'pending_verification',
        `products:${p.id}`,
      );
      if (sRes.changes > 0) suppliersAdded += 1;

      const fp = makeFingerprint(['prod_opp', String(p.id), sellerName]);
      const res = insOpp.run(
        makeMoneyUid('mopp'),
        sector,
        `Resell / Broker: ${String(p.title || '').slice(0, 80)}`,
        `Verified catalog listing available in ${String(p.city || 'Addis Ababa')} (${Number(p.stock || 0)} listed stock).`,
        'FINDIT Live Marketplace Catalog',
        `products:${p.id}`,
        sellerName,
        String(p.seller_phone || ''),
        wholesale > 0 ? wholesale : retail,
        'FINDIT live catalog price',
        retail,
        estMargin,
        commPct,
        wholesale > 0 && retail > wholesale ? 'wholesale_sourcing' : 'authorized_sales_commission',
        Number(p.seller_verified || 0) === 1 ? 'verified' : 'needs_verification',
        'Confirm current seller stock & commission agreement before marketing.',
        fp,
      );
      if (res.changes > 0) opportunitiesAdded += 1;
    }
  }

  // 4. Existing Arba Minch Motor Parts Suppliers (if table exists in same SQLite DB)
  if (tableExists('amp_suppliers')) {
    sourcesChecked.push('amp_suppliers');
    const amps = db
      .prepare('SELECT supplier_uid, supplier_name, city, contact_phone, contact_email, specialty, verification_status, delivery_note FROM amp_suppliers LIMIT 15')
      .all() as Array<Record<string, unknown>>;
    for (const s of amps) {
      const sRes = insSupplier.run(
        `msup_amp_${String(s.supplier_uid)}`,
        'motorcycles-spare-parts',
        String(s.supplier_name || ''),
        String(s.contact_phone || ''),
        String(s.contact_email || ''),
        String(s.city || 'Addis Ababa'),
        String(s.delivery_note || 'Confirm regional dispatch'),
        String(s.specialty || 'Motorcycle spare parts'),
        0,
        String(s.verification_status) === 'verified_contact' ? 85 : 50,
        String(s.verification_status || 'pending_verification'),
        `amp_suppliers:${s.supplier_uid}`,
      );
      if (sRes.changes > 0) suppliersAdded += 1;
    }
  }

  logWorkerEvent({
    workerKey: actor,
    action: 'discover_opportunities',
    status: 'completed',
    message: `Checked ${sourcesChecked.join(', ') || 'no tables'}; added ${opportunitiesAdded} opportunities, ${buyersAdded} buyers, ${suppliersAdded} suppliers.`,
    actor,
  });

  return { opportunitiesAdded, buyersAdded, suppliersAdded, sourcesChecked };
}

export function runBuyerSupplierMatching(actor = 'sales_assistant'): { matchesCreated: number } {
  ensureMoneyEngine2070Schema();
  const buyers = db
    .prepare("SELECT * FROM money_buyers WHERE lead_status = 'active' ORDER BY created_at DESC LIMIT 40")
    .all() as Array<Record<string, unknown>>;
  const suppliers = db
    .prepare("SELECT * FROM money_suppliers WHERE lead_status = 'active' ORDER BY reliability_score DESC LIMIT 60")
    .all() as Array<Record<string, unknown>>;

  const existsStmt = db.prepare(
    'SELECT match_uid FROM money_matches WHERE buyer_uid = ? AND supplier_uid = ? LIMIT 1',
  );
  const insMatch = db.prepare(
    `INSERT INTO money_matches (
      match_uid, opportunity_uid, buyer_uid, supplier_uid, sector_slug,
      match_score, match_reason, estimated_deal_etb, estimated_commission_etb,
      suggested_intro_message, approval_status, status
    ) VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', 'proposed')`,
  );

  let matchesCreated = 0;
  for (const b of buyers) {
    const bSector = String(b.sector_slug || '');
    const bCity = String(b.city || '').toLowerCase();
    const bWords = String(b.requirement || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);

    const ranked = suppliers
      .filter((s) => String(s.sector_slug || '') === bSector)
      .map((s) => {
        let score = 40;
        const reasons: string[] = ['Matching sector'];
        if (String(s.city || '').toLowerCase() === bCity) {
          score += 20;
          reasons.push('same city');
        }
        if (String(s.verification_status) === 'verified_contact') {
          score += 20;
          reasons.push('verified supplier');
        }
        const sText = `${String(s.products_summary || '')} ${String(s.supplier_name || '')}`.toLowerCase();
        const kwHits = bWords.filter((w) => sText.includes(w)).length;
        if (kwHits > 0) {
          score += Math.min(20, kwHits * 7);
          reasons.push(`${kwHits} keyword match`);
        }
        return { s, score: Math.min(99, score), reason: reasons.join(', ') };
      })
      .sort((a, b2) => b2.score - a.score)
      .slice(0, 2);

    for (const r of ranked) {
      const dup = existsStmt.get(String(b.buyer_uid), String(r.s.supplier_uid));
      if (dup) continue;
      const deal = Number(b.budget_etb || r.s.unit_price_etb || 0);
      const commPct = MONEY_SECTORS.find((sec) => sec.slug === bSector)?.defaultCommissionPct ?? 6;
      const estComm = deal > 0 ? Number(((deal * commPct) / 100).toFixed(2)) : 0;
      const intro = `Hello ${String(r.s.supplier_name)}, FINDIT ETHIO has an inquiry from ${String(b.buyer_name)} in ${String(b.city)} regarding: "${String(b.requirement).slice(0, 140)}". Please confirm current stock, unit price (ETB), delivery lead time, and willingness to honor our ${commPct}% referral/sourcing agreement before we introduce the buyer.`;

      insMatch.run(
        makeMoneyUid('mmatch'),
        String(b.buyer_uid),
        String(r.s.supplier_uid),
        bSector,
        r.score,
        r.reason,
        deal,
        estComm,
        intro,
      );
      matchesCreated += 1;
    }
  }

  logWorkerEvent({
    workerKey: actor,
    action: 'match_buyers_suppliers',
    status: 'completed',
    message: `Evaluated ${buyers.length} active buyer(s) against ${suppliers.length} supplier(s); created ${matchesCreated} match draft(s) awaiting owner approval.`,
    actor,
  });

  return { matchesCreated };
}

export function enqueueMoneyTask(params: {
  workerKey: string;
  taskType: string;
  payload?: Record<string, unknown>;
  priority?: number;
  idempotencyKey?: string;
}): { taskUid: string; duplicate: boolean } {
  ensureMoneyEngine2070Schema();
  const key = params.idempotencyKey || `${params.workerKey}:${params.taskType}:${new Date().toISOString().slice(0, 13)}`;
  const existing = db
    .prepare('SELECT task_uid FROM money_tasks WHERE idempotency_key = ? LIMIT 1')
    .get(key) as { task_uid: string } | undefined;
  if (existing) {
    return { taskUid: existing.task_uid, duplicate: true };
  }
  const taskUid = makeMoneyUid('mtask');
  db.prepare(
    `INSERT INTO money_tasks (task_uid, idempotency_key, worker_key, task_type, payload_json, priority, status)
     VALUES (?, ?, ?, ?, ?, ?, 'queued')`,
  ).run(taskUid, key, params.workerKey, params.taskType, JSON.stringify(params.payload || {}), Number(params.priority ?? 50));
  return { taskUid, duplicate: false };
}

export async function processMoneyTaskQueue(actor = 'queue_scheduler'): Promise<{
  processed: number;
  completed: number;
  failed: number;
}> {
  ensureMoneyEngine2070Schema();
  const maxPerRun = Math.max(1, Math.min(20, Number(getMoneySetting('max_tasks_per_run', '5'))));
  const dailyBudget = Math.max(0.05, Number(getMoneySetting('daily_ai_budget_usd', '1.00')));
  const aiStatus = getAiControlStatus();
  const canUseAi =
    aiStatus.providers.some((p) => p.enabled && p.isConfigured) &&
    Number(aiStatus.usageSummary.todaySpentUsd || 0) < dailyBudget;

  const tasks = db
    .prepare(
      `SELECT * FROM money_tasks
       WHERE status = 'queued' AND attempts < max_attempts
       ORDER BY priority ASC, created_at ASC
       LIMIT ?`,
    )
    .all(maxPerRun) as Array<Record<string, unknown>>;

  let completed = 0;
  let failed = 0;

  for (const t of tasks) {
    const taskUid = String(t.task_uid);
    const workerKey = String(t.worker_key);
    const taskType = String(t.task_type);
    const attempts = Number(t.attempts || 0) + 1;

    db.prepare(
      "UPDATE money_tasks SET status = 'running', attempts = ?, started_at = datetime('now') WHERE task_uid = ?",
    ).run(attempts, taskUid);

    try {
      let summary = '';
      let tokens = 0;
      let costUsd = 0;

      if (taskType === 'discover_opportunities' || workerKey === 'opportunity_scout' || workerKey === 'motor_parts_agent') {
        const res = discoverRealOpportunitiesFromCatalog(workerKey);
        summary = `Added ${res.opportunitiesAdded} opp, ${res.buyersAdded} buyers, ${res.suppliersAdded} suppliers from real DB sources.`;
      } else if (taskType === 'match_leads' || workerKey === 'sales_assistant' || workerKey === 'buyer_finder') {
        const res = runBuyerSupplierMatching(workerKey);
        summary = `Generated ${res.matchesCreated} new buyer-supplier match proposal(s) awaiting approval.`;
      } else if (taskType === 'audit_revenue' || workerKey === 'revenue_auditor') {
        const paid = db.prepare("SELECT COALESCE(SUM(amount_received_etb), 0) as r FROM money_transactions WHERE verification_status = 'verified'").get() as { r: number };
        const exp = db.prepare('SELECT COALESCE(SUM(amount_etb), 0) as e FROM money_expenses').get() as { e: number };
        summary = `Audited ledger: ${Number(paid.r || 0).toLocaleString()} ETB verified received vs ${Number(exp.e || 0).toLocaleString()} ETB expenses.`;
      } else if (canUseAi && taskType === 'ai_brief') {
        const opps = db.prepare('SELECT title, sector_slug, selling_price_etb, estimated_margin_etb FROM money_opportunities ORDER BY created_at DESC LIMIT 5').all();
        const aiOut = await runOrchestratedAi({
          taskType: 'money_engine_brief',
          prompt: `Summarize the single highest-probability next step in 2 short sentences using ONLY these real database records (never invent names or numbers): ${JSON.stringify(opps)}`,
          maxTokens: 160,
          timeoutMs: 12000,
        });
        summary = String(aiOut || 'AI summary unavailable — deterministic check completed.').slice(0, 320);
        tokens = 0;
        costUsd = 0;
      } else {
        summary = `Deterministic task completed for ${workerKey} (${taskType}).`;
      }

      db.prepare(
        "UPDATE money_tasks SET status = 'completed', result_summary = ?, completed_at = datetime('now') WHERE task_uid = ?",
      ).run(summary, taskUid);
      logWorkerEvent({
        taskUid,
        workerKey,
        action: taskType,
        status: 'completed',
        message: summary,
        aiTokens: tokens,
        estimatedCostUsd: costUsd,
        actor,
      });
      completed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const nextStatus = attempts >= Number(t.max_attempts || 3) ? 'failed' : 'queued';
      db.prepare('UPDATE money_tasks SET status = ?, last_error = ? WHERE task_uid = ?').run(
        nextStatus,
        msg.slice(0, 300),
        taskUid,
      );
      logWorkerEvent({
        taskUid,
        workerKey,
        action: taskType,
        status: 'failed',
        message: msg,
        actor,
      });
      failed += 1;
    }
  }

  const intervalMin = Math.max(5, Number(getMoneySetting('scheduler_interval_minutes', '15')));
  const nowIso = new Date().toISOString();
  const nextIso = new Date(Date.now() + intervalMin * 60_000).toISOString();
  if (tasks.length > 0 && failed === 0) {
    setMoneySetting('last_successful_run', nowIso);
  }
  setMoneySetting('next_scheduled_run', nextIso);

  return { processed: tasks.length, completed, failed };
}

export function getMission001Status() {
  ensureMoneyEngine2070Schema();
  const opps = (db.prepare('SELECT COUNT(*) as c FROM money_opportunities').get() as { c: number }).c;
  const verSuppliers = (db.prepare("SELECT COUNT(*) as c FROM money_suppliers WHERE verification_status = 'verified_contact'").get() as { c: number }).c;
  const comparedPrices = (db.prepare('SELECT COUNT(*) as c FROM money_opportunities WHERE market_price_etb > 0 OR selling_price_etb > 0').get() as { c: number }).c;
  const calcMargins = (db.prepare('SELECT COUNT(*) as c FROM money_opportunities WHERE estimated_margin_etb > 0').get() as { c: number }).c;
  const quotes = (db.prepare('SELECT COUNT(*) as c FROM money_quotations').get() as { c: number }).c;
  const approvedQuotes = (db.prepare("SELECT COUNT(*) as c FROM money_quotations WHERE approval_status = 'approved'").get() as { c: number }).c;
  const activeNegs = (db.prepare("SELECT COUNT(*) as c FROM money_matches WHERE approval_status = 'approved'").get() as { c: number }).c;
  const verifiedCash = (db.prepare("SELECT COALESCE(SUM(amount_received_etb), 0) as r FROM money_transactions WHERE verification_status = 'verified'").get() as { r: number }).r;

  const steps = [
    { step: 1, title: 'Discover a genuine customer requirement', done: opps > 0, metric: `${opps} recorded` },
    { step: 2, title: 'Find a relevant verified supplier', done: verSuppliers > 0, metric: `${verSuppliers} verified` },
    { step: 3, title: 'Compare price and delivery conditions', done: comparedPrices > 0, metric: `${comparedPrices} priced` },
    { step: 4, title: 'Calculate realistic commission or margin', done: calcMargins > 0, metric: `${calcMargins} calculated` },
    { step: 5, title: 'Prepare a quotation', done: quotes > 0, metric: `${quotes} drafted` },
    { step: 6, title: 'Obtain owner approval', done: approvedQuotes > 0, metric: `${approvedQuotes} approved` },
    { step: 7, title: 'Track buyer-supplier negotiation', done: activeNegs > 0, metric: `${activeNegs} approved matches` },
    { step: 8, title: 'Verify payment evidence received', done: Number(verifiedCash) > 0, metric: `${Number(verifiedCash).toLocaleString()} ETB` },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  return {
    title: 'MISSION 001 — EARN THE FIRST REAL BIRR',
    completedCount,
    totalSteps: steps.length,
    progressPct: Math.round((completedCount / steps.length) * 100),
    achieved: Number(verifiedCash) > 0,
    steps,
  };
}

export function getMoneyEnginePublicOverview() {
  ensureMoneyEngine2070Schema();
  const opportunitiesDiscovered = (db.prepare('SELECT COUNT(*) as c FROM money_opportunities').get() as { c: number }).c;
  const opportunitiesVerified = (db.prepare("SELECT COUNT(*) as c FROM money_opportunities WHERE verification_status = 'verified'").get() as { c: number }).c;
  const activeBuyerLeads = (db.prepare("SELECT COUNT(*) as c FROM money_buyers WHERE lead_status = 'active'").get() as { c: number }).c;
  const activeSupplierLeads = (db.prepare("SELECT COUNT(*) as c FROM money_suppliers WHERE lead_status = 'active'").get() as { c: number }).c;
  const successfulMatches = (db.prepare("SELECT COUNT(*) as c FROM money_matches WHERE approval_status = 'approved'").get() as { c: number }).c;
  const quotationsSent = (db.prepare("SELECT COUNT(*) as c FROM money_quotations WHERE send_status = 'sent' OR approval_status = 'approved'").get() as { c: number }).c;
  const pendingTransactions = (db.prepare("SELECT COUNT(*) as c FROM money_transactions WHERE verification_status != 'verified'").get() as { c: number }).c;
  const confirmedSales = (db.prepare("SELECT COUNT(*) as c FROM money_transactions WHERE verification_status = 'verified'").get() as { c: number }).c;
  const estimatedPotentialEtb = (db.prepare('SELECT COALESCE(SUM(estimated_margin_etb), 0) as s FROM money_opportunities').get() as { s: number }).s;
  const confirmedCommissionsEtb = (db.prepare("SELECT COALESCE(SUM(amount_etb), 0) as s FROM money_commissions WHERE status = 'confirmed'").get() as { s: number }).s;
  const moneyReceivedEtb = (db.prepare("SELECT COALESCE(SUM(amount_received_etb), 0) as s FROM money_transactions WHERE verification_status = 'verified'").get() as { s: number }).s;
  const operatingExpensesEtb = (db.prepare('SELECT COALESCE(SUM(amount_etb), 0) as s FROM money_expenses').get() as { s: number }).s;
  const netProfitEtb = Number((Number(moneyReceivedEtb || 0) - Number(operatingExpensesEtb || 0)).toFixed(2));

  const tasksCompleted = (db.prepare("SELECT COUNT(*) as c FROM money_tasks WHERE status = 'completed'").get() as { c: number }).c;
  const tasksFailed = (db.prepare("SELECT COUNT(*) as c FROM money_tasks WHERE status = 'failed'").get() as { c: number }).c;
  const pendingApprovals =
    (db.prepare("SELECT COUNT(*) as c FROM money_matches WHERE approval_status = 'pending_approval'").get() as { c: number }).c +
    (db.prepare("SELECT COUNT(*) as c FROM money_quotations WHERE approval_status = 'pending_approval'").get() as { c: number }).c +
    (db.prepare("SELECT COUNT(*) as c FROM money_transactions WHERE verification_status = 'pending_verification'").get() as { c: number }).c;

  const ai = getAiControlStatus();
  const hasLiveAi = ai.providers.some((p) => p.enabled && p.isConfigured);

  return {
    metrics: {
      opportunitiesDiscovered,
      opportunitiesVerified,
      activeBuyerLeads,
      activeSupplierLeads,
      successfulMatches,
      quotationsSent,
      pendingTransactions,
      confirmedSales,
      estimatedPotentialEtb: Number(Number(estimatedPotentialEtb || 0).toFixed(2)),
      confirmedCommissionsEtb: Number(Number(confirmedCommissionsEtb || 0).toFixed(2)),
      moneyReceivedEtb: Number(Number(moneyReceivedEtb || 0).toFixed(2)),
      operatingExpensesEtb: Number(Number(operatingExpensesEtb || 0).toFixed(2)),
      netProfitEtb,
    },
    health: {
      schedulerEnabled: getMoneySetting('scheduler_enabled', '1') === '1',
      intervalMinutes: Number(getMoneySetting('scheduler_interval_minutes', '15')),
      lastSuccessfulRun: getMoneySetting('last_successful_run', ''),
      nextScheduledRun: getMoneySetting('next_scheduled_run', ''),
      tasksCompleted,
      tasksFailed,
      pendingApprovals,
      aiConfigured: hasLiveAi,
      aiTodaySpentUsd: Number(ai.usageSummary.todaySpentUsd || 0),
      aiDailyBudgetUsd: Number(getMoneySetting('daily_ai_budget_usd', '1.00')),
      statusLabel: 'In-process server scheduler (active only while server is running)',
    },
    sectors: MONEY_SECTORS,
    workers: TEN_MONEY_WORKERS,
    revenueModels: REVENUE_MODELS,
    mission001: getMission001Status(),
  };
}

export function getDailyMoneyActionCenter() {
  ensureMoneyEngine2070Schema();
  const topOpps = db
    .prepare('SELECT opportunity_uid, title, sector_slug, estimated_margin_etb, verification_status, next_action FROM money_opportunities ORDER BY estimated_margin_etb DESC, created_at DESC LIMIT 5')
    .all();
  const suppliersToContact = db
    .prepare("SELECT supplier_uid, supplier_name, city, sector_slug, verification_status FROM money_suppliers WHERE lead_status = 'active' ORDER BY reliability_score DESC LIMIT 5")
    .all();
  const buyersToFollowUp = db
    .prepare("SELECT buyer_uid, buyer_name, city, requirement, lead_status FROM money_buyers WHERE lead_status = 'active' ORDER BY created_at DESC LIMIT 5")
    .all();
  const needsVerification = db
    .prepare("SELECT opportunity_uid, title, sector_slug, demand_source FROM money_opportunities WHERE verification_status != 'verified' ORDER BY created_at DESC LIMIT 5")
    .all();
  const pendingTx = db
    .prepare("SELECT tx_uid, buyer_name, gross_amount_etb, payment_reference, verification_status FROM money_transactions WHERE verification_status != 'verified' ORDER BY created_at DESC LIMIT 5")
    .all();
  const collected = db
    .prepare("SELECT tx_uid, buyer_name, amount_received_etb, verified_at FROM money_transactions WHERE verification_status = 'verified' ORDER BY verified_at DESC LIMIT 5")
    .all();

  return {
    topOpportunities: topOpps,
    suppliersToContact,
    buyersToFollowUp,
    needsVerification,
    pendingApprovalsTransactions: pendingTx,
    collectedRevenue: collected,
  };
}

let schedulerTimer: ReturnType<typeof setInterval> | null = null;

export function startMoneyEngine2070Scheduler(): void {
  ensureMoneyEngine2070Schema();
  if (schedulerTimer) return;

  // Initial lightweight deterministic sync so real catalog items are ready on first load
  try {
    const count = (db.prepare('SELECT COUNT(*) as c FROM money_opportunities').get() as { c: number }).c;
    if (count === 0) {
      discoverRealOpportunitiesFromCatalog('opportunity_scout');
      runBuyerSupplierMatching('sales_assistant');
    }
  } catch {
    // non-fatal during boot
  }

  const intervalMin = Math.max(5, Number(getMoneySetting('scheduler_interval_minutes', '15')));
  setMoneySetting('next_scheduled_run', new Date(Date.now() + intervalMin * 60_000).toISOString());

  schedulerTimer = setInterval(() => {
    if (getMoneySetting('scheduler_enabled', '1') !== '1') return;
    enqueueMoneyTask({ workerKey: 'opportunity_scout', taskType: 'discover_opportunities', priority: 30 });
    enqueueMoneyTask({ workerKey: 'sales_assistant', taskType: 'match_leads', priority: 40 });
    enqueueMoneyTask({ workerKey: 'revenue_auditor', taskType: 'audit_revenue', priority: 60 });
    void processMoneyTaskQueue('interval_scheduler').catch(() => {});
  }, intervalMin * 60_000);
}
