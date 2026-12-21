import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated persistent database (strictly additive — supplements FINDIT 2070) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.resolve(DATA_DIR, 'findit_cashflow_first.db');
if (!DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database path boundary');
}

export const cashflowDb = openSafeDatabase(DB_PATH, { busyTimeoutMs: 5000 });

export const PIPELINE_STAGES = [
  'DISCOVERED',
  'VERIFIED',
  'CUSTOMER_IDENTIFIED',
  'SUPPLIER_CONFIRMED',
  'OFFER_SENT',
  'NEGOTIATION',
  'ORDER_CONFIRMED',
  'PAYMENT_RECEIVED',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const FOUNDER_CONTROL_CATEGORIES = [
  { key: 'spending', label: 'Spending' },
  { key: 'contracts', label: 'Contracts' },
  { key: 'payments', label: 'Payments' },
  { key: 'product_purchases', label: 'Product Purchases' },
  { key: 'customer_commitments', label: 'Customer Commitments' },
  { key: 'business_partnerships', label: 'Business Partnerships' },
] as const;

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').trim().slice(0, max);
}

function num(raw: unknown, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

// ── Daily Cashflow Priority Score (0–100, strongly favoring zero-capital fast cash) ──
export function computeCashflowPriorityScore(input: {
  customer_probability?: number; // 0-25
  time_to_payment_score?: number; // 0-20 (higher = faster cash)
  zero_capital_score?: number; // 0-20 (higher = less upfront capital)
  net_profit_score?: number; // 0-15
  ease_of_execution?: number; // 0-10 (higher = easier)
  demand_evidence?: number; // 0-10
}) {
  const p = Math.max(0, Math.min(25, Math.round(num(input.customer_probability, 15))));
  const t = Math.max(0, Math.min(20, Math.round(num(input.time_to_payment_score, 12))));
  const c = Math.max(0, Math.min(20, Math.round(num(input.zero_capital_score, 18))));
  const n = Math.max(0, Math.min(15, Math.round(num(input.net_profit_score, 10))));
  const e = Math.max(0, Math.min(10, Math.round(num(input.ease_of_execution, 7))));
  const d = Math.max(0, Math.min(10, Math.round(num(input.demand_evidence, 6))));
  return {
    customer_probability: p,
    time_to_payment_score: t,
    zero_capital_score: c,
    net_profit_score: n,
    ease_of_execution: e,
    demand_evidence: d,
    total: p + t + c + n + e + d,
  };
}

function initSchema() {
  cashflowDb.exec(`
    CREATE TABLE IF NOT EXISTS cf_skills (
      skill_uid TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      starter_package TEXT NOT NULL,
      standard_package TEXT NOT NULL,
      premium_package TEXT NOT NULL,
      benchmark_price_etb TEXT NOT NULL,
      benchmark_price_usd TEXT NOT NULL,
      local_clients TEXT NOT NULL,
      global_clients TEXT NOT NULL,
      portfolio_checklist TEXT NOT NULL,
      portfolio_ready INTEGER NOT NULL DEFAULT 0,
      turnaround_days INTEGER NOT NULL DEFAULT 3,
      capital_needed_etb REAL NOT NULL DEFAULT 0,
      proposal_template TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_opportunities (
      opp_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      track TEXT NOT NULL DEFAULT 'no_inventory',
      stage TEXT NOT NULL DEFAULT 'DISCOVERED',
      customer_name TEXT NOT NULL DEFAULT '',
      supplier_name TEXT NOT NULL DEFAULT '',
      capital_required_etb REAL NOT NULL DEFAULT 0,
      projected_profit_etb REAL NOT NULL DEFAULT 0,
      actual_collected_etb REAL NOT NULL DEFAULT 0,
      payment_reference TEXT NOT NULL DEFAULT '',
      time_to_payment_days INTEGER NOT NULL DEFAULT 7,
      priority_score INTEGER NOT NULL DEFAULT 0,
      priority_breakdown_json TEXT NOT NULL DEFAULT '{}',
      availability_label TEXT NOT NULL DEFAULT 'quote_on_inquiry',
      evidence_note TEXT NOT NULL DEFAULT '',
      next_action TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_inventory_validations (
      val_uid TEXT PRIMARY KEY,
      product_name TEXT NOT NULL,
      supplier_name TEXT NOT NULL DEFAULT '',
      supplier_quote_etb REAL NOT NULL DEFAULT 0,
      expected_sell_etb REAL NOT NULL DEFAULT 0,
      landed_costs_etb REAL NOT NULL DEFAULT 0,
      gate_actual_demand INTEGER NOT NULL DEFAULT 0,
      gate_supplier_quote INTEGER NOT NULL DEFAULT 0,
      gate_complete_costs INTEGER NOT NULL DEFAULT 0,
      gate_buyer_interest_tested INTEGER NOT NULL DEFAULT 0,
      gate_delivery_payment_terms INTEGER NOT NULL DEFAULT 0,
      gate_customer_agreement INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_lost_recoveries (
      rec_uid TEXT PRIMARY KEY,
      opp_title TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      reason_type TEXT NOT NULL DEFAULT 'no_response',
      lost_reason_detail TEXT NOT NULL DEFAULT '',
      follow_up_draft TEXT NOT NULL,
      improvement_tip TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'needs_followup',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_quotations (
      quote_uid TEXT PRIMARY KEY,
      item_or_service TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      supplier_cost_etb REAL NOT NULL DEFAULT 0,
      buyer_quote_etb REAL NOT NULL DEFAULT 0,
      referral_commission_pct REAL NOT NULL DEFAULT 5,
      estimated_commission_etb REAL NOT NULL DEFAULT 0,
      availability_status TEXT NOT NULL DEFAULT 'confirmed_upon_supplier_reply',
      terms_note TEXT NOT NULL DEFAULT 'Zero upfront inventory. Confirm written supplier stock & delivery before promising buyer.',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_wealth_ledger (
      entry_uid TEXT PRIMARY KEY,
      entry_type TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      description TEXT NOT NULL,
      payment_reference TEXT NOT NULL DEFAULT '',
      linked_opp_uid TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_targets (
      target_key TEXT PRIMARY KEY,
      monthly_revenue_target_etb REAL NOT NULL DEFAULT 100000,
      monthly_profit_target_etb REAL NOT NULL DEFAULT 60000,
      first_milestone_etb REAL NOT NULL DEFAULT 10000,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_seven_day_plan (
      day_number INTEGER PRIMARY KEY,
      theme TEXT NOT NULL,
      revenue_opportunities_json TEXT NOT NULL,
      acquisition_actions_json TEXT NOT NULL,
      supplier_targets_json TEXT NOT NULL,
      follow_up_tasks_json TEXT NOT NULL,
      measurable_result TEXT NOT NULL,
      completed_items_json TEXT NOT NULL DEFAULT '[]',
      daily_note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cf_founder_approvals (
      approval_uid TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      amount_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      decision_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      decided_at TEXT
    );
  `);
}

function seedBaseline() {
  const now = new Date().toISOString();

  // Monthly financial target defaults (editable by founder — NOT revenue!)
  cashflowDb
    .prepare(
      `INSERT OR IGNORE INTO cf_targets (target_key, monthly_revenue_target_etb, monthly_profit_target_etb, first_milestone_etb, updated_at)
       VALUES ('primary', 100000, 60000, 10000, ?)`,
    )
    .run(now);

  // All 9 prioritized Personal Skill Monetization lines
  const skills: Array<[string, number, string, string, string, string, string, string, string, string, string, string, number, string]> = [
    [
      'sk_arch_viz',
      1,
      'Architectural Visualization',
      'Architecture & 3D',
      '1 exterior hero render + basic lighting',
      '3–4 exterior/interior daylight & dusk renders',
      'Full 8-view marketing render suite + revisions',
      '8,000–35,000 ETB (benchmark)',
      '$120–$480 USD (benchmark)',
      'Addis real estate developers, contractors, private homeowners, villa builders',
      'Property developers, diaspora building homes in Ethiopia, design studios on Upwork/Fiverr',
      '2 exterior villas, 1 commercial facade, 1 dusk lighting shot, before/after wireframe',
      3,
      'I can deliver photorealistic architectural visuals for your project so buyers and stakeholders approve faster before construction begins.',
    ],
    [
      'sk_3d_render',
      2,
      '3D Rendering',
      'Architecture & 3D',
      '1 room/product angle with studio materials',
      '3 interior rooms or product studio pack',
      'Complete 3D walkthrough stills + color options',
      '6,000–28,000 ETB (benchmark)',
      '$90–$380 USD (benchmark)',
      'Interior fit-out firms, cafes, furniture makers, showroom owners',
      'E-commerce sellers needing studio renders, boutique hospitality brands',
      '1 modern living room, 1 cafe interior, 1 furniture/product studio render',
      2,
      'I create clean, photorealistic 3D renders from sketches or CAD drawings with fast turnaround and clear revision milestones.',
    ],
    [
      'sk_arch_drawings',
      3,
      'Architectural Drawings',
      'Architecture & 3D',
      'Single-floor layout & dimension sheet (PDF/CAD)',
      'Full floor plans, sections & 4 elevations',
      'Complete permit/presentation drawing package',
      '10,000–45,000 ETB (benchmark)',
      '$150–$600 USD (benchmark)',
      'Small contractors, renovation clients, residential landowners in Arba Minch/Hawassa/Addis',
      'Architects needing CAD drafting overflow & redline conversions',
      'Clean floor plan sheet, elevation sheet, dimensioning detail sample',
      4,
      'I produce accurate, cleanly layered CAD/PDF floor plans, elevations, and sections ready for client sign-off or contractor costing.',
    ],
    [
      'sk_pres_boards',
      4,
      'Presentation Boards',
      'Design & Branding',
      '1 A1/PDF competition or client board',
      '3 cohesive pitch/investor presentation sheets',
      'Full project deck + print-ready A1 layout suite',
      '5,000–22,000 ETB (benchmark)',
      '$80–$300 USD (benchmark)',
      'Architecture students, NGOs, real estate pitch teams, municipal tender bidders',
      'Competition entrants, startup design pitches, hospitality proposals',
      '2 strong vertical A1 board layouts showing clear hierarchy, diagrams, and renders',
      2,
      'I turn raw drawings and renders into compelling, executive-ready presentation boards that communicate value at a glance.',
    ],
    [
      'sk_space_planning',
      5,
      'Space Planning',
      'Architecture & 3D',
      '1 room/shop zoning & furniture layout',
      'Full office, clinic, or cafe flow optimization',
      'Multi-floor zoning + 3D verification views',
      '7,000–25,000 ETB (benchmark)',
      '$100–$350 USD (benchmark)',
      'Cafes, pharmacies, clinics, retail shops, coworking spaces, salons',
      'Remote hospitality & retail owners renovating leased spaces',
      'Before/after flow diagram for a compact cafe/shop and an office suite',
      2,
      'I help commercial and residential owners get maximum utility, circulation, and revenue per square meter before spending on fit-out.',
    ],
    [
      'sk_design_consult',
      6,
      'Design Consultation',
      'Advisory',
      '60-min written + call project critique',
      'Site/plan review + material & cost direction',
      'Ongoing concept review retainer (monthly)',
      '3,000–12,000 ETB (benchmark)',
      '$50–$180 USD (benchmark)',
      'Homeowners renovating, diaspora investors checking contractor plans',
      'Diaspora buyers needing independent plan checks before wiring money',
      'Short anonymized checklist showing 3 common layout mistakes caught & solved',
      1,
      'Before you pour concrete or sign a contractor quote, I provide an independent architectural review to prevent costly layout errors.',
    ],
    [
      'sk_digital_design',
      7,
      'Digital Design Services',
      'Digital',
      '5 branded social/promo visuals',
      'Product catalog PDF + brand kit essentials',
      'Monthly visual content retainer (20 assets)',
      '4,000–18,000 ETB (benchmark)',
      '$60–$260 USD (benchmark)',
      'Motor dealers, spare-parts shops, boutiques, restaurants, clinics',
      'Small online stores needing promo graphics & pitch decks',
      '1 product catalog cover, 3 social promos, 1 clean brand sheet',
      2,
      'I design high-trust digital catalogs, posters, and brand assets tailored for Ethiopian businesses selling on Telegram, TikTok, and web.',
    ],
    [
      'sk_web_marketplace',
      8,
      'Website & Marketplace Services',
      'Digital',
      'Storefront setup & product catalog onboarding on FINDIT',
      'Custom landing page + mobile catalog setup',
      'Full e-commerce setup + SEO + inquiry funnel',
      '8,000–40,000 ETB (benchmark)',
      '$150–$650 USD (benchmark)',
      'Importers, wholesalers, spare-parts stores, real estate brokers, clinics',
      'Local SMBs & export suppliers needing English product showcase sites',
      'Live FINDIT ETHIO storefront link + 1 clean service showcase page',
      4,
      'I help your business get online fast with a clean mobile-ready storefront, organized products, and direct customer inquiry routing.',
    ],
    [
      'sk_product_sourcing',
      9,
      'Product Sourcing & Distribution',
      'Commerce',
      'Find & quote 1 verified supplier option (no stock bought)',
      'Compare 3 supplier quotes + landed cost sheet',
      'Managed recurring B2B sourcing with agreed finder fee',
      '3%–7% agreed fee / 3,500+ ETB retainer',
      'Agreed % commission (zero upfront stock)',
      'Bajaj garages, regional workshops, contractors, retailers in Arba Minch/Hawassa',
      'Diaspora/regional buyers sourcing Ethiopian goods or bulk parts',
      'Clean sample quotation template comparing price, MOQ, city & delivery note',
      2,
      'Tell me the exact part or product quantity you need. I locate verified suppliers, confirm live pricing, and send a transparent quote before you commit.',
    ],
  ];

  const insSkill = cashflowDb.prepare(`
    INSERT OR IGNORE INTO cf_skills (
      skill_uid, sort_order, title, category, starter_package, standard_package, premium_package,
      benchmark_price_etb, benchmark_price_usd, local_clients, global_clients, portfolio_checklist,
      portfolio_ready, turnaround_days, capital_needed_etb, proposal_template
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?)
  `);
  for (const s of skills) insSkill.run(...s);

  // First Seven Days Action Plan (practical execution, zero fluff)
  const days: Array<[number, string, string[], string[], string[], string[], string]> = [
    [
      1,
      'Offer Clarity & Portfolio Proof',
      [
        'Architectural Visualization starter package for local builders',
        'No-inventory Bajaj/TVS spare-parts sourcing desk (commission only)',
        'Digital product catalog + FINDIT storefront setup for 1 wholesaler',
      ],
      [
        'Select your 3 best existing renders/drawings into one clean PDF portfolio',
        'Write your 1-sentence paid offer for architecture clients & diaspora builders',
        'Publish 1 clear post on LinkedIn & Telegram showing before/after value',
        'List 10 local developers, cafes, or contractors needing visuals/space planning',
        'List 5 spare-parts garages or shops in Arba Minch/Addis needing bulk parts',
      ],
      ['Identify 3 reachable Addis importers (start with JTM Bajaj & Kanab Motor)', 'Save official inquiry email/website for each supplier'],
      ['Prepare standard inquiry message asking for wholesale availability & referral fee policy'],
      '1 ready portfolio PDF + 15 real prospects listed + 2 supplier inquiries drafted',
    ],
    [
      2,
      'First Direct Outreach (Zero Spend)',
      [
        '3D Rendering & Dusk View upsell for active construction listings',
        'Space Planning layout check for 1 new cafe, clinic, or retail shop',
        'FINDIT featured storefront setup offer for 1 Merkato/regional dealer',
      ],
      [
        'Send 5 personalized messages to local architects/developers with portfolio link',
        'Send 3 messages to diaspora builders in Ethiopian Facebook/Telegram groups',
        'Message 3 cafe/clinic owners offering a compact space-flow check',
        'Comment helpfully on 5 real construction or design questions online',
        'Ask 2 trusted contacts for one warm introduction to a business owner',
      ],
      ['Contact JTM Bajaj & Kanab Motor asking for written reseller/referral terms', 'Check 2Merkato directory for 2 active construction material suppliers'],
      ['Log every sent message inside the Pipeline tab at CUSTOMER_IDENTIFIED or OFFER_SENT'],
      '10+ personalized outreach messages sent + 2 supplier terms inquiries initiated',
    ],
    [
      3,
      'International & Remote Cashflow Channel',
      [
        'Fast 24–48h CAD drawing cleanup & floor-plan drafting (USD/EUR)',
        'Architectural presentation boards for competitions & pitch decks',
        'Remote 3D interior room visualization pack',
      ],
      [
        'Set up or refine 1 concise service offer on Afriwork & LinkedIn',
        'Submit 3 tailored proposals to active CAD/3D jobs (no generic copy-paste)',
        'Message 3 interior fit-out studios offering overflow 3D rendering support',
        'Share 1 short breakdown post showing a floor plan turned into 3D',
        'Follow up respectfully with Day 2 prospects who did not reply yet',
      ],
      ['Verify 1 additional supplier for electronics or construction materials on 2Merkato/Ashewa'],
      ['Move unanswered Day 2 contacts into Lost Opportunity Recovery for gentle Day 4 follow-up'],
      '3 tailored remote proposals sent + Day 2 replies logged in pipeline',
    ],
    [
      4,
      'No-Inventory Quote & Referral Deals',
      [
        'Bajaj Boxer / TVS Apache bulk spare-parts RFQ matching',
        'Design Consultation (60-min plan check before construction spend)',
        'Product Catalog PDF design for 1 busy Telegram shop',
      ],
      [
        'Visit or message 3 motorcycle garages asking which 3 parts are hardest to find',
        'Log real buyer parts requests verbatim (never guess demand)',
        'Prepare 1 clear side-by-side supplier quote sheet for any live buyer request',
        'Send 3 follow-ups to warm architectural leads with a concrete starter price',
        'Post 1 clean FINDIT sourcing offer explaining transparent quote-before-pay terms',
      ],
      ['Confirm live stock & wholesale price from 1 reachable supplier before quoting any buyer'],
      ['Run Lost Opportunity Recovery on every unanswered Day 2–3 inquiry'],
      'At least 1 real buyer RFQ logged + 1 supplier price quote requested',
    ],
    [
      5,
      'Quotations & Closing Discipline',
      [
        'Starter visualization package (fast deposit-backed milestone)',
        'Confirmed no-inventory parts/wholesale introduction fee deal',
        'Storefront + Telegram digital design bundle for 1 seller',
      ],
      [
        'Send written quotes with clear scope, turnaround, and 50% start milestone terms',
        'Call/message 3 warm prospects to answer objections and simplify scope',
        'Offer a smaller starter option to any prospect hesitant on full price',
        'Ask every satisfied respondent for 1 referral contact',
        'Log exact ETB/USD quoted amounts as Projected Pipeline (never as Received)',
      ],
      ['Confirm written delivery timeline & commission % with responding supplier'],
      ['Advance active deals to OFFER_SENT or NEGOTIATION in Pipeline'],
      '2+ written proposals/quotes delivered with clear payment instructions',
    ],
    [
      6,
      'Follow-Up Recovery & Delivery Prep',
      [
        'Re-engage unanswered quotes with a simpler starter scope',
        'Quick 60-min architectural design review slot',
        'Second sourcing match from verified public supplier list',
      ],
      [
        'Send concise value-first follow-up to every unanswered Day 1–5 contact',
        'Deliver first preview/milestone promptly for any accepted order',
        'Ask 2 shops if they want their inventory photographed & cataloged on FINDIT',
        'Review which offer got the fastest responses this week',
        'Document lost reasons honestly inside Lost Opportunity Recovery',
      ],
      ['Confirm payment method & receipt verification details before accepting any funds'],
      ['Review all open tasks & clear overdue follow-ups'],
      '100% of Day 1–5 warm leads followed up + bottlenecks recorded',
    ],
    [
      7,
      'First Cash Review & Next Week Scale',
      [
        'Double down on the #1 service/product offer that produced replies',
        'Turn 1 completed client into a monthly retainer or repeat referral',
        'Package 1 pre-validated product ONLY if all 6 validation gates pass',
      ],
      [
        'Reconcile actual collected ETB vs expenses inside Personal Wealth Tracker',
        'Do NOT buy inventory unless all 6 Pre-Validated Commerce gates pass',
        'Send thank-you + referral ask to everyone who replied positively',
        'Drop low-response channels and double outreach on the top channel',
        'Lock next week’s 3 priority offers & daily outreach target',
      ],
      ['Thank responsive suppliers and confirm repeat order/referral workflow'],
      ['Verify zero uncollected quotes are falsely marked as received revenue'],
      'Verified weekly cashflow report (Collected ETB, Expenses, Net Cash, Next Week Target)',
    ],
  ];

  const insDay = cashflowDb.prepare(`
    INSERT OR IGNORE INTO cf_seven_day_plan (
      day_number, theme, revenue_opportunities_json, acquisition_actions_json,
      supplier_targets_json, follow_up_tasks_json, measurable_result,
      completed_items_json, daily_note, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '[]', '', ?)
  `);
  for (const [d, theme, opps, acq, sups, fups, metric] of days) {
    insDay.run(d, theme, JSON.stringify(opps), JSON.stringify(acq), JSON.stringify(sups), JSON.stringify(fups), metric, now);
  }
}

initSchema();
seedBaseline();

// Read-only link to verified public suppliers from FINDIT 2070 DB (zero fabrication)
function readVerifiedSuppliersReadOnly(): Array<Record<string, unknown>> {
  try {
    const f2070Path = path.resolve(DATA_DIR, 'findit_2070_autonomous.db');
    if (!fs.existsSync(f2070Path)) return [];
    const sdb = openSafeDatabase(f2070Path, { busyTimeoutMs: 2000 });
    try {
      return sdb
        .prepare(
          `SELECT supplier_uid, business_name, sector, city, source_url, public_contact,
                  listed_price_note, last_http_status, verification_status
           FROM f2070_suppliers
           ORDER BY CASE WHEN verification_status = 'verified_reachable' THEN 0 ELSE 1 END, business_name ASC`,
        )
        .all() as Array<Record<string, unknown>>;
    } finally {
      sdb.close();
    }
  } catch {
    return [];
  }
}

function getWealthSummary() {
  const sumBy = (type: string) =>
    Number(
      (cashflowDb.prepare('SELECT COALESCE(SUM(amount_etb), 0) as t FROM cf_wealth_ledger WHERE entry_type = ?').get(type) as { t: number }).t || 0,
    );

  const actualCollectedRevenueEtb = sumBy('actual_revenue');
  const businessExpensesEtb = sumBy('expense');
  const reinvestmentEtb = sumBy('reinvestment');
  const outstandingCommissionsEtb = sumBy('outstanding_commission');
  const projectedPipelineEtb = sumBy('projected_pipeline');

  const netProfitEtb = actualCollectedRevenueEtb - businessExpensesEtb;
  const availableCashEtb = actualCollectedRevenueEtb - businessExpensesEtb - reinvestmentEtb;

  const targetRow = cashflowDb.prepare("SELECT * FROM cf_targets WHERE target_key = 'primary'").get() as
    | { monthly_revenue_target_etb: number; monthly_profit_target_etb: number; first_milestone_etb: number; updated_at: string }
    | undefined;

  return {
    actual_collected_revenue_etb: actualCollectedRevenueEtb,
    business_expenses_etb: businessExpensesEtb,
    net_profit_etb: netProfitEtb,
    reinvestment_etb: reinvestmentEtb,
    available_cash_etb: availableCashEtb,
    outstanding_commissions_etb: outstandingCommissionsEtb,
    projected_pipeline_etb: projectedPipelineEtb,
    monthly_revenue_target_etb: Number(targetRow?.monthly_revenue_target_etb ?? 100000),
    monthly_profit_target_etb: Number(targetRow?.monthly_profit_target_etb ?? 60000),
    first_milestone_etb: Number(targetRow?.first_milestone_etb ?? 10000),
  };
}

export function registerFinditCashflowFirstRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
) {
  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Read-only overview (honest zeroed starting wealth, real DB data)
  app.get('/api/cashflow-first/overview', (_req, res) => {
    const skills = cashflowDb.prepare('SELECT * FROM cf_skills ORDER BY sort_order ASC').all();
    const opportunities = cashflowDb
      .prepare('SELECT * FROM cf_opportunities ORDER BY priority_score DESC, updated_at DESC')
      .all() as Array<Record<string, unknown>>;
    const validations = cashflowDb
      .prepare('SELECT * FROM cf_inventory_validations ORDER BY updated_at DESC')
      .all() as Array<Record<string, unknown>>;
    const recoveries = cashflowDb.prepare('SELECT * FROM cf_lost_recoveries ORDER BY updated_at DESC').all();
    const quotations = cashflowDb.prepare('SELECT * FROM cf_quotations ORDER BY created_at DESC').all();
    const ledger = cashflowDb.prepare('SELECT * FROM cf_wealth_ledger ORDER BY recorded_at DESC LIMIT 60').all();
    const approvals = cashflowDb.prepare('SELECT * FROM cf_founder_approvals ORDER BY created_at DESC').all();
    const planRows = cashflowDb.prepare('SELECT * FROM cf_seven_day_plan ORDER BY day_number ASC').all() as Array<Record<string, unknown>>;

    const sevenDayPlan = planRows.map((row) => ({
      day_number: Number(row.day_number),
      theme: String(row.theme),
      revenue_opportunities: JSON.parse(String(row.revenue_opportunities_json || '[]')) as string[],
      acquisition_actions: JSON.parse(String(row.acquisition_actions_json || '[]')) as string[],
      supplier_targets: JSON.parse(String(row.supplier_targets_json || '[]')) as string[],
      follow_up_tasks: JSON.parse(String(row.follow_up_tasks_json || '[]')) as string[],
      measurable_result: String(row.measurable_result),
      completed_items: JSON.parse(String(row.completed_items_json || '[]')) as string[],
      daily_note: String(row.daily_note || ''),
      updated_at: String(row.updated_at || ''),
    }));

    const stageCounts = PIPELINE_STAGES.map((stage) => ({
      stage,
      count: opportunities.filter((o) => String(o.stage) === stage).length,
    }));

    res.json({
      ok: true,
      stages: PIPELINE_STAGES,
      founderControlCategories: FOUNDER_CONTROL_CATEGORIES,
      wealth: getWealthSummary(),
      stageCounts,
      skills,
      suppliers: readVerifiedSuppliersReadOnly(),
      opportunities,
      validations: validations.map((v) => {
        const gatesPassed =
          Number(v.gate_actual_demand) +
          Number(v.gate_supplier_quote) +
          Number(v.gate_complete_costs) +
          Number(v.gate_buyer_interest_tested) +
          Number(v.gate_delivery_payment_terms) +
          Number(v.gate_customer_agreement);
        const unitProfit = num(v.expected_sell_etb) - num(v.supplier_quote_etb) - num(v.landed_costs_etb);
        return {
          ...v,
          gates_passed: gatesPassed,
          ready_for_inventory_consideration: gatesPassed === 6 && unitProfit > 0,
          estimated_unit_profit_etb: unitProfit,
        };
      }),
      recoveries,
      quotations,
      ledger,
      approvals,
      sevenDayPlan,
    });
  });

  // 1. Toggle portfolio readiness for a skill
  app.patch('/api/cashflow-first/admin/skills/:uid', ...adminOnly, (req, res) => {
    const skillUid = cap(req.params.uid, 60);
    const ready = req.body?.portfolio_ready ? 1 : 0;
    const info = cashflowDb.prepare('UPDATE cf_skills SET portfolio_ready = ? WHERE skill_uid = ?').run(ready, skillUid);
    if (!info.changes) return res.status(404).json({ ok: false, error: 'Skill not found.' });
    res.json({ ok: true, skill_uid: skillUid, portfolio_ready: Boolean(ready) });
  });

  // 2. Create opportunity in the 8-stage pipeline
  app.post('/api/cashflow-first/admin/opportunities', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    if (title.length < 3) return res.status(400).json({ ok: false, error: 'Opportunity title is required.' });

    const stage = PIPELINE_STAGES.includes(String(b.stage) as PipelineStage)
      ? (String(b.stage) as PipelineStage)
      : 'DISCOVERED';
    if (stage === 'PAYMENT_RECEIVED') {
      return res.status(400).json({ ok: false, error: 'Create the opportunity first, then record verified payment to advance to PAYMENT_RECEIVED.' });
    }

    const breakdown = computeCashflowPriorityScore({
      customer_probability: num(b.customer_probability, 15),
      time_to_payment_score: num(b.time_to_payment_score, 12),
      zero_capital_score: num(b.capital_required_etb, 0) === 0 ? 20 : num(b.capital_required_etb, 0) < 10000 ? 14 : 6,
      net_profit_score: num(b.net_profit_score, 10),
      ease_of_execution: num(b.ease_of_execution, 7),
      demand_evidence: num(b.demand_evidence, 6),
    });

    const oppUid = uid('cfopp');
    const now = new Date().toISOString();
    const projected = Math.max(0, num(b.projected_profit_etb, 0));
    cashflowDb
      .prepare(
        `INSERT INTO cf_opportunities (
          opp_uid, title, track, stage, customer_name, supplier_name,
          capital_required_etb, projected_profit_etb, actual_collected_etb,
          payment_reference, time_to_payment_days, priority_score, priority_breakdown_json,
          availability_label, evidence_note, next_action, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        oppUid,
        title,
        cap(b.track, 40) || 'no_inventory',
        stage,
        cap(b.customer_name, 120),
        cap(b.supplier_name, 120),
        Math.max(0, num(b.capital_required_etb, 0)),
        projected,
        Math.max(1, Math.round(num(b.time_to_payment_days, 7))),
        breakdown.total,
        JSON.stringify(breakdown),
        cap(b.availability_label, 40) || 'quote_on_inquiry',
        cap(b.evidence_note, 400),
        cap(b.next_action, 240) || 'Verify demand and supplier availability.',
        now,
        now,
      );

    if (projected > 0) {
      cashflowDb
        .prepare('INSERT INTO cf_wealth_ledger (entry_uid, entry_type, amount_etb, description, linked_opp_uid, recorded_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(uid('cfled'), 'projected_pipeline', projected, `Projected profit for "${title}" (NOT received money)`, oppUid, now);
    }

    res.status(201).json({ ok: true, opp_uid: oppUid, priority_score: breakdown.total });
  });

  // 3. Advance pipeline stage (strict founder proof required for PAYMENT_RECEIVED)
  app.patch('/api/cashflow-first/admin/opportunities/:uid/stage', ...adminOnly, (req, res) => {
    const oppUid = cap(req.params.uid, 60);
    const b = (req.body || {}) as Record<string, unknown>;
    const nextStage = cap(b.stage, 40) as PipelineStage;
    if (!PIPELINE_STAGES.includes(nextStage)) {
      return res.status(400).json({ ok: false, error: 'Invalid pipeline stage.' });
    }
    const existing = cashflowDb.prepare('SELECT * FROM cf_opportunities WHERE opp_uid = ?').get(oppUid) as Record<string, unknown> | undefined;
    if (!existing) return res.status(404).json({ ok: false, error: 'Opportunity not found.' });

    const now = new Date().toISOString();
    if (nextStage === 'PAYMENT_RECEIVED') {
      const ref = cap(b.payment_reference, 120);
      const amt = num(b.actual_collected_etb, 0);
      if (!ref || amt <= 0) {
        return res.status(400).json({
          ok: false,
          error: 'Founder control: verified payment reference and positive collected ETB amount are required before marking PAYMENT_RECEIVED.',
        });
      }
      const tx = cashflowDb.transaction(() => {
        cashflowDb
          .prepare('UPDATE cf_opportunities SET stage = ?, actual_collected_etb = ?, payment_reference = ?, updated_at = ? WHERE opp_uid = ?')
          .run(nextStage, amt, ref, now, oppUid);
        cashflowDb
          .prepare('INSERT INTO cf_wealth_ledger (entry_uid, entry_type, amount_etb, description, payment_reference, linked_opp_uid, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(uid('cfled'), 'actual_revenue', amt, `Verified payment received: ${String(existing.title)}`, ref, oppUid, now);
      });
      tx();
      return res.json({ ok: true, opp_uid: oppUid, stage: nextStage, collected_etb: amt });
    }

    cashflowDb
      .prepare('UPDATE cf_opportunities SET stage = ?, next_action = COALESCE(NULLIF(?, \'\'), next_action), updated_at = ? WHERE opp_uid = ?')
      .run(nextStage, cap(b.next_action, 240), now, oppUid);
    res.json({ ok: true, opp_uid: oppUid, stage: nextStage });
  });

  // 4. Pre-Validated Commerce 6-gate checker
  app.post('/api/cashflow-first/admin/validations', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const productName = cap(b.product_name, 160);
    if (!productName) return res.status(400).json({ ok: false, error: 'Product name is required.' });
    const vUid = uid('cfval');
    const now = new Date().toISOString();
    cashflowDb
      .prepare(
        `INSERT INTO cf_inventory_validations (
          val_uid, product_name, supplier_name, supplier_quote_etb, expected_sell_etb, landed_costs_etb,
          gate_actual_demand, gate_supplier_quote, gate_complete_costs, gate_buyer_interest_tested,
          gate_delivery_payment_terms, gate_customer_agreement, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        vUid,
        productName,
        cap(b.supplier_name, 120),
        Math.max(0, num(b.supplier_quote_etb, 0)),
        Math.max(0, num(b.expected_sell_etb, 0)),
        Math.max(0, num(b.landed_costs_etb, 0)),
        b.gate_actual_demand ? 1 : 0,
        b.gate_supplier_quote ? 1 : 0,
        b.gate_complete_costs ? 1 : 0,
        b.gate_buyer_interest_tested ? 1 : 0,
        b.gate_delivery_payment_terms ? 1 : 0,
        b.gate_customer_agreement ? 1 : 0,
        cap(b.notes, 300),
        now,
        now,
      );
    res.status(201).json({ ok: true, val_uid: vUid });
  });

  app.patch('/api/cashflow-first/admin/validations/:uid', ...adminOnly, (req, res) => {
    const vUid = cap(req.params.uid, 60);
    const b = (req.body || {}) as Record<string, unknown>;
    const existing = cashflowDb.prepare('SELECT * FROM cf_inventory_validations WHERE val_uid = ?').get(vUid);
    if (!existing) return res.status(404).json({ ok: false, error: 'Validation record not found.' });
    cashflowDb
      .prepare(
        `UPDATE cf_inventory_validations
         SET gate_actual_demand = ?, gate_supplier_quote = ?, gate_complete_costs = ?,
             gate_buyer_interest_tested = ?, gate_delivery_payment_terms = ?, gate_customer_agreement = ?,
             updated_at = ?
         WHERE val_uid = ?`,
      )
      .run(
        b.gate_actual_demand ? 1 : 0,
        b.gate_supplier_quote ? 1 : 0,
        b.gate_complete_costs ? 1 : 0,
        b.gate_buyer_interest_tested ? 1 : 0,
        b.gate_delivery_payment_terms ? 1 : 0,
        b.gate_customer_agreement ? 1 : 0,
        new Date().toISOString(),
        vUid,
      );
    res.json({ ok: true, val_uid: vUid });
  });

  // 5. No-Inventory Commerce Quotations
  app.post('/api/cashflow-first/admin/quotations', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const item = cap(b.item_or_service, 160);
    const buyer = cap(b.buyer_name, 120);
    const supplier = cap(b.supplier_name, 120);
    if (!item || !buyer || !supplier) {
      return res.status(400).json({ ok: false, error: 'Item, buyer, and supplier are required.' });
    }
    const buyerQuote = Math.max(0, num(b.buyer_quote_etb, 0));
    const commPct = Math.max(0.5, Math.min(35, num(b.referral_commission_pct, 5)));
    const estComm = Math.round((buyerQuote * commPct) / 100);
    const qUid = uid('cfq');
    cashflowDb
      .prepare(
        `INSERT INTO cf_quotations (
          quote_uid, item_or_service, buyer_name, supplier_name, supplier_cost_etb,
          buyer_quote_etb, referral_commission_pct, estimated_commission_etb,
          availability_status, terms_note, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed_upon_supplier_reply', ?, 'draft', ?)`,
      )
      .run(
        qUid,
        item,
        buyer,
        supplier,
        Math.max(0, num(b.supplier_cost_etb, 0)),
        buyerQuote,
        commPct,
        estComm,
        cap(b.terms_note, 260) || 'Zero upfront inventory. Confirm written supplier stock & delivery before promising buyer.',
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, quote_uid: qUid, estimated_commission_etb: estComm });
  });

  // 6. Lost Opportunity Recovery
  app.post('/api/cashflow-first/admin/recoveries', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const oppTitle = cap(b.opp_title, 160);
    const contactName = cap(b.contact_name, 120);
    if (!oppTitle || !contactName) {
      return res.status(400).json({ ok: false, error: 'Opportunity title and contact name are required.' });
    }
    const reasonType = cap(b.reason_type, 40) || 'no_response';
    const followUp =
      cap(b.follow_up_draft, 400) ||
      `Hello ${contactName}, checking in briefly regarding ${oppTitle}. If the timing or budget shifted, I can send a smaller starter option or hold this quote for when you are ready.`;
    const tip =
      reasonType === 'price_objection'
        ? 'Offer a smaller starter scope or payment milestone instead of discounting blindly.'
        : reasonType === 'unanswered_quote'
          ? 'Summarize price, turnaround, and exact next step in 3 short lines.'
          : 'Follow up with one useful insight or clear yes/no question after 48 hours.';
    const recUid = uid('cfrec');
    const now = new Date().toISOString();
    cashflowDb
      .prepare(
        `INSERT INTO cf_lost_recoveries (
          rec_uid, opp_title, contact_name, reason_type, lost_reason_detail,
          follow_up_draft, improvement_tip, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'needs_followup', ?, ?)`,
      )
      .run(recUid, oppTitle, contactName, reasonType, cap(b.lost_reason_detail, 260), followUp, tip, now, now);
    res.status(201).json({ ok: true, rec_uid: recUid });
  });

  app.patch('/api/cashflow-first/admin/recoveries/:uid', ...adminOnly, (req, res) => {
    const recUid = cap(req.params.uid, 60);
    const status = cap(req.body?.status, 32);
    if (!['needs_followup', 'followup_sent', 'recovered', 'closed_lost'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Invalid recovery status.' });
    }
    cashflowDb.prepare('UPDATE cf_lost_recoveries SET status = ?, updated_at = ? WHERE rec_uid = ?').run(status, new Date().toISOString(), recUid);
    res.json({ ok: true, rec_uid: recUid, status });
  });

  // 7. Personal Wealth Tracker ledger & editable targets
  app.post('/api/cashflow-first/admin/ledger', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const entryType = cap(b.entry_type, 40);
    const allowed = ['actual_revenue', 'expense', 'reinvestment', 'outstanding_commission', 'projected_pipeline'];
    if (!allowed.includes(entryType)) return res.status(400).json({ ok: false, error: 'Invalid ledger entry type.' });
    const amount = num(b.amount_etb, 0);
    const desc = cap(b.description, 220);
    const ref = cap(b.payment_reference, 120);
    if (!desc || amount <= 0) return res.status(400).json({ ok: false, error: 'Description and positive ETB amount are required.' });
    if (entryType === 'actual_revenue' && !ref) {
      return res.status(400).json({ ok: false, error: 'Founder control: verified payment reference is required for actual collected revenue.' });
    }
    const eUid = uid('cfled');
    cashflowDb
      .prepare('INSERT INTO cf_wealth_ledger (entry_uid, entry_type, amount_etb, description, payment_reference, recorded_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(eUid, entryType, amount, desc, ref, new Date().toISOString());
    res.status(201).json({ ok: true, entry_uid: eUid, wealth: getWealthSummary() });
  });

  app.patch('/api/cashflow-first/admin/targets', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    cashflowDb
      .prepare(
        `UPDATE cf_targets
         SET monthly_revenue_target_etb = ?, monthly_profit_target_etb = ?, first_milestone_etb = ?, updated_at = ?
         WHERE target_key = 'primary'`,
      )
      .run(
        Math.max(1000, num(b.monthly_revenue_target_etb, 100000)),
        Math.max(1000, num(b.monthly_profit_target_etb, 60000)),
        Math.max(500, num(b.first_milestone_etb, 10000)),
        new Date().toISOString(),
      );
    res.json({ ok: true, wealth: getWealthSummary() });
  });

  // 8. First Seven Days action check-off
  app.patch('/api/cashflow-first/admin/seven-day-plan/:day', ...adminOnly, (req, res) => {
    const day = Math.round(num(req.params.day, 0));
    if (day < 1 || day > 7) return res.status(400).json({ ok: false, error: 'Day must be 1–7.' });
    const row = cashflowDb.prepare('SELECT completed_items_json FROM cf_seven_day_plan WHERE day_number = ?').get(day) as { completed_items_json: string } | undefined;
    if (!row) return res.status(404).json({ ok: false, error: 'Day not found.' });
    const items = Array.isArray(req.body?.completed_items)
      ? (req.body.completed_items as unknown[]).map((x) => cap(x, 40)).slice(0, 40)
      : JSON.parse(row.completed_items_json || '[]');
    const note = cap(req.body?.daily_note, 300);
    cashflowDb
      .prepare('UPDATE cf_seven_day_plan SET completed_items_json = ?, daily_note = ?, updated_at = ? WHERE day_number = ?')
      .run(JSON.stringify(items), note, new Date().toISOString(), day);
    res.json({ ok: true, day_number: day, completed_items: items });
  });

  // 9. Founder Control Governance Approvals
  app.post('/api/cashflow-first/admin/approvals', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const category = cap(b.category, 40);
    if (!FOUNDER_CONTROL_CATEGORIES.some((c) => c.key === category)) {
      return res.status(400).json({ ok: false, error: 'Invalid founder control category.' });
    }
    const title = cap(b.title, 180);
    if (!title) return res.status(400).json({ ok: false, error: 'Approval title is required.' });
    const aUid = uid('cfapr');
    cashflowDb
      .prepare('INSERT INTO cf_founder_approvals (approval_uid, category, title, summary, amount_etb, status, created_at) VALUES (?, ?, ?, ?, ?, \'pending\', ?)')
      .run(aUid, category, title, cap(b.summary, 320), Math.max(0, num(b.amount_etb, 0)), new Date().toISOString());
    res.status(201).json({ ok: true, approval_uid: aUid });
  });

  app.post('/api/cashflow-first/admin/approvals/:uid/decide', ...adminOnly, (req, res) => {
    const aUid = cap(req.params.uid, 60);
    const decision = cap(req.body?.decision, 20);
    if (decision !== 'approved' && decision !== 'rejected') {
      return res.status(400).json({ ok: false, error: 'Decision must be approved or rejected.' });
    }
    const info = cashflowDb
      .prepare('UPDATE cf_founder_approvals SET status = ?, decision_note = ?, decided_at = ? WHERE approval_uid = ?')
      .run(decision, cap(req.body?.decision_note, 240), new Date().toISOString(), aUid);
    if (!info.changes) return res.status(404).json({ ok: false, error: 'Approval item not found.' });
    res.json({ ok: true, approval_uid: aUid, status: decision });
  });
}
