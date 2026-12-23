import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { isEcosystemAutomationsStopped } from './ecosystemStopSignal.ts';
import { motorExchangeDb } from './motorExchangeEngine.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated Fifth-Child Database (./data/findit_venture_foundry.db) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const VF_DB_PATH = path.resolve(DATA_DIR, 'findit_venture_foundry.db');
if (!VF_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid VENTURE FOUNDRY database path boundary');
}

export const ventureFoundryDb = openSafeDatabase(VF_DB_PATH, { busyTimeoutMs: 5000 });

const MAX_ACTIVE_BUSINESS_CHILDREN = 24;
const DAILY_FREE_AI_LIMIT = 30;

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

function safeScalar(conn: typeof ventureFoundryDb, sql: string, ...params: unknown[]): number {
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

function initVentureFoundrySchema(): void {
  ventureFoundryDb.exec(`
    CREATE TABLE IF NOT EXISTS vf_ventures (
      venture_uid TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      sector TEXT NOT NULL,
      defined_customer TEXT NOT NULL,
      commercial_offer TEXT NOT NULL,
      revenue_model TEXT NOT NULL,
      operating_workflow TEXT NOT NULL,
      required_permissions TEXT NOT NULL,
      resource_limit TEXT NOT NULL,
      success_criteria TEXT NOT NULL,
      upfront_budget_usd REAL NOT NULL DEFAULT 0,
      commission_rate_pct REAL NOT NULL DEFAULT 5,
      evidence_summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'proposed',
      approved_by TEXT NOT NULL DEFAULT '',
      approved_at TEXT NOT NULL DEFAULT '',
      launched_at TEXT NOT NULL DEFAULT '',
      confirmed_revenue_usd REAL NOT NULL DEFAULT 0,
      confirmed_cost_usd REAL NOT NULL DEFAULT 0,
      verified_customers_helped INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_seller_consents (
      consent_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      agreed_commission_pct REAL NOT NULL DEFAULT 5,
      agreed_terms_summary TEXT NOT NULL,
      consent_status TEXT NOT NULL DEFAULT 'pending_consent',
      recorded_by TEXT NOT NULL DEFAULT '',
      consented_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_experiments (
      experiment_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      title TEXT NOT NULL,
      hypothesis TEXT NOT NULL,
      test_action TEXT NOT NULL,
      success_metric TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planned',
      measured_result TEXT NOT NULL DEFAULT '',
      customer_value_score INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_inquiries (
      inquiry_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      source_ref TEXT NOT NULL DEFAULT '',
      need_summary TEXT NOT NULL,
      quantity_or_scope TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      matched_seller_consent_uid TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_workforce (
      worker_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      role_name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      permissions_guardrail TEXT NOT NULL,
      resource_limit TEXT NOT NULL DEFAULT '$0 upfront · Drafts only',
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'standby',
      last_output TEXT NOT NULL DEFAULT '',
      last_run_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_ledger (
      entry_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      seller_consent_uid TEXT NOT NULL DEFAULT '',
      entry_kind TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      description TEXT NOT NULL,
      payment_proof_ref TEXT NOT NULL DEFAULT '',
      verified_by TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_activity_log (
      log_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL DEFAULT '',
      actor_name TEXT NOT NULL,
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vf_scheduler_state (
      worker_key TEXT PRIMARY KEY,
      paused_by_owner INTEGER NOT NULL DEFAULT 0,
      zero_upfront_mode INTEGER NOT NULL DEFAULT 1,
      daily_free_ai_calls INTEGER NOT NULL DEFAULT 0,
      daily_free_ai_limit INTEGER NOT NULL DEFAULT 30,
      last_ai_reset_date TEXT NOT NULL DEFAULT '',
      last_run_at TEXT NOT NULL DEFAULT '',
      next_run_at TEXT NOT NULL DEFAULT '',
      run_count INTEGER NOT NULL DEFAULT 0,
      last_summary TEXT NOT NULL DEFAULT ''
    );
  `);
}

function logActivity(ventureUid: string, actorName: string, actionType: string, summary: string): void {
  ventureFoundryDb
    .prepare(
      `INSERT INTO vf_activity_log (log_uid, venture_uid, actor_name, action_type, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(uid('vflog'), cap(ventureUid, 60), cap(actorName, 80), cap(actionType, 60), cap(summary, 500), new Date().toISOString());
}

function isFoundryPaused(): boolean {
  if (isEcosystemAutomationsStopped()) return true;
  try {
    const row = ventureFoundryDb
      .prepare("SELECT paused_by_owner FROM vf_scheduler_state WHERE worker_key = 'vf_loop'")
      .get() as { paused_by_owner?: number } | undefined;
    return Number(row?.paused_by_owner || 0) === 1;
  } catch {
    return false;
  }
}

function canUseFreeAiQuota(): { allowed: boolean; used: number; limit: number } {
  const today = new Date().toISOString().slice(0, 10);
  const row = ventureFoundryDb
    .prepare("SELECT daily_free_ai_calls, daily_free_ai_limit, last_ai_reset_date FROM vf_scheduler_state WHERE worker_key = 'vf_loop'")
    .get() as { daily_free_ai_calls?: number; daily_free_ai_limit?: number; last_ai_reset_date?: string } | undefined;
  let used = Number(row?.daily_free_ai_calls || 0);
  const limit = Number(row?.daily_free_ai_limit || DAILY_FREE_AI_LIMIT);
  if (row?.last_ai_reset_date !== today) {
    used = 0;
    ventureFoundryDb
      .prepare("UPDATE vf_scheduler_state SET daily_free_ai_calls = 0, last_ai_reset_date = ? WHERE worker_key = 'vf_loop'")
      .run(today);
  }
  return { allowed: used < limit, used, limit };
}

function incrementFreeAiQuota(): void {
  const today = new Date().toISOString().slice(0, 10);
  ventureFoundryDb
    .prepare("UPDATE vf_scheduler_state SET daily_free_ai_calls = daily_free_ai_calls + 1, last_ai_reset_date = ? WHERE worker_key = 'vf_loop'")
    .run(today);
}

export function readLiveMotorcycleMarketTelemetry() {
  let motorCatalogCount = 0;
  let verifiedSellers = 0;
  let openRfqs = 0;
  let openBuyerAlerts = 0;
  let motorExchangeListings = 0;
  let motorExchangeInquiries = 0;
  let sampleMotorProducts: Array<{ id: number; title: string; city: string; price_etb: number; seller_name: string; stock: number }> = [];
  let realOpenRfqs: Array<{ id: number; product_id: number; quantity: number; target_price_etb: number; destination_country: string; notes: string }> = [];
  let realBuyerAlerts: Array<{ id: number; product_sku: string; category_slug: string; max_budget_etb: number | null; notes: string }> = [];

  try {
    motorCatalogCount = Number(
      (
        mainDb
          .prepare(
            "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (category_slug LIKE '%motor%' OR category_slug LIKE '%spare%' OR LOWER(title) LIKE '%motor%' OR LOWER(title) LIKE '%bajaj%' OR LOWER(title) LIKE '%spare%')",
          )
          .get() as { c?: number }
      )?.c || 0,
    );
    verifiedSellers = Number((mainDb.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller' AND seller_verified = 1").get() as { c?: number })?.c || 0);
    openRfqs = Number((mainDb.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c?: number })?.c || 0);
    openBuyerAlerts = Number((mainDb.prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE status = 'new'").get() as { c?: number })?.c || 0);
    sampleMotorProducts = mainDb
      .prepare(
        `SELECT id, title, city, price_etb, seller_name, stock
         FROM products
         WHERE approval_status = 'approved' AND stock > 0
           AND (category_slug LIKE '%motor%' OR category_slug LIKE '%spare%' OR LOWER(title) LIKE '%motor%' OR LOWER(title) LIKE '%bajaj%')
         ORDER BY views DESC, id DESC
         LIMIT 5`,
      )
      .all() as Array<{ id: number; title: string; city: string; price_etb: number; seller_name: string; stock: number }>;

    realOpenRfqs = mainDb
      .prepare("SELECT id, product_id, quantity, target_price_etb, destination_country, notes FROM wholesale_rfqs WHERE status = 'open' ORDER BY id DESC LIMIT 5")
      .all() as Array<{ id: number; product_id: number; quantity: number; target_price_etb: number; destination_country: string; notes: string }>;

    realBuyerAlerts = mainDb
      .prepare("SELECT id, product_sku, category_slug, max_budget_etb, notes FROM buyer_alerts WHERE status = 'new' ORDER BY id DESC LIMIT 5")
      .all() as Array<{ id: number; product_sku: string; category_slug: string; max_budget_etb: number | null; notes: string }>;
  } catch {
    // non-fatal
  }

  try {
    motorExchangeListings = Number((motorExchangeDb.prepare("SELECT COUNT(*) as c FROM mx_listings WHERE approval_status = 'approved'").get() as { c?: number })?.c || 0);
    motorExchangeInquiries = Number((motorExchangeDb.prepare('SELECT COUNT(*) as c FROM mx_inquiries').get() as { c?: number })?.c || 0);
  } catch {
    // non-fatal
  }

  return {
    motorCatalogCount,
    verifiedSellers,
    openRfqs,
    openBuyerAlerts,
    motorExchangeListings,
    motorExchangeInquiries,
    sampleMotorProducts,
    realOpenRfqs,
    realBuyerAlerts,
  };
}

export function syncRealMarketplaceInquiries(): { synced: number; telemetry: ReturnType<typeof readLiveMotorcycleMarketTelemetry> } {
  const telemetry = readLiveMotorcycleMarketTelemetry();
  const now = new Date().toISOString();
  let synced = 0;

  // Map real open wholesale RFQs & buyer alerts into non-PII venture inquiries (zero invented customers!)
  for (const rfq of telemetry.realOpenRfqs) {
    const ref = `rfq#${rfq.id}`;
    const exists = ventureFoundryDb.prepare('SELECT inquiry_uid FROM vf_inquiries WHERE source_ref = ? LIMIT 1').get(ref);
    if (exists) continue;
    ventureFoundryDb
      .prepare(
        `INSERT INTO vf_inquiries (
          inquiry_uid, venture_uid, source_channel, source_ref, need_summary, quantity_or_scope, status, notes, created_at, updated_at
        ) VALUES (?, 'vf_moto_sourcing', 'parent_wholesale_rfq', ?, ?, ?, 'open', ?, ?, ?)`,
      )
      .run(
        uid('vfinq'),
        ref,
        `Open wholesale RFQ #${rfq.id} (Product #${rfq.product_id}) -> ${rfq.destination_country}`,
        `${rfq.quantity} units @ target ${rfq.target_price_etb} ETB`,
        cap(rfq.notes, 240) || 'Verified live FINDIT wholesale RFQ record (buyer PII masked in overview).',
        now,
        now,
      );
    synced += 1;
  }

  for (const alert of telemetry.realBuyerAlerts) {
    const ref = `alert#${alert.id}`;
    const exists = ventureFoundryDb.prepare('SELECT inquiry_uid FROM vf_inquiries WHERE source_ref = ? LIMIT 1').get(ref);
    if (exists) continue;
    ventureFoundryDb
      .prepare(
        `INSERT INTO vf_inquiries (
          inquiry_uid, venture_uid, source_channel, source_ref, need_summary, quantity_or_scope, status, notes, created_at, updated_at
        ) VALUES (?, 'vf_moto_sourcing', 'parent_buyer_alert', ?, ?, ?, 'open', ?, ?, ?)`,
      )
      .run(
        uid('vfinq'),
        ref,
        `Buyer Alert in ${alert.category_slug || 'marketplace'}${alert.product_sku ? ` (SKU ${alert.product_sku})` : ''}`,
        alert.max_budget_etb ? `Max budget ${alert.max_budget_etb} ETB` : 'Open quote request',
        cap(alert.notes, 240) || 'Real buyer alert record from FINDIT parent database.',
        now,
        now,
      );
    synced += 1;
  }

  return { synced, telemetry };
}

function seedVentureFoundryBaseline(): void {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  ventureFoundryDb
    .prepare(
      `INSERT OR IGNORE INTO vf_scheduler_state (
        worker_key, paused_by_owner, zero_upfront_mode, daily_free_ai_calls, daily_free_ai_limit,
        last_ai_reset_date, last_run_at, next_run_at, run_count, last_summary
      ) VALUES ('vf_loop', 0, 1, 0, ?, ?, ?, ?, 0, 'VENTURE FOUNDRY initialized in $0 zero-upfront mode.')`,
    )
    .run(DAILY_FREE_AI_LIMIT, today, now, new Date(Date.now() + 25 * 60_000).toISOString());

  const tel = readLiveMotorcycleMarketTelemetry();
  const evidence = `Live DB telemetry: ${tel.motorCatalogCount} approved motor/spare-part catalog listings, ${tel.motorExchangeListings} Motor Exchange listings (${tel.motorExchangeInquiries} inquiries), ${tel.verifiedSellers} verified sellers, ${tel.openRfqs} open RFQs.`;

  // Starting venture: Zero-upfront-cost Motorcycle & Spare-Parts Sourcing Venture (starts 'proposed' awaiting Owner approval & launch)
  ventureFoundryDb
    .prepare(
      `INSERT OR IGNORE INTO vf_ventures (
        venture_uid, code, name, sector, defined_customer, commercial_offer, revenue_model,
        operating_workflow, required_permissions, resource_limit, success_criteria,
        upfront_budget_usd, commission_rate_pct, evidence_summary, status,
        confirmed_revenue_usd, confirmed_cost_usd, verified_customers_helped, created_at, updated_at
      ) VALUES (
        'vf_moto_sourcing', 'VF-01',
        'Zero-Upfront Motorcycle & Spare-Parts Sourcing Desk',
        'Motorcycles & Spare Parts (Ethiopia)',
        'Bajaj, commuter motorcycle riders, fleet workshops, and regional spare-parts retailers needing verified OEM/aftermarket parts across Addis Ababa & Arba Minch.',
        'Concierge part-matching & wholesale/retail sourcing quote desk linking verified FINDIT stocked sellers with active demand at zero inventory risk.',
        'Agreed per-order seller sourcing commission (only tracked after documented seller consent & commercial terms sign-off).',
        '1. Receive real buyer alert / Motor Exchange / RFQ inquiry -> 2. Match stocked approved listings -> 3. Confirm seller consent & commission rate -> 4. Present owner-approved quote -> 5. Verify settled payment proof -> 6. Measure sustainable net profit.',
        'Mandatory Owner Approval before launch/outreach; explicit Seller Consent & Agreed Terms required prior to any commission ledger tracking; $0 upfront spend.',
        '$0.00 upfront capital · Uses existing FINDIT catalog, Motor Exchange, and Arba Minch stock visibility.',
        'First confirmed customer value delivery + positive verified net profit USD with 100% consented seller terms.',
        0, 5, ?, 'proposed', 0, 0, 0, ?, ?
      )`,
    )
    .run(evidence, now, now);

  // Pending seller consent template tied to real stocked motorcycle sellers (pending_consent until owner/seller records signed consent!)
  const sellerDisplay = tel.sampleMotorProducts[0]?.seller_name || 'FINDIT Verified Motorcycle & Parts Merchant';
  ventureFoundryDb
    .prepare(
      `INSERT OR IGNORE INTO vf_seller_consents (
        consent_uid, venture_uid, seller_name, agreed_commission_pct, agreed_terms_summary,
        consent_status, recorded_by, created_at, updated_at
      ) VALUES (
        'vf_con_moto_default', 'vf_moto_sourcing', ?, 5,
        '5% sourcing commission payable strictly upon completed buyer payment and confirmed part delivery; zero listing fee or upfront cost.',
        'pending_consent', 'System Proposal (Awaiting Seller Consent)', ?, ?
      )`,
    )
    .run(sellerDisplay, now, now);

  // Seed venture-specific AI workforce for VF-01 (in 'standby' until owner launches venture)
  const starterWorkers = [
    {
      worker_uid: 'vfw_moto_demand',
      role_name: 'Parts Demand & Fitment Qualifier',
      specialty: 'Cross-references open Motor Exchange inquiries, buyer alerts, and wholesale RFQs against stocked motorcycle/spare-part SKUs.',
      permissions_guardrail: 'Read-only catalog & inquiry matching; never contacts buyers directly without owner approval.',
    },
    {
      worker_uid: 'vfw_moto_consent',
      role_name: 'Seller Consent & Commercial Terms Desk',
      specialty: 'Prepares clear 5% commission terms briefs and tracks written seller consent records before any deal enters fulfillment.',
      permissions_guardrail: 'Cannot imply seller consent or track commission until consented status is recorded.',
    },
    {
      worker_uid: 'vfw_moto_quote',
      role_name: 'Zero-Capital Quote & Margin Auditor',
      specialty: 'Verifies unit margins, delivery availability, and payment proof references so sustainable net profit stays positive.',
      permissions_guardrail: 'Zero spending authorization; requires payment receipt/tx ref before marking revenue confirmed.',
    },
  ];
  const insWorker = ventureFoundryDb.prepare(
    `INSERT OR IGNORE INTO vf_workforce (
      worker_uid, venture_uid, role_name, specialty, permissions_guardrail, resource_limit, tasks_completed, status, created_at
    ) VALUES (?, 'vf_moto_sourcing', ?, ?, ?, '$0 upfront · Internal drafts & verified audit only', 0, 'standby', ?)`,
  );
  for (const w of starterWorkers) {
    insWorker.run(w.worker_uid, w.role_name, w.specialty, w.permissions_guardrail, now);
  }

  // Seed starter experiment (planned — awaits launch)
  ventureFoundryDb
    .prepare(
      `INSERT OR IGNORE INTO vf_experiments (
        experiment_uid, venture_uid, title, hypothesis, test_action, success_metric, status, created_at, updated_at
      ) VALUES (
        'vf_exp_moto_01', 'vf_moto_sourcing',
        'Zero-Capital Spare-Parts Inquiry-to-Consented-Quote Pilot',
        'Matching open buyer part requests to verified sellers who explicitly consent to a 5% sourcing fee yields confirmed first revenue with $0 cash outlay.',
        'Match top open marketplace inquiry to stocked motor/parts listing, record seller consent, obtain owner approval, and verify settlement.',
        '1st confirmed paid sourcing fee >= $10 USD & verified buyer fulfillment feedback',
        'planned', ?, ?
      )`,
    )
    .run(now, now);

  // Sync live real inquiries once
  syncRealMarketplaceInquiries();

  if (safeScalar(ventureFoundryDb, 'SELECT COUNT(*) AS val FROM vf_activity_log') === 0) {
    logActivity(
      'vf_moto_sourcing',
      'FINDIT VENTURE FOUNDRY',
      'foundry_initialized',
      `Initialized VENTURE FOUNDRY with starter Zero-Upfront Motorcycle & Spare-Parts Sourcing proposal grounded in ${tel.motorCatalogCount} motor listings & ${tel.motorExchangeListings} Motor Exchange entries.`,
    );
  }
}

function checkDuplicateVenture(name: string, sector: string, offer: string): { duplicate: boolean; existingName?: string; reason?: string } {
  const existing = ventureFoundryDb
    .prepare("SELECT venture_uid, name, sector, commercial_offer, status FROM vf_ventures WHERE status != 'retired'")
    .all() as Array<{ venture_uid: string; name: string; sector: string; commercial_offer: string; status: string }>;

  const cleanName = name.trim().toLowerCase();
  const inputWords = `${name} ${sector} ${offer}`.toLowerCase().split(/\W+/).filter((w) => w.length >= 5);

  for (const v of existing) {
    if (v.name.trim().toLowerCase() === cleanName) {
      return {
        duplicate: true,
        existingName: v.name,
        reason: `Active/proposed business child "${v.name}" already exists. Launch, improve, or pause it instead of duplicating.`,
      };
    }
    const existingWords = new Set(`${v.name} ${v.sector} ${v.commercial_offer}`.toLowerCase().split(/\W+/).filter((w) => w.length >= 5));
    const overlap = inputWords.filter((w) => existingWords.has(w)).length;
    if (overlap >= 5) {
      return {
        duplicate: true,
        existingName: v.name,
        reason: `Substantial overlap (${overlap} key capability terms) with "${v.name}". Venture Foundry avoids redundant child creation.`,
      };
    }
  }
  return { duplicate: false };
}

export function registerFinditVentureFoundryRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
): void {
  initVentureFoundrySchema();
  seedVentureFoundryBaseline();

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Public Non-PII Overview
  app.get('/api/venture-foundry/overview', (_req, res) => {
    try {
      const ventures = ventureFoundryDb.prepare('SELECT * FROM vf_ventures ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
      const consents = ventureFoundryDb.prepare('SELECT * FROM vf_seller_consents ORDER BY updated_at DESC').all() as Array<Record<string, unknown>>;
      const experiments = ventureFoundryDb.prepare('SELECT * FROM vf_experiments ORDER BY updated_at DESC').all() as Array<Record<string, unknown>>;
      const inquiries = ventureFoundryDb.prepare('SELECT * FROM vf_inquiries ORDER BY created_at DESC LIMIT 60').all() as Array<Record<string, unknown>>;
      const workforce = ventureFoundryDb.prepare('SELECT * FROM vf_workforce ORDER BY created_at ASC').all() as Array<Record<string, unknown>>;
      const ledger = ventureFoundryDb.prepare('SELECT * FROM vf_ledger ORDER BY recorded_at DESC LIMIT 80').all() as Array<Record<string, unknown>>;
      const activity = ventureFoundryDb.prepare('SELECT * FROM vf_activity_log ORDER BY created_at DESC LIMIT 60').all() as Array<Record<string, unknown>>;
      const scheduler = ventureFoundryDb.prepare("SELECT * FROM vf_scheduler_state WHERE worker_key = 'vf_loop'").get() as
        | Record<string, unknown>
        | undefined;

      const confirmedRevenueUsd = ledger
        .filter((e) => e.entry_kind === 'confirmed_revenue')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const pendingPaymentsUsd = ledger
        .filter((e) => e.entry_kind === 'pending_payment')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const operatingCostsUsd = ledger
        .filter((e) => e.entry_kind === 'operating_cost' || e.entry_kind === 'commission_payout')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const sustainableNetProfitUsd = confirmedRevenueUsd - operatingCostsUsd;

      const proposalsCount = ventures.filter((v) => v.status === 'proposed').length;
      const approvedReadyCount = ventures.filter((v) => v.status === 'approved').length;
      const activeLaunchedCount = ventures.filter((v) => v.status === 'active').length;
      const consentedSellersCount = consents.filter((c) => c.consent_status === 'consented').length;
      const openInquiriesCount = inquiries.filter((i) => i.status === 'open').length;

      // First Payment Mission milestone computation (grounded strictly in real DB state)
      const hasApprovedOrActive = ventures.some((v) => v.status === 'approved' || v.status === 'active');
      const hasLaunched = ventures.some((v) => v.status === 'active');
      const hasConsentedSeller = consentedSellersCount > 0;
      const hasPaidProof = confirmedRevenueUsd > 0;
      const firstPaymentMilestones = [
        { step: 1, title: 'Verify live marketplace demand & stocked listings', done: inquiries.length > 0 },
        { step: 2, title: 'Owner approves Zero-Upfront Venture Proposal', done: hasApprovedOrActive },
        { step: 3, title: 'Record explicit Seller Consent & agreed commission terms', done: hasConsentedSeller },
        { step: 4, title: 'Launch venture independently & match open buyer inquiry', done: hasLaunched && inquiries.some((i) => i.status === 'matched' || i.status === 'converted') },
        { step: 5, title: 'Verify real payment proof & record sustainable net profit', done: hasPaidProof },
      ];
      const completedSteps = firstPaymentMilestones.filter((m) => m.done).length;
      const firstPaymentProgressPct = Math.round((completedSteps / firstPaymentMilestones.length) * 100);

      const telemetry = readLiveMotorcycleMarketTelemetry();

      res.json({
        ok: true,
        platformName: 'FINDIT VENTURE FOUNDRY',
        subtitle: 'Fifth Smart Child — Operational Commercial Ventures & Sustainable Profit',
        foundryPaused: isFoundryPaused(),
        globalStopActive: isEcosystemAutomationsStopped(),
        zeroUpfrontMode: Number(scheduler?.zero_upfront_mode ?? 1) === 1,
        metrics: {
          confirmed_revenue_usd: Number(confirmedRevenueUsd.toFixed(2)),
          confirmed_costs_usd: Number(operatingCostsUsd.toFixed(2)),
          sustainable_net_profit_usd: Number(sustainableNetProfitUsd.toFixed(2)),
          pending_payments_usd: Number(pendingPaymentsUsd.toFixed(2)),
          venture_proposals: proposalsCount,
          approved_ventures: approvedReadyCount + activeLaunchedCount,
          active_launched_ventures: activeLaunchedCount,
          consented_sellers: consentedSellersCount,
          active_experiments: experiments.filter((e) => e.status === 'running').length,
          open_inquiries: openInquiriesCount,
          first_payment_progress_pct: firstPaymentProgressPct,
        },
        firstPaymentMilestones,
        liveMarketplaceTelemetry: {
          motor_catalog_listings: telemetry.motorCatalogCount,
          motor_exchange_listings: telemetry.motorExchangeListings,
          motor_exchange_inquiries: telemetry.motorExchangeInquiries,
          verified_sellers: telemetry.verifiedSellers,
          open_wholesale_rfqs: telemetry.openRfqs,
          open_buyer_alerts: telemetry.openBuyerAlerts,
          sample_motor_products: telemetry.sampleMotorProducts,
        },
        ventures,
        consents,
        experiments,
        inquiries,
        workforce,
        ledger,
        activity,
        scheduler: scheduler || null,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load Venture Foundry overview.' });
    }
  });

  // 1. Sync Real Marketplace Inquiries (Zero Fabrication)
  app.post('/api/venture-foundry/admin/sync-inquiries', ...adminOnly, (req, res) => {
    if (isFoundryPaused()) {
      return res.status(423).json({ ok: false, error: 'Venture Foundry is paused. Resume before syncing.' });
    }
    const result = syncRealMarketplaceInquiries();
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    logActivity('', actor, 'sync_inquiries', `Synced ${result.synced} new live marketplace inquiries from parent RFQs/buyer alerts.`);
    res.json({ ok: true, synced: result.synced });
  });

  // 2. Propose a New Specialized Business Child (Venture Creation Studio)
  app.post('/api/venture-foundry/admin/ventures', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const activeCount = safeScalar(ventureFoundryDb, "SELECT COUNT(*) AS val FROM vf_ventures WHERE status IN ('proposed', 'approved', 'active', 'paused')");
    if (activeCount >= MAX_ACTIVE_BUSINESS_CHILDREN) {
      return res.status(400).json({ ok: false, error: `Maximum non-retired venture cap (${MAX_ACTIVE_BUSINESS_CHILDREN}) reached. Retire inactive ventures first.` });
    }

    const name = cap(b.name, 140);
    const sector = cap(b.sector, 100);
    const definedCustomer = cap(b.defined_customer, 320);
    const commercialOffer = cap(b.commercial_offer, 320);
    const revenueModel = cap(b.revenue_model, 240);
    const operatingWorkflow = cap(b.operating_workflow, 420);
    const requiredPermissions = cap(b.required_permissions, 260);
    const resourceLimit = cap(b.resource_limit, 220);
    const successCriteria = cap(b.success_criteria, 280);
    const upfrontBudget = Math.max(0, num(b.upfront_budget_usd, 0));
    const commissionRate = Math.max(0, Math.min(35, num(b.commission_rate_pct, 5)));

    if (!name || !definedCustomer || !commercialOffer || !revenueModel || !operatingWorkflow || !requiredPermissions || !resourceLimit || !successCriteria) {
      return res.status(400).json({
        ok: false,
        error: 'Every specialized business child requires defined customer, commercial offer, revenue model, operating workflow, permissions, resource limit, and measurable success criteria.',
      });
    }

    if (upfrontBudget > 0 && b.budget_authorized !== true) {
      return res.status(402).json({
        ok: false,
        error: 'Zero-upfront mode prohibits > $0 upfront capital unless explicitly authorized by the owner.',
      });
    }

    const dup = checkDuplicateVenture(name, sector || 'Marketplace Services', commercialOffer);
    if (dup.duplicate) {
      return res.status(409).json({ ok: false, error: dup.reason, existingName: dup.existingName });
    }

    const countAll = safeScalar(ventureFoundryDb, 'SELECT COUNT(*) AS val FROM vf_ventures');
    const code = `VF-${String(countAll + 1).padStart(2, '0')}`;
    const ventureUid = uid('vfv');
    const now = new Date().toISOString();
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');

    const tx = ventureFoundryDb.transaction(() => {
      ventureFoundryDb
        .prepare(
          `INSERT INTO vf_ventures (
            venture_uid, code, name, sector, defined_customer, commercial_offer, revenue_model,
            operating_workflow, required_permissions, resource_limit, success_criteria,
            upfront_budget_usd, commission_rate_pct, evidence_summary, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'proposed', ?, ?)`,
        )
        .run(
          ventureUid,
          code,
          name,
          sector || 'FINDIT Commercial Services',
          definedCustomer,
          commercialOffer,
          revenueModel,
          operatingWorkflow,
          requiredPermissions,
          resourceLimit,
          successCriteria,
          upfrontBudget,
          commissionRate,
          cap(b.evidence_summary, 320) || 'Grounded in FINDIT marketplace activity; awaiting owner approval.',
          now,
          now,
        );

      ventureFoundryDb
        .prepare(
          `INSERT INTO vf_workforce (
            worker_uid, venture_uid, role_name, specialty, permissions_guardrail, resource_limit, tasks_completed, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 0, 'standby', ?)`,
        )
        .run(
          uid('vfw'),
          ventureUid,
          `${name.slice(0, 42)} Operations Lead`,
          `Executes approved workflow: ${operatingWorkflow.slice(0, 140)}`,
          requiredPermissions,
          resourceLimit,
          now,
        );
    });
    tx();

    logActivity(ventureUid, actor, 'venture_proposed', `Proposed specialized business child "${name}" (${code}) with $${upfrontBudget.toFixed(2)} upfront budget.`);
    res.status(201).json({ ok: true, venture_uid: ventureUid, code, status: 'proposed' });
  });

  // 3. Independent Venture Lifecycle Control: Approve / Launch / Pause / Retire
  app.post('/api/venture-foundry/admin/ventures/:ventureUid/lifecycle', ...adminOnly, (req, res) => {
    const ventureUid = cap(req.params.ventureUid, 60);
    const action = ['approve', 'launch', 'pause', 'resume', 'retire'].includes(String(req.body?.action))
      ? String(req.body.action)
      : '';
    if (!action) {
      return res.status(400).json({ ok: false, error: 'Lifecycle action must be approve, launch, pause, resume, or retire.' });
    }

    const v = ventureFoundryDb.prepare('SELECT * FROM vf_ventures WHERE venture_uid = ?').get(ventureUid) as Record<string, unknown> | undefined;
    if (!v) return res.status(404).json({ ok: false, error: 'Venture not found.' });

    const curStatus = String(v.status);
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();

    if (action === 'launch' && curStatus === 'proposed') {
      return res.status(409).json({ ok: false, error: 'Owner approval is required before launching a proposed venture.' });
    }
    if (curStatus === 'retired' && action !== 'approve') {
      return res.status(409).json({ ok: false, error: 'Retired ventures are archived to preserve history cleanly.' });
    }

    let nextStatus = curStatus;
    if (action === 'approve') nextStatus = 'approved';
    if (action === 'launch' || action === 'resume') nextStatus = 'active';
    if (action === 'pause') nextStatus = 'paused';
    if (action === 'retire') nextStatus = 'retired';

    const tx = ventureFoundryDb.transaction(() => {
      if (action === 'approve') {
        ventureFoundryDb
          .prepare('UPDATE vf_ventures SET status = ?, approved_by = ?, approved_at = ?, updated_at = ? WHERE venture_uid = ?')
          .run(nextStatus, actor, now, now, ventureUid);
      } else if (action === 'launch') {
        ventureFoundryDb
          .prepare("UPDATE vf_ventures SET status = 'active', launched_at = CASE WHEN launched_at = '' THEN ? ELSE launched_at END, updated_at = ? WHERE venture_uid = ?")
          .run(now, now, ventureUid);
        ventureFoundryDb.prepare("UPDATE vf_workforce SET status = 'active' WHERE venture_uid = ?").run(ventureUid);
      } else {
        ventureFoundryDb.prepare('UPDATE vf_ventures SET status = ?, updated_at = ? WHERE venture_uid = ?').run(nextStatus, now, ventureUid);
        const wStatus = nextStatus === 'active' ? 'active' : nextStatus === 'retired' ? 'retired' : 'paused';
        ventureFoundryDb.prepare('UPDATE vf_workforce SET status = ? WHERE venture_uid = ?').run(wStatus, ventureUid);
      }
    });
    tx();

    logActivity(ventureUid, actor, `venture_${action}`, `Lifecycle transition on "${String(v.name)}": ${curStatus} -> ${nextStatus}.`);
    res.json({ ok: true, venture_uid: ventureUid, status: nextStatus });
  });

  // 4. Seller Consent & Agreed Commercial Terms Management
  app.post('/api/venture-foundry/admin/consents', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const sellerName = cap(b.seller_name, 120);
    const rate = Math.max(0, Math.min(35, num(b.agreed_commission_pct, 5)));
    const terms = cap(b.agreed_terms_summary, 300);
    const status = ['pending_consent', 'consented', 'revoked'].includes(String(b.consent_status))
      ? String(b.consent_status)
      : 'pending_consent';

    if (!ventureUid || !sellerName || !terms) {
      return res.status(400).json({ ok: false, error: 'Venture, seller name, and agreed terms summary are required.' });
    }
    const vExists = ventureFoundryDb.prepare('SELECT name FROM vf_ventures WHERE venture_uid = ?').get(ventureUid) as { name: string } | undefined;
    if (!vExists) return res.status(404).json({ ok: false, error: 'Target venture not found.' });

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();
    const consentUid = uid('vfcon');

    ventureFoundryDb
      .prepare(
        `INSERT INTO vf_seller_consents (
          consent_uid, venture_uid, seller_name, agreed_commission_pct, agreed_terms_summary,
          consent_status, recorded_by, consented_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(consentUid, ventureUid, sellerName, rate, terms, status, actor, status === 'consented' ? now : '', now, now);

    logActivity(ventureUid, actor, 'seller_consent_created', `Recorded ${status} agreement (${rate}% commission) with seller "${sellerName}" for "${vExists.name}".`);
    res.status(201).json({ ok: true, consent_uid: consentUid, consent_status: status });
  });

  app.patch('/api/venture-foundry/admin/consents/:consentUid', ...adminOnly, (req, res) => {
    const consentUid = cap(req.params.consentUid, 60);
    const nextStatus = ['pending_consent', 'consented', 'revoked'].includes(String(req.body?.consent_status))
      ? String(req.body.consent_status)
      : '';
    if (!nextStatus) return res.status(400).json({ ok: false, error: 'Consent status must be pending_consent, consented, or revoked.' });

    const existing = ventureFoundryDb.prepare('SELECT * FROM vf_seller_consents WHERE consent_uid = ?').get(consentUid) as
      | Record<string, unknown>
      | undefined;
    if (!existing) return res.status(404).json({ ok: false, error: 'Seller consent record not found.' });

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();
    const rate = req.body?.agreed_commission_pct !== undefined ? Math.max(0, Math.min(35, num(req.body.agreed_commission_pct, 5))) : num(existing.agreed_commission_pct, 5);
    const terms = cap(req.body?.agreed_terms_summary, 300) || String(existing.agreed_terms_summary);

    ventureFoundryDb
      .prepare(
        `UPDATE vf_seller_consents
         SET consent_status = ?, agreed_commission_pct = ?, agreed_terms_summary = ?, recorded_by = ?,
             consented_at = CASE WHEN ? = 'consented' THEN ? ELSE consented_at END, updated_at = ?
         WHERE consent_uid = ?`,
      )
      .run(nextStatus, rate, terms, actor, nextStatus, now, now, consentUid);

    logActivity(
      String(existing.venture_uid),
      actor,
      `seller_consent_${nextStatus}`,
      `Updated seller "${String(existing.seller_name)}" consent -> ${nextStatus} (${rate}% terms).`,
    );
    res.json({ ok: true, consent_uid: consentUid, consent_status: nextStatus });
  });

  // 5. Commercial Experiments Management
  app.post('/api/venture-foundry/admin/experiments', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const title = cap(b.title, 160);
    const hypothesis = cap(b.hypothesis, 280);
    const testAction = cap(b.test_action, 280);
    const successMetric = cap(b.success_metric, 200);
    if (!ventureUid || !title || !hypothesis || !testAction || !successMetric) {
      return res.status(400).json({ ok: false, error: 'Venture, title, hypothesis, test action, and success metric are required.' });
    }
    const v = ventureFoundryDb.prepare('SELECT status FROM vf_ventures WHERE venture_uid = ?').get(ventureUid) as { status: string } | undefined;
    if (!v) return res.status(404).json({ ok: false, error: 'Venture not found.' });

    const expUid = uid('vfexp');
    const now = new Date().toISOString();
    const status = v.status === 'active' && b.start_now === true ? 'running' : 'planned';
    ventureFoundryDb
      .prepare(
        `INSERT INTO vf_experiments (
          experiment_uid, venture_uid, title, hypothesis, test_action, success_metric, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(expUid, ventureUid, title, hypothesis, testAction, successMetric, status, now, now);

    logActivity(ventureUid, 'Owner', 'experiment_created', `Added commercial experiment "${title}" (${status}).`);
    res.status(201).json({ ok: true, experiment_uid: expUid, status });
  });

  app.patch('/api/venture-foundry/admin/experiments/:experimentUid', ...adminOnly, (req, res) => {
    const expUid = cap(req.params.experimentUid, 60);
    const nextStatus = ['planned', 'running', 'validated', 'inconclusive', 'stopped'].includes(String(req.body?.status))
      ? String(req.body.status)
      : '';
    const exp = ventureFoundryDb.prepare('SELECT * FROM vf_experiments WHERE experiment_uid = ?').get(expUid) as Record<string, unknown> | undefined;
    if (!exp) return res.status(404).json({ ok: false, error: 'Experiment not found.' });
    if (!nextStatus) return res.status(400).json({ ok: false, error: 'Invalid experiment status.' });

    if (nextStatus === 'running') {
      const v = ventureFoundryDb.prepare('SELECT status FROM vf_ventures WHERE venture_uid = ?').get(String(exp.venture_uid)) as
        | { status: string }
        | undefined;
      if (!v || v.status !== 'active') {
        return res.status(409).json({ ok: false, error: 'Venture must be approved and launched (active) before running live experiments.' });
      }
    }

    const measuredResult = cap(req.body?.measured_result, 320) || String(exp.measured_result || '');
    const score = Math.max(0, Math.min(100, Math.round(num(req.body?.customer_value_score, num(exp.customer_value_score)))));

    ventureFoundryDb
      .prepare('UPDATE vf_experiments SET status = ?, measured_result = ?, customer_value_score = ?, updated_at = ? WHERE experiment_uid = ?')
      .run(nextStatus, measuredResult, score, new Date().toISOString(), expUid);

    logActivity(String(exp.venture_uid), 'Owner', `experiment_${nextStatus}`, `Updated experiment "${String(exp.title)}" -> ${nextStatus}.`);
    res.json({ ok: true, experiment_uid: expUid, status: nextStatus });
  });

  // 6. Customer Inquiries (Real Intake + Consented Seller Matching)
  app.post('/api/venture-foundry/admin/inquiries', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60) || 'vf_moto_sourcing';
    const needSummary = cap(b.need_summary, 280);
    const scope = cap(b.quantity_or_scope, 140);
    const sourceChannel = cap(b.source_channel, 60) || 'direct_owner_intake';
    if (!needSummary) return res.status(400).json({ ok: false, error: 'Customer need summary is required.' });

    const inqUid = uid('vfinq');
    const now = new Date().toISOString();
    ventureFoundryDb
      .prepare(
        `INSERT INTO vf_inquiries (
          inquiry_uid, venture_uid, source_channel, source_ref, need_summary, quantity_or_scope, status, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
      )
      .run(inqUid, ventureUid, sourceChannel, cap(b.source_ref, 80), needSummary, scope, cap(b.notes, 240), now, now);

    logActivity(ventureUid, 'Owner', 'inquiry_logged', `Logged real customer inquiry: "${needSummary}".`);
    res.status(201).json({ ok: true, inquiry_uid: inqUid });
  });

  app.patch('/api/venture-foundry/admin/inquiries/:inquiryUid', ...adminOnly, (req, res) => {
    const inqUid = cap(req.params.inquiryUid, 60);
    const nextStatus = ['open', 'matched', 'converted', 'closed'].includes(String(req.body?.status)) ? String(req.body.status) : '';
    const consentUid = cap(req.body?.matched_seller_consent_uid, 60);
    const inq = ventureFoundryDb.prepare('SELECT * FROM vf_inquiries WHERE inquiry_uid = ?').get(inqUid) as Record<string, unknown> | undefined;
    if (!inq) return res.status(404).json({ ok: false, error: 'Inquiry not found.' });
    if (!nextStatus) return res.status(400).json({ ok: false, error: 'Status must be open, matched, converted, or closed.' });

    if ((nextStatus === 'matched' || nextStatus === 'converted') && consentUid) {
      const con = ventureFoundryDb.prepare('SELECT consent_status FROM vf_seller_consents WHERE consent_uid = ?').get(consentUid) as
        | { consent_status: string }
        | undefined;
      if (!con || con.consent_status !== 'consented') {
        return res.status(409).json({ ok: false, error: 'Seller consent must be recorded as consented before matching/converting inquiries.' });
      }
    }

    ventureFoundryDb
      .prepare('UPDATE vf_inquiries SET status = ?, matched_seller_consent_uid = ?, notes = COALESCE(NULLIF(?, \'\'), notes), updated_at = ? WHERE inquiry_uid = ?')
      .run(nextStatus, consentUid || String(inq.matched_seller_consent_uid || ''), cap(req.body?.notes, 240), new Date().toISOString(), inqUid);

    logActivity(String(inq.venture_uid), 'Owner', `inquiry_${nextStatus}`, `Updated inquiry ${inqUid} -> ${nextStatus}.`);
    res.json({ ok: true, inquiry_uid: inqUid, status: nextStatus });
  });

  // 7. Execute Venture-Specific AI Workforce Task (Owner-Gated & Launch-Gated)
  app.post('/api/venture-foundry/admin/workforce/:workerUid/run', ...adminOnly, async (req, res) => {
    if (isFoundryPaused()) {
      return res.status(423).json({ ok: false, error: 'Venture Foundry is paused. Resume before running workforce tasks.' });
    }
    const workerUid = cap(req.params.workerUid, 60);
    const worker = ventureFoundryDb.prepare('SELECT * FROM vf_workforce WHERE worker_uid = ?').get(workerUid) as Record<string, unknown> | undefined;
    if (!worker) return res.status(404).json({ ok: false, error: 'Venture worker not found.' });

    const venture = ventureFoundryDb.prepare('SELECT * FROM vf_ventures WHERE venture_uid = ?').get(String(worker.venture_uid)) as
      | Record<string, unknown>
      | undefined;
    if (!venture || venture.status !== 'active') {
      return res.status(409).json({
        ok: false,
        error: 'This venture must be approved and launched (active) by the owner before its specialized AI workforce can execute.',
      });
    }

    const tel = readLiveMotorcycleMarketTelemetry();
    const consentCount = safeScalar(
      ventureFoundryDb,
      "SELECT COUNT(*) AS val FROM vf_seller_consents WHERE venture_uid = ? AND consent_status = 'consented'",
      String(venture.venture_uid),
    );
    const openInq = safeScalar(
      ventureFoundryDb,
      "SELECT COUNT(*) AS val FROM vf_inquiries WHERE venture_uid = ? AND status = 'open'",
      String(venture.venture_uid),
    );

    let output = `Executed "${String(worker.role_name)}" for "${String(venture.name)}". Real signals: ${tel.motorCatalogCount} approved motor/spare listings, ${openInq} open venture inquiries, ${consentCount} consented seller agreement(s). Zero funds spent and zero unapproved external messages sent.`;

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const quota = canUseFreeAiQuota();
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && quota.allowed) {
      try {
        const ai = createGeminiClient(apiKey);
        const startMs = Date.now();
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-helium',
            input: `You are "${String(worker.role_name)}" inside FINDIT VENTURE FOUNDRY for venture "${String(venture.name)}".
Specialty: ${String(worker.specialty)}
Customer: ${String(venture.defined_customer)}
Commercial Offer: ${String(venture.commercial_offer)}
Verified Live Signals: ${tel.motorCatalogCount} motor/parts SKUs, ${tel.motorExchangeListings} Motor Exchange listings, ${openInq} open inquiries, ${consentCount} consented sellers.
Task prompt: ${cap(req.body?.directive, 240) || 'Prepare practical next execution checklist grounded only in live inventory and inquiries.'}`,
            system_instruction: 'Return concise commercial action output with zero fabricated buyers or revenue.',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  output_summary: { type: 'string' },
                },
                required: ['output_summary'],
              },
            },
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000)),
        ]);
        const parsed = extractJsonObject<{ output_summary?: string }>(interaction.output_text || '');
        if (parsed?.output_summary) output = cap(parsed.output_summary, 520);
        incrementFreeAiQuota();
        logAiUsage({
          providerId: 'gemini',
          taskType: 'venture_foundry_worker',
          modelName: 'gemini-helium',
          latencyMs: Date.now() - startMs,
          tokensUsed: 320,
          costUsd: 0,
          status: 'success',
        });
      } catch {
        // grounded deterministic summary already set
      }
    }

    const now = new Date().toISOString();
    ventureFoundryDb
      .prepare('UPDATE vf_workforce SET tasks_completed = tasks_completed + 1, last_output = ?, last_run_at = ? WHERE worker_uid = ?')
      .run(output, now, workerUid);

    logActivity(String(venture.venture_uid), String(worker.role_name), 'workforce_task_executed', output.slice(0, 260));
    res.json({ ok: true, worker_uid: workerUid, output });
  });

  // 8. Financial Ledger (Strict Payment Proof & Seller Consent Commission Guardrail!)
  app.post('/api/venture-foundry/admin/ledger', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const kind = ['confirmed_revenue', 'pending_payment', 'operating_cost', 'commission_payout'].includes(String(b.entry_kind))
      ? String(b.entry_kind)
      : '';
    const amount = num(b.amount_usd, 0);
    const desc = cap(b.description, 260);
    const proof = cap(b.payment_proof_ref, 140);
    const consentUid = cap(b.seller_consent_uid, 60);
    const isCommission = Boolean(b.is_commission) || kind === 'commission_payout' || desc.toLowerCase().includes('commission');

    if (!ventureUid || !kind || amount <= 0 || !desc) {
      return res.status(400).json({ ok: false, error: 'Venture, valid entry_kind, positive USD amount, and description are required.' });
    }

    const v = ventureFoundryDb.prepare('SELECT name, status FROM vf_ventures WHERE venture_uid = ?').get(ventureUid) as
      | { name: string; status: string }
      | undefined;
    if (!v) return res.status(404).json({ ok: false, error: 'Venture not found.' });

    if (kind === 'confirmed_revenue' && !proof) {
      return res.status(400).json({
        ok: false,
        error: 'Confirmed revenue cannot be invented — a real payment receipt or transaction reference is mandatory.',
      });
    }

    // Enforce Seller Consent & Agreed Commercial Terms before tracking any commission!
    if (isCommission) {
      if (!consentUid) {
        return res.status(409).json({
          ok: false,
          error: 'Seller consent and agreed commercial terms are required before tracking any commission.',
        });
      }
      const con = ventureFoundryDb
        .prepare('SELECT consent_status, seller_name, agreed_commission_pct FROM vf_seller_consents WHERE consent_uid = ? AND venture_uid = ?')
        .get(consentUid, ventureUid) as { consent_status: string; seller_name: string; agreed_commission_pct: number } | undefined;
      if (!con || con.consent_status !== 'consented') {
        return res.status(409).json({
          ok: false,
          error: 'Seller consent record must be explicitly marked as "consented" with agreed terms before tracking commissions.',
        });
      }
    }

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();
    const entryUid = uid('vfled');
    const cleanAmt = Number(amount.toFixed(2));

    const tx = ventureFoundryDb.transaction(() => {
      ventureFoundryDb
        .prepare(
          `INSERT INTO vf_ledger (entry_uid, venture_uid, seller_consent_uid, entry_kind, amount_usd, description, payment_proof_ref, verified_by, recorded_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(entryUid, ventureUid, consentUid, kind, cleanAmt, desc, proof, actor, now);

      if (kind === 'confirmed_revenue') {
        ventureFoundryDb
          .prepare('UPDATE vf_ventures SET confirmed_revenue_usd = confirmed_revenue_usd + ?, verified_customers_helped = verified_customers_helped + 1, updated_at = ? WHERE venture_uid = ?')
          .run(cleanAmt, now, ventureUid);
      } else if (kind === 'operating_cost' || kind === 'commission_payout') {
        ventureFoundryDb
          .prepare('UPDATE vf_ventures SET confirmed_cost_usd = confirmed_cost_usd + ?, updated_at = ? WHERE venture_uid = ?')
          .run(cleanAmt, now, ventureUid);
      }
    });
    tx();

    logActivity(ventureUid, actor, `ledger_${kind}`, `[${kind}] $${cleanAmt.toFixed(2)} USD — ${desc}${proof ? ` (Ref: ${proof})` : ''}`);
    res.status(201).json({ ok: true, entry_uid: entryUid });
  });

  // 9. Pause / Resume Foundry Automations
  app.post('/api/venture-foundry/admin/toggle-pause', ...adminOnly, (req, res) => {
    const paused = Boolean(req.body?.paused);
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    ventureFoundryDb
      .prepare("UPDATE vf_scheduler_state SET paused_by_owner = ?, last_summary = ? WHERE worker_key = 'vf_loop'")
      .run(paused ? 1 : 0, paused ? `Paused by ${actor}` : `Resumed by ${actor}`);
    logActivity('', actor, paused ? 'foundry_paused' : 'foundry_resumed', `Venture Foundry ${paused ? 'PAUSED' : 'RESUMED'} by ${actor}.`);
    res.json({ ok: true, foundryPaused: paused });
  });
}

let vfTimer: ReturnType<typeof setInterval> | null = null;

export function startFinditVentureFoundryScheduler(): void {
  if (vfTimer) return;
  const tick = () => {
    try {
      if (isFoundryPaused()) {
        ventureFoundryDb
          .prepare("UPDATE vf_scheduler_state SET last_summary = 'Paused by owner or global STOP ALL AUTOMATIONS.' WHERE worker_key = 'vf_loop'")
          .run();
        return;
      }
      const { synced, telemetry } = syncRealMarketplaceInquiries();
      const now = new Date().toISOString();
      const next = new Date(Date.now() + 25 * 60_000).toISOString();
      ventureFoundryDb
        .prepare(
          `UPDATE vf_scheduler_state
           SET last_run_at = ?, next_run_at = ?, run_count = run_count + 1, last_summary = ?
           WHERE worker_key = 'vf_loop'`,
        )
        .run(
          now,
          next,
          `Zero-upfront telemetry refresh: ${telemetry.motorCatalogCount} motor/parts SKUs checked, ${synced} new verified inquiries synced.`,
        );
    } catch (err) {
      console.error('[FINDIT VENTURE FOUNDRY SCHEDULER] Non-fatal error:', err);
    }
  };
  const boot = setTimeout(tick, 22_000);
  if (typeof boot.unref === 'function') boot.unref();
  vfTimer = setInterval(tick, 25 * 60_000);
  if (typeof vfTimer.unref === 'function') vfTimer.unref();
}
