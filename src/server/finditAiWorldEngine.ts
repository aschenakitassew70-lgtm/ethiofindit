import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { isEcosystemAutomationsStopped } from './ecosystemStopSignal.ts';
import { findit2070AutoDb } from './findit2070AutonomousEngine.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated Fourth-Child Database (./data/findit_ai_world.db) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const AIW_DB_PATH = path.resolve(DATA_DIR, 'findit_ai_world.db');
if (!AIW_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid AI WORLD database path boundary');
}

export const aiWorldDb = openSafeDatabase(AIW_DB_PATH, { busyTimeoutMs: 5000 });

const MAX_ACTIVE_DESCENDANTS = 36;
const DAILY_FREE_AI_LIMIT = 40;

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

function safeScalar(conn: typeof aiWorldDb, sql: string, ...params: unknown[]): number {
  try {
    const row = conn.prepare(sql).get(...params) as { val?: number | string } | undefined;
    const v = Number(row?.val ?? 0);
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function extractJsonObject<T>(rawText: string): T | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() || trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const s = candidate.indexOf('{');
    const e = candidate.lastIndexOf('}');
    if (s >= 0 && e > s) {
      try {
        return JSON.parse(candidate.slice(s, e + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export const WEALTH_CYCLE_STAGES = [
  'Discover unmet demand',
  'Verify the opportunity',
  'Assign specialized AI children',
  'Design a revenue model',
  'Prepare the commercial offer',
  'Obtain owner approval',
  'Execute permitted actions',
  'Verify customer payment',
  'Analyze results and improve',
] as const;

export const OPPORTUNITY_CATEGORIES = [
  'unmet_demand',
  'supply_gap',
  'market_arbitrage',
  'seller_needs_buyers',
  'buyer_needs_seller',
  'digital_visibility',
  'commission',
  'featured_listing',
  'advertising_sponsorship',
  'digital_service',
  'underutilized_asset',
  'zero_capital_model',
] as const;

export const REVENUE_MODEL_TYPES = [
  'commission',
  'featured_listing',
  'seller_subscription',
  'advertising',
  'sponsorship',
  'service_fee',
  'affiliate_revenue',
] as const;

const INITIAL_CHILDREN_A_TO_J = [
  {
    child_uid: 'aiw_child_a',
    code: 'CHILD_A',
    name: 'Child A — Opportunity Intelligence',
    icon_name: 'Compass',
    mission: 'Discover commercial opportunities from authorized marketplace data, unmet demand, and verified public signals.',
    capabilities: ['Demand Gap Scanning', 'Supply Shortage Detection', 'Market Price Spread Analysis'],
    required_tools: ['FINDIT Catalog Reader', 'Buyer Alert Telemetry', 'RFQ Gap Scanner'],
    permissions_scope: 'Read-only marketplace & public catalog analytics; writes opportunity drafts.',
    resource_limit_note: '$0/mo default · Free local SQLite + capped free Gemini calls',
    kpis: ['Evidence-backed opportunities logged', 'Zero-capital gaps identified'],
  },
  {
    child_uid: 'aiw_child_b',
    code: 'CHILD_B',
    name: 'Child B — Buyer–Seller Matching',
    icon_name: 'Handshake',
    mission: 'Match genuine buyer requirements with verified sellers and available inventory inside FINDIT.',
    capabilities: ['RFQ-to-Seller Matching', 'Inquiry Qualification', 'Stock Fitment Verification'],
    required_tools: ['Wholesale RFQ Desk', 'Approved Seller Directory'],
    permissions_scope: 'Internal matching drafts only; owner approval required before external outreach.',
    resource_limit_note: '$0/mo default · Consented buyer inquiries only',
    kpis: ['Qualified inquiries matched', 'Buyer-seller introductions prepared'],
  },
  {
    child_uid: 'aiw_child_c',
    code: 'CHILD_C',
    name: 'Child C — Revenue Conversion',
    icon_name: 'CircleDollarSign',
    mission: 'Select the optimal legitimate revenue model (commission, featured listing, subscription, ads, sponsorship, service fee, affiliate) and track conversion to confirmed payment.',
    capabilities: ['Revenue Model Design', 'Offer Structuring', 'Payment Verification Tracking'],
    required_tools: ['FINDIT Checkout & Ledger', 'Commission Rate Calculator'],
    permissions_scope: 'Prepares commercial offers; requires owner approval before publishing terms.',
    resource_limit_note: '$0/mo default · Never counts projections as earned revenue',
    kpis: ['Confirmed gross USD', 'Pending-to-confirmed conversion rate'],
  },
  {
    child_uid: 'aiw_child_d',
    code: 'CHILD_D',
    name: 'Child D — Seller Growth',
    icon_name: 'Store',
    mission: 'Identify potential sellers, prepare tailored onboarding invitations, and prioritize free registration with real product inventory.',
    capabilities: ['Seller Lead Qualification', 'Invitation Drafting', 'Inventory Onboarding Support'],
    required_tools: ['Seller Onboarding Desk', 'Category Gap Report'],
    permissions_scope: 'Drafts seller invitations; external contact requires approved channel & owner limits.',
    resource_limit_note: '$0/mo default · Strict anti-spam consent & owner send limits',
    kpis: ['Seller invitations approved', 'New verified SKUs onboarded'],
  },
  {
    child_uid: 'aiw_child_e',
    code: 'CHILD_E',
    name: 'Child E — Organic Traffic Intelligence',
    icon_name: 'Megaphone',
    mission: 'Generate useful bilingual English & Amharic product, category, social, and educational content and measure real traffic and conversions.',
    capabilities: ['Bilingual EN/AM SEO Copy', 'Category Landing Drafts', 'Conversion Attribution'],
    required_tools: ['SEO Content Builder', 'Bilingual Copy Synthesizer'],
    permissions_scope: 'Creates organic content drafts; owner approves before public publishing.',
    resource_limit_note: '$0/mo default · Organic search & free channels only',
    kpis: ['Bilingual EN/AM content assets', 'Measured referral clicks & conversions'],
  },
  {
    child_uid: 'aiw_child_f',
    code: 'CHILD_F',
    name: 'Child F — Business Model Inventor',
    icon_name: 'Lightbulb',
    mission: 'Design new zero- or low-capital services and revenue models on top of FINDIT infrastructure with feasibility and compliance review.',
    capabilities: ['Zero-Capital Model Design', 'Feasibility & Cost Audit', 'Legal/Policy Screening'],
    required_tools: ['Parent Infrastructure Map', 'Unit Economics Validator'],
    permissions_scope: 'Proposes commercial models for owner approval; zero automatic capital spend.',
    resource_limit_note: '$0/mo default · Zero-budget constraint enforced',
    kpis: ['Approved business models', 'Net margin feasibility score'],
  },
  {
    child_uid: 'aiw_child_g',
    code: 'CHILD_G',
    name: 'Child G — Performance Auditor',
    icon_name: 'ClipboardCheck',
    mission: 'Audit every AI child to classify productive vs unproductive agents, eliminate duplicate work, and recommend improvements or retirement without deleting history.',
    capabilities: ['Productivity Scoring', 'Duplicate Capability Audit', 'Assumption & ROI Review'],
    required_tools: ['Child Ledger Telemetry', 'Immutable Activity Log'],
    permissions_scope: 'Read-only audit across all children; submits pause/improve/retire recommendations.',
    resource_limit_note: '$0/mo default · Continuous accountability checks',
    kpis: ['Audits completed', 'Wasted actions eliminated'],
  },
  {
    child_uid: 'aiw_child_h',
    code: 'CHILD_H',
    name: 'Child H — Wealth Intelligence Researcher',
    icon_name: 'BookOpenCheck',
    mission: 'Study proven marketplace monetization mechanics and translate findings into concrete, measurable FINDIT experiments.',
    capabilities: ['Marketplace Strategy Adaptation', 'Experiment Design', 'Pricing Benchmark Analysis'],
    required_tools: ['Structured Synthesis Engine', 'Marketplace Telemetry'],
    permissions_scope: 'Produces testable experiment briefs; never gives generic empty advice.',
    resource_limit_note: '$0/mo default · Evidence-grounded experiment briefs',
    kpis: ['Testable experiments launched', 'Validated experiment lessons'],
  },
  {
    child_uid: 'aiw_child_i',
    code: 'CHILD_I',
    name: 'Child I — First Payment Hunter',
    icon_name: 'Target',
    mission: 'Focus exclusively on the shortest legitimate path to FINDIT’s first confirmed revenue with zero upfront expenditure.',
    capabilities: ['Zero-Capital Fast Closing', 'Active Inquiry Prioritization', 'Payment Proof Tracking'],
    required_tools: ['Open Buyer Alerts', 'Open Wholesale RFQs', 'Seller Listing Feed'],
    permissions_scope: 'Prioritizes actionable deals; payment terms & outreach require owner sign-off.',
    resource_limit_note: '$0/mo default · Zero upfront cash spending',
    kpis: ['Days to first payment', 'Confirmed first-revenue milestones'],
  },
  {
    child_uid: 'aiw_child_j',
    code: 'CHILD_J',
    name: 'Child J — Child Architect',
    icon_name: 'GitFork',
    mission: 'Detect genuine capability gaps across AI WORLD, prevent duplicate agents, design specialized descendants, and submit proposals for owner approval.',
    capabilities: ['Capability Gap Analysis', 'Duplicate Agent Prevention', 'Child Blueprint Design'],
    required_tools: ['Workforce Capability Matrix', 'Resource Estimator'],
    permissions_scope: 'Submits pending_approval child proposals; cannot self-activate children.',
    resource_limit_note: `Max ${MAX_ACTIVE_DESCENDANTS} active descendants · Owner approval mandatory`,
    kpis: ['Approved specialized children', 'Duplicate proposals prevented'],
  },
] as const;

function initAiWorldSchema() {
  aiWorldDb.exec(`
    CREATE TABLE IF NOT EXISTS aiw_children (
      child_uid TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      parent_uid TEXT NOT NULL DEFAULT 'ai_world_root',
      generation INTEGER NOT NULL DEFAULT 1,
      name TEXT NOT NULL,
      icon_name TEXT NOT NULL DEFAULT 'Bot',
      mission TEXT NOT NULL,
      capabilities_json TEXT NOT NULL DEFAULT '[]',
      required_tools_json TEXT NOT NULL DEFAULT '[]',
      permissions_scope TEXT NOT NULL,
      resource_limit_note TEXT NOT NULL,
      kpis_json TEXT NOT NULL DEFAULT '[]',
      revenue_contribution_usd REAL NOT NULL DEFAULT 0,
      operating_cost_usd REAL NOT NULL DEFAULT 0,
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_by TEXT NOT NULL DEFAULT 'AI WORLD',
      approved_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aiw_opportunities (
      opp_uid TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      stage_index INTEGER NOT NULL DEFAULT 0,
      stage_label TEXT NOT NULL DEFAULT 'Discover unmet demand',
      assigned_child_uid TEXT NOT NULL DEFAULT 'aiw_child_a',
      who_needs_it TEXT NOT NULL,
      who_will_pay TEXT NOT NULL,
      why_they_pay TEXT NOT NULL,
      revenue_model_type TEXT NOT NULL DEFAULT 'commission',
      estimated_earning_usd REAL NOT NULL DEFAULT 0,
      confirmed_earning_usd REAL NOT NULL DEFAULT 0,
      required_resources TEXT NOT NULL,
      estimated_success_pct INTEGER NOT NULL DEFAULT 50,
      fastest_payment_path TEXT NOT NULL,
      evidence_facts TEXT NOT NULL,
      estimate_notes TEXT NOT NULL DEFAULT '',
      next_action TEXT NOT NULL,
      zero_capital_flag INTEGER NOT NULL DEFAULT 1,
      owner_approval_status TEXT NOT NULL DEFAULT 'not_requested',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aiw_approvals (
      approval_uid TEXT PRIMARY KEY,
      approval_type TEXT NOT NULL,
      target_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      rationale TEXT NOT NULL,
      resource_estimate TEXT NOT NULL DEFAULT '$0/mo',
      expected_impact TEXT NOT NULL DEFAULT '',
      requested_by_child_uid TEXT NOT NULL DEFAULT 'ai_world_root',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by TEXT NOT NULL DEFAULT '',
      decision_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      decided_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS aiw_tasks (
      task_uid TEXT PRIMARY KEY,
      child_uid TEXT NOT NULL,
      opp_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      instructions TEXT NOT NULL,
      budget_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'queued',
      result_summary TEXT NOT NULL DEFAULT '',
      verified_fact_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      completed_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS aiw_ledger (
      entry_uid TEXT PRIMARY KEY,
      entry_kind TEXT NOT NULL,
      opp_uid TEXT NOT NULL DEFAULT '',
      child_uid TEXT NOT NULL DEFAULT '',
      amount_usd REAL NOT NULL,
      description TEXT NOT NULL,
      payment_proof_ref TEXT NOT NULL DEFAULT '',
      verified_by TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aiw_audits (
      audit_uid TEXT PRIMARY KEY,
      child_uid TEXT NOT NULL,
      classification TEXT NOT NULL,
      findings TEXT NOT NULL,
      recommendation TEXT NOT NULL,
      applied INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aiw_conversations (
      msg_uid TEXT PRIMARY KEY,
      sender TEXT NOT NULL,
      command_intent TEXT NOT NULL DEFAULT '',
      message_text TEXT NOT NULL,
      structured_result_json TEXT NOT NULL DEFAULT '{}',
      linked_uids_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aiw_activity_history (
      act_uid TEXT PRIMARY KEY,
      actor_uid TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aiw_scheduler_state (
      worker_key TEXT PRIMARY KEY,
      paused_by_owner INTEGER NOT NULL DEFAULT 0,
      zero_budget_mode INTEGER NOT NULL DEFAULT 1,
      daily_free_ai_calls INTEGER NOT NULL DEFAULT 0,
      daily_free_ai_limit INTEGER NOT NULL DEFAULT 40,
      last_ai_reset_date TEXT NOT NULL DEFAULT '',
      last_run_at TEXT NOT NULL DEFAULT '',
      next_run_at TEXT NOT NULL DEFAULT '',
      run_count INTEGER NOT NULL DEFAULT 0,
      last_summary TEXT NOT NULL DEFAULT ''
    );
  `);
}

function recordActivity(actorUid: string, actorName: string, actionType: string, summary: string, metadata: Record<string, unknown> = {}) {
  aiWorldDb
    .prepare(
      `INSERT INTO aiw_activity_history (act_uid, actor_uid, actor_name, action_type, summary, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(uid('aiwact'), actorUid, cap(actorName, 90), cap(actionType, 60), cap(summary, 500), JSON.stringify(metadata), new Date().toISOString());
}

function isAiWorldPaused(): boolean {
  if (isEcosystemAutomationsStopped()) return true;
  try {
    const row = aiWorldDb.prepare("SELECT paused_by_owner FROM aiw_scheduler_state WHERE worker_key = 'ai_world_loop'").get() as
      | { paused_by_owner?: number }
      | undefined;
    return Number(row?.paused_by_owner || 0) === 1;
  } catch {
    return false;
  }
}

function canUseFreeAiQuota(): { allowed: boolean; used: number; limit: number } {
  const today = new Date().toISOString().slice(0, 10);
  const row = aiWorldDb
    .prepare("SELECT daily_free_ai_calls, daily_free_ai_limit, last_ai_reset_date FROM aiw_scheduler_state WHERE worker_key = 'ai_world_loop'")
    .get() as { daily_free_ai_calls?: number; daily_free_ai_limit?: number; last_ai_reset_date?: string } | undefined;
  let used = Number(row?.daily_free_ai_calls || 0);
  const limit = Number(row?.daily_free_ai_limit || DAILY_FREE_AI_LIMIT);
  if (row?.last_ai_reset_date !== today) {
    used = 0;
    aiWorldDb
      .prepare("UPDATE aiw_scheduler_state SET daily_free_ai_calls = 0, last_ai_reset_date = ? WHERE worker_key = 'ai_world_loop'")
      .run(today);
  }
  return { allowed: used < limit, used, limit };
}

function incrementFreeAiQuota() {
  const today = new Date().toISOString().slice(0, 10);
  aiWorldDb
    .prepare(
      "UPDATE aiw_scheduler_state SET daily_free_ai_calls = daily_free_ai_calls + 1, last_ai_reset_date = ? WHERE worker_key = 'ai_world_loop'",
    )
    .run(today);
}

function readRealParentSignals() {
  let approvedProducts = 0;
  let verifiedSellers = 0;
  let openBuyerAlerts = 0;
  let openRfqs = 0;
  let totalOrders = 0;
  let paidOrders = 0;
  let paidGmvEtb = 0;
  let sellerLeads = 0;
  let undersuppliedCategories: Array<{ slug: string; name_en: string; listing_count: number }> = [];
  let topCatalogProducts: Array<{ id: number; title: string; category_slug: string; price_etb: number; wholesale_price_etb: number | null; city: string }> = [];
  let rfqSummaryList: Array<{ id: number; product_id: number; quantity: number; target_price_etb: number; destination_country: string; status: string }> = [];
  let oppCount2070 = 0;

  try {
    approvedProducts = Number((mainDb.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c?: number })?.c || 0);
    verifiedSellers = Number((mainDb.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller' AND seller_verified = 1").get() as { c?: number })?.c || 0);
    openBuyerAlerts = Number((mainDb.prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE status = 'new'").get() as { c?: number })?.c || 0);
    openRfqs = Number((mainDb.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c?: number })?.c || 0);
    totalOrders = Number((mainDb.prepare('SELECT COUNT(*) as c FROM orders').get() as { c?: number })?.c || 0);
    const paidRow = mainDb
      .prepare("SELECT COUNT(*) as c, COALESCE(SUM(total_etb), 0) as rev FROM orders WHERE payment_status = 'paid'")
      .get() as { c?: number; rev?: number } | undefined;
    paidOrders = Number(paidRow?.c || 0);
    paidGmvEtb = Number(paidRow?.rev || 0);
    sellerLeads = Number((mainDb.prepare('SELECT COUNT(*) as c FROM seller_leads').get() as { c?: number })?.c || 0);
    undersuppliedCategories = mainDb
      .prepare(
        `SELECT c.slug, c.name_en, COUNT(p.id) as listing_count
         FROM categories c
         LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
         GROUP BY c.slug, c.name_en
         ORDER BY listing_count ASC
         LIMIT 4`,
      )
      .all() as Array<{ slug: string; name_en: string; listing_count: number }>;
    topCatalogProducts = mainDb
      .prepare(
        `SELECT id, title, category_slug, price_etb, wholesale_price_etb, city
         FROM products
         WHERE approval_status = 'approved' AND stock > 0
         ORDER BY price_etb DESC
         LIMIT 4`,
      )
      .all() as Array<{ id: number; title: string; category_slug: string; price_etb: number; wholesale_price_etb: number | null; city: string }>;
    rfqSummaryList = mainDb
      .prepare("SELECT id, product_id, quantity, target_price_etb, destination_country, status FROM wholesale_rfqs WHERE status = 'open' ORDER BY id DESC LIMIT 4")
      .all() as Array<{ id: number; product_id: number; quantity: number; target_price_etb: number; destination_country: string; status: string }>;
  } catch {
    // non-fatal
  }

  try {
    oppCount2070 = Number((findit2070AutoDb.prepare('SELECT COUNT(*) as c FROM f2070_opportunities').get() as { c?: number })?.c || 0);
  } catch {
    // non-fatal
  }

  return {
    approvedProducts,
    verifiedSellers,
    openBuyerAlerts,
    openRfqs,
    totalOrders,
    paidOrders,
    paidGmvEtb,
    sellerLeads,
    undersuppliedCategories,
    topCatalogProducts,
    rfqSummaryList,
    oppCount2070,
  };
}

function seedAiWorldBaseline() {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  aiWorldDb
    .prepare(
      `INSERT OR IGNORE INTO aiw_scheduler_state (
        worker_key, paused_by_owner, zero_budget_mode, daily_free_ai_calls, daily_free_ai_limit,
        last_ai_reset_date, last_run_at, next_run_at, run_count, last_summary
      ) VALUES ('ai_world_loop', 0, 1, 0, ?, ?, ?, ?, 0, 'AI WORLD initialized in $0 zero-budget mode.')`,
    )
    .run(DAILY_FREE_AI_LIMIT, today, now, new Date(Date.now() + 20 * 60_000).toISOString());

  const insChild = aiWorldDb.prepare(
    `INSERT OR IGNORE INTO aiw_children (
      child_uid, code, parent_uid, generation, name, icon_name, mission, capabilities_json,
      required_tools_json, permissions_scope, resource_limit_note, kpis_json,
      revenue_contribution_usd, operating_cost_usd, tasks_completed, status, created_by, approved_by, created_at, updated_at
    ) VALUES (?, ?, 'ai_world_root', 1, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 'active', 'FINDIT AI WORLD', 'Owner Core Charter', ?, ?)`,
  );

  for (const ch of INITIAL_CHILDREN_A_TO_J) {
    insChild.run(
      ch.child_uid,
      ch.code,
      ch.name,
      ch.icon_name,
      ch.mission,
      JSON.stringify(ch.capabilities),
      JSON.stringify(ch.required_tools),
      ch.permissions_scope,
      ch.resource_limit_note,
      JSON.stringify(ch.kpis),
      now,
      now,
    );
  }

  // Initial real-data opportunity scan if empty
  if (safeScalar(aiWorldDb, 'SELECT COUNT(*) AS val FROM aiw_opportunities') === 0) {
    runWealthDiscoveryScan({ actor: 'Initial Bootstrap', zeroCapitalOnly: true });
  }
}

export function runWealthDiscoveryScan(opts: { actor?: string; zeroCapitalOnly?: boolean } = {}): {
  inserted: number;
  scannedSignals: ReturnType<typeof readRealParentSignals>;
  opportunitiesCreated: string[];
} {
  const sig = readRealParentSignals();
  const now = new Date().toISOString();
  const candidates: Array<{
    category: string;
    title: string;
    assigned_child_uid: string;
    who_needs_it: string;
    who_will_pay: string;
    why_they_pay: string;
    revenue_model_type: string;
    estimated_earning_usd: number;
    required_resources: string;
    estimated_success_pct: number;
    fastest_payment_path: string;
    evidence_facts: string;
    estimate_notes: string;
    next_action: string;
    zero_capital_flag: number;
  }> = [];

  if (sig.topCatalogProducts[0]) {
    const p = sig.topCatalogProducts[0];
    const estFeeUsd = Math.max(8, Math.round((p.price_etb * 0.04) / 135));
    candidates.push({
      category: 'featured_listing',
      title: `Zero-Capital Featured Placement & Buyer Match: ${p.title.slice(0, 72)}`,
      assigned_child_uid: 'aiw_child_i',
      who_needs_it: `Active FINDIT seller listing "${p.title}" in ${p.city} and high-intent buyers browsing ${p.category_slug}.`,
      who_will_pay: 'Merchant selling this stocked listing (or confirmed buyer via platform commission).',
      why_they_pay: 'Priority featured shelf placement & pre-qualified buyer introductions shorten inventory turn time.',
      revenue_model_type: 'featured_listing',
      estimated_earning_usd: estFeeUsd,
      required_resources: '$0 upfront · Child I (First Payment Hunter) + Child C (Revenue Conversion)',
      estimated_success_pct: 68,
      fastest_payment_path: 'Offer a 7-day featured upgrade or verified buyer introduction with payment upon delivery/order settlement.',
      evidence_facts: `Verified Parent catalog record #${p.id} in ${p.category_slug} (${p.price_etb.toLocaleString()} ETB, stock active). Platform total approved products: ${sig.approvedProducts}.`,
      estimate_notes: `Estimated ~$${estFeeUsd} USD is a projection at ~4% referral/featured fee; actual earned revenue remains $0.00 until settled.`,
      next_action: 'Prepare owner-approved commercial offer for seller & route to Child B for buyer alert matching.',
      zero_capital_flag: 1,
    });
  }

  if (sig.undersuppliedCategories[0]) {
    const cat = sig.undersuppliedCategories[0];
    candidates.push({
      category: 'supply_gap',
      title: `Undersupplied Category Onboarding: ${cat.name_en} (${cat.listing_count} active listings)`,
      assigned_child_uid: 'aiw_child_d',
      who_needs_it: `Buyers searching ${cat.name_en} who currently see only ${cat.listing_count} approved listing(s).`,
      who_will_pay: 'Verified wholesale/retail suppliers paying featured tier or completed-sale commission.',
      why_they_pay: 'Immediate unmet demand in an uncrowded FINDIT category gives new sellers early buyer visibility.',
      revenue_model_type: 'commission',
      estimated_earning_usd: 45,
      required_resources: '$0 upfront · Child D (Seller Growth) + Child E (Organic EN/AM SEO)',
      estimated_success_pct: 62,
      fastest_payment_path: 'Onboard 2 free verified sellers into this category and close 1 commission-tracked order.',
      evidence_facts: `Verified Parent SQLite count: category "${cat.slug}" currently holds ${cat.listing_count} approved listing(s); ${sig.openBuyerAlerts} open buyer alerts & ${sig.openRfqs} open wholesale RFQs active platform-wide.`,
      estimate_notes: 'Projected $45 USD depends on onboarding active stock and completing a real buyer order.',
      next_action: 'Draft free seller registration invitation for owner approval before sending via authorized channel.',
      zero_capital_flag: 1,
    });
  }

  if (sig.rfqSummaryList[0]) {
    const rfq = sig.rfqSummaryList[0];
    const targetUsd = Math.max(15, Math.round((rfq.quantity * rfq.target_price_etb * 0.03) / 135));
    candidates.push({
      category: 'buyer_needs_seller',
      title: `Open Wholesale RFQ Brokerage #${rfq.id} (${rfq.quantity} units -> ${rfq.destination_country})`,
      assigned_child_uid: 'aiw_child_b',
      who_needs_it: `Bulk buyer with open wholesale RFQ #${rfq.id} requesting ${rfq.quantity} units.`,
      who_will_pay: 'Fulfilling supplier or buyer via agreed B2B sourcing service fee / commission.',
      why_they_pay: 'Verified supplier matching saves procurement time and guarantees escrow-protected fulfillment.',
      revenue_model_type: 'service_fee',
      estimated_earning_usd: targetUsd,
      required_resources: '$0 upfront · Child B (Buyer–Seller Matching) + Child I',
      estimated_success_pct: 72,
      fastest_payment_path: 'Confirm supplier stock availability against RFQ target price and submit commercial quote for owner approval.',
      evidence_facts: `Real open RFQ #${rfq.id} in Parent DB (status=${rfq.status}, qty=${rfq.quantity}, target=${rfq.target_price_etb} ETB).`,
      estimate_notes: `Projected $${targetUsd} USD represents an illustrative 3% sourcing service fee; zero earned until invoice clears.`,
      next_action: 'Match RFQ #${rfq.id} against verified sellers and prepare quote for owner approval.',
      zero_capital_flag: 1,
    });
  }

  candidates.push({
    category: 'digital_visibility',
    title: 'Bilingual EN/AM Commercial Showcase & Organic Search Package for Active Merchants',
    assigned_child_uid: 'aiw_child_e',
    who_needs_it: `FINDIT verified merchants (${sig.verifiedSellers} verified sellers) seeking stronger Amharic/English search visibility.`,
    who_will_pay: 'Participating merchants via optional promotional package or sponsored placement.',
    why_they_pay: 'Bilingual product descriptions & SEO landing pages capture high-intent Ethiopian & diaspora search traffic.',
    revenue_model_type: 'advertising',
    estimated_earning_usd: 30,
    required_resources: '$0 upfront · Child E (Organic Traffic Intelligence) + Child C',
    estimated_success_pct: 58,
    fastest_payment_path: 'Publish 1 owner-approved bilingual showcase draft for top stocked product and convert seller to promo tier.',
    evidence_facts: `Real Parent metrics: ${sig.approvedProducts} approved listings, ${sig.verifiedSellers} verified sellers, ${sig.sellerLeads} tracked seller leads.`,
    estimate_notes: 'Projected $30 USD is an estimate per seller campaign; confirmed revenue starts at $0.00.',
    next_action: 'Generate bilingual EN/AM copy task for Child E and submit campaign offer for owner approval.',
    zero_capital_flag: 1,
  });

  let inserted = 0;
  const createdTitles: string[] = [];

  for (const c of candidates) {
    if (opts.zeroCapitalOnly && c.zero_capital_flag !== 1) continue;
    const exists = aiWorldDb.prepare('SELECT opp_uid FROM aiw_opportunities WHERE LOWER(title) = LOWER(?) LIMIT 1').get(c.title);
    if (exists) continue;
    const oppUid = uid('aiwopp');
    aiWorldDb
      .prepare(
        `INSERT INTO aiw_opportunities (
          opp_uid, category, title, stage_index, stage_label, assigned_child_uid,
          who_needs_it, who_will_pay, why_they_pay, revenue_model_type,
          estimated_earning_usd, confirmed_earning_usd, required_resources, estimated_success_pct,
          fastest_payment_path, evidence_facts, estimate_notes, next_action, zero_capital_flag,
          owner_approval_status, created_at, updated_at
        ) VALUES (?, ?, ?, 1, 'Verify the opportunity', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 'not_requested', ?, ?)`,
      )
      .run(
        oppUid,
        c.category,
        c.title,
        c.assigned_child_uid,
        c.who_needs_it,
        c.who_will_pay,
        c.why_they_pay,
        c.revenue_model_type,
        c.estimated_earning_usd,
        c.required_resources,
        c.estimated_success_pct,
        c.fastest_payment_path,
        c.evidence_facts,
        c.estimate_notes,
        c.next_action,
        c.zero_capital_flag,
        now,
        now,
      );
    inserted += 1;
    createdTitles.push(c.title);
  }

  recordActivity(
    'aiw_child_a',
    opts.actor || 'Child A & Child I',
    'wealth_discovery_scan',
    `Scanned live Parent marketplace (${sig.approvedProducts} products, ${sig.openBuyerAlerts} buyer alerts, ${sig.openRfqs} RFQs); added ${inserted} evidence-backed opportunities.`,
    { inserted, zeroCapitalOnly: Boolean(opts.zeroCapitalOnly) },
  );

  return { inserted, scannedSignals: sig, opportunitiesCreated: createdTitles };
}

function checkDuplicateChildCapability(name: string, mission: string): {
  reuseRecommended: boolean;
  matchingChild: { child_uid: string; name: string; mission: string } | null;
  reason: string;
} {
  const existing = aiWorldDb
    .prepare("SELECT child_uid, name, mission, capabilities_json FROM aiw_children WHERE status != 'retired'")
    .all() as Array<{ child_uid: string; name: string; mission: string; capabilities_json: string }>;

  const inputClean = `${name} ${mission}`.toLowerCase();
  const inputTokens = inputClean.split(/\W+/).filter((t) => t.length >= 4);

  for (const ch of existing) {
    if (ch.name.toLowerCase() === name.trim().toLowerCase()) {
      return {
        reuseRecommended: true,
        matchingChild: { child_uid: ch.child_uid, name: ch.name, mission: ch.mission },
        reason: `Exact child name "${ch.name}" already exists. Reuse or refine it instead of creating duplicates.`,
      };
    }
    const chWords = new Set(`${ch.name} ${ch.mission} ${ch.capabilities_json}`.toLowerCase().split(/\W+/).filter((t) => t.length >= 5));
    const overlapCount = inputTokens.filter((t) => chWords.has(t)).length;
    if (overlapCount >= 4 && !inputClean.includes('specialized') && !inputClean.includes('escrow') && !inputClean.includes('custom')) {
      return {
        reuseRecommended: true,
        matchingChild: { child_uid: ch.child_uid, name: ch.name, mission: ch.mission },
        reason: `High functional overlap with existing "${ch.name}" (${overlapCount} shared capability terms).`,
      };
    }
  }
  return {
    reuseRecommended: false,
    matchingChild: null,
    reason: 'Genuine capability gap confirmed — safe to propose specialized child.',
  };
}

function proposeSpecializedChild(params: {
  parent_uid?: string;
  name: string;
  icon_name?: string;
  mission: string;
  capabilities?: string[];
  required_tools?: string[];
  permissions_scope?: string;
  resource_limit_note?: string;
  kpis?: string[];
  requested_by_child_uid?: string;
  actor?: string;
}): { ok: boolean; error?: string; child_uid?: string; approval_uid?: string; reuseCandidate?: string } {
  const activeOrPendingCount = safeScalar(aiWorldDb, "SELECT COUNT(*) AS val FROM aiw_children WHERE status IN ('active', 'pending_approval')");
  if (activeOrPendingCount >= MAX_ACTIVE_DESCENDANTS) {
    return {
      ok: false,
      error: `Anti-sprawl cap reached (${MAX_ACTIVE_DESCENDANTS} descendants). Pause or retire unproductive children via Child G before creating more.`,
    };
  }

  const dup = checkDuplicateChildCapability(params.name, params.mission);
  if (dup.reuseRecommended && dup.matchingChild) {
    return {
      ok: false,
      error: `${dup.reason}`,
      reuseCandidate: dup.matchingChild.name,
    };
  }

  const parentUid = cap(params.parent_uid, 60) || 'ai_world_root';
  let generation = 1;
  if (parentUid !== 'ai_world_root') {
    const parentRow = aiWorldDb.prepare('SELECT generation, status FROM aiw_children WHERE child_uid = ?').get(parentUid) as
      | { generation: number; status: string }
      | undefined;
    if (!parentRow) return { ok: false, error: 'Parent child identity not found.' };
    if (parentRow.status !== 'active') return { ok: false, error: 'Only active AI WORLD descendants can spawn child specialists.' };
    if (parentRow.generation >= 4) return { ok: false, error: 'Maximum generation depth (4) reached to prevent unbounded recursive reproduction.' };
    generation = parentRow.generation + 1;
  }

  const countAll = safeScalar(aiWorldDb, 'SELECT COUNT(*) AS val FROM aiw_children');
  const letterCode = `CHILD_${String.fromCharCode(65 + (countAll % 26))}${countAll >= 26 ? Math.floor(countAll / 26) : ''}`;
  const childUid = uid('aiwch');
  const approvalUid = uid('aiwapr');
  const now = new Date().toISOString();
  const caps = params.capabilities && params.capabilities.length ? params.capabilities : [params.mission.slice(0, 70)];
  const tools = params.required_tools && params.required_tools.length ? params.required_tools : ['FINDIT Marketplace Reader', 'Owner Approval Hook'];
  const kpis = params.kpis && params.kpis.length ? params.kpis : ['Verified tasks completed', 'Attributed USD net contribution'];
  const perm = cap(params.permissions_scope, 240) || 'Drafts actions internally; owner approval mandatory for outreach & spend.';
  const resLimit = cap(params.resource_limit_note, 180) || '$0/mo default · Zero-budget quota enforced';

  const tx = aiWorldDb.transaction(() => {
    aiWorldDb
      .prepare(
        `INSERT INTO aiw_children (
          child_uid, code, parent_uid, generation, name, icon_name, mission, capabilities_json,
          required_tools_json, permissions_scope, resource_limit_note, kpis_json,
          revenue_contribution_usd, operating_cost_usd, tasks_completed, status, created_by, approved_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 'pending_approval', ?, '', ?, ?)`,
      )
      .run(
        childUid,
        letterCode,
        parentUid,
        generation,
        cap(params.name, 120),
        cap(params.icon_name, 40) || 'Sparkles',
        cap(params.mission, 360),
        JSON.stringify(caps),
        JSON.stringify(tools),
        perm,
        resLimit,
        JSON.stringify(kpis),
        cap(params.actor, 80) || 'Child J — Child Architect',
        now,
        now,
      );

    aiWorldDb
      .prepare(
        `INSERT INTO aiw_approvals (
          approval_uid, approval_type, target_uid, title, rationale, resource_estimate, expected_impact,
          requested_by_child_uid, status, created_at
        ) VALUES (?, 'child_creation', ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      )
      .run(
        approvalUid,
        childUid,
        `Approve New Specialized Child: ${cap(params.name, 100)}`,
        `Parent: ${parentUid} (Gen ${generation}). Mission: ${cap(params.mission, 240)}. Permissions: ${perm}`,
        resLimit,
        `Measurable KPIs: ${kpis.join(', ')}`,
        cap(params.requested_by_child_uid, 60) || 'aiw_child_j',
        now,
      );
  });
  tx();

  recordActivity(
    params.requested_by_child_uid || 'aiw_child_j',
    params.actor || 'Child J — Child Architect',
    'child_proposed',
    `Designed new child "${params.name}" (Gen ${generation}, parent=${parentUid}) and queued owner approval ${approvalUid}.`,
    { child_uid: childUid, approval_uid: approvalUid },
  );

  return { ok: true, child_uid: childUid, approval_uid: approvalUid };
}

function runPerformanceAudit(actor = 'Child G — Performance Auditor') {
  const children = aiWorldDb.prepare("SELECT * FROM aiw_children WHERE status != 'retired' ORDER BY generation ASC, code ASC").all() as Array<
    Record<string, unknown>
  >;
  const now = new Date().toISOString();
  const results: Array<{ child_uid: string; name: string; classification: string; recommendation: string; findings: string }> = [];

  for (const ch of children) {
    const cUid = String(ch.child_uid);
    const rev = num(ch.revenue_contribution_usd);
    const cost = num(ch.operating_cost_usd);
    const tasks = Number(ch.tasks_completed || 0);
    const net = rev - cost;

    let classification = 'needs_improvement';
    let recommendation = 'improve';
    let findings = '';

    if (rev > 0 && net > 0) {
      classification = 'productive';
      recommendation = 'keep';
      findings = `Generated $${rev.toFixed(2)} confirmed USD revenue across ${tasks} completed task(s) with positive net margin ($${net.toFixed(2)}).`;
    } else if (tasks > 0) {
      classification = 'underperforming';
      recommendation = 'improve';
      findings = `Executed ${tasks} task(s) at $${cost.toFixed(2)} cost, but $0.00 confirmed revenue recorded so far. Prioritize payment-closing offers with Child I.`;
    } else if (String(ch.status) === 'pending_approval') {
      classification = 'underperforming';
      recommendation = 'keep';
      findings = 'Pending initial owner approval; zero tasks executed yet.';
    } else {
      classification = 'underperforming';
      recommendation = cUid.startsWith('aiw_child_') && cUid.length === 11 ? 'improve' : 'pause';
      findings = `Zero completed tasks and $0.00 verified revenue. Assign a concrete First Payment or matching task or pause to conserve focus.`;
    }

    aiWorldDb
      .prepare(
        `INSERT INTO aiw_audits (audit_uid, child_uid, classification, findings, recommendation, applied, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
      )
      .run(uid('aiwaud'), cUid, classification, findings, recommendation, now);

    results.push({ child_uid: cUid, name: String(ch.name), classification, recommendation, findings });
  }

  recordActivity('aiw_child_g', actor, 'workforce_audit', `Audited ${results.length} descendant children across productivity, duplicate risk, and net USD contribution.`);
  return results;
}

export function registerFinditAiWorldRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
): void {
  initAiWorldSchema();
  seedAiWorldBaseline();

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Overview endpoint (Non-PII telemetry across Wealth Command Center, Family Tree, Cycle & Ledger)
  app.get('/api/ai-world/overview', (_req, res) => {
    try {
      const children = aiWorldDb.prepare('SELECT * FROM aiw_children ORDER BY generation ASC, created_at ASC').all() as Array<Record<string, unknown>>;
      const opportunities = aiWorldDb
        .prepare('SELECT * FROM aiw_opportunities ORDER BY zero_capital_flag DESC, stage_index DESC, updated_at DESC LIMIT 60')
        .all() as Array<Record<string, unknown>>;
      const approvals = aiWorldDb.prepare('SELECT * FROM aiw_approvals ORDER BY created_at DESC LIMIT 60').all() as Array<Record<string, unknown>>;
      const tasks = aiWorldDb.prepare('SELECT * FROM aiw_tasks ORDER BY created_at DESC LIMIT 60').all() as Array<Record<string, unknown>>;
      const ledger = aiWorldDb.prepare('SELECT * FROM aiw_ledger ORDER BY recorded_at DESC LIMIT 80').all() as Array<Record<string, unknown>>;
      const audits = aiWorldDb.prepare('SELECT * FROM aiw_audits ORDER BY created_at DESC LIMIT 40').all() as Array<Record<string, unknown>>;
      const conversations = aiWorldDb.prepare('SELECT * FROM aiw_conversations ORDER BY created_at DESC LIMIT 50').all() as Array<
        Record<string, unknown>
      >;
      const history = aiWorldDb.prepare('SELECT * FROM aiw_activity_history ORDER BY created_at DESC LIMIT 80').all() as Array<
        Record<string, unknown>
      >;
      const scheduler = aiWorldDb.prepare("SELECT * FROM aiw_scheduler_state WHERE worker_key = 'ai_world_loop'").get() as
        | Record<string, unknown>
        | undefined;

      const confirmedGrossUsd = ledger
        .filter((e) => e.entry_kind === 'confirmed_revenue')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const pendingPaymentsUsd = ledger
        .filter((e) => e.entry_kind === 'pending_payment')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const confirmedOperatingCostsUsd = ledger
        .filter((e) => e.entry_kind === 'operating_cost')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const aiOperatingExpenditureUsd = ledger
        .filter((e) => e.entry_kind === 'ai_expenditure')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const totalCostsUsd = confirmedOperatingCostsUsd + aiOperatingExpenditureUsd;
      const netProfitUsd = confirmedGrossUsd - totalCostsUsd;

      const realSignals = readRealParentSignals();
      const activeChildren = children.filter((c) => c.status === 'active');
      const completedTasks = tasks.filter((t) => t.status === 'completed').length;
      const confirmedOppsCount = opportunities.filter((o) => Number(o.stage_index) >= 7 || num(o.confirmed_earning_usd) > 0).length;
      const conversionRatePct = opportunities.length > 0 ? Number(((confirmedOppsCount / opportunities.length) * 100).toFixed(1)) : 0;

      const firstPaymentStage =
        confirmedGrossUsd > 0
          ? 100
          : pendingPaymentsUsd > 0
            ? 75
            : approvals.some((a) => a.status === 'approved' && a.approval_type === 'commercial_offer')
              ? 55
              : opportunities.length > 0
                ? 30
                : 10;

      res.json({
        ok: true,
        platformName: 'FINDIT AI WORLD',
        subtitle: 'Fourth Smart Child — Wealth Creation & Intelligent Parenthood',
        missions: [
          'Wealth Creation: Generate measurable, legitimate economic value for FINDIT.',
          'Intelligent Parenthood: Design, create, coordinate, and improve specialized AI children.',
        ],
        wealthCycleStages: WEALTH_CYCLE_STAGES,
        opportunityCategories: OPPORTUNITY_CATEGORIES,
        revenueModelTypes: REVENUE_MODEL_TYPES,
        workforcePaused: isAiWorldPaused(),
        globalStopActive: isEcosystemAutomationsStopped(),
        zeroBudgetMode: Number(scheduler?.zero_budget_mode ?? 1) === 1,
        kpis: {
          confirmed_gross_revenue_usd: Number(confirmedGrossUsd.toFixed(2)),
          confirmed_operating_costs_usd: Number(confirmedOperatingCostsUsd.toFixed(2)),
          ai_operating_expenditure_usd: Number(aiOperatingExpenditureUsd.toFixed(2)),
          net_profit_usd: Number(netProfitUsd.toFixed(2)),
          pending_payments_usd: Number(pendingPaymentsUsd.toFixed(2)),
          qualified_buyer_inquiries: realSignals.openBuyerAlerts + realSignals.openRfqs,
          active_commercial_opportunities: opportunities.length,
          active_ai_children: activeChildren.length,
          total_children_descendants: children.length,
          completed_tasks: completedTasks,
          conversion_rate_pct: conversionRatePct,
          first_payment_progress_pct: firstPaymentStage,
          pending_approvals: approvals.filter((a) => a.status === 'pending').length,
        },
        realMarketplaceBaseline: {
          approved_products: realSignals.approvedProducts,
          verified_sellers: realSignals.verifiedSellers,
          open_buyer_alerts: realSignals.openBuyerAlerts,
          open_wholesale_rfqs: realSignals.openRfqs,
          paid_orders_count: realSignals.paidOrders,
          paid_gmv_etb: realSignals.paidGmvEtb,
          findit_2070_opportunities: realSignals.oppCount2070,
        },
        children,
        opportunities,
        approvals,
        tasks,
        ledger,
        audits,
        conversations: [...conversations].reverse(),
        history,
        scheduler: scheduler || null,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load AI WORLD.' });
    }
  });

  // 1. Wealth Intelligence Discovery Scan (Child A + Child I)
  app.post('/api/ai-world/admin/discover', ...adminOnly, (req, res) => {
    if (isAiWorldPaused()) {
      return res.status(423).json({ ok: false, error: 'AI WORLD workforce is currently paused. Resume workforce before scanning.' });
    }
    const zeroOnly = Boolean(req.body?.zero_capital_only);
    const result = runWealthDiscoveryScan({
      actor: String((req as unknown as { user?: { email?: string } }).user?.email || 'Admin'),
      zeroCapitalOnly: zeroOnly,
    });
    res.json({ ok: true, ...result });
  });

  // 2. Create Custom Opportunity with 9 mandatory analysis fields
  app.post('/api/ai-world/admin/opportunities', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const whoNeeds = cap(b.who_needs_it, 260);
    const whoPays = cap(b.who_will_pay, 260);
    const whyPay = cap(b.why_they_pay, 280);
    const fastestPath = cap(b.fastest_payment_path, 280);
    const evidence = cap(b.evidence_facts, 400);
    const nextAction = cap(b.next_action, 240);
    if (!title || !whoNeeds || !whoPays || !evidence || !nextAction) {
      return res.status(400).json({ ok: false, error: 'Title, customer, payer, verified evidence facts, and next action are required.' });
    }

    const oppUid = uid('aiwopp');
    const now = new Date().toISOString();
    aiWorldDb
      .prepare(
        `INSERT INTO aiw_opportunities (
          opp_uid, category, title, stage_index, stage_label, assigned_child_uid,
          who_needs_it, who_will_pay, why_they_pay, revenue_model_type,
          estimated_earning_usd, confirmed_earning_usd, required_resources, estimated_success_pct,
          fastest_payment_path, evidence_facts, estimate_notes, next_action, zero_capital_flag,
          owner_approval_status, created_at, updated_at
        ) VALUES (?, ?, ?, 1, 'Verify the opportunity', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 'not_requested', ?, ?)`,
      )
      .run(
        oppUid,
        cap(b.category, 40) || 'unmet_demand',
        title,
        cap(b.assigned_child_uid, 60) || 'aiw_child_a',
        whoNeeds,
        whoPays,
        whyPay || 'Solves real unmet market demand faster or more reliably.',
        cap(b.revenue_model_type, 40) || 'commission',
        Math.max(0, num(b.estimated_earning_usd, 0)),
        cap(b.required_resources, 180) || '$0 upfront · Existing FINDIT infrastructure',
        Math.max(5, Math.min(95, Math.round(num(b.estimated_success_pct, 55)))),
        fastestPath || 'Prepare commercial offer and route for owner approval.',
        evidence,
        cap(b.estimate_notes, 240) || 'Projected estimate only — $0.00 confirmed until customer payment clears.',
        nextAction,
        b.zero_capital_flag === false ? 0 : 1,
        now,
        now,
      );

    recordActivity('ai_world_root', 'AI WORLD Wealth Engine', 'opportunity_created', `Logged opportunity "${title}" (est. $${num(b.estimated_earning_usd, 0)} USD).`, { opp_uid: oppUid });
    res.status(201).json({ ok: true, opp_uid: oppUid });
  });

  // 3. Advance Opportunity through the 9-Stage Wealth Creation Cycle
  app.post('/api/ai-world/admin/opportunities/:oppUid/advance', ...adminOnly, (req, res) => {
    const oppUid = cap(req.params.oppUid, 60);
    const opp = aiWorldDb.prepare('SELECT * FROM aiw_opportunities WHERE opp_uid = ?').get(oppUid) as Record<string, unknown> | undefined;
    if (!opp) return res.status(404).json({ ok: false, error: 'Opportunity not found.' });

    const curIdx = Number(opp.stage_index || 0);
    if (curIdx >= 8) {
      return res.json({ ok: true, opp_uid: oppUid, stage_index: 8, stage_label: WEALTH_CYCLE_STAGES[8], note: 'Cycle complete; clone or start next experiment.' });
    }

    const nextIdx = curIdx + 1;
    const nextLabel = WEALTH_CYCLE_STAGES[nextIdx];
    const now = new Date().toISOString();

    // Stage 5 -> 6 requires creating an Owner Approval record
    if (nextIdx === 5 && String(opp.owner_approval_status) !== 'approved') {
      const existingApr = aiWorldDb
        .prepare("SELECT approval_uid FROM aiw_approvals WHERE target_uid = ? AND status = 'pending' LIMIT 1")
        .get(oppUid) as { approval_uid: string } | undefined;
      const aprUid = existingApr?.approval_uid || uid('aiwapr');
      if (!existingApr) {
        aiWorldDb
          .prepare(
            `INSERT INTO aiw_approvals (
              approval_uid, approval_type, target_uid, title, rationale, resource_estimate, expected_impact,
              requested_by_child_uid, status, created_at
            ) VALUES (?, 'commercial_offer', ?, ?, ?, ?, ?, ?, 'pending', ?)`,
          )
          .run(
            aprUid,
            oppUid,
            `Approve Commercial Offer: ${String(opp.title).slice(0, 110)}`,
            `Payer: ${String(opp.who_will_pay)}. Fastest path: ${String(opp.fastest_payment_path)}`,
            String(opp.required_resources),
            `Est. $${num(opp.estimated_earning_usd).toFixed(2)} USD (${String(opp.revenue_model_type)}) — requires payment verification`,
            String(opp.assigned_child_uid || 'aiw_child_c'),
            now,
          );
      }
      aiWorldDb
        .prepare("UPDATE aiw_opportunities SET stage_index = 5, stage_label = ?, owner_approval_status = 'pending', updated_at = ? WHERE opp_uid = ?")
        .run(WEALTH_CYCLE_STAGES[5], now, oppUid);
      recordActivity('aiw_child_c', 'Child C — Revenue Conversion', 'approval_requested', `Moved "${String(opp.title)}" to Stage 6 (Obtain owner approval).`, { opp_uid: oppUid, approval_uid: aprUid });
      return res.json({ ok: true, opp_uid: oppUid, stage_index: 5, stage_label: WEALTH_CYCLE_STAGES[5], approval_uid: aprUid });
    }

    // Cannot enter Stage 7 (Execute permitted actions) without owner approval!
    if (nextIdx === 6 && String(opp.owner_approval_status) !== 'approved') {
      return res.status(409).json({ ok: false, error: 'Owner approval is mandatory in Stage 6 before executing permitted actions.' });
    }

    // Entering Stage 8 (Verify customer payment) requires a verified payment_proof_ref!
    if (nextIdx === 7) {
      const proof = cap(req.body?.payment_proof_ref, 140);
      const amount = num(req.body?.confirmed_amount_usd, 0);
      if (!proof || amount <= 0) {
        return res.status(400).json({ ok: false, error: 'Entering Stage 8 (Verify customer payment) requires positive confirmed_amount_usd and payment_proof_ref.' });
      }
      const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
      const childUid = String(opp.assigned_child_uid || 'aiw_child_c');
      const tx = aiWorldDb.transaction(() => {
        aiWorldDb
          .prepare(
            `INSERT INTO aiw_ledger (entry_uid, entry_kind, opp_uid, child_uid, amount_usd, description, payment_proof_ref, verified_by, recorded_at)
             VALUES (?, 'confirmed_revenue', ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(uid('aiwled'), oppUid, childUid, Number(amount.toFixed(2)), `Verified payment for ${String(opp.title).slice(0, 120)}`, proof, actor, now);
        aiWorldDb
          .prepare('UPDATE aiw_opportunities SET stage_index = 7, stage_label = ?, confirmed_earning_usd = confirmed_earning_usd + ?, updated_at = ? WHERE opp_uid = ?')
          .run(WEALTH_CYCLE_STAGES[7], Number(amount.toFixed(2)), now, oppUid);
        aiWorldDb
          .prepare('UPDATE aiw_children SET revenue_contribution_usd = revenue_contribution_usd + ?, updated_at = ? WHERE child_uid = ?')
          .run(Number(amount.toFixed(2)), now, childUid);
      });
      tx();
      recordActivity(childUid, actor, 'payment_verified', `Verified $${amount.toFixed(2)} USD customer payment (Ref: ${proof}) for "${String(opp.title)}".`);
      return res.json({ ok: true, opp_uid: oppUid, stage_index: 7, stage_label: WEALTH_CYCLE_STAGES[7], confirmed_amount_usd: amount });
    }

    const assignedChild = cap(req.body?.assigned_child_uid, 60) || String(opp.assigned_child_uid || 'aiw_child_a');
    aiWorldDb
      .prepare('UPDATE aiw_opportunities SET stage_index = ?, stage_label = ?, assigned_child_uid = ?, updated_at = ? WHERE opp_uid = ?')
      .run(nextIdx, nextLabel, assignedChild, now, oppUid);
    recordActivity(assignedChild, 'Wealth Creation Cycle', 'stage_advanced', `Advanced "${String(opp.title)}" -> Stage ${nextIdx + 1}: ${nextLabel}.`);
    res.json({ ok: true, opp_uid: oppUid, stage_index: nextIdx, stage_label: nextLabel });
  });

  // 4. Smart Child Creation Engine (Child J — Propose New Specialized Child or Descendant)
  app.post('/api/ai-world/admin/children/propose', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const name = cap(b.name, 120);
    const mission = cap(b.mission, 360);
    if (!name || !mission) {
      return res.status(400).json({ ok: false, error: 'Child name and specific mission are required.' });
    }
    const out = proposeSpecializedChild({
      parent_uid: cap(b.parent_uid, 60) || 'ai_world_root',
      name,
      icon_name: cap(b.icon_name, 40) || 'Sparkles',
      mission,
      capabilities: String(b.capabilities || '').split(',').map((s) => s.trim()).filter(Boolean),
      required_tools: String(b.required_tools || '').split(',').map((s) => s.trim()).filter(Boolean),
      permissions_scope: cap(b.permissions_scope, 240),
      resource_limit_note: cap(b.resource_limit_note, 180),
      kpis: String(b.kpis || '').split(',').map((s) => s.trim()).filter(Boolean),
      requested_by_child_uid: cap(b.requested_by_child_uid, 60) || 'aiw_child_j',
      actor: String((req as unknown as { user?: { email?: string } }).user?.email || 'Child J — Child Architect'),
    });
    if (!out.ok) {
      return res.status(out.reuseCandidate ? 409 : 400).json(out);
    }
    res.status(201).json(out);
  });

  // Pause / Resume / Retire Child (NEVER deletes activity history!)
  app.patch('/api/ai-world/admin/children/:childUid/status', ...adminOnly, (req, res) => {
    const childUid = cap(req.params.childUid, 60);
    const nextStatus = ['active', 'paused', 'retired'].includes(String(req.body?.status)) ? String(req.body.status) : '';
    if (!nextStatus) return res.status(400).json({ ok: false, error: 'Status must be active, paused, or retired.' });
    const row = aiWorldDb.prepare('SELECT name, status FROM aiw_children WHERE child_uid = ?').get(childUid) as
      | { name: string; status: string }
      | undefined;
    if (!row) return res.status(404).json({ ok: false, error: 'Child not found.' });
    if (row.status === 'pending_approval' && nextStatus === 'active') {
      return res.status(409).json({ ok: false, error: 'Pending children must be activated through the Owner Approval Queue.' });
    }
    aiWorldDb.prepare('UPDATE aiw_children SET status = ?, updated_at = ? WHERE child_uid = ?').run(nextStatus, new Date().toISOString(), childUid);
    recordActivity(childUid, 'Owner Control', `child_${nextStatus}`, `Changed status of "${row.name}" -> ${nextStatus} (full history preserved).`);
    res.json({ ok: true, child_uid: childUid, status: nextStatus });
  });

  // 5. Owner Approval Decisions
  app.post('/api/ai-world/admin/approvals/:approvalUid/decide', ...adminOnly, (req, res) => {
    const approvalUid = cap(req.params.approvalUid, 60);
    const decision = req.body?.decision === 'approved' ? 'approved' : req.body?.decision === 'rejected' ? 'rejected' : '';
    const note = cap(req.body?.decision_note, 300);
    if (!decision) return res.status(400).json({ ok: false, error: 'Decision must be approved or rejected.' });

    const apr = aiWorldDb.prepare('SELECT * FROM aiw_approvals WHERE approval_uid = ?').get(approvalUid) as Record<string, unknown> | undefined;
    if (!apr) return res.status(404).json({ ok: false, error: 'Approval request not found.' });
    if (apr.status !== 'pending') return res.status(409).json({ ok: false, error: 'Approval request already decided.' });

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();

    const tx = aiWorldDb.transaction(() => {
      aiWorldDb
        .prepare('UPDATE aiw_approvals SET status = ?, decided_by = ?, decision_note = ?, decided_at = ? WHERE approval_uid = ?')
        .run(decision, actor, note, now, approvalUid);

      if (apr.approval_type === 'child_creation' && String(apr.target_uid)) {
        aiWorldDb
          .prepare('UPDATE aiw_children SET status = ?, approved_by = ?, updated_at = ? WHERE child_uid = ?')
          .run(decision === 'approved' ? 'active' : 'retired', actor, now, String(apr.target_uid));
      } else if (apr.approval_type === 'commercial_offer' && String(apr.target_uid)) {
        if (decision === 'approved') {
          aiWorldDb
            .prepare("UPDATE aiw_opportunities SET owner_approval_status = 'approved', stage_index = 6, stage_label = ?, updated_at = ? WHERE opp_uid = ?")
            .run(WEALTH_CYCLE_STAGES[6], now, String(apr.target_uid));
        } else {
          aiWorldDb
            .prepare("UPDATE aiw_opportunities SET owner_approval_status = 'rejected', updated_at = ? WHERE opp_uid = ?")
            .run(now, String(apr.target_uid));
        }
      }
    });
    tx();

    recordActivity('owner', actor, `approval_${decision}`, `${decision.toUpperCase()} "${String(apr.title)}"${note ? ` (${note})` : ''}.`);
    res.json({ ok: true, approval_uid: approvalUid, status: decision });
  });

  // 6. Task Queue & Real Execution
  app.post('/api/ai-world/admin/tasks', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const childUid = cap(b.child_uid, 60);
    const title = cap(b.title, 180);
    const instructions = cap(b.instructions, 500);
    const budget = Math.max(0, num(b.budget_usd, 0));
    if (!childUid || !title || !instructions) {
      return res.status(400).json({ ok: false, error: 'Child, task title, and instructions are required.' });
    }
    const ch = aiWorldDb.prepare('SELECT name, status FROM aiw_children WHERE child_uid = ?').get(childUid) as
      | { name: string; status: string }
      | undefined;
    if (!ch || ch.status !== 'active') {
      return res.status(400).json({ ok: false, error: 'Tasks can only be assigned to an active approved child.' });
    }
    if (budget > 0 && b.budget_approved !== true) {
      return res.status(402).json({ ok: false, error: 'Zero-budget mode blocks tasks with > $0 spend unless explicitly owner-approved.' });
    }
    const taskUid = uid('aiwtsk');
    aiWorldDb
      .prepare(
        `INSERT INTO aiw_tasks (task_uid, child_uid, opp_uid, title, instructions, budget_usd, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
      )
      .run(taskUid, childUid, cap(b.opp_uid, 60), title, instructions, budget, new Date().toISOString());
    recordActivity(childUid, ch.name, 'task_queued', `Queued task "${title}".`, { task_uid: taskUid });
    res.status(201).json({ ok: true, task_uid: taskUid });
  });

  app.post('/api/ai-world/admin/tasks/:taskUid/execute', ...adminOnly, async (req, res) => {
    if (isAiWorldPaused()) {
      return res.status(423).json({ ok: false, error: 'AI WORLD workforce is paused. Resume activity before executing tasks.' });
    }
    const taskUid = cap(req.params.taskUid, 60);
    const task = aiWorldDb.prepare('SELECT * FROM aiw_tasks WHERE task_uid = ?').get(taskUid) as Record<string, unknown> | undefined;
    if (!task) return res.status(404).json({ ok: false, error: 'Task not found.' });
    if (task.status === 'completed') return res.status(409).json({ ok: false, error: 'Task already completed.' });

    const child = aiWorldDb.prepare('SELECT * FROM aiw_children WHERE child_uid = ?').get(String(task.child_uid)) as
      | Record<string, unknown>
      | undefined;
    if (!child || child.status !== 'active') {
      return res.status(409).json({ ok: false, error: 'Assigned child is paused or not active.' });
    }

    const signals = readRealParentSignals();
    let resultSummary = `Executed "${String(task.title)}" using live FINDIT catalog signals (${signals.approvedProducts} approved products, ${signals.openBuyerAlerts} buyer alerts, ${signals.openRfqs} open RFQs). Deliverable ready for owner review; external sending & spending remain gated.`;
    let factNote = `Verified live DB counts at execution: ${signals.approvedProducts} approved SKUs, ${signals.verifiedSellers} verified sellers, ${signals.paidOrders} settled orders.`;

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const quota = canUseFreeAiQuota();
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && quota.allowed) {
      try {
        const ai = createGeminiClient(apiKey);
        const startMs = Date.now();
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-helium',
            input: `You are "${String(child.name)}" inside FINDIT AI WORLD.
Mission: ${String(child.mission)}
Execute this task concisely with ZERO fabricated numbers or fake customer claims:
Title: ${String(task.title)}
Instructions: ${String(task.instructions)}
Real FINDIT Metrics: ${signals.approvedProducts} approved listings, ${signals.verifiedSellers} verified sellers, ${signals.openBuyerAlerts} buyer alerts, ${signals.openRfqs} open wholesale RFQs, ${signals.paidOrders} settled orders.`,
            system_instruction: 'Return practical commercial execution output and strict verified-fact boundary.',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  result_summary: { type: 'string' },
                  verified_fact_note: { type: 'string' },
                },
                required: ['result_summary', 'verified_fact_note'],
              },
            },
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Task execution timeout')), 12000)),
        ]);
        const parsed = extractJsonObject<{ result_summary?: string; verified_fact_note?: string }>(interaction.output_text || '');
        if (parsed?.result_summary) resultSummary = cap(parsed.result_summary, 600);
        if (parsed?.verified_fact_note) factNote = cap(parsed.verified_fact_note, 300);
        incrementFreeAiQuota();
        logAiUsage({
          providerId: 'gemini',
          taskType: 'ai_world_task_execution',
          modelName: 'gemini-helium',
          latencyMs: Date.now() - startMs,
          tokensUsed: 380,
          costUsd: 0,
          status: 'success',
        });
      } catch {
        // deterministic grounded fallback already prepared
      }
    }

    const now = new Date().toISOString();
    const tx = aiWorldDb.transaction(() => {
      aiWorldDb
        .prepare("UPDATE aiw_tasks SET status = 'completed', result_summary = ?, verified_fact_note = ?, completed_at = ? WHERE task_uid = ?")
        .run(resultSummary, factNote, now, taskUid);
      aiWorldDb
        .prepare('UPDATE aiw_children SET tasks_completed = tasks_completed + 1, updated_at = ? WHERE child_uid = ?')
        .run(now, String(task.child_uid));
    });
    tx();

    recordActivity(String(task.child_uid), String(child.name), 'task_completed', resultSummary.slice(0, 260), { task_uid: taskUid });
    res.json({ ok: true, task_uid: taskUid, status: 'completed', result_summary: resultSummary, verified_fact_note: factNote });
  });

  // 7. Strict Financial Truth Ledger (Confirmed Revenue vs Pending vs Costs)
  app.post('/api/ai-world/admin/ledger', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const kind = ['confirmed_revenue', 'pending_payment', 'operating_cost', 'ai_expenditure'].includes(String(b.entry_kind))
      ? String(b.entry_kind)
      : '';
    const amount = num(b.amount_usd, 0);
    const desc = cap(b.description, 240);
    const proof = cap(b.payment_proof_ref, 140);
    const childUid = cap(b.child_uid, 60);
    const oppUid = cap(b.opp_uid, 60);

    if (!kind || amount <= 0 || !desc) {
      return res.status(400).json({ ok: false, error: 'Valid entry_kind, positive USD amount, and description are required.' });
    }
    if (kind === 'confirmed_revenue' && !proof) {
      return res.status(400).json({
        ok: false,
        error: 'Confirmed revenue cannot be invented — a real payment receipt or transaction proof reference is mandatory.',
      });
    }

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();
    const entryUid = uid('aiwled');

    const tx = aiWorldDb.transaction(() => {
      aiWorldDb
        .prepare(
          `INSERT INTO aiw_ledger (entry_uid, entry_kind, opp_uid, child_uid, amount_usd, description, payment_proof_ref, verified_by, recorded_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(entryUid, kind, oppUid, childUid, Number(amount.toFixed(2)), desc, proof, actor, now);

      if (kind === 'confirmed_revenue' && childUid) {
        aiWorldDb
          .prepare('UPDATE aiw_children SET revenue_contribution_usd = revenue_contribution_usd + ?, updated_at = ? WHERE child_uid = ?')
          .run(Number(amount.toFixed(2)), now, childUid);
      } else if ((kind === 'operating_cost' || kind === 'ai_expenditure') && childUid) {
        aiWorldDb
          .prepare('UPDATE aiw_children SET operating_cost_usd = operating_cost_usd + ?, updated_at = ? WHERE child_uid = ?')
          .run(Number(amount.toFixed(2)), now, childUid);
      }
      if (kind === 'confirmed_revenue' && oppUid) {
        aiWorldDb
          .prepare('UPDATE aiw_opportunities SET confirmed_earning_usd = confirmed_earning_usd + ?, stage_index = 7, stage_label = ?, updated_at = ? WHERE opp_uid = ?')
          .run(Number(amount.toFixed(2)), WEALTH_CYCLE_STAGES[7], now, oppUid);
      }
    });
    tx();

    recordActivity(childUid || 'ai_world_root', actor, `ledger_${kind}`, `[${kind}] $${amount.toFixed(2)} USD — ${desc}${proof ? ` (Ref: ${proof})` : ''}`);
    res.status(201).json({ ok: true, entry_uid: entryUid });
  });

  // 8. Child G Workforce Performance Audit
  app.post('/api/ai-world/admin/audit-workforce', ...adminOnly, (req, res) => {
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Child G — Performance Auditor');
    const auditResults = runPerformanceAudit(actor);
    res.json({ ok: true, audited: auditResults.length, results: auditResults });
  });

  // 9. Pause / Resume Workforce Activity
  app.post('/api/ai-world/admin/workforce/toggle-pause', ...adminOnly, (req, res) => {
    const paused = Boolean(req.body?.paused);
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    aiWorldDb
      .prepare("UPDATE aiw_scheduler_state SET paused_by_owner = ?, last_summary = ? WHERE worker_key = 'ai_world_loop'")
      .run(paused ? 1 : 0, paused ? `Paused by ${actor}` : `Resumed by ${actor}`);
    recordActivity('ai_world_root', actor, paused ? 'workforce_paused' : 'workforce_resumed', `AI WORLD workforce ${paused ? 'PAUSED' : 'RESUMED'} by ${actor}.`);
    res.json({ ok: true, workforcePaused: paused });
  });

  // 10. AI WORLD Natural-Language Conversation Command Engine
  app.post('/api/ai-world/admin/command', ...adminOnly, async (req, res) => {
    const prompt = cap(req.body?.message, 600);
    if (!prompt) return res.status(400).json({ ok: false, error: 'Please enter an AI WORLD command or question.' });

    const lower = prompt.toLowerCase();
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();

    aiWorldDb
      .prepare('INSERT INTO aiw_conversations (msg_uid, sender, command_intent, message_text, structured_result_json, linked_uids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('aiwmsg'), 'owner', 'owner_command', prompt, '{}', '[]', now);

    let intent = 'general_wealth_directive';
    let reply = '';
    const linkedUids: string[] = [];
    let structured: Record<string, unknown> = {};

    if (lower.includes('pause') && (lower.includes('workforce') || lower.includes('activity') || lower.includes('all'))) {
      intent = 'pause_workforce';
      aiWorldDb
        .prepare("UPDATE aiw_scheduler_state SET paused_by_owner = 1, last_summary = ? WHERE worker_key = 'ai_world_loop'")
        .run(`Paused via conversation command by ${actor}`);
      recordActivity('ai_world_root', actor, 'workforce_paused', 'Paused all AI WORLD workforce activity via owner command.');
      reply = 'All AI WORLD workforce loops and child executions are now PAUSED. Permanent records and pending approvals remain intact.';
      structured = { workforcePaused: true };
    } else if (lower.includes('resume') && (lower.includes('workforce') || lower.includes('activity'))) {
      intent = 'resume_workforce';
      aiWorldDb
        .prepare("UPDATE aiw_scheduler_state SET paused_by_owner = 0, last_summary = ? WHERE worker_key = 'ai_world_loop'")
        .run(`Resumed via conversation command by ${actor}`);
      recordActivity('ai_world_root', actor, 'workforce_resumed', 'Resumed AI WORLD workforce activity via owner command.');
      reply = 'AI WORLD workforce activity has resumed cleanly under $0 zero-budget guardrails.';
      structured = { workforcePaused: false };
    } else if (lower.includes('confirmed revenue') || lower.includes('not predictions') || lower.includes('earned')) {
      intent = 'confirmed_revenue_report';
      const ledger = aiWorldDb.prepare('SELECT entry_kind, amount_usd FROM aiw_ledger').all() as Array<{ entry_kind: string; amount_usd: number }>;
      const confirmed = ledger.filter((l) => l.entry_kind === 'confirmed_revenue').reduce((s, l) => s + num(l.amount_usd), 0);
      const pending = ledger.filter((l) => l.entry_kind === 'pending_payment').reduce((s, l) => s + num(l.amount_usd), 0);
      const costs = ledger.filter((l) => l.entry_kind === 'operating_cost' || l.entry_kind === 'ai_expenditure').reduce((s, l) => s + num(l.amount_usd), 0);
      reply = `Confirmed Gross Revenue (with verified payment proof): $${confirmed.toFixed(2)} USD. Confirmed Operating & AI Costs: $${costs.toFixed(2)} USD. Net Profit: $${(confirmed - costs).toFixed(2)} USD. Separate Pending Payments (not counted as earned): $${pending.toFixed(2)} USD.`;
      structured = { confirmed_gross_usd: confirmed, costs_usd: costs, net_profit_usd: confirmed - costs, pending_usd: pending };
    } else if (lower.includes('waiting for my approval') || lower.includes('pending approval') || lower.includes('approvals')) {
      intent = 'list_pending_approvals';
      const pendingApr = aiWorldDb.prepare("SELECT approval_uid, approval_type, title, resource_estimate FROM aiw_approvals WHERE status = 'pending' ORDER BY created_at DESC").all() as Array<
        Record<string, unknown>
      >;
      reply =
        pendingApr.length === 0
          ? 'There are 0 items waiting for your approval right now. You can advance an opportunity to Stage 6 or propose a specialized child to queue one.'
          : `${pendingApr.length} item(s) awaiting your owner approval:\n${pendingApr.map((a, i) => `${i + 1}. [${String(a.approval_type)}] ${String(a.title)} (${String(a.resource_estimate)})`).join('\n')}`;
      structured = { pending_approvals: pendingApr };
    } else if (lower.includes('first paying customer') || lower.includes('prove your value') || lower.includes('zero investment') || lower.includes('zero-capital')) {
      intent = 'first_paying_customer_hunt';
      const scan = runWealthDiscoveryScan({ actor: 'Child I — First Payment Hunter', zeroCapitalOnly: true });
      const topOpp = aiWorldDb
        .prepare('SELECT * FROM aiw_opportunities WHERE zero_capital_flag = 1 ORDER BY estimated_success_pct DESC, estimated_earning_usd DESC LIMIT 1')
        .get() as Record<string, unknown> | undefined;
      if (topOpp) {
        linkedUids.push(String(topOpp.opp_uid));
        const taskUid = uid('aiwtsk');
        aiWorldDb
          .prepare("INSERT INTO aiw_tasks (task_uid, child_uid, opp_uid, title, instructions, budget_usd, status, created_at) VALUES (?, 'aiw_child_i', ?, ?, ?, 0, 'queued', ?)")
          .run(taskUid, String(topOpp.opp_uid), `First Payment Track: ${String(topOpp.title).slice(0, 120)}`, String(topOpp.next_action), now);
        linkedUids.push(taskUid);
        reply = `Child A & Child I scanned ${scan.scannedSignals.approvedProducts} live approved listings, ${scan.scannedSignals.openBuyerAlerts} buyer alerts, and ${scan.scannedSignals.openRfqs} open wholesale RFQs ($0 upfront).\nTop Zero-Capital Path (${String(topOpp.estimated_success_pct)}% est. feasibility): "${String(topOpp.title)}"\nVerified Evidence: ${String(topOpp.evidence_facts)}\nFastest Path to Payment: ${String(topOpp.fastest_payment_path)}\nQueued Task ${taskUid} for Child I — First Payment Hunter.`;
        structured = { top_opportunity: topOpp, queued_task_uid: taskUid, newly_added: scan.inserted };
      } else {
        reply = `Scanned ${scan.scannedSignals.approvedProducts} listings. No new zero-capital leads were found beyond existing queue.`;
      }
    } else if (lower.includes('create a child') || lower.includes('new child') || lower.includes('solves this')) {
      intent = 'create_specialized_child';
      const cleanProblem = prompt.replace(/^(create a child that solves( this commercial problem)?[:\-\s]*)/i, '').trim() || 'Escrow Verification & Supplier Quote Follow-Up';
      const childName = cleanProblem.length > 48 ? `Specialist: ${cleanProblem.slice(0, 44)}` : `Specialist: ${cleanProblem}`;
      const prop = proposeSpecializedChild({
        name: childName,
        mission: `Solve commercial gap: ${cleanProblem}`,
        icon_name: 'Sparkles',
        capabilities: [cleanProblem.slice(0, 80), 'Zero-Budget Execution'],
        kpis: ['Verified deals assisted', 'Confirmed USD contribution'],
        requested_by_child_uid: 'aiw_child_j',
        actor: 'Child J — Child Architect',
      });
      if (!prop.ok) {
        reply = `Child J checked existing capabilities before creating a duplicate: ${prop.error}`;
        structured = { blocked_duplicate: true, reuseCandidate: prop.reuseCandidate };
      } else {
        linkedUids.push(prop.child_uid!, prop.approval_uid!);
        reply = `Child J designed "${childName}" with $0/mo resource limit and owner-approval guardrails. Submitted proposal ${prop.approval_uid} to the Owner Approval Queue — approve it in Tab 5 to activate.`;
        structured = { proposed_child_uid: prop.child_uid, approval_uid: prop.approval_uid };
      }
    } else if (lower.includes('most economic value') || lower.includes('which child')) {
      intent = 'rank_children_value';
      const ranked = aiWorldDb
        .prepare('SELECT child_uid, code, name, revenue_contribution_usd, operating_cost_usd, tasks_completed, status FROM aiw_children ORDER BY (revenue_contribution_usd - operating_cost_usd) DESC, tasks_completed DESC')
        .all() as Array<Record<string, unknown>>;
      const top = ranked[0];
      const hasAnyRev = ranked.some((c) => num(c.revenue_contribution_usd) > 0);
      reply = hasAnyRev
        ? `Top value creator: ${String(top?.name)} with $${num(top?.revenue_contribution_usd).toFixed(2)} confirmed USD ($${(num(top?.revenue_contribution_usd) - num(top?.operating_cost_usd)).toFixed(2)} net) across ${Number(top?.tasks_completed || 0)} completed tasks.`
        : `No child has recorded confirmed customer revenue yet ($0.00 verified across all ${ranked.length} children). Most active by verified execution: ${String(top?.name)} (${Number(top?.tasks_completed || 0)} tasks completed).`;
      structured = { ranked_children: ranked.slice(0, 5) };
    } else if (lower.includes('show me your children') || lower.includes('accomplished')) {
      intent = 'children_accomplishments';
      const kids = aiWorldDb.prepare('SELECT code, name, status, tasks_completed, revenue_contribution_usd FROM aiw_children ORDER BY generation ASC, code ASC').all() as Array<
        Record<string, unknown>
      >;
      reply = kids.map((k) => `• ${String(k.name)} [${String(k.status)}]: ${Number(k.tasks_completed || 0)} task(s), $${num(k.revenue_contribution_usd).toFixed(2)} confirmed USD`).join('\n');
      structured = { children_count: kids.length };
    } else if (lower.includes('improve') || lower.includes('not producing')) {
      intent = 'audit_and_improve_children';
      const audits = runPerformanceAudit('Child G — Performance Auditor');
      const flagged = audits.filter((a) => a.classification !== 'productive');
      reply = `Child G audited ${audits.length} children: ${audits.length - flagged.length} productive, ${flagged.length} flagged for improvement/focus. Latest findings recorded in the Performance Audit log.`;
      structured = { audited: audits.length, flagged_count: flagged.length };
    } else if (lower.includes('design a new revenue model') || lower.includes('revenue model')) {
      intent = 'design_revenue_model';
      const sig = readRealParentSignals();
      const oppUid = uid('aiwopp');
      const aprUid = uid('aiwapr');
      const title = `Verified B2B Escrow & Wholesale Sourcing Retainer (${sig.openRfqs} Active RFQs)`;
      aiWorldDb.transaction(() => {
        aiWorldDb
          .prepare(
            `INSERT INTO aiw_opportunities (
              opp_uid, category, title, stage_index, stage_label, assigned_child_uid,
              who_needs_it, who_will_pay, why_they_pay, revenue_model_type,
              estimated_earning_usd, confirmed_earning_usd, required_resources, estimated_success_pct,
              fastest_payment_path, evidence_facts, estimate_notes, next_action, zero_capital_flag,
              owner_approval_status, created_at, updated_at
            ) VALUES (?, 'commission', ?, 5, 'Obtain owner approval', 'aiw_child_f', ?, ?, ?, 'service_fee', 50, 0, '$0 upfront · Child F + Child C', 65, ?, ?, 'Illustrative projection; $0 confirmed until paid.', 'Review & approve commercial offer.', 1, 'pending', ?, ?)`,
          )
          .run(
            oppUid,
            title,
            'Wholesale buyers and verified Ethiopian distributors needing protected bulk matching',
            'Confirmed wholesaler or bulk buyer upon successful order match',
            'Reduces counterparty risk and speeds bulk sourcing quotes',
            'Close 1 open RFQ via verified supplier quote and charge agreed 3% success service fee',
            `Grounded in ${sig.openRfqs} open RFQ(s) and ${sig.verifiedSellers} verified sellers in Parent DB.`,
            now,
            now,
          );
        aiWorldDb
          .prepare(
            `INSERT INTO aiw_approvals (approval_uid, approval_type, target_uid, title, rationale, resource_estimate, expected_impact, requested_by_child_uid, status, created_at)
             VALUES (?, 'commercial_offer', ?, ?, ?, '$0 upfront', 'Est. $50 USD per closed bulk match', 'aiw_child_f', 'pending', ?)`,
          )
          .run(aprUid, oppUid, `Approve Revenue Model: ${title}`, 'Designed by Child F using existing FINDIT escrow & RFQ infrastructure.', now);
      })();
      linkedUids.push(oppUid, aprUid);
      reply = `Child F designed "${title}" using existing FINDIT infrastructure ($0 upfront) and submitted approval ${aprUid} to the Owner Approval Queue.`;
      structured = { opp_uid: oppUid, approval_uid: aprUid };
    } else {
      // Freeform command: combine real live telemetry + Gemini helium synthesis if quota allows
      const sig = readRealParentSignals();
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      const quota = canUseFreeAiQuota();
      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && quota.allowed) {
        try {
          const ai = createGeminiClient(apiKey);
          const interaction = await Promise.race([
            ai.interactions.create({
              model: 'gemini-helium',
              input: `Owner asks FINDIT AI WORLD: "${prompt}".
Respond strictly based on real state: ${sig.approvedProducts} approved listings, ${sig.verifiedSellers} verified sellers, ${sig.openBuyerAlerts} buyer alerts, ${sig.openRfqs} open RFQs, ${sig.paidOrders} settled orders. Never fabricate revenue or fake clients.`,
              system_instruction: 'You are FINDIT AI WORLD (Wealth Creation & Intelligent Parenthood). Be concrete, concise, and factual.',
              store: false,
            }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000)),
          ]);
          reply = cap(interaction.output_text, 900) || `Evaluated against live FINDIT metrics (${sig.approvedProducts} products, ${sig.openBuyerAlerts} buyer alerts).`;
          incrementFreeAiQuota();
        } catch {
          reply = `AI WORLD evaluated "${prompt}" against live FINDIT telemetry (${sig.approvedProducts} approved products, ${sig.openBuyerAlerts} buyer alerts, ${sig.openRfqs} open RFQs). Use quick commands or Wealth Discovery to turn this into an owner-approved action.`;
        }
      } else {
        reply = `AI WORLD logged your directive against live FINDIT telemetry (${sig.approvedProducts} approved products, ${sig.openBuyerAlerts} buyer alerts, ${sig.openRfqs} open RFQs). Trigger Wealth Discovery or Propose a Child to act on it with $0 budget.`;
      }
      structured = { realSignals: { approvedProducts: sig.approvedProducts, openBuyerAlerts: sig.openBuyerAlerts, openRfqs: sig.openRfqs } };
    }

    aiWorldDb
      .prepare('INSERT INTO aiw_conversations (msg_uid, sender, command_intent, message_text, structured_result_json, linked_uids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid('aiwmsg'), 'ai_world', intent, reply, JSON.stringify(structured), JSON.stringify(linkedUids), new Date().toISOString());

    res.json({ ok: true, intent, reply, linked_uids: linkedUids, structured });
  });
}

let aiWorldTimer: ReturnType<typeof setInterval> | null = null;

export function startFinditAiWorldScheduler(): void {
  if (aiWorldTimer) return;
  const tick = () => {
    try {
      if (isAiWorldPaused()) {
        aiWorldDb
          .prepare("UPDATE aiw_scheduler_state SET last_summary = 'Paused by owner or global STOP ALL AUTOMATIONS.' WHERE worker_key = 'ai_world_loop'")
          .run();
        return;
      }
      const scan = runWealthDiscoveryScan({ actor: 'AI WORLD Real Scheduler', zeroCapitalOnly: true });
      const now = new Date().toISOString();
      const next = new Date(Date.now() + 20 * 60_000).toISOString();
      aiWorldDb
        .prepare(
          `UPDATE aiw_scheduler_state
           SET last_run_at = ?, next_run_at = ?, run_count = run_count + 1, last_summary = ?
           WHERE worker_key = 'ai_world_loop'`,
        )
        .run(
          now,
          next,
          `Zero-budget scan complete (${scan.scannedSignals.approvedProducts} products checked, ${scan.inserted} new opportunities added).`,
        );
    } catch (err) {
      console.error('[FINDIT AI WORLD SCHEDULER] Non-fatal error:', err);
    }
  };
  const boot = setTimeout(tick, 18_000);
  if (typeof boot.unref === 'function') boot.unref();
  aiWorldTimer = setInterval(tick, 20 * 60_000);
  if (typeof aiWorldTimer.unref === 'function') aiWorldTimer.unref();
}
