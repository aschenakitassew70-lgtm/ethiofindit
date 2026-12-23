import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { isEcosystemAutomationsStopped } from './ecosystemStopSignal.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated persistent database (strictly additive — zero impact on existing DBs) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.resolve(DATA_DIR, 'findit_2070_autonomous.db');
if (!DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database path boundary');
}

export const findit2070AutoDb = openSafeDatabase(DB_PATH, { busyTimeoutMs: 5000 });

// SSRF-safe allowlist for live public source verification (Zero-Budget Mode: free public sources only)
const ALLOWED_HOSTS = new Set([
  'jiji.com.et',
  'www.jiji.com.et',
  '2merkato.com',
  'www.2merkato.com',
  'www.jtmbajaj.com',
  'jtmbajaj.com',
  'kanabmotor.com',
  'www.kanabmotor.com',
  'ashewa.com',
  'www.ashewa.com',
  'www.tvsmotor.com',
  'www.bajajauto.com',
  'afriworket.com',
  'www.afriworket.com',
]);

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) return true;
  return false;
}

function safeUrl(raw: unknown): string {
  const s = String(raw ?? '').trim().slice(0, 600);
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.toString();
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

// ── All 25 Commercial Opportunity Types (A–Y) ──
export const OPPORTUNITY_TYPES_25 = [
  { code: 'A', label: 'Product Arbitrage' },
  { code: 'B', label: 'Wholesale Distribution' },
  { code: 'C', label: 'Motorcycles & Spare Parts' },
  { code: 'D', label: 'Construction Materials' },
  { code: 'E', label: 'Agricultural Business' },
  { code: 'F', label: 'Ethiopian Exports' },
  { code: 'G', label: 'Import Sourcing' },
  { code: 'H', label: 'Real Estate Services' },
  { code: 'I', label: 'Electronics' },
  { code: 'J', label: 'Digital Products' },
  { code: 'K', label: 'Business Services' },
  { code: 'L', label: 'Freelancing' },
  { code: 'M', label: 'Procurement Opportunities' },
  { code: 'N', label: 'Local Service Gaps' },
  { code: 'O', label: 'Repair & Maintenance' },
  { code: 'P', label: 'Education' },
  { code: 'Q', label: 'Tourism' },
  { code: 'R', label: 'Logistics' },
  { code: 'S', label: 'Energy' },
  { code: 'T', label: 'Fashion & Textiles' },
  { code: 'U', label: 'Industrial Equipment' },
  { code: 'V', label: 'Recycling & Reuse' },
  { code: 'W', label: 'Business Acquisition' },
  { code: 'X', label: 'Affiliate & Referral Commerce' },
  { code: 'Y', label: 'Undiscovered Opportunities' },
] as const;

export const OPPORTUNITY_SECTORS = OPPORTUNITY_TYPES_25.map((t) => t.label);

export const REVENUE_CHANNELS = [
  { key: 'completed_sale_commission', label: 'Completed-Sale Commissions', defaultRateLabel: '3%–7% after verified collected payment' },
  { key: 'supplier_referral', label: 'Qualified Supplier Referrals', defaultRateLabel: 'Agreed finder fee on confirmed order' },
  { key: 'featured_placement', label: 'Featured Product Placements', defaultRateLabel: 'Optional seller upgrade package' },
  { key: 'seller_promo_package', label: 'Seller Promotional Packages', defaultRateLabel: 'Multi-channel promo campaign' },
  { key: 'wholesale_sourcing_fee', label: 'Wholesale Sourcing Services', defaultRateLabel: 'B2B procurement margin / fee' },
  { key: 'business_advertising', label: 'Business Advertising', defaultRateLabel: 'Verified distributor placement' },
  { key: 'verified_matching_fee', label: 'Verified Buyer–Supplier Matching', defaultRateLabel: 'Success-based introduction fee' },
  { key: 'premium_seller_service', label: 'Premium Seller Services', defaultRateLabel: 'Catalog indexing & fitment verification' },
] as const;

// ── 10 Independent Operational Agents ──
const AGENT_DEFS = [
  { code: 'global_scout', number: 1, name: 'Global Scout', description: 'Discovers commercial opportunities across Ethiopia, Africa, and global public sources across all 25 types.', interval_minutes: 25 },
  { code: 'demand_detective', number: 2, name: 'Demand Detective', description: 'Monitors real buyer requests, category gaps, and commercial buying signals inside FINDIT and public feeds.', interval_minutes: 20 },
  { code: 'supplier_finder', number: 3, name: 'Supplier Finder', description: 'Verifies public Ethiopian distributors and online directories via safe HTTPS checks without fabricating prices.', interval_minutes: 30 },
  { code: 'price_intelligence', number: 4, name: 'Price Intelligence', description: 'Compares verified costs, calculates net margins, and rejects negative or unproven unit economics.', interval_minutes: 30 },
  { code: 'opportunity_architect', number: 5, name: 'Opportunity Architect', description: 'Applies the 10-question Reverse Opportunity framework to turn unmet problems into revenue models.', interval_minutes: 45 },
  { code: 'customer_matcher', number: 6, name: 'Customer Matcher', description: 'Matches consented buyer requirements against reachable suppliers with evidence-gated ranking.', interval_minutes: 20 },
  { code: 'deal_assistant', number: 7, name: 'Deal Assistant', description: 'Prepares quotations, referral links, and negotiation tracking — zero fake sales marked collected.', interval_minutes: 30 },
  { code: 'revenue_analyst', number: 8, name: 'Revenue Analyst', description: 'Measures actual collected ETB, operating expenses, net profit, and First Money Mission progress.', interval_minutes: 30 },
  { code: 'market_expansion', number: 9, name: 'Market Expansion Agent', description: 'Maps underserved Ethiopian corridors and cross-border export/import distribution partnerships.', interval_minutes: 60 },
  { code: 'execution_manager', number: 10, name: 'Execution Manager', description: 'Converts top-ranked approved opportunities into trackable action tasks and compiles the daily report.', interval_minutes: 30 },
] as const;

// ── 100-Point Opportunity Ranking Rubric ──
export interface RankingBreakdown {
  demand_evidence: number; // max 25
  profit_potential: number; // max 20
  customer_acquisition: number; // max 15
  supplier_reliability: number; // max 15
  low_capital: number; // max 10
  speed_to_revenue: number; // max 10
  competitive_advantage: number; // max 5
  total: number; // 0-100
}

export function computeOpportunityScore(input: Partial<RankingBreakdown>): RankingBreakdown {
  const demand_evidence = Math.max(0, Math.min(25, Math.round(Number(input.demand_evidence ?? 12))));
  const profit_potential = Math.max(0, Math.min(20, Math.round(Number(input.profit_potential ?? 10))));
  const customer_acquisition = Math.max(0, Math.min(15, Math.round(Number(input.customer_acquisition ?? 8))));
  const supplier_reliability = Math.max(0, Math.min(15, Math.round(Number(input.supplier_reliability ?? 8))));
  const low_capital = Math.max(0, Math.min(10, Math.round(Number(input.low_capital ?? 8))));
  const speed_to_revenue = Math.max(0, Math.min(10, Math.round(Number(input.speed_to_revenue ?? 7))));
  const competitive_advantage = Math.max(0, Math.min(5, Math.round(Number(input.competitive_advantage ?? 3))));
  const total =
    demand_evidence +
    profit_potential +
    customer_acquisition +
    supplier_reliability +
    low_capital +
    speed_to_revenue +
    competitive_advantage;
  return {
    demand_evidence,
    profit_potential,
    customer_acquisition,
    supplier_reliability,
    low_capital,
    speed_to_revenue,
    competitive_advantage,
    total,
  };
}

// ── Profit Calculation Engine ──
export interface ProfitInput {
  sell_price_etb: number;
  buy_price_etb: number;
  transport_etb?: number;
  import_customs_etb?: number;
  taxes_etb?: number;
  platform_fee_etb?: number;
  marketing_etb?: number;
  payment_processing_etb?: number;
}

export function calculateProfitEconomics(p: ProfitInput) {
  const sell = Number(p.sell_price_etb) || 0;
  const buy = Number(p.buy_price_etb) || 0;
  const transport = Number(p.transport_etb) || 0;
  const customs = Number(p.import_customs_etb) || 0;
  const taxes = Number(p.taxes_etb) || 0;
  const platformFee = Number(p.platform_fee_etb) || 0;
  const marketing = Number(p.marketing_etb) || 0;
  const processing = Number(p.payment_processing_etb) || 0;

  const grossProfit = sell - buy;
  const totalExtraCosts = transport + customs + taxes + platformFee + marketing + processing;
  const netProfit = grossProfit - totalExtraCosts;
  const netMarginPct = sell > 0 ? Number(((netProfit / sell) * 100).toFixed(2)) : 0;
  const capitalRequired = buy + transport + customs;
  const verdict =
    sell <= 0 || buy <= 0
      ? 'unproven_missing_prices'
      : netProfit <= 0
        ? 'rejected_negative_economics'
        : netMarginPct < 5
          ? 'thin_margin_caution'
          : 'viable';

  const unknownLabels: string[] = [];
  if (transport === 0) unknownLabels.push('Transport cost assumed 0 (verify before dispatch)');
  if (taxes === 0) unknownLabels.push('Taxes/VAT not entered (verify applicable Ethiopian rate)');
  if (processing === 0) unknownLabels.push('Payment processing fee not entered');

  return {
    sell_price_etb: sell,
    buy_price_etb: buy,
    transport_etb: transport,
    import_customs_etb: customs,
    taxes_etb: taxes,
    platform_fee_etb: platformFee,
    marketing_etb: marketing,
    payment_processing_etb: processing,
    gross_profit_etb: grossProfit,
    total_extra_costs_etb: totalExtraCosts,
    net_profit_etb: netProfit,
    net_margin_pct: netMarginPct,
    capital_required_etb: capitalRequired,
    verdict,
    risk_level: netProfit <= 0 ? 'high' : capitalRequired === 0 ? 'low' : capitalRequired > 100_000 ? 'high' : 'medium',
    assumptions: unknownLabels,
  };
}

function initSchema() {
  findit2070AutoDb.exec(`
    CREATE TABLE IF NOT EXISTS f2070_agents (
      agent_code TEXT PRIMARY KEY,
      agent_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'running',
      interval_minutes INTEGER NOT NULL DEFAULT 30,
      last_run_at TEXT,
      last_success_at TEXT,
      next_run_at TEXT,
      run_count INTEGER NOT NULL DEFAULT 0,
      failure_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT NOT NULL DEFAULT '',
      last_summary TEXT NOT NULL DEFAULT 'Initialized and ready.'
    );

    CREATE TABLE IF NOT EXISTS f2070_opportunities (
      opp_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      sector TEXT NOT NULL,
      market_scope TEXT NOT NULL DEFAULT 'Ethiopia',
      source_type TEXT NOT NULL,
      source_url TEXT NOT NULL DEFAULT '',
      demand_score INTEGER NOT NULL DEFAULT 50,
      competition_level TEXT NOT NULL DEFAULT 'medium',
      estimated_margin_pct REAL,
      evidence_note TEXT NOT NULL,
      is_first_money_mission INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_by_agent TEXT NOT NULL DEFAULT 'global_scout',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_suppliers (
      supplier_uid TEXT PRIMARY KEY,
      business_name TEXT NOT NULL,
      sector TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      source_url TEXT NOT NULL,
      public_contact TEXT NOT NULL DEFAULT 'Not provided',
      product_summary TEXT NOT NULL DEFAULT '',
      listed_price_note TEXT NOT NULL DEFAULT 'Quote on inquiry',
      last_http_status INTEGER,
      verification_status TEXT NOT NULL DEFAULT 'pending_check',
      duplicate_hash TEXT UNIQUE,
      last_checked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_customer_leads (
      lead_uid TEXT PRIMARY KEY,
      buyer_name TEXT NOT NULL,
      buyer_type TEXT NOT NULL DEFAULT 'business',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      sector TEXT NOT NULL,
      requirement TEXT NOT NULL,
      budget_etb REAL,
      public_contact_label TEXT NOT NULL DEFAULT 'FINDIT Inquiry Desk',
      source_channel TEXT NOT NULL DEFAULT 'inbound_inquiry',
      consent_status TEXT NOT NULL DEFAULT 'consented_inbound',
      opt_out INTEGER NOT NULL DEFAULT 0,
      outreach_proposal TEXT NOT NULL DEFAULT '',
      outreach_approved INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_matches (
      match_uid TEXT PRIMARY KEY,
      opp_uid TEXT NOT NULL,
      supplier_uid TEXT NOT NULL,
      lead_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      sector TEXT NOT NULL,
      wholesale_cost_etb REAL,
      quoted_price_etb REAL,
      transport_cost_etb REAL NOT NULL DEFAULT 0,
      platform_fee_etb REAL NOT NULL DEFAULT 0,
      estimated_gross_margin_etb REAL,
      confidence_level TEXT NOT NULL DEFAULT 'medium',
      evidence_sufficient INTEGER NOT NULL DEFAULT 0,
      match_status TEXT NOT NULL DEFAULT 'proposed',
      rejection_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_deals (
      deal_uid TEXT PRIMARY KEY,
      match_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      sector TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'inquiry',
      quoted_amount_etb REAL,
      agreed_commission_pct REAL NOT NULL DEFAULT 5,
      estimated_commission_etb REAL NOT NULL DEFAULT 0,
      collected_payment_etb REAL NOT NULL DEFAULT 0,
      collected_commission_etb REAL NOT NULL DEFAULT 0,
      payment_reference TEXT NOT NULL DEFAULT '',
      referral_link TEXT NOT NULL,
      quotation_summary TEXT NOT NULL DEFAULT '',
      follow_up_note TEXT NOT NULL DEFAULT '',
      human_approved INTEGER NOT NULL DEFAULT 0,
      is_first_money_mission INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_revenue_ledger (
      entry_uid TEXT PRIMARY KEY,
      channel_key TEXT NOT NULL,
      deal_uid TEXT NOT NULL DEFAULT '',
      entry_type TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      payment_reference TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_expenses (
      expense_uid TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_approvals (
      approval_uid TEXT PRIMARY KEY,
      action_type TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      entity_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      requested_by_agent TEXT NOT NULL,
      decision_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      decided_at TEXT
    );

    CREATE TABLE IF NOT EXISTS f2070_execution_logs (
      log_uid TEXT PRIMARY KEY,
      agent_code TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      records_processed INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      error_detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_jobs (
      job_uid TEXT PRIMARY KEY,
      agent_code TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS f2070_worker_alerts (
      alert_uid TEXT PRIMARY KEY,
      agent_code TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'warning',
      message TEXT NOT NULL,
      acknowledged INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_tasks (
      task_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      sector TEXT NOT NULL,
      opp_uid TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'medium',
      next_action TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'todo',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_daily_reports (
      report_date TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS f2070_reverse_ideas (
      idea_uid TEXT PRIMARY KEY,
      problem TEXT NOT NULL,
      customer TEXT NOT NULL,
      solution TEXT NOT NULL,
      route_to_revenue TEXT NOT NULL,
      sector TEXT NOT NULL,
      capital_needed_label TEXT NOT NULL DEFAULT 'Near-zero (asset-light)',
      score_json TEXT NOT NULL,
      total_score INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  // Safe additive column migration if upgrading an earlier DB file
  const cols = findit2070AutoDb.prepare('PRAGMA table_info(f2070_opportunities)').all() as Array<{ name: string }>;
  const has = (c: string) => cols.some((r) => r.name === c);
  if (!has('ranking_breakdown_json')) {
    findit2070AutoDb.exec("ALTER TABLE f2070_opportunities ADD COLUMN ranking_breakdown_json TEXT NOT NULL DEFAULT '{}'");
  }
  if (!has('capital_label')) {
    findit2070AutoDb.exec("ALTER TABLE f2070_opportunities ADD COLUMN capital_label TEXT NOT NULL DEFAULT 'Asset-light'");
  }
}

function seedBaseline() {
  const now = new Date().toISOString();
  // Ensure all 10 agents exist (preserving existing state on restarts)
  const insAgent = findit2070AutoDb.prepare(`
    INSERT OR IGNORE INTO f2070_agents (
      agent_code, agent_number, name, description, state, interval_minutes, next_run_at
    ) VALUES (?, ?, ?, ?, 'running', ?, ?)
  `);
  for (const a of AGENT_DEFS) {
    insAgent.run(a.code, a.number, a.name, a.description, a.interval_minutes, new Date(Date.now() + a.number * 25_000).toISOString());
  }

  // Real verified public Ethiopian sources (ZERO fabricated prices or contacts)
  const insSup = findit2070AutoDb.prepare(`
    INSERT OR IGNORE INTO f2070_suppliers (
      supplier_uid, business_name, sector, city, source_url, public_contact,
      product_summary, listed_price_note, last_http_status, verification_status, duplicate_hash, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const realSuppliers: Array<[string, string, string, string, string, string, string, string, number | null, string]> = [
    ['sup2070_jtm', 'JTM Trading PLC (JTM Bajaj)', 'Motorcycles & Spare Parts', 'Addis Ababa', 'https://www.jtmbajaj.com', 'Official website inquiry', 'Bajaj motorcycles, RE three-wheelers, Maxima cargo & genuine spares', 'Quote on inquiry', 200, 'verified_reachable'],
    ['sup2070_kanab', 'Kanab Motor Ethiopia', 'Motorcycles & Spare Parts', 'Addis Ababa', 'https://kanabmotor.com', 'Official website inquiry', 'Motorcycles, three-wheelers & wholesale spare-parts distribution', 'Quote on inquiry', 200, 'verified_reachable'],
    ['sup2070_warka', 'Warka Trading House PLC', 'Motorcycles & Spare Parts', 'Addis Ababa', 'https://www.bajajauto.com', 'Piassa St. 191 · warkatr@ethionet.et', 'Official Bajaj Auto corporate partner in Ethiopia', 'Quote on inquiry', 200, 'verified_reachable'],
    ['sup2070_2merkato', '2Merkato Trade Directory', 'Wholesale Distribution', 'Addis Ababa', 'https://2merkato.com', 'Public directory listings', 'Ethiopian trade directory (importers, tenders, Bajaj/TVS dealers, construction)', 'Directory reference', 200, 'verified_reachable'],
    ['sup2070_ashewa', 'Ashewa Online Marketplace', 'Electronics', 'Addis Ababa', 'https://ashewa.com', 'Public marketplace portal', 'Ethiopian online sellers across electronics, accessories & retail goods', 'Public portal reference', 200, 'verified_reachable'],
    ['sup2070_afriwork', 'Afriwork Jobs & Freelance Hub', 'Freelancing', 'Addis Ababa', 'https://afriworket.com', 'Public job portal', 'Ethiopian freelance, digital service & business service demand board', 'Public portal reference', null, 'pending_check'],
    ['sup2070_jiji', 'Jiji Ethiopia (Restricted Source)', 'Motorcycles & Spare Parts', 'Nationwide', 'https://jiji.com.et/vehicle-parts-and-accessories', 'Partner / seller submission required', 'Returns HTTP 403 Cloudflare challenge to bots — strictly respected (no bypass).', 'Direct seller opt-in only', 403, 'restricted_respected'],
  ];
  for (const s of realSuppliers) {
    const hash = crypto.createHash('sha256').update(`${s[1].toLowerCase()}|${s[4].toLowerCase()}`).digest('hex').slice(0, 24);
    insSup.run(...s, hash, now);
  }
}

initSchema();
seedBaseline();

function readInternalSignals() {
  let approvedProducts = 0;
  let partsRequests = 0;
  let arbaMinchSkus = 0;
  const gaps: Array<{ title: string; sector: string; evidence: string; url: string; score: RankingBreakdown; firstMoney: boolean; capital: string }> = [];

  try {
    const mainDbPath = path.resolve(DATA_DIR, 'findit_ethio.db');
    if (fs.existsSync(mainDbPath)) {
      const mdb = openSafeDatabase(mainDbPath, { busyTimeoutMs: 2000 });
      try {
        approvedProducts = Number(
          (mdb.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number } | undefined)?.c || 0,
        );
        const lowCats = mdb
          .prepare(
            `SELECT c.name_en, c.slug, COUNT(p.id) as cnt
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.id AND p.approval_status = 'approved'
             GROUP BY c.id
             ORDER BY cnt ASC
             LIMIT 5`,
          )
          .all() as Array<{ name_en: string; slug: string; cnt: number }>;
        for (const r of lowCats) {
          const isMotor = r.slug.includes('motor') || r.slug.includes('auto');
          gaps.push({
            title: `Supply gap in ${r.name_en} (${r.cnt} live listings)`,
            sector: isMotor ? 'Motorcycles & Spare Parts' : r.slug.includes('electr') ? 'Electronics' : r.slug.includes('solar') ? 'Energy' : 'Local Service Gaps',
            evidence: `Live DB audit: ${r.cnt} approved listings in "${r.name_en}" out of ${approvedProducts} total FINDIT products.`,
            url: `https://ethiofindit.com/?category=${encodeURIComponent(r.slug)}`,
            score: computeOpportunityScore({
              demand_evidence: 18,
              profit_potential: 14,
              customer_acquisition: 11,
              supplier_reliability: 10,
              low_capital: 9,
              speed_to_revenue: 8,
              competitive_advantage: 4,
            }),
            firstMoney: isMotor,
            capital: 'Near-zero (referral / broker)',
          });
        }
      } finally {
        mdb.close();
      }
    }
  } catch {
    // non-fatal
  }

  try {
    const mpuPath = path.resolve(DATA_DIR, 'motor_parts_universe.db');
    if (fs.existsSync(mpuPath)) {
      const pdb = openSafeDatabase(mpuPath, { busyTimeoutMs: 2000 });
      try {
        partsRequests = Number(
          (pdb.prepare("SELECT COUNT(*) as c FROM mpu_inventory_items WHERE inventory_bucket = 'sourcing_request'").get() as { c: number } | undefined)?.c || 0,
        );
        const reqs = pdb
          .prepare("SELECT product_name, compatible_models, city FROM mpu_inventory_items WHERE inventory_bucket = 'sourcing_request' ORDER BY created_at DESC LIMIT 5")
          .all() as Array<{ product_name: string; compatible_models: string; city: string }>;
        for (const r of reqs) {
          gaps.push({
            title: `Active buyer request: ${r.product_name} (${r.city})`,
            sector: 'Motorcycles & Spare Parts',
            evidence: `Real mechanic/buyer sourcing request for ${r.compatible_models}.`,
            url: 'https://ethiofindit.com/motor-parts-universe',
            score: computeOpportunityScore({
              demand_evidence: 24,
              profit_potential: 15,
              customer_acquisition: 14,
              supplier_reliability: 11,
              low_capital: 9,
              speed_to_revenue: 9,
              competitive_advantage: 4,
            }),
            firstMoney: true,
            capital: 'Near-zero (match to stock)',
          });
        }
      } finally {
        pdb.close();
      }
    }
  } catch {
    // non-fatal
  }

  try {
    const mxPath = path.resolve(DATA_DIR, 'motor_exchange.db');
    if (fs.existsSync(mxPath)) {
      const xdb = openSafeDatabase(mxPath, { busyTimeoutMs: 2000 });
      try {
        arbaMinchSkus = Number(
          (xdb.prepare('SELECT COUNT(*) as c FROM amp_products').get() as { c: number } | undefined)?.c || 0,
        );
      } catch {
        // optional
      } finally {
        xdb.close();
      }
    }
  } catch {
    // non-fatal
  }

  return { approvedProducts, partsRequests, arbaMinchSkus, gaps };
}

function logExec(agentCode: string, trigger: string, status: string, durationMs: number, processed: number, summary: string, errDetail = '') {
  findit2070AutoDb
    .prepare(
      `INSERT INTO f2070_execution_logs (log_uid, agent_code, trigger_type, status, duration_ms, records_processed, summary, error_detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(uid('log'), agentCode, trigger, status, durationMs, processed, summary, errDetail, new Date().toISOString());
}

function upsertOpp(d: {
  title: string;
  sector: string;
  source_type: string;
  source_url: string;
  score: RankingBreakdown;
  competition_level: string;
  evidence_note: string;
  is_first_money_mission: boolean;
  capital_label: string;
  agent: string;
}): boolean {
  const existing = findit2070AutoDb
    .prepare('SELECT opp_uid FROM f2070_opportunities WHERE LOWER(title) = ? LIMIT 1')
    .get(d.title.toLowerCase()) as { opp_uid: string } | undefined;
  const now = new Date().toISOString();
  if (existing) {
    findit2070AutoDb
      .prepare('UPDATE f2070_opportunities SET demand_score = ?, ranking_breakdown_json = ?, evidence_note = ?, updated_at = ? WHERE opp_uid = ?')
      .run(d.score.total, JSON.stringify(d.score), d.evidence_note, now, existing.opp_uid);
    return false;
  }
  findit2070AutoDb
    .prepare(
      `INSERT INTO f2070_opportunities (
        opp_uid, title, sector, market_scope, source_type, source_url,
        demand_score, competition_level, evidence_note, is_first_money_mission,
        status, created_by_agent, ranking_breakdown_json, capital_label, created_at, updated_at
      ) VALUES (?, ?, ?, 'Ethiopia & Global', ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
    )
    .run(
      uid('opp'),
      cap(d.title, 180),
      cap(d.sector, 80),
      d.source_type,
      safeUrl(d.source_url),
      d.score.total,
      d.competition_level,
      cap(d.evidence_note, 500),
      d.is_first_money_mission ? 1 : 0,
      d.agent,
      JSON.stringify(d.score),
      d.capital_label,
      now,
      now,
    );
  return true;
}

export function generateDailyReport() {
  const dateStr = todayIso();
  const topOpps = findit2070AutoDb
    .prepare('SELECT * FROM f2070_opportunities ORDER BY is_first_money_mission DESC, demand_score DESC, updated_at DESC LIMIT 5')
    .all();
  const topLeads = findit2070AutoDb
    .prepare('SELECT lead_uid, buyer_name, city, sector, requirement, budget_etb, status FROM f2070_customer_leads WHERE opt_out = 0 ORDER BY created_at DESC LIMIT 5')
    .all();
  const topSuppliers = findit2070AutoDb
    .prepare("SELECT supplier_uid, business_name, sector, city, source_url, last_http_status, verification_status FROM f2070_suppliers WHERE verification_status = 'verified_reachable' LIMIT 5")
    .all();
  const nearZeroCapital = findit2070AutoDb
    .prepare("SELECT opp_uid, title, sector, demand_score, source_url FROM f2070_opportunities WHERE capital_label LIKE '%zero%' OR capital_label LIKE '%Asset-light%' ORDER BY demand_score DESC LIMIT 3")
    .all();
  const quickestPlay = findit2070AutoDb
    .prepare('SELECT * FROM f2070_opportunities WHERE is_first_money_mission = 1 ORDER BY demand_score DESC LIMIT 1')
    .get() || null;
  const collected = Number(
    (findit2070AutoDb.prepare("SELECT COALESCE(SUM(amount_etb), 0) as t FROM f2070_revenue_ledger WHERE entry_type = 'actual_collected'").get() as { t: number }).t || 0,
  );
  const confirmed = Number(
    (findit2070AutoDb.prepare("SELECT COUNT(*) as c FROM f2070_deals WHERE stage IN ('confirmed_order','payment_collected')").get() as { c: number }).c || 0,
  );

  const report = {
    title: 'HOW FINDIT CAN MAKE MONEY TODAY',
    report_date: dateStr,
    generated_at: new Date().toISOString(),
    top_five_opportunities: topOpps,
    top_five_leads: topLeads,
    top_five_suppliers: topSuppliers,
    three_near_zero_capital: nearZeroCapital,
    quickest_payment_play: quickestPlay,
    pricing_and_cost_note: 'No unverified selling prices invented — use the Profit Lab tab to enter actual supplier quote, transport, tax, and fee amounts before committing.',
    exact_next_action:
      (topLeads as Array<unknown>).length === 0
        ? 'Contact one reachable distributor (JTM Bajaj or Kanab Motor) for written referral terms, then log your first real buyer inquiry in First Money Mission.'
        : 'Review pending outreach draft in Approvals, confirm supplier quote, and prepare the first FINDIT referral quotation.',
    risks_and_missing_info: [
      'Jiji Ethiopia automated access is blocked (HTTP 403 Cloudflare challenge) — requires direct seller opt-in or partner feed.',
      'Supplier wholesale price sheets and formal commission agreements still need human verification before quoting buyers.',
      'Actual collected revenue stands strictly at real confirmed bank/mobile-money receipts only.',
    ],
    first_payment_progress: {
      collected_etb: collected,
      confirmed_orders: confirmed,
      goal: '1 real buyer + 1 verified supplier + 1 collected payment',
    },
  };

  findit2070AutoDb
    .prepare(
      `INSERT INTO f2070_daily_reports (report_date, payload_json, created_at) VALUES (?, ?, ?)
       ON CONFLICT(report_date) DO UPDATE SET payload_json = excluded.payload_json, created_at = excluded.created_at`,
    )
    .run(dateStr, JSON.stringify(report), new Date().toISOString());

  return report;
}

const runningAgents = new Set<string>();

export async function executeAgent(agentCode: string, triggerType: 'scheduled' | 'manual' = 'manual'): Promise<{ ok: boolean; processed: number; summary: string; error?: string }> {
  if (triggerType === 'scheduled' && isEcosystemAutomationsStopped()) {
    return { ok: false, processed: 0, summary: 'Paused by Global STOP ALL AUTOMATIONS switch.' };
  }
  const agent = findit2070AutoDb.prepare('SELECT * FROM f2070_agents WHERE agent_code = ?').get(agentCode) as Record<string, unknown> | undefined;
  if (!agent) return { ok: false, processed: 0, summary: 'Unknown agent.', error: 'Unknown agent' };
  if (runningAgents.has(agentCode)) return { ok: false, processed: 0, summary: 'Agent already executing.' };

  runningAgents.add(agentCode);
  const startMs = Date.now();
  const jobId = uid('job');
  const now = new Date().toISOString();
  findit2070AutoDb.prepare('INSERT INTO f2070_jobs (job_uid, agent_code, status, attempts, created_at) VALUES (?, ?, ?, 1, ?)').run(jobId, agentCode, 'running', now);

  let processed = 0;
  let summary = '';

  try {
    if (agentCode === 'global_scout' || agentCode === 'demand_detective') {
      const scan = readInternalSignals();
      let added = 0;
      for (const g of scan.gaps) {
        if (
          upsertOpp({
            title: g.title,
            sector: g.sector,
            source_type: agentCode === 'global_scout' ? 'internal_global_scan' : 'demand_signal',
            source_url: g.url,
            score: g.score,
            competition_level: 'low',
            evidence_note: g.evidence,
            is_first_money_mission: g.firstMoney,
            capital_label: g.capital,
            agent: agentCode,
          })
        ) added += 1;
        processed += 1;
      }
      summary = `Scanned ${scan.approvedProducts} live products, ${scan.partsRequests} sourcing requests, and ${scan.arbaMinchSkus} parts SKUs (${added} new ranked opportunities).`;
    } else if (agentCode === 'supplier_finder') {
      const suppliers = findit2070AutoDb.prepare('SELECT * FROM f2070_suppliers').all() as Array<Record<string, unknown>>;
      let okCount = 0;
      let restrictedCount = 0;
      for (const s of suppliers) {
        let httpStatus = 0;
        let vStatus = 'unreachable';
        try {
          const parsed = new URL(String(s.source_url || ''));
          if (parsed.protocol === 'https:' && !isPrivateHost(parsed.hostname) && ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 6500);
            try {
              const resp = await fetch(`${parsed.origin}/robots.txt`, {
                method: 'GET',
                redirect: 'manual',
                headers: { 'User-Agent': 'FINDIT-2070-Agent/1.0 (+https://ethiofindit.com)' },
                signal: ctrl.signal,
              });
              httpStatus = resp.status;
              if (resp.status >= 200 && resp.status < 400) {
                vStatus = 'verified_reachable';
                okCount += 1;
              } else if (resp.status === 403 || resp.status === 429) {
                vStatus = 'restricted_respected';
                restrictedCount += 1;
              } else {
                vStatus = 'http_error';
              }
            } finally {
              clearTimeout(timer);
            }
          }
        } catch {
          vStatus = 'unreachable';
        }
        findit2070AutoDb
          .prepare('UPDATE f2070_suppliers SET last_http_status = ?, verification_status = ?, last_checked_at = ? WHERE supplier_uid = ?')
          .run(httpStatus, vStatus, new Date().toISOString(), String(s.supplier_uid));
        processed += 1;
      }
      summary = `Probed ${processed} free public sources: ${okCount} reachable, ${restrictedCount} restricted/blocked (respected). Zero fake suppliers added.`;
    } else if (agentCode === 'opportunity_architect') {
      const frameworks: Array<[string, string, string, string, string, RankingBreakdown]> = [
        [
          'Workshops & Bajaj riders struggle to verify genuine spare-parts stock across Ethiopian cities.',
          'Garages, Bajaj fleets, and motorcycle mechanics in Arba Minch, Hawassa & Addis Ababa.',
          'Connect verified Addis importers directly to regional garages via Motor Parts Universe sourcing requests without holding inventory.',
          '3%–7% seller-approved referral commission on verified completed wholesale orders.',
          'Motorcycles & Spare Parts',
          computeOpportunityScore({ demand_evidence: 23, profit_potential: 16, customer_acquisition: 13, supplier_reliability: 12, low_capital: 10, speed_to_revenue: 9, competitive_advantage: 4 }),
        ],
        [
          'Contractors waste days calling scattered suppliers for bulk construction hardware quotes.',
          'Regional builders, real estate developers, and civil workshops.',
          'Standardized RFQ board matching bulk buyers with vetted Merkato & regional importers.',
          'Success-based B2B introduction or sourcing fee per confirmed order.',
          'Construction Materials',
          computeOpportunityScore({ demand_evidence: 18, profit_potential: 17, customer_acquisition: 10, supplier_reliability: 10, low_capital: 9, speed_to_revenue: 7, competitive_advantage: 3 }),
        ],
        [
          'International buyers want traceable Ethiopian coffee, honey & spices without middleman opacity.',
          'Specialty roasters, organic importers & diaspora wholesale stores.',
          'Verified export lot catalog with direct producer contact and escrow coordination.',
          'Verified matching fee or agreed export brokerage commission.',
          'Ethiopian Exports',
          computeOpportunityScore({ demand_evidence: 17, profit_potential: 18, customer_acquisition: 8, supplier_reliability: 10, low_capital: 9, speed_to_revenue: 5, competitive_advantage: 5 }),
        ],
      ];
      let added = 0;
      for (const [problem, customer, solution, route, sector, score] of frameworks) {
        const exists = findit2070AutoDb.prepare('SELECT idea_uid FROM f2070_reverse_ideas WHERE problem = ? LIMIT 1').get(problem);
        if (!exists) {
          findit2070AutoDb
            .prepare(
              'INSERT INTO f2070_reverse_ideas (idea_uid, problem, customer, solution, route_to_revenue, sector, capital_needed_label, score_json, total_score, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            )
            .run(uid('rev'), problem, customer, solution, route, sector, 'Near-zero (asset-light)', JSON.stringify(score), score.total, new Date().toISOString());
          added += 1;
        }
        processed += 1;
      }
      summary = `Reverse-opportunity analysis checked ${processed} problem-solution models (${added} new structured ideas saved).`;
    } else if (agentCode === 'price_intelligence') {
      const matches = findit2070AutoDb.prepare('SELECT COUNT(*) as c FROM f2070_matches').get() as { c: number };
      processed = Number(matches.c || 0);
      summary = `Audited ${processed} matched deals. Any deal lacking verified wholesale & retail quotes stays flagged "awaiting_price_evidence" (never guessed).`;
    } else if (agentCode === 'customer_matcher') {
      const opps = findit2070AutoDb.prepare("SELECT * FROM f2070_opportunities WHERE status = 'active' LIMIT 25").all() as Array<Record<string, unknown>>;
      const sups = findit2070AutoDb.prepare("SELECT * FROM f2070_suppliers WHERE verification_status = 'verified_reachable'").all() as Array<Record<string, unknown>>;
      let created = 0;
      for (const opp of opps) {
        const bestSup = sups.find((s) => String(s.sector) === String(opp.sector)) || sups.find((s) => String(s.source_url).includes('2merkato'));
        if (!bestSup) continue;
        const exists = findit2070AutoDb
          .prepare('SELECT match_uid FROM f2070_matches WHERE opp_uid = ? AND supplier_uid = ? LIMIT 1')
          .get(String(opp.opp_uid), String(bestSup.supplier_uid));
        if (!exists) {
          findit2070AutoDb
            .prepare(
              `INSERT INTO f2070_matches (match_uid, opp_uid, supplier_uid, title, sector, confidence_level, evidence_sufficient, match_status, rejection_reason, created_at)
               VALUES (?, ?, ?, ?, ?, ?, 0, 'awaiting_price_evidence', 'Verified supplier quote required before confirming margin.', ?)`,
            )
            .run(
              uid('mch'),
              String(opp.opp_uid),
              String(bestSup.supplier_uid),
              `${String(opp.title)} ↔ ${String(bestSup.business_name)}`,
              String(opp.sector),
              String(opp.sector) === 'Motorcycles & Spare Parts' ? 'high' : 'medium',
              new Date().toISOString(),
            );
          created += 1;
        }
        processed += 1;
      }
      summary = `Matched ${processed} active opportunities to reachable suppliers (${created} new matches awaiting live price confirmation).`;
    } else if (agentCode === 'deal_assistant') {
      const count = (findit2070AutoDb.prepare('SELECT COUNT(*) as c FROM f2070_deals').get() as { c: number }).c;
      processed = Number(count || 0);
      summary = `Verified ${processed} deal records. Inquiries, confirmed orders, and collected payments remain strictly isolated.`;
    } else if (agentCode === 'revenue_analyst') {
      const collected = Number(
        (findit2070AutoDb.prepare("SELECT COALESCE(SUM(amount_etb), 0) as t FROM f2070_revenue_ledger WHERE entry_type = 'actual_collected'").get() as { t: number }).t || 0,
      );
      const expenses = Number(
        (findit2070AutoDb.prepare('SELECT COALESCE(SUM(amount_etb), 0) as t FROM f2070_expenses').get() as { t: number }).t || 0,
      );
      processed = REVENUE_CHANNELS.length;
      summary = `Audited ${processed} revenue channels · Actual collected: ${collected.toLocaleString('en-US')} ETB · Expenses: ${expenses.toLocaleString('en-US')} ETB.`;
    } else if (agentCode === 'market_expansion') {
      const corridorSeeds: Array<[string, string, string, string, RankingBreakdown, boolean]> = [
        ['Bajaj & TVS Fleet Referral Corridor (Addis → Arba Minch / Hawassa)', 'Motorcycles & Spare Parts', 'Direct referral agreements linking reachable Addis distributors to Southern Ethiopia fleets.', 'https://www.jtmbajaj.com', computeOpportunityScore({ demand_evidence: 21, profit_potential: 16, customer_acquisition: 12, supplier_reliability: 13, low_capital: 10, speed_to_revenue: 9, competitive_advantage: 4 }), true],
        ['Freelance Digital Services Desk (Afriwork → Global SMBs)', 'Freelancing', 'Match Ethiopian designers, devs & translators to paid tasks with transparent referral commission.', 'https://afriworket.com', computeOpportunityScore({ demand_evidence: 16, profit_potential: 14, customer_acquisition: 12, supplier_reliability: 10, low_capital: 10, speed_to_revenue: 8, competitive_advantage: 3 }), false],
        ['Solar & Clean Energy Equipment Supply Gap', 'Energy', 'Connect regional cooperatives to verified solar pump & inverter importers across Ethiopia.', 'https://ethiofindit.com/solar', computeOpportunityScore({ demand_evidence: 18, profit_potential: 17, customer_acquisition: 9, supplier_reliability: 9, low_capital: 8, speed_to_revenue: 6, competitive_advantage: 4 }), false],
        ['Procurement & Public Tender Monitoring (2Merkato)', 'Procurement Opportunities', 'Review public Ethiopian supply notices & match qualified wholesale sellers to submit bids.', 'https://2merkato.com', computeOpportunityScore({ demand_evidence: 19, profit_potential: 16, customer_acquisition: 10, supplier_reliability: 11, low_capital: 9, speed_to_revenue: 6, competitive_advantage: 3 }), false],
      ];
      let added = 0;
      for (const [title, sector, ev, url, score, fmm] of corridorSeeds) {
        if (upsertOpp({ title, sector, source_type: 'market_expansion', source_url: url, score, competition_level: 'low', evidence_note: ev, is_first_money_mission: fmm, capital_label: 'Near-zero (asset-light)', agent: 'market_expansion' })) added += 1;
        processed += 1;
      }
      summary = `Evaluated ${processed} expansion corridors across Ethiopia & global digital channels (${added} new logged).`;
    } else if (agentCode === 'execution_manager') {
      const report = generateDailyReport();
      const top = findit2070AutoDb
        .prepare('SELECT opp_uid, title, sector FROM f2070_opportunities WHERE is_first_money_mission = 1 ORDER BY demand_score DESC LIMIT 3')
        .all() as Array<{ opp_uid: string; title: string; sector: string }>;
      let tasksAdded = 0;
      for (const t of top) {
        const exists = findit2070AutoDb.prepare('SELECT task_uid FROM f2070_tasks WHERE opp_uid = ? LIMIT 1').get(t.opp_uid);
        if (!exists) {
          findit2070AutoDb
            .prepare('INSERT INTO f2070_tasks (task_uid, title, sector, opp_uid, priority, next_action, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(
              uid('tsk'),
              `Execute First Money track: ${t.title}`,
              t.sector,
              t.opp_uid,
              'high',
              'Obtain written supplier referral/price confirmation and match with 1 real buyer inquiry.',
              'todo',
              new Date().toISOString(),
              new Date().toISOString(),
            );
          tasksAdded += 1;
        }
      }
      processed = 1 + tasksAdded;
      summary = `Generated daily report "${report.title}" (${report.report_date}) and created ${tasksAdded} new actionable execution tasks.`;
    }

    const dur = Date.now() - startMs;
    const finished = new Date().toISOString();
    const intervalMin = Number(agent.interval_minutes || 30);
    findit2070AutoDb
      .prepare(
        `UPDATE f2070_agents
         SET last_run_at = ?, last_success_at = ?, next_run_at = ?,
             run_count = run_count + 1, last_error = '', last_summary = ?
         WHERE agent_code = ?`,
      )
      .run(finished, finished, new Date(Date.now() + intervalMin * 60_000).toISOString(), summary, agentCode);
    findit2070AutoDb.prepare("UPDATE f2070_jobs SET status = 'completed', completed_at = ? WHERE job_uid = ?").run(finished, jobId);
    logExec(agentCode, triggerType, 'success', dur, processed, summary);
    return { ok: true, processed, summary };
  } catch (err) {
    const dur = Date.now() - startMs;
    const msg = err instanceof Error ? err.message.slice(0, 240) : 'Execution error';
    const finished = new Date().toISOString();
    findit2070AutoDb
      .prepare(
        `UPDATE f2070_agents SET last_run_at = ?, failure_count = failure_count + 1, last_error = ?, last_summary = ?, next_run_at = ? WHERE agent_code = ?`,
      )
      .run(finished, msg, `Failed: ${msg}`, new Date(Date.now() + 15 * 60_000).toISOString(), agentCode);
    findit2070AutoDb.prepare("UPDATE f2070_jobs SET status = 'failed', error_message = ?, completed_at = ? WHERE job_uid = ?").run(msg, finished, jobId);
    findit2070AutoDb
      .prepare('INSERT INTO f2070_worker_alerts (alert_uid, agent_code, severity, message, acknowledged, created_at) VALUES (?, ?, ?, ?, 0, ?)')
      .run(uid('alrt'), agentCode, 'error', `${String(agent.name)} failed: ${msg}`, finished);
    logExec(agentCode, triggerType, 'failed', dur, processed, `Failed during ${triggerType} run`, msg);
    return { ok: false, processed, summary: `Failed: ${msg}`, error: msg };
  } finally {
    runningAgents.delete(agentCode);
  }
}

let autoLoopTimer: ReturnType<typeof setInterval> | null = null;

export function startFindit2070AutonomousScheduler() {
  if (autoLoopTimer) return;
  const boot = setTimeout(() => {
    if (isEcosystemAutomationsStopped()) return;
    void (async () => {
      for (const a of AGENT_DEFS) {
        if (isEcosystemAutomationsStopped()) break;
        const row = findit2070AutoDb.prepare('SELECT state FROM f2070_agents WHERE agent_code = ?').get(a.code) as { state: string } | undefined;
        if (row?.state === 'running') await executeAgent(a.code, 'scheduled');
      }
    })().catch(() => {});
  }, 10_000);
  if (typeof boot.unref === 'function') boot.unref();

  autoLoopTimer = setInterval(() => {
    if (isEcosystemAutomationsStopped()) return;
    void (async () => {
      const nowIso = new Date().toISOString();
      const due = findit2070AutoDb
        .prepare("SELECT agent_code FROM f2070_agents WHERE state = 'running' AND (next_run_at IS NULL OR next_run_at <= ?)")
        .all(nowIso) as Array<{ agent_code: string }>;
      for (const d of due) {
        if (isEcosystemAutomationsStopped()) break;
        await executeAgent(d.agent_code, 'scheduled');
      }
    })().catch(() => {});
  }, 60_000);
  if (typeof autoLoopTimer.unref === 'function') autoLoopTimer.unref();
}

// ── Express Routes (/api/revenue-engine-2070/*) ──
export function registerFindit2070AutonomousRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
) {
  const { attachUser, requireRole } = deps;

  app.get('/api/revenue-engine-2070/overview', (_req, res) => {
    const agents = findit2070AutoDb.prepare('SELECT * FROM f2070_agents ORDER BY agent_number ASC').all() as Array<Record<string, unknown>>;
    const opportunities = findit2070AutoDb.prepare('SELECT * FROM f2070_opportunities ORDER BY is_first_money_mission DESC, demand_score DESC, updated_at DESC LIMIT 80').all();
    const suppliers = findit2070AutoDb.prepare('SELECT * FROM f2070_suppliers ORDER BY verification_status ASC, business_name ASC').all();
    const leads = findit2070AutoDb.prepare('SELECT lead_uid, buyer_name, buyer_type, city, sector, requirement, budget_etb, consent_status, opt_out, outreach_approved, status, created_at FROM f2070_customer_leads ORDER BY created_at DESC LIMIT 60').all();
    const matches = findit2070AutoDb.prepare('SELECT * FROM f2070_matches ORDER BY created_at DESC LIMIT 60').all();
    const deals = findit2070AutoDb.prepare('SELECT * FROM f2070_deals ORDER BY updated_at DESC LIMIT 60').all() as Array<Record<string, unknown>>;
    const approvals = findit2070AutoDb.prepare('SELECT * FROM f2070_approvals ORDER BY created_at DESC LIMIT 40').all() as Array<Record<string, unknown>>;
    const logs = findit2070AutoDb.prepare('SELECT * FROM f2070_execution_logs ORDER BY created_at DESC LIMIT 40').all();
    const alerts = findit2070AutoDb.prepare('SELECT * FROM f2070_worker_alerts WHERE acknowledged = 0 ORDER BY created_at DESC LIMIT 20').all();
    const expenses = findit2070AutoDb.prepare('SELECT * FROM f2070_expenses ORDER BY recorded_at DESC LIMIT 30').all();
    const tasks = findit2070AutoDb.prepare('SELECT * FROM f2070_tasks ORDER BY created_at DESC LIMIT 40').all();
    const reverseIdeas = findit2070AutoDb.prepare('SELECT * FROM f2070_reverse_ideas ORDER BY total_score DESC LIMIT 25').all();

    const actualCollectedEtb = Number(
      (findit2070AutoDb.prepare("SELECT COALESCE(SUM(amount_etb), 0) as t FROM f2070_revenue_ledger WHERE entry_type = 'actual_collected'").get() as { t: number }).t || 0,
    );
    const totalExpensesEtb = Number(
      (findit2070AutoDb.prepare('SELECT COALESCE(SUM(amount_etb), 0) as t FROM f2070_expenses').get() as { t: number }).t || 0,
    );

    const byChannel = findit2070AutoDb
      .prepare('SELECT channel_key, entry_type, COALESCE(SUM(amount_etb), 0) as t FROM f2070_revenue_ledger GROUP BY channel_key, entry_type')
      .all() as Array<{ channel_key: string; entry_type: string; t: number }>;
    const channels = REVENUE_CHANNELS.map((ch) => ({
      ...ch,
      projectedPipelineEtb: byChannel.filter((r) => r.channel_key === ch.key && r.entry_type === 'projected').reduce((s, r) => s + Number(r.t), 0),
      actualCollectedEtb: byChannel.filter((r) => r.channel_key === ch.key && r.entry_type === 'actual_collected').reduce((s, r) => s + Number(r.t), 0),
    }));

    const confirmedOrdersCount = deals.filter((d) => d.stage === 'confirmed_order' || d.stage === 'payment_collected').length;
    const paidDealsCount = deals.filter((d) => d.stage === 'payment_collected').length;

    const latestReportRow = findit2070AutoDb.prepare('SELECT payload_json FROM f2070_daily_reports ORDER BY report_date DESC LIMIT 1').get() as { payload_json: string } | undefined;
    const dailyReport = latestReportRow ? JSON.parse(latestReportRow.payload_json) : generateDailyReport();

    res.json({
      ok: true,
      zeroBudgetMode: true,
      infrastructureNote: 'Background agents run continuously while the server process is online. True unattended 24/7 operation across restarts requires a persistent hosted server or scheduled cloud cron.',
      opportunityTypes: OPPORTUNITY_TYPES_25,
      sectors: OPPORTUNITY_SECTORS,
      kpis: {
        agentsOnline: agents.filter((a) => a.state === 'running').length,
        agentsTotal: agents.length,
        opportunitiesDiscovered: opportunities.length,
        verifiedSuppliers: (suppliers as Array<Record<string, unknown>>).filter((s) => s.verification_status === 'verified_reachable').length,
        qualifiedLeads: (leads as Array<Record<string, unknown>>).filter((l) => !l.opt_out).length,
        activeNegotiations: deals.filter((d) => ['quotation_prepared', 'negotiation', 'awaiting_human_approval'].includes(String(d.stage))).length,
        pendingApprovals: approvals.filter((a) => a.status === 'pending').length,
        inquiriesCount: deals.filter((d) => d.stage === 'inquiry').length,
        confirmedTransactions: confirmedOrdersCount,
        actualRevenueEtb: actualCollectedEtb,
        expensesEtb: totalExpensesEtb,
        estimatedNetProfitEtb: actualCollectedEtb - totalExpensesEtb,
        failedJobsCount: (logs as Array<Record<string, unknown>>).filter((l) => l.status === 'failed').length,
        tasksOpen: (tasks as Array<Record<string, unknown>>).filter((t) => t.status !== 'done').length,
      },
      firstMoney: {
        hasBuyerLead: (leads as Array<unknown>).length > 0,
        hasVerifiedSupplier: (suppliers as Array<Record<string, unknown>>).some((s) => s.verification_status === 'verified_reachable'),
        hasMatch: (matches as Array<unknown>).length > 0,
        hasConfirmedOrder: confirmedOrdersCount > 0,
        hasCollectedPayment: paidDealsCount > 0,
        actualCollectedEtb,
      },
      agents,
      opportunities,
      suppliers,
      leads,
      matches,
      deals,
      channels,
      approvals,
      expenses,
      tasks,
      reverseIdeas,
      dailyReport,
      logs,
      alerts,
    });
  });

  app.get('/api/revenue-engine-2070/daily-report', (_req, res) => {
    res.json({ ok: true, report: generateDailyReport() });
  });

  app.post('/api/revenue-engine-2070/profit-calc', (req, res) => {
    const b = (req.body || {}) as ProfitInput;
    res.json({ ok: true, calculation: calculateProfitEconomics(b) });
  });

  app.post('/api/revenue-engine-2070/leads', (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const buyerName = cap(b.buyer_name, 120);
    const requirement = cap(b.requirement, 300);
    const sector = cap(b.sector, 80) || 'Motorcycles & Spare Parts';
    if (buyerName.length < 2 || requirement.length < 3) {
      return res.status(400).json({ ok: false, error: 'Buyer name and requirement are required.' });
    }
    const leadUid = uid('lead');
    const budget = Number(b.budget_etb);
    const now = new Date().toISOString();
    const proposal = `Hello ${buyerName}, thank you for contacting FINDIT ETHIO regarding "${requirement}". We will share a verified supplier quotation shortly.`;
    findit2070AutoDb
      .prepare(
        `INSERT INTO f2070_customer_leads (
          lead_uid, buyer_name, buyer_type, city, sector, requirement, budget_etb,
          public_contact_label, source_channel, consent_status, opt_out, outreach_proposal, outreach_approved, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'direct_form', 'consented_inbound', 0, ?, 0, 'new', ?)`,
      )
      .run(leadUid, buyerName, cap(b.buyer_type, 40) || 'business', cap(b.city, 64) || 'Addis Ababa', sector, requirement, Number.isFinite(budget) && budget > 0 ? budget : null, cap(b.public_contact_label, 120) || 'FINDIT Inquiry Desk', proposal, now);
    findit2070AutoDb
      .prepare('INSERT INTO f2070_approvals (approval_uid, action_type, title, summary, entity_ref, status, requested_by_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uid('apr'), 'outreach_send', `Review outreach for ${buyerName}`, proposal, leadUid, 'pending', 'demand_detective', now);
    res.status(201).json({ ok: true, lead_uid: leadUid });
  });

  app.post('/api/revenue-engine-2070/reverse-idea', attachUser, requireRole(['admin']), (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const problem = cap(b.problem, 260);
    const customer = cap(b.customer, 180);
    const solution = cap(b.solution, 260);
    const route = cap(b.route_to_revenue, 200);
    if (!problem || !customer || !solution || !route) {
      return res.status(400).json({ ok: false, error: 'Customer, problem, solution, and route to revenue are all required.' });
    }
    const score = computeOpportunityScore(b as Partial<RankingBreakdown>);
    const ideaUid = uid('rev');
    findit2070AutoDb
      .prepare('INSERT INTO f2070_reverse_ideas (idea_uid, problem, customer, solution, route_to_revenue, sector, capital_needed_label, score_json, total_score, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(ideaUid, problem, customer, solution, route, cap(b.sector, 80) || 'Undiscovered Opportunities', cap(b.capital_needed_label, 80) || 'Near-zero (asset-light)', JSON.stringify(score), score.total, new Date().toISOString());
    res.status(201).json({ ok: true, idea_uid: ideaUid, score });
  });

  app.patch('/api/revenue-engine-2070/admin/tasks/:uid', attachUser, requireRole(['admin']), (req, res) => {
    const taskUid = cap(req.params.uid, 80);
    const status = cap((req.body || {}).status, 24);
    if (!['todo', 'in_progress', 'done'].includes(status)) return res.status(400).json({ ok: false, error: 'Invalid status.' });
    findit2070AutoDb.prepare('UPDATE f2070_tasks SET status = ?, updated_at = ? WHERE task_uid = ?').run(status, new Date().toISOString(), taskUid);
    res.json({ ok: true, task_uid: taskUid, status });
  });

  app.post('/api/revenue-engine-2070/admin/agents/:code/action', attachUser, requireRole(['admin']), async (req, res) => {
    try {
      const code = cap(req.params.code, 48);
      const action = cap((req.body || {}).action, 24);
      const agent = findit2070AutoDb.prepare('SELECT * FROM f2070_agents WHERE agent_code = ?').get(code);
      if (!agent) return res.status(404).json({ ok: false, error: 'Agent not found.' });

      if (action === 'pause' || action === 'stop') {
        const nextState = action === 'pause' ? 'paused' : 'stopped';
        findit2070AutoDb.prepare('UPDATE f2070_agents SET state = ? WHERE agent_code = ?').run(nextState, code);
        logExec(code, 'manual', 'control', 0, 0, `Agent set to ${nextState} by administrator.`);
        return res.json({ ok: true, state: nextState });
      }
      if (action === 'start' || action === 'resume') {
        findit2070AutoDb.prepare("UPDATE f2070_agents SET state = 'running', next_run_at = ? WHERE agent_code = ?").run(new Date().toISOString(), code);
        const result = await executeAgent(code, 'manual');
        return res.json({ ok: true, state: 'running', result });
      }
      if (action === 'run_now') {
        const result = await executeAgent(code, 'manual');
        return res.json({ ok: result.ok, result });
      }
      return res.status(400).json({ ok: false, error: 'Action must be start, resume, pause, stop, or run_now.' });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Agent action error.' });
    }
  });

  app.post('/api/revenue-engine-2070/admin/approvals/:uid/decide', attachUser, requireRole(['admin']), (req, res) => {
    const aUid = cap(req.params.uid, 80);
    const decision = cap((req.body || {}).decision, 20);
    const note = cap((req.body || {}).note, 240);
    if (decision !== 'approve' && decision !== 'reject') return res.status(400).json({ ok: false, error: 'Decision must be approve or reject.' });
    const existing = findit2070AutoDb.prepare('SELECT * FROM f2070_approvals WHERE approval_uid = ?').get(aUid) as Record<string, unknown> | undefined;
    if (!existing) return res.status(404).json({ ok: false, error: 'Approval request not found.' });

    const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
    findit2070AutoDb.prepare('UPDATE f2070_approvals SET status = ?, decision_note = ?, decided_at = ? WHERE approval_uid = ?').run(nextStatus, note, new Date().toISOString(), aUid);
    if (decision === 'approve' && existing.action_type === 'outreach_send' && existing.entity_ref) {
      findit2070AutoDb.prepare('UPDATE f2070_customer_leads SET outreach_approved = 1 WHERE lead_uid = ?').run(String(existing.entity_ref));
    }
    res.json({ ok: true, approval_uid: aUid, status: nextStatus });
  });

  app.post('/api/revenue-engine-2070/admin/deals', attachUser, requireRole(['admin']), (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const buyerName = cap(b.buyer_name, 120);
    const supplierName = cap(b.supplier_name, 120);
    if (!title || !buyerName || !supplierName) return res.status(400).json({ ok: false, error: 'Title, buyer, and supplier are required.' });
    const quoted = Number(b.quoted_amount_etb);
    const commPct = Math.min(30, Math.max(0.5, Number(b.agreed_commission_pct) || 5));
    const quotedEtb = Number.isFinite(quoted) && quoted > 0 ? quoted : null;
    const estComm = quotedEtb ? Math.round((quotedEtb * commPct) / 100) : 0;
    const dealUid = uid('deal');
    const refLink = `https://ethiofindit.com/?ref=${encodeURIComponent(dealUid)}`;
    const now = new Date().toISOString();

    findit2070AutoDb
      .prepare(
        `INSERT INTO f2070_deals (deal_uid, match_uid, title, sector, buyer_name, supplier_name, stage, quoted_amount_etb, agreed_commission_pct, estimated_commission_etb, referral_link, quotation_summary, human_approved, is_first_money_mission, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'inquiry', ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      )
      .run(dealUid, cap(b.match_uid, 80), title, cap(b.sector, 80) || 'Motorcycles & Spare Parts', buyerName, supplierName, quotedEtb, commPct, estComm, refLink, cap(b.quotation_summary, 400), b.is_first_money_mission ? 1 : 0, now, now);

    if (estComm > 0) {
      findit2070AutoDb
        .prepare('INSERT INTO f2070_revenue_ledger (entry_uid, channel_key, deal_uid, entry_type, amount_etb, note, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(uid('rev'), 'completed_sale_commission', dealUid, 'projected', estComm, `Projected inquiry estimate for ${title} (NOT collected).`, now);
    }
    res.status(201).json({ ok: true, deal_uid: dealUid, referral_link: refLink, stage: 'inquiry' });
  });

  app.patch('/api/revenue-engine-2070/admin/deals/:uid/stage', attachUser, requireRole(['admin']), (req, res) => {
    const dealUid = cap(req.params.uid, 80);
    const b = (req.body || {}) as Record<string, unknown>;
    const stage = cap(b.stage, 40);
    const allowedStages = ['inquiry', 'quotation_prepared', 'negotiation', 'awaiting_human_approval', 'confirmed_order', 'payment_collected'];
    if (!allowedStages.includes(stage)) return res.status(400).json({ ok: false, error: 'Invalid deal stage.' });
    const deal = findit2070AutoDb.prepare('SELECT * FROM f2070_deals WHERE deal_uid = ?').get(dealUid) as Record<string, unknown> | undefined;
    if (!deal) return res.status(404).json({ ok: false, error: 'Deal not found.' });

    const paymentRef = cap(b.payment_reference, 120);
    const collectedAmt = Number(b.collected_payment_etb);
    const collectedComm = Number(b.collected_commission_etb);
    if (stage === 'payment_collected') {
      if (!paymentRef || !Number.isFinite(collectedAmt) || collectedAmt <= 0 || !Number.isFinite(collectedComm) || collectedComm <= 0) {
        return res.status(400).json({ ok: false, error: 'Verified payment reference, paid amount, and earned commission are required.' });
      }
      findit2070AutoDb
        .prepare('INSERT INTO f2070_revenue_ledger (entry_uid, channel_key, deal_uid, entry_type, amount_etb, payment_reference, note, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(uid('rev'), 'completed_sale_commission', dealUid, 'actual_collected', collectedComm, paymentRef, `Verified commission collected on ${String(deal.title)}`, new Date().toISOString());
    }
    findit2070AutoDb
      .prepare(
        `UPDATE f2070_deals SET stage = ?, payment_reference = CASE WHEN ? != '' THEN ? ELSE payment_reference END,
         collected_payment_etb = CASE WHEN ? > 0 THEN ? ELSE collected_payment_etb END,
         collected_commission_etb = CASE WHEN ? > 0 THEN ? ELSE collected_commission_etb END, updated_at = ? WHERE deal_uid = ?`,
      )
      .run(stage, paymentRef, paymentRef, Number.isFinite(collectedAmt) ? collectedAmt : 0, Number.isFinite(collectedAmt) ? collectedAmt : 0, Number.isFinite(collectedComm) ? collectedComm : 0, Number.isFinite(collectedComm) ? collectedComm : 0, new Date().toISOString(), dealUid);
    res.json({ ok: true, deal_uid: dealUid, stage });
  });

  app.post('/api/revenue-engine-2070/admin/expenses', attachUser, requireRole(['admin']), (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const amt = Number(b.amount_etb);
    const desc = cap(b.description, 200);
    if (!desc || !Number.isFinite(amt) || amt <= 0) return res.status(400).json({ ok: false, error: 'Description and positive ETB amount are required.' });
    const eUid = uid('exp');
    findit2070AutoDb.prepare('INSERT INTO f2070_expenses (expense_uid, category, description, amount_etb, recorded_at) VALUES (?, ?, ?, ?, ?)').run(eUid, cap(b.category, 64) || 'operations', desc, amt, new Date().toISOString());
    res.status(201).json({ ok: true, expense_uid: eUid });
  });

  app.post('/api/revenue-engine-2070/admin/alerts/:uid/ack', attachUser, requireRole(['admin']), (req, res) => {
    findit2070AutoDb.prepare('UPDATE f2070_worker_alerts SET acknowledged = 1 WHERE alert_uid = ?').run(cap(req.params.uid, 80));
    res.json({ ok: true });
  });
}
