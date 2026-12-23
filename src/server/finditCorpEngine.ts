import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import Database from 'better-sqlite3';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { openSafeDatabase } from './safeSqlite.ts';
import {
  CORP_DEPARTMENTS,
  EXECUTIVE_LEADERSHIP_PROFILES,
  INITIAL_WORKFORCE_ROLES,
  type CorpDepartmentBlueprint,
  type CorpRank,
} from './finditCorpBlueprint.ts';
import {
  registerFinditCorpExpansionRoutes,
  startFinditCorpScheduler,
  type CorpTelemetrySnapshot,
} from './finditCorpExpansion.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const CORP_DB_PATH = path.resolve(DATA_DIR, 'findit_ai_corporation.db');
if (!CORP_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid corporate database path boundary');
}

export const corpDb = openSafeDatabase(CORP_DB_PATH, { busyTimeoutMs: 5000 });

export const PRIMARY_MONTHLY_REVENUE_TARGET_USD = 1_000_000;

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

function extractJsonObject<T>(rawText: string): T | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() || trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function getUsdToEtbRate(): number {
  try {
    const row = mainDb
      .prepare("SELECT value FROM platform_settings WHERE key IN ('usd_to_etb', 'USD_ETB', 'rate_usd_etb') LIMIT 1")
      .get() as { value?: string } | undefined;
    const parsed = Number(row?.value);
    if (Number.isFinite(parsed) && parsed > 10) return parsed;
  } catch {
    // fallback if setting absent
  }
  return 135;
}

function initCorpSchema(): void {
  corpDb.exec(`
    CREATE TABLE IF NOT EXISTS corp_mission_config (
      config_key TEXT PRIMARY KEY,
      monthly_target_usd REAL NOT NULL DEFAULT 1000000,
      primary_currency TEXT NOT NULL DEFAULT 'USD',
      secondary_currency TEXT NOT NULL DEFAULT 'ETB',
      token_cooldown_guard INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_departments (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_am TEXT NOT NULL,
      mandate TEXT NOT NULL,
      head_role_code TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_employees (
      emp_code TEXT PRIMARY KEY,
      emp_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      department_code TEXT NOT NULL,
      rank TEXT NOT NULL,
      is_executive INTEGER NOT NULL DEFAULT 0,
      reports_to_code TEXT NOT NULL,
      authority_scope TEXT NOT NULL,
      kpi_metric TEXT NOT NULL,
      data_domain TEXT NOT NULL,
      deliverable_type TEXT NOT NULL,
      cooldown_minutes INTEGER NOT NULL DEFAULT 30,
      operational_status TEXT NOT NULL DEFAULT 'active',
      is_custom INTEGER NOT NULL DEFAULT 0,
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      deliverables_generated INTEGER NOT NULL DEFAULT 0,
      tokens_spent_usd REAL NOT NULL DEFAULT 0,
      last_run_at TEXT,
      last_output_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_directives (
      directive_uid TEXT PRIMARY KEY,
      issued_by_code TEXT NOT NULL,
      issued_by_title TEXT NOT NULL,
      target_department TEXT NOT NULL,
      title TEXT NOT NULL,
      instruction_body TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'high',
      status TEXT NOT NULL DEFAULT 'active',
      expected_outcome TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_tasks (
      task_uid TEXT PRIMARY KEY,
      directive_uid TEXT NOT NULL DEFAULT '',
      assigned_emp_code TEXT NOT NULL,
      assigned_emp_title TEXT NOT NULL,
      department_code TEXT NOT NULL,
      title TEXT NOT NULL,
      brief TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'queued',
      priority INTEGER NOT NULL DEFAULT 5,
      execution_provider TEXT NOT NULL DEFAULT '',
      output_summary TEXT NOT NULL DEFAULT '',
      recommended_next_action TEXT NOT NULL DEFAULT '',
      tokens_cost_usd REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS corp_comms (
      comm_uid TEXT PRIMARY KEY,
      from_emp_code TEXT NOT NULL,
      from_title TEXT NOT NULL,
      to_emp_code TEXT NOT NULL,
      to_title TEXT NOT NULL,
      department_code TEXT NOT NULL,
      channel_type TEXT NOT NULL DEFAULT 'delegation',
      subject TEXT NOT NULL,
      message_body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_financial_ledger (
      entry_uid TEXT PRIMARY KEY,
      entry_type TEXT NOT NULL,
      category TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      amount_etb REAL NOT NULL,
      description TEXT NOT NULL,
      payment_reference TEXT NOT NULL DEFAULT '',
      source_department TEXT NOT NULL DEFAULT 'F',
      verified INTEGER NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_opportunities (
      opp_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      channel_type TEXT NOT NULL,
      owner_emp_code TEXT NOT NULL,
      department_code TEXT NOT NULL,
      region_scope TEXT NOT NULL DEFAULT 'Global & Ethiopia',
      estimated_monthly_usd REAL NOT NULL DEFAULT 0,
      capital_required_usd REAL NOT NULL DEFAULT 0,
      stage TEXT NOT NULL DEFAULT 'discovered',
      evidence_summary TEXT NOT NULL DEFAULT '',
      next_step TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS corp_executive_reports (
      report_uid TEXT PRIMARY KEY,
      generated_by_code TEXT NOT NULL,
      provider_used TEXT NOT NULL,
      headline TEXT NOT NULL,
      ceo_assessment TEXT NOT NULL,
      cfo_usd_summary TEXT NOT NULL,
      coo_ops_summary TEXT NOT NULL,
      growth_priority TEXT NOT NULL,
      priority_actions_json TEXT NOT NULL DEFAULT '[]',
      observed_revenue_usd REAL NOT NULL DEFAULT 0,
      monthly_target_usd REAL NOT NULL DEFAULT 1000000,
      ai_cost_usd REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

function seedBaselineCorporation(): void {
  const now = new Date().toISOString();

  corpDb
    .prepare(
      `INSERT OR IGNORE INTO corp_mission_config (
        config_key, monthly_target_usd, primary_currency, secondary_currency, token_cooldown_guard, updated_at
      ) VALUES ('primary', ?, 'USD', 'ETB', 1, ?)`,
    )
    .run(PRIMARY_MONTHLY_REVENUE_TARGET_USD, now);

  const deptStmt = corpDb.prepare(
    `INSERT OR IGNORE INTO corp_departments (code, name, name_am, mandate, head_role_code)
     VALUES (?, ?, ?, ?, ?)`,
  );
  for (const dept of CORP_DEPARTMENTS) {
    deptStmt.run(dept.code, dept.name, dept.name_am, dept.mandate, dept.headRoleCode);
  }

  const empStmt = corpDb.prepare(
    `INSERT OR IGNORE INTO corp_employees (
      emp_code, emp_number, title, department_code, rank, is_executive, reports_to_code,
      authority_scope, kpi_metric, data_domain, deliverable_type, cooldown_minutes,
      operational_status, is_custom, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
  );
  for (const role of INITIAL_WORKFORCE_ROLES) {
    empStmt.run(
      role.emp_code,
      role.emp_number,
      role.title,
      role.department_code,
      role.rank,
      role.is_executive ? 1 : 0,
      role.reports_to_code,
      role.authority_scope,
      role.kpi_metric,
      role.data_domain,
      role.deliverable_type,
      role.cooldown_minutes,
      role.default_active ? 'active' : 'standby',
      now,
    );
  }

  // Seed initial structured CEO priority directives & initial queues ONLY when empty (idempotent)
  const dirCount = (corpDb.prepare('SELECT COUNT(*) AS c FROM corp_directives').get() as { c: number }).c;
  if (dirCount === 0) {
    const dirStmt = corpDb.prepare(
      `INSERT INTO corp_directives (
        directive_uid, issued_by_code, issued_by_title, target_department, title,
        instruction_body, priority, status, expected_outcome, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const taskStmt = corpDb.prepare(
      `INSERT INTO corp_tasks (
        task_uid, directive_uid, assigned_emp_code, assigned_emp_title, department_code,
        title, brief, status, priority, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`,
    );
    const commStmt = corpDb.prepare(
      `INSERT INTO corp_comms (
        comm_uid, from_emp_code, from_title, to_emp_code, to_title,
        department_code, channel_type, subject, message_body, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const d1 = 'dir_ceo_launch_pipeline';
    const d2 = 'dir_cgo_seller_expansion';
    const d3 = 'dir_cfo_margin_reconcile';

    dirStmt.run(
      d1,
      'ROLE_001',
      'AI CEO',
      'B',
      'Convert Existing Catalog & Buyer Inquiries into Verified Revenue',
      'Audit open marketplace inquiries and wholesale RFQs across top-converting categories and route qualified buyers directly to verified merchants.',
      'critical',
      'active',
      'Higher inquiry-to-order conversion rate without unverified inventory promises.',
      now,
      now,
    );
    dirStmt.run(
      d2,
      'ROLE_005',
      'AI Growth Director',
      'C',
      'Expand Independent Verified Sellers & Global Wholesale Corridors',
      'Identify high-margin import/export suppliers, accelerate pending seller storefront approvals, and structure referral commission partnerships.',
      'high',
      'active',
      'Measurable increase in approved merchants and active B2B RFQs.',
      now,
      now,
    );
    dirStmt.run(
      d3,
      'ROLE_003',
      'AI CFO',
      'F',
      'Maintain Strict Verified USD Accounting & Token Cost Discipline',
      'Track actual collected order settlements and AI API burn separately from pipeline projections against the $1,000,000 USD monthly objective.',
      'high',
      'active',
      'Zero fabricated revenue; real-time margin and burn visibility.',
      now,
      now,
    );

    taskStmt.run(
      'task_boot_01',
      d1,
      'ROLE_013',
      'Product Verification Agent',
      'B',
      'Verify top catalog listings for stock & spec accuracy',
      'Inspect live products in FINDIT ETHIO database and flag missing specs, pricing mismatches, or pending verification claims.',
      8,
      now,
    );
    taskStmt.run(
      'task_boot_02',
      d1,
      'ROLE_029',
      'Wholesale Sales Agent',
      'C',
      'Review open wholesale RFQs & high-value buyer inquiries',
      'Prioritize unanswered buyer inquiries and bulk RFQs by estimated USD deal size and supplier availability.',
      9,
      now,
    );
    taskStmt.run(
      'task_boot_03',
      d2,
      'ROLE_084',
      'Global Market Research Agent',
      'H',
      'Identify 3 high-velocity export & import niches for diaspora buyers',
      'Analyze existing catalog strengths (coffee, honey, electronics, solar, spare parts) for global buyer corridors.',
      7,
      now,
    );
    taskStmt.run(
      'task_boot_04',
      d3,
      'ROLE_068',
      'Payment Reconciliation Agent',
      'F',
      'Audit verified paid orders vs pending gateway confirmations',
      'Separate realized paid order totals from pending verification / COD orders across SQLite order ledgers.',
      8,
      now,
    );

    commStmt.run(
      'comm_boot_01',
      'ROLE_001',
      'AI CEO',
      'ROLE_002',
      'AI COO',
      'A',
      'directive',
      'Corporate Activation & Cross-Department Mandate',
      'All 9 departments initialized under verified USD financial reporting. Prioritize real buyer inquiry conversion and seller onboarding before expanding API token spend.',
      now,
    );
    commStmt.run(
      'comm_boot_02',
      'ROLE_002',
      'AI COO',
      'ROLE_021',
      'Marketplace Operations Manager',
      'B',
      'handoff',
      'Catalog Quality & Verification Sweep Queued',
      'Assigned Product Verification Agent to audit live catalog listings and coordinate any missing bilingual copy or pricing gaps.',
      now,
    );
  }
}

export interface LiveMarketplaceTelemetry {
  exchange_rate_etb_per_usd: number;
  approved_products: number;
  total_products: number;
  active_categories: number;
  total_users: number;
  verified_sellers: number;
  pending_seller_apps: number;
  total_orders: number;
  paid_orders_count: number;
  verified_marketplace_revenue_etb: number;
  verified_marketplace_revenue_usd: number;
  total_order_gmv_etb: number;
  total_order_gmv_usd: number;
  open_inquiries: number;
  open_wholesale_rfqs: number;
  active_chat_threads: number;
  ai_total_calls: number;
  ai_month_spend_usd: number;
  cashflow_collected_etb: number;
  cashflow_collected_usd: number;
  cashflow_pipeline_etb: number;
  top_categories: Array<{ category_slug: string; count: number }>;
}

export function readLiveMarketplaceTelemetry(): LiveMarketplaceTelemetry {
  const rate = getUsdToEtbRate();
  const safeNum = (sql: string, dbRef = mainDb): number => {
    try {
      const r = dbRef.prepare(sql).get() as { val?: number } | undefined;
      return Number(r?.val || 0);
    } catch {
      return 0;
    }
  };

  const approvedProducts = safeNum("SELECT COUNT(*) AS val FROM products WHERE approval_status = 'approved'");
  const totalProducts = safeNum('SELECT COUNT(*) AS val FROM products');
  const activeCategories = safeNum('SELECT COUNT(*) AS val FROM categories');
  const totalUsers = safeNum('SELECT COUNT(*) AS val FROM users');
  const verifiedSellers = safeNum("SELECT COUNT(*) AS val FROM users WHERE role = 'seller' AND seller_verified = 1");
  const pendingSellerApps = safeNum("SELECT COUNT(*) AS val FROM seller_applications WHERE status = 'pending'");
  const totalOrders = safeNum('SELECT COUNT(*) AS val FROM orders');
  const paidOrdersCount = safeNum("SELECT COUNT(*) AS val FROM orders WHERE payment_status = 'paid'");
  const verifiedOrderRevenueEtb = safeNum("SELECT COALESCE(SUM(total_etb), 0) AS val FROM orders WHERE payment_status = 'paid'");
  const totalOrderGmvEtb = safeNum('SELECT COALESCE(SUM(total_etb), 0) AS val FROM orders');
  const openInquiries = safeNum('SELECT COUNT(*) AS val FROM inquiries');
  const openWholesaleRfqs = safeNum('SELECT COUNT(*) AS val FROM wholesale_rfqs');
  const activeChatThreads = safeNum('SELECT COUNT(*) AS val FROM buyer_seller_threads');
  const aiTotalCalls = safeNum('SELECT COUNT(*) AS val FROM ai_usage_logs');
  const aiMonthSpendUsd = safeNum(
    "SELECT COALESCE(SUM(cost_usd), 0) AS val FROM ai_usage_logs WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')",
  );

  let topCategories: Array<{ category_slug: string; count: number }> = [];
  try {
    topCategories = mainDb
      .prepare(
        "SELECT category_slug, COUNT(*) AS count FROM products WHERE approval_status = 'approved' GROUP BY category_slug ORDER BY count DESC LIMIT 8",
      )
      .all() as Array<{ category_slug: string; count: number }>;
  } catch {
    topCategories = [];
  }

  let cashflowCollectedEtb = 0;
  let cashflowPipelineEtb = 0;
  const cfPath = path.resolve(DATA_DIR, 'findit_cashflow_first.db');
  if (fs.existsSync(cfPath)) {
    try {
      const cfDb = new Database(cfPath, { readonly: true, fileMustExist: true });
      cashflowCollectedEtb = safeNum(
        "SELECT COALESCE(SUM(amount_etb), 0) AS val FROM cf_wealth_ledger WHERE entry_type = 'actual_revenue'",
        cfDb,
      );
      cashflowPipelineEtb = safeNum(
        "SELECT COALESCE(SUM(projected_profit_etb), 0) AS val FROM cf_opportunities WHERE stage != 'PAYMENT_RECEIVED'",
        cfDb,
      );
      cfDb.close();
    } catch {
      // non-fatal
    }
  }

  return {
    exchange_rate_etb_per_usd: rate,
    approved_products: approvedProducts,
    total_products: totalProducts,
    active_categories: activeCategories,
    total_users: totalUsers,
    verified_sellers: verifiedSellers,
    pending_seller_apps: pendingSellerApps,
    total_orders: totalOrders,
    paid_orders_count: paidOrdersCount,
    verified_marketplace_revenue_etb: verifiedOrderRevenueEtb,
    verified_marketplace_revenue_usd: Number((verifiedOrderRevenueEtb / rate).toFixed(2)),
    total_order_gmv_etb: totalOrderGmvEtb,
    total_order_gmv_usd: Number((totalOrderGmvEtb / rate).toFixed(2)),
    open_inquiries: openInquiries,
    open_wholesale_rfqs: openWholesaleRfqs,
    active_chat_threads: activeChatThreads,
    ai_total_calls: aiTotalCalls,
    ai_month_spend_usd: Number(aiMonthSpendUsd.toFixed(4)),
    cashflow_collected_etb: cashflowCollectedEtb,
    cashflow_collected_usd: Number((cashflowCollectedEtb / rate).toFixed(2)),
    cashflow_pipeline_etb: cashflowPipelineEtb,
    top_categories: topCategories,
  };
}

export function getFinancialSummary(telemetry: CorpTelemetrySnapshot & { cashflow_pipeline_etb?: number }) {
  const rate = telemetry.exchange_rate_etb_per_usd || 135;
  const missionRow = corpDb
    .prepare("SELECT * FROM corp_mission_config WHERE config_key = 'primary'")
    .get() as { monthly_target_usd?: number } | undefined;
  const monthlyTargetUsd = Number(missionRow?.monthly_target_usd || PRIMARY_MONTHLY_REVENUE_TARGET_USD);

  const ledgerRevenueUsd = num(
    (
      corpDb
        .prepare("SELECT COALESCE(SUM(amount_usd), 0) AS s FROM corp_financial_ledger WHERE entry_type = 'verified_revenue' AND verified = 1")
        .get() as { s: number }
    )?.s,
  );
  const ledgerExpenseUsd = num(
    (
      corpDb
        .prepare("SELECT COALESCE(SUM(amount_usd), 0) AS s FROM corp_financial_ledger WHERE entry_type = 'expense'")
        .get() as { s: number }
    )?.s,
  );
  const corpTokenCostUsd = num(
    (corpDb.prepare('SELECT COALESCE(SUM(tokens_spent_usd), 0) AS s FROM corp_employees').get() as { s: number })?.s,
  );
  const oppPipelineUsd = num(
    (
      corpDb
        .prepare("SELECT COALESCE(SUM(estimated_monthly_usd), 0) AS s FROM corp_opportunities WHERE stage != 'archived'")
        .get() as { s: number }
    )?.s,
  );

  // Combined real observed verified revenue across marketplace paid orders + cashflow verified + corporate verified ledger
  const totalObservedVerifiedUsd = Number(
    (
      telemetry.verified_marketplace_revenue_usd +
      telemetry.cashflow_collected_usd +
      ledgerRevenueUsd
    ).toFixed(2),
  );
  const totalOperatingExpensesUsd = Number(
    (telemetry.ai_month_spend_usd + corpTokenCostUsd + ledgerExpenseUsd).toFixed(4),
  );
  const netMarginUsd = Number((totalObservedVerifiedUsd - totalOperatingExpensesUsd).toFixed(2));
  const gapToTargetUsd = Math.max(0, Number((monthlyTargetUsd - totalObservedVerifiedUsd).toFixed(2)));
  const progressPct = Math.min(100, Number(((totalObservedVerifiedUsd / monthlyTargetUsd) * 100).toFixed(4)));

  return {
    primary_currency: 'USD',
    secondary_currency: 'ETB',
    exchange_rate_etb_per_usd: rate,
    monthly_revenue_target_usd: monthlyTargetUsd,
    monthly_revenue_target_etb: Math.round(monthlyTargetUsd * rate),
    observed_verified_revenue_usd: totalObservedVerifiedUsd,
    observed_verified_revenue_etb: Math.round(totalObservedVerifiedUsd * rate),
    marketplace_paid_usd: telemetry.verified_marketplace_revenue_usd,
    cashflow_verified_usd: telemetry.cashflow_collected_usd,
    corp_ledger_verified_usd: Number(ledgerRevenueUsd.toFixed(2)),
    operating_expenses_usd: totalOperatingExpensesUsd,
    operating_expenses_etb: Math.round(totalOperatingExpensesUsd * rate),
    net_profit_usd: netMarginUsd,
    net_profit_etb: Math.round(netMarginUsd * rate),
    pipeline_potential_usd: Number((oppPipelineUsd + (telemetry.cashflow_pipeline_etb ?? 0) / rate).toFixed(2)),
    gap_to_target_usd: gapToTargetUsd,
    target_progress_pct: progressPct,
  };
}

function checkCooldownRemainingMinutes(lastRunAt: string | null, cooldownMinutes: number): number {
  if (!lastRunAt) return 0;
  const elapsedMs = Date.now() - new Date(lastRunAt).getTime();
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0;
  const remaining = Math.ceil((cooldownMinutes * 60_000 - elapsedMs) / 60_000);
  return remaining > 0 ? remaining : 0;
}

async function runGeminiCorpInteraction(params: {
  taskType: string;
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<{ text: string; provider: 'gemini_interactions_api' | 'live_db_deterministic'; costUsd: number }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return { text: '', provider: 'live_db_deterministic', costUsd: 0 };
  }

  try {
    const ai = createGeminiClient(apiKey);
    const startMs = Date.now();
    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: params.prompt,
        system_instruction: params.systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini corporate interaction timed out.')), 18000),
      ),
    ]);
    const text = interaction.output_text?.trim() || '';
    const estTokens = Math.round((params.prompt.length + text.length) / 4);
    const costUsd = Number((estTokens * 0.0000015).toFixed(6));
    logAiUsage({
      providerId: 'gemini',
      taskType: params.taskType,
      modelName: 'gemini-helium',
      latencyMs: Date.now() - startMs,
      tokensUsed: estTokens,
      costUsd,
      status: 'success',
    });
    return { text, provider: 'gemini_interactions_api', costUsd };
  } catch (err) {
    logAiUsage({
      providerId: 'gemini',
      taskType: params.taskType,
      modelName: 'gemini-helium',
      tokensUsed: 0,
      costUsd: 0,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return { text: '', provider: 'live_db_deterministic', costUsd: 0 };
  }
}

function buildOverviewPayload() {
  const telemetry = readLiveMarketplaceTelemetry();
  const finance = getFinancialSummary(telemetry);
  const departments = corpDb.prepare('SELECT * FROM corp_departments ORDER BY code ASC').all() as Array<
    Record<string, unknown>
  >;
  const employees = corpDb.prepare('SELECT * FROM corp_employees ORDER BY emp_number ASC').all() as Array<
    Record<string, unknown>
  >;
  const directives = corpDb.prepare('SELECT * FROM corp_directives ORDER BY created_at DESC LIMIT 40').all();
  const tasks = corpDb.prepare('SELECT * FROM corp_tasks ORDER BY priority DESC, created_at DESC LIMIT 80').all();
  const comms = corpDb.prepare('SELECT * FROM corp_comms ORDER BY created_at DESC LIMIT 60').all();
  const ledger = corpDb.prepare('SELECT * FROM corp_financial_ledger ORDER BY recorded_at DESC LIMIT 60').all();
  const opportunities = corpDb.prepare('SELECT * FROM corp_opportunities ORDER BY estimated_monthly_usd DESC, updated_at DESC LIMIT 60').all();
  const reportsRaw = corpDb
    .prepare('SELECT * FROM corp_executive_reports ORDER BY created_at DESC LIMIT 12')
    .all() as Array<Record<string, unknown>>;

  const executiveReports = reportsRaw.map((r) => ({
    ...r,
    priority_actions: (() => {
      try {
        return JSON.parse(String(r.priority_actions_json || '[]')) as string[];
      } catch {
        return [];
      }
    })(),
  }));

  const deptStats = departments.map((dept) => {
    const code = String(dept.code);
    const members = employees.filter((e) => String(e.department_code) === code);
    const activeCount = members.filter((e) => String(e.operational_status) === 'active').length;
    const deptTasks = (tasks as Array<Record<string, unknown>>).filter((t) => String(t.department_code) === code);
    const completedCount = deptTasks.filter((t) => String(t.status) === 'completed').length;
    return {
      ...dept,
      total_employees: members.length,
      active_employees: activeCount,
      queued_tasks: deptTasks.filter((t) => String(t.status) === 'queued').length,
      completed_tasks: completedCount,
    };
  });

  const activeEmployees = employees.filter((e) => String(e.operational_status) === 'active').length;
  const customEmployees = employees.filter((e) => Number(e.is_custom) === 1).length;

  return {
    ok: true,
    corporationName: 'FINDIT GLOBAL AI CORPORATION',
    executiveCouncil: EXECUTIVE_LEADERSHIP_PROFILES,
    workforceSummary: {
      total_employees: employees.length,
      initial_blueprint_count: 100,
      custom_provisioned_count: customEmployees,
      active_employees: activeEmployees,
      standby_or_paused: employees.length - activeEmployees,
      department_count: departments.length,
    },
    telemetry,
    finance,
    departments: deptStats,
    employees,
    directives,
    tasks,
    comms,
    ledger,
    opportunities,
    executiveReports,
  };
}

export function registerFinditCorpRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
) {
  initCorpSchema();
  seedBaselineCorporation();
  registerFinditCorpExpansionRoutes(app, corpDb, {
    attachUser: deps.attachUser,
    requireRole: deps.requireRole,
    readLiveMarketplaceTelemetry,
    getFinancialSummary,
  });

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Read-only corporate dashboard & org hierarchy (strictly non-PII, live DB telemetry)
  app.get('/api/corp/overview', (_req, res) => {
    try {
      res.json(buildOverviewPayload());
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to load FINDIT AI CORPORATION overview.',
      });
    }
  });

  // 1. AI CEO Daily/On-Demand Executive Briefing + Automated Cross-Department Delegation
  app.post('/api/corp/admin/ceo/briefing', ...adminOnly, async (req, res) => {
    const force = Boolean(req.body?.force);
    const ceoRow = corpDb.prepare("SELECT * FROM corp_employees WHERE emp_code = 'ROLE_001'").get() as
      | Record<string, unknown>
      | undefined;
    if (!force && ceoRow) {
      const cooldownRem = checkCooldownRemainingMinutes(
        (ceoRow.last_run_at as string) || null,
        Number(ceoRow.cooldown_minutes || 10),
      );
      if (cooldownRem > 0) {
        return res.status(429).json({
          ok: false,
          error: `Token-efficiency guard active: AI CEO ran recently. Wait ${cooldownRem} min or pass force=true.`,
        });
      }
    }

    const telemetry = readLiveMarketplaceTelemetry();
    const finance = getFinancialSummary(telemetry);

    const prompt = `Analyze FINDIT GLOBAL AI CORPORATION live operating telemetry and issue an executive briefing strictly grounded in these verified figures.
NEVER fabricate revenue, sales, or customers. Always treat $1,000,000 USD/month as the strategic objective.
LIVE TELEMETRY (USD primary, ETB secondary):
${JSON.stringify({ telemetry, finance })}

Available Departments (A-I):
A Executive/Management, B Marketplace/Product Ops, C Global Sales/Revenue, D Marketing/Brand, E CX/Support, F Finance/BI, G Tech/Infra, H Global Strategy, I Physical Ops Coordination.

Return concise executive JSON:
{
  "headline": string,
  "ceo_assessment": string,
  "cfo_usd_summary": string,
  "coo_ops_summary": string,
  "growth_priority": string,
  "priority_actions": [string, string, string],
  "delegations": [
    { "department_code": "B"|"C"|"D"|"E"|"F"|"G"|"H"|"I", "title": string, "brief": string }
  ]
}`;

    const schema = {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        ceo_assessment: { type: 'string' },
        cfo_usd_summary: { type: 'string' },
        coo_ops_summary: { type: 'string' },
        growth_priority: { type: 'string' },
        priority_actions: { type: 'array', items: { type: 'string' } },
        delegations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              department_code: { type: 'string' },
              title: { type: 'string' },
              brief: { type: 'string' },
            },
            required: ['department_code', 'title', 'brief'],
          },
        },
      },
      required: ['headline', 'ceo_assessment', 'cfo_usd_summary', 'coo_ops_summary', 'growth_priority', 'priority_actions'],
    };

    const aiRes = await runGeminiCorpInteraction({
      taskType: 'corp_ceo_briefing',
      systemInstruction:
        'You are the AI Chief Executive Officer of FINDIT GLOBAL AI CORPORATION. Synthesize verified live USD/ETB marketplace data without fabricating metrics, and delegate focused non-duplicate tasks to department heads.',
      prompt,
      schema,
    });

    const parsed = extractJsonObject<{
      headline?: string;
      ceo_assessment?: string;
      cfo_usd_summary?: string;
      coo_ops_summary?: string;
      growth_priority?: string;
      priority_actions?: string[];
      delegations?: Array<{ department_code?: string; title?: string; brief?: string }>;
    }>(aiRes.text);

    const now = new Date().toISOString();
    const reportUid = uid('creport');
    const headline =
      cap(parsed?.headline, 180) ||
      `Executive Brief · $${finance.observed_verified_revenue_usd.toLocaleString('en-US')} USD Observed vs $${finance.monthly_revenue_target_usd.toLocaleString('en-US')} USD Objective`;
    const ceoAssessment =
      cap(parsed?.ceo_assessment, 1200) ||
      `Live catalog holds ${telemetry.approved_products} approved listings across ${telemetry.active_categories} categories with ${telemetry.verified_sellers} verified sellers and ${telemetry.open_inquiries} open buyer inquiries. Closing existing demand and converting pending seller applications (${telemetry.pending_seller_apps}) are immediate zero-capital levers toward the $1,000,000 USD/month objective.`;
    const cfoSummary =
      cap(parsed?.cfo_usd_summary, 800) ||
      `Observed Verified Revenue: $${finance.observed_verified_revenue_usd.toLocaleString('en-US')} USD (${finance.observed_verified_revenue_etb.toLocaleString('en-US')} ETB). Operating & AI Expenses: $${finance.operating_expenses_usd.toFixed(2)} USD. Remaining Monthly Gap to $1M Objective: $${finance.gap_to_target_usd.toLocaleString('en-US')} USD.`;
    const cooSummary =
      cap(parsed?.coo_ops_summary, 800) ||
      `${telemetry.total_orders} total orders (${telemetry.paid_orders_count} verified paid), ${telemetry.open_wholesale_rfqs} wholesale RFQs, and ${telemetry.active_chat_threads} active buyer-seller chats coordinated across 9 corporate departments.`;
    const growthPriority =
      cap(parsed?.growth_priority, 600) ||
      `Convert ${telemetry.pending_seller_apps} pending merchant applications, follow up on ${telemetry.open_inquiries} buyer inquiries, and expand international wholesale corridors.`;
    const priorityActions =
      Array.isArray(parsed?.priority_actions) && parsed!.priority_actions.length > 0
        ? parsed!.priority_actions.slice(0, 5).map((s) => cap(s, 220))
        : [
            `Follow up ${telemetry.open_inquiries} open buyer inquiries & ${telemetry.open_wholesale_rfqs} wholesale RFQs for immediate USD commission conversion.`,
            `Review and onboard ${telemetry.pending_seller_apps} pending seller applications to expand inventory without capital outlay.`,
            'Reconcile all paid orders and expand global diaspora & wholesale supplier channels.',
          ];

    const tx = corpDb.transaction(() => {
      corpDb
        .prepare(
          `INSERT INTO corp_executive_reports (
            report_uid, generated_by_code, provider_used, headline, ceo_assessment,
            cfo_usd_summary, coo_ops_summary, growth_priority, priority_actions_json,
            observed_revenue_usd, monthly_target_usd, ai_cost_usd, created_at
          ) VALUES (?, 'ROLE_001', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          reportUid,
          aiRes.provider,
          headline,
          ceoAssessment,
          cfoSummary,
          cooSummary,
          growthPriority,
          JSON.stringify(priorityActions),
          finance.observed_verified_revenue_usd,
          finance.monthly_revenue_target_usd,
          aiRes.costUsd,
          now,
        );

      corpDb
        .prepare(
          `UPDATE corp_employees
           SET tasks_completed = tasks_completed + 1,
               deliverables_generated = deliverables_generated + 1,
               tokens_spent_usd = tokens_spent_usd + ?,
               last_run_at = ?,
               last_output_summary = ?
           WHERE emp_code = 'ROLE_001'`,
        )
        .run(aiRes.costUsd, now, headline);

      const dels = Array.isArray(parsed?.delegations) ? parsed!.delegations.slice(0, 3) : [];
      for (const del of dels) {
        const deptCode = cap(del.department_code, 2).toUpperCase();
        const dept = CORP_DEPARTMENTS.find((d) => d.code === deptCode);
        const title = cap(del.title, 180);
        if (!dept || !title) continue;

        // Duplicate queued task guard to save tokens
        const dup = corpDb
          .prepare("SELECT task_uid FROM corp_tasks WHERE LOWER(title) = LOWER(?) AND status IN ('queued', 'in_progress') LIMIT 1")
          .get(title);
        if (dup) continue;

        const headEmp = corpDb
          .prepare('SELECT emp_code, title FROM corp_employees WHERE emp_code = ?')
          .get(dept.headRoleCode) as { emp_code: string; title: string } | undefined;
        const assigneeCode = headEmp?.emp_code || 'ROLE_002';
        const assigneeTitle = headEmp?.title || 'AI COO';

        corpDb
          .prepare(
            `INSERT INTO corp_tasks (
              task_uid, directive_uid, assigned_emp_code, assigned_emp_title, department_code,
              title, brief, status, priority, created_at
            ) VALUES (?, '', ?, ?, ?, ?, ?, 'queued', 8, ?)`,
          )
          .run(uid('ctask'), assigneeCode, assigneeTitle, dept.code, title, cap(del.brief, 400), now);

        corpDb
          .prepare(
            `INSERT INTO corp_comms (
              comm_uid, from_emp_code, from_title, to_emp_code, to_title,
              department_code, channel_type, subject, message_body, created_at
            ) VALUES (?, 'ROLE_001', 'AI CEO', ?, ?, ?, 'delegation', ?, ?, ?)`,
          )
          .run(uid('ccomm'), assigneeCode, assigneeTitle, dept.code, title, cap(del.brief, 500), now);
      }
    });
    tx();

    res.status(201).json({
      ok: true,
      report_uid: reportUid,
      provider_used: aiRes.provider,
      ai_cost_usd: aiRes.costUsd,
    });
  });

  // 2. Issue Executive Directive (optionally auto-creates delegated task for target department head)
  app.post('/api/corp/admin/directives', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const body = cap(b.instruction_body, 1200);
    const deptCode = cap(b.target_department, 2).toUpperCase() as CorpDepartmentBlueprint['code'];
    const dept = CORP_DEPARTMENTS.find((d) => d.code === deptCode);
    if (!title || !body || !dept) {
      return res.status(400).json({ ok: false, error: 'Valid department (A-I), directive title, and instructions are required.' });
    }
    const priority = ['critical', 'high', 'normal'].includes(String(b.priority)) ? String(b.priority) : 'high';
    const dUid = uid('cdir');
    const now = new Date().toISOString();

    const headEmp = corpDb
      .prepare('SELECT emp_code, title FROM corp_employees WHERE emp_code = ?')
      .get(dept.headRoleCode) as { emp_code: string; title: string } | undefined;
    const targetCode = cap(b.assign_emp_code, 32) || headEmp?.emp_code || 'ROLE_002';
    const targetEmp = corpDb
      .prepare('SELECT emp_code, title, department_code FROM corp_employees WHERE emp_code = ?')
      .get(targetCode) as { emp_code: string; title: string; department_code: string } | undefined;

    const tx = corpDb.transaction(() => {
      corpDb
        .prepare(
          `INSERT INTO corp_directives (
            directive_uid, issued_by_code, issued_by_title, target_department, title,
            instruction_body, priority, status, expected_outcome, created_at, updated_at
          ) VALUES (?, 'ROLE_001', 'AI CEO / Founder', ?, ?, ?, ?, 'active', ?, ?, ?)`,
        )
        .run(dUid, dept.code, title, body, priority, cap(b.expected_outcome, 300), now, now);

      if (targetEmp) {
        corpDb
          .prepare(
            `INSERT INTO corp_tasks (
              task_uid, directive_uid, assigned_emp_code, assigned_emp_title, department_code,
              title, brief, status, priority, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`,
          )
          .run(
            uid('ctask'),
            dUid,
            targetEmp.emp_code,
            targetEmp.title,
            targetEmp.department_code,
            title,
            body.slice(0, 400),
            priority === 'critical' ? 10 : priority === 'high' ? 8 : 5,
            now,
          );

        corpDb
          .prepare(
            `INSERT INTO corp_comms (
              comm_uid, from_emp_code, from_title, to_emp_code, to_title,
              department_code, channel_type, subject, message_body, created_at
            ) VALUES (?, 'ROLE_001', 'AI CEO', ?, ?, ?, 'directive', ?, ?, ?)`,
          )
          .run(uid('ccomm'), targetEmp.emp_code, targetEmp.title, dept.code, title, body.slice(0, 500), now);
      }
    });
    tx();

    res.status(201).json({ ok: true, directive_uid: dUid });
  });

  // 3. Execute Specific Queued Task with Assigned Employee (Real Gemini Interactions API + DB Fallback)
  app.post('/api/corp/admin/tasks/:taskUid/execute', ...adminOnly, async (req, res) => {
    const taskUid = cap(req.params.taskUid, 60);
    const task = corpDb.prepare('SELECT * FROM corp_tasks WHERE task_uid = ?').get(taskUid) as
      | Record<string, unknown>
      | undefined;
    if (!task) return res.status(404).json({ ok: false, error: 'Task not found.' });

    const emp = corpDb
      .prepare('SELECT * FROM corp_employees WHERE emp_code = ?')
      .get(String(task.assigned_emp_code)) as Record<string, unknown> | undefined;
    if (!emp) return res.status(404).json({ ok: false, error: 'Assigned AI employee not found.' });
    if (String(emp.operational_status) === 'paused') {
      return res.status(400).json({ ok: false, error: `${String(emp.title)} is currently paused. Activate first to run tasks.` });
    }

    const telemetry = readLiveMarketplaceTelemetry();
    const finance = getFinancialSummary(telemetry);

    const prompt = `Role: ${String(emp.title)} (Department ${String(emp.department_code)})
Authority Scope: ${String(emp.authority_scope)}
KPI Metric: ${String(emp.kpi_metric)}
Assigned Task: "${String(task.title)}"
Task Brief: "${String(task.brief)}"
Live Verified FINDIT Data (USD primary): ${JSON.stringify({ telemetry, finance })}

Execute this task accurately without fabricating numbers, sales, or customers. Provide a concrete operational deliverable, next action, and a short handoff note for your supervisor (${String(emp.reports_to_code)}).`;

    const aiRes = await runGeminiCorpInteraction({
      taskType: `corp_task_${String(emp.emp_code).toLowerCase()}`,
      systemInstruction: `You are ${String(emp.title)} inside FINDIT GLOBAL AI CORPORATION. Produce concrete, honest, evidence-based operational deliverables tied strictly to the supplied live marketplace telemetry.`,
      prompt,
      schema: {
        type: 'object',
        properties: {
          output_summary: { type: 'string' },
          recommended_next_action: { type: 'string' },
          handoff_note: { type: 'string' },
        },
        required: ['output_summary', 'recommended_next_action', 'handoff_note'],
      },
    });

    const parsed = extractJsonObject<{
      output_summary?: string;
      recommended_next_action?: string;
      handoff_note?: string;
    }>(aiRes.text);

    const outputSummary =
      cap(parsed?.output_summary, 900) ||
      `${String(emp.title)} completed "${String(task.title)}" against live FINDIT metrics: ${telemetry.approved_products} approved listings, ${telemetry.open_inquiries} open inquiries, ${telemetry.pending_seller_apps} pending seller approvals, $${finance.observed_verified_revenue_usd.toLocaleString('en-US')} USD verified revenue.`;
    const nextAction =
      cap(parsed?.recommended_next_action, 300) ||
      `Review ${String(emp.deliverable_type)} and follow up on highest-margin open leads in Department ${String(emp.department_code)}.`;
    const handoffNote =
      cap(parsed?.handoff_note, 450) ||
      `Completed "${String(task.title)}". Next step queued for review: ${nextAction}`;

    const now = new Date().toISOString();
    const supervisor = corpDb
      .prepare('SELECT emp_code, title FROM corp_employees WHERE emp_code = ?')
      .get(String(emp.reports_to_code)) as { emp_code: string; title: string } | undefined;

    const tx = corpDb.transaction(() => {
      corpDb
        .prepare(
          `UPDATE corp_tasks
           SET status = 'completed',
               execution_provider = ?,
               output_summary = ?,
               recommended_next_action = ?,
               tokens_cost_usd = ?,
               completed_at = ?
           WHERE task_uid = ?`,
        )
        .run(aiRes.provider, outputSummary, nextAction, aiRes.costUsd, now, taskUid);

      corpDb
        .prepare(
          `UPDATE corp_employees
           SET tasks_completed = tasks_completed + 1,
               deliverables_generated = deliverables_generated + 1,
               tokens_spent_usd = tokens_spent_usd + ?,
               last_run_at = ?,
               last_output_summary = ?
           WHERE emp_code = ?`,
        )
        .run(aiRes.costUsd, now, outputSummary.slice(0, 320), String(emp.emp_code));

      corpDb
        .prepare(
          `INSERT INTO corp_comms (
            comm_uid, from_emp_code, from_title, to_emp_code, to_title,
            department_code, channel_type, subject, message_body, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'report', ?, ?, ?)`,
        )
        .run(
          uid('ccomm'),
          String(emp.emp_code),
          String(emp.title),
          supervisor?.emp_code || 'ROLE_001',
          supervisor?.title || 'AI CEO',
          String(emp.department_code),
          `Completed: ${String(task.title)}`,
          handoffNote,
          now,
        );
    });
    tx();

    res.json({
      ok: true,
      task_uid: taskUid,
      provider_used: aiRes.provider,
      output_summary: outputSummary,
      recommended_next_action: nextAction,
      tokens_cost_usd: aiRes.costUsd,
    });
  });

  // 4. Direct Specialist Run (creates & executes a bespoke task for any of the 100+ employees)
  app.post('/api/corp/admin/employees/:empCode/execute', ...adminOnly, async (req, res) => {
    const empCode = cap(req.params.empCode, 40).toUpperCase();
    const emp = corpDb.prepare('SELECT * FROM corp_employees WHERE emp_code = ?').get(empCode) as
      | Record<string, unknown>
      | undefined;
    if (!emp) return res.status(404).json({ ok: false, error: 'AI employee not found.' });
    if (String(emp.operational_status) === 'paused') {
      return res.status(400).json({ ok: false, error: 'Employee is paused. Activate before running a task.' });
    }

    const customFocus = cap(req.body?.focus, 280) || `Execute ${String(emp.deliverable_type)} cycle`;
    const force = Boolean(req.body?.force);
    if (!force) {
      const rem = checkCooldownRemainingMinutes((emp.last_run_at as string) || null, Number(emp.cooldown_minutes || 30));
      if (rem > 0) {
        return res.status(429).json({
          ok: false,
          error: `Token cooldown active for ${String(emp.title)} (${rem} min left). Toggle Force or wait to prevent duplicate token spend.`,
        });
      }
    }

    const telemetry = readLiveMarketplaceTelemetry();
    const finance = getFinancialSummary(telemetry);
    const prompt = `Role: ${String(emp.title)} (Department ${String(emp.department_code)})
Scope: ${String(emp.authority_scope)}
Deliverable Type: ${String(emp.deliverable_type)}
Task Request: "${customFocus}"
Live Marketplace Telemetry (USD primary): ${JSON.stringify({ telemetry, finance })}

Execute truthfully using only real metrics provided. Return concise operational deliverable JSON.`;

    const aiRes = await runGeminiCorpInteraction({
      taskType: `corp_specialist_${empCode.toLowerCase()}`,
      systemInstruction: `You are ${String(emp.title)} inside FINDIT GLOBAL AI CORPORATION. Never fabricate numbers or pretend software physically handles warehouse/delivery labor. Output concise, actionable work.`,
      prompt,
      schema: {
        type: 'object',
        properties: {
          output_summary: { type: 'string' },
          recommended_next_action: { type: 'string' },
        },
        required: ['output_summary', 'recommended_next_action'],
      },
    });

    const parsed = extractJsonObject<{ output_summary?: string; recommended_next_action?: string }>(aiRes.text);
    const outputSummary =
      cap(parsed?.output_summary, 900) ||
      `${String(emp.title)} executed "${customFocus}" on live data (${telemetry.approved_products} active products, ${telemetry.verified_sellers} verified sellers, $${finance.observed_verified_revenue_usd.toLocaleString('en-US')} USD verified revenue).`;
    const nextAction =
      cap(parsed?.recommended_next_action, 300) || `Verify ${String(emp.deliverable_type)} output with department lead.`;

    const now = new Date().toISOString();
    const taskUid = uid('ctask');
    const supervisor = corpDb
      .prepare('SELECT emp_code, title FROM corp_employees WHERE emp_code = ?')
      .get(String(emp.reports_to_code)) as { emp_code: string; title: string } | undefined;

    const tx = corpDb.transaction(() => {
      corpDb
        .prepare(
          `INSERT INTO corp_tasks (
            task_uid, directive_uid, assigned_emp_code, assigned_emp_title, department_code,
            title, brief, status, priority, execution_provider, output_summary,
            recommended_next_action, tokens_cost_usd, created_at, completed_at
          ) VALUES (?, '', ?, ?, ?, ?, ?, 'completed', 7, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          taskUid,
          empCode,
          String(emp.title),
          String(emp.department_code),
          customFocus.slice(0, 160),
          customFocus,
          aiRes.provider,
          outputSummary,
          nextAction,
          aiRes.costUsd,
          now,
          now,
        );

      corpDb
        .prepare(
          `UPDATE corp_employees
           SET operational_status = 'active',
               tasks_completed = tasks_completed + 1,
               deliverables_generated = deliverables_generated + 1,
               tokens_spent_usd = tokens_spent_usd + ?,
               last_run_at = ?,
               last_output_summary = ?
           WHERE emp_code = ?`,
        )
        .run(aiRes.costUsd, now, outputSummary.slice(0, 320), empCode);

      corpDb
        .prepare(
          `INSERT INTO corp_comms (
            comm_uid, from_emp_code, from_title, to_emp_code, to_title,
            department_code, channel_type, subject, message_body, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'report', ?, ?, ?)`,
        )
        .run(
          uid('ccomm'),
          empCode,
          String(emp.title),
          supervisor?.emp_code || 'ROLE_001',
          supervisor?.title || 'AI CEO',
          String(emp.department_code),
          `${String(emp.deliverable_type)}: ${customFocus.slice(0, 80)}`,
          `${outputSummary} Next: ${nextAction}`.slice(0, 500),
          now,
        );
    });
    tx();

    res.status(201).json({
      ok: true,
      task_uid: taskUid,
      emp_code: empCode,
      provider_used: aiRes.provider,
      output_summary: outputSummary,
      recommended_next_action: nextAction,
    });
  });

  // 5. Provision Additional Specialized AI Employee (Scalable >100 without artificial limit + duplicate blocker)
  app.post('/api/corp/admin/employees', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 120);
    const deptCode = cap(b.department_code, 2).toUpperCase() as CorpDepartmentBlueprint['code'];
    const authorityScope = cap(b.authority_scope, 360);
    const kpiMetric = cap(b.kpi_metric, 180) || 'Verified Monthly USD Contribution';
    const deliverableType = cap(b.deliverable_type, 100) || 'Specialist Operational Report';
    const rankRaw = cap(b.rank, 20) as CorpRank;
    const rank: CorpRank = ['director', 'manager', 'specialist'].includes(rankRaw) ? rankRaw : 'specialist';

    const dept = CORP_DEPARTMENTS.find((d) => d.code === deptCode);
    if (!title || title.length < 3 || !dept || !authorityScope) {
      return res.status(400).json({ ok: false, error: 'Role title, valid department (A-I), and authority scope are required.' });
    }

    // Duplicate prevention check so unnecessary duplicate agents are never created
    const existingDup = corpDb
      .prepare('SELECT emp_code, title FROM corp_employees WHERE LOWER(title) = LOWER(?) LIMIT 1')
      .get(title) as { emp_code: string; title: string } | undefined;
    if (existingDup) {
      return res.status(409).json({
        ok: false,
        error: `Duplicate role blocked (${existingDup.emp_code}: ${existingDup.title}). Reuse existing specialist instead of duplicating token spend.`,
      });
    }

    const maxRow = corpDb.prepare('SELECT MAX(emp_number) AS m FROM corp_employees').get() as { m: number };
    const nextNumber = Math.max(101, Number(maxRow?.m || 100) + 1);
    const empCode = `ROLE_${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();

    corpDb
      .prepare(
        `INSERT INTO corp_employees (
          emp_code, emp_number, title, department_code, rank, is_executive, reports_to_code,
          authority_scope, kpi_metric, data_domain, deliverable_type, cooldown_minutes,
          operational_status, is_custom, created_at
        ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'active', 1, ?)`,
      )
      .run(
        empCode,
        nextNumber,
        title,
        dept.code,
        rank,
        cap(b.reports_to_code, 32) || dept.headRoleCode,
        authorityScope,
        kpiMetric,
        cap(b.data_domain, 64) || 'custom_expansion',
        deliverableType,
        Math.max(10, Math.min(240, Math.round(num(b.cooldown_minutes, 30)))),
        now,
      );

    corpDb
      .prepare(
        `INSERT INTO corp_comms (
          comm_uid, from_emp_code, from_title, to_emp_code, to_title,
          department_code, channel_type, subject, message_body, created_at
        ) VALUES (?, 'ROLE_002', 'AI COO', ?, ?, ?, 'provisioning', ?, ?, ?)`,
      )
      .run(
        uid('ccomm'),
        empCode,
        title,
        dept.code,
        `Provisioned Specialist #${nextNumber}: ${title}`,
        `Assigned to ${dept.name}. Mandate: ${authorityScope}`,
        now,
      );

    res.status(201).json({ ok: true, emp_code: empCode, emp_number: nextNumber, title });
  });

  // 6. Toggle Employee Operational Status (active / standby / paused)
  app.patch('/api/corp/admin/employees/:empCode', ...adminOnly, (req, res) => {
    const empCode = cap(req.params.empCode, 40).toUpperCase();
    const status = cap(req.body?.operational_status, 20);
    if (!['active', 'standby', 'paused'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Status must be active, standby, or paused.' });
    }
    if (empCode === 'ROLE_001' && status === 'paused') {
      return res.status(400).json({ ok: false, error: 'AI CEO cannot be paused while corporation is operational.' });
    }
    const info = corpDb
      .prepare('UPDATE corp_employees SET operational_status = ? WHERE emp_code = ?')
      .run(status, empCode);
    if (!info.changes) return res.status(404).json({ ok: false, error: 'AI employee not found.' });
    res.json({ ok: true, emp_code: empCode, operational_status: status });
  });

  // 7. Financial Intelligence Ledger (USD primary, ETB auto-converted, proof required for verified revenue)
  app.post('/api/corp/admin/ledger', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const entryType = cap(b.entry_type, 32);
    if (!['verified_revenue', 'expense'].includes(entryType)) {
      return res.status(400).json({ ok: false, error: 'Entry type must be verified_revenue or expense.' });
    }
    const amountUsd = num(b.amount_usd, 0);
    const desc = cap(b.description, 240);
    const ref = cap(b.payment_reference, 120);
    if (!desc || amountUsd <= 0) {
      return res.status(400).json({ ok: false, error: 'Description and positive USD amount are required.' });
    }
    if (entryType === 'verified_revenue' && !ref) {
      return res.status(400).json({
        ok: false,
        error: 'Verified payment reference / invoice ID is mandatory before booking corporate revenue.',
      });
    }
    const rate = getUsdToEtbRate();
    const entryUid = uid('cfin');
    corpDb
      .prepare(
        `INSERT INTO corp_financial_ledger (
          entry_uid, entry_type, category, amount_usd, amount_etb, description,
          payment_reference, source_department, verified, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entryUid,
        entryType,
        cap(b.category, 64) || (entryType === 'verified_revenue' ? 'Commercial Revenue' : 'Operations'),
        Number(amountUsd.toFixed(2)),
        Math.round(amountUsd * rate),
        desc,
        ref,
        cap(b.source_department, 4) || 'F',
        entryType === 'verified_revenue' ? 1 : 0,
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, entry_uid: entryUid });
  });

  // 8. Global Commercial Opportunities & Revenue Channels
  app.post('/api/corp/admin/opportunities', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    if (!title || title.length < 3) {
      return res.status(400).json({ ok: false, error: 'Opportunity title is required.' });
    }
    const deptCode = cap(b.department_code, 2).toUpperCase();
    const validDept = CORP_DEPARTMENTS.some((d) => d.code === deptCode) ? deptCode : 'H';
    const oppUid = uid('copp');
    const now = new Date().toISOString();

    corpDb
      .prepare(
        `INSERT INTO corp_opportunities (
          opp_uid, title, channel_type, owner_emp_code, department_code, region_scope,
          estimated_monthly_usd, capital_required_usd, stage, evidence_summary, next_step,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'discovered', ?, ?, ?, ?)`,
      )
      .run(
        oppUid,
        title,
        cap(b.channel_type, 64) || 'B2B / Global Sourcing',
        cap(b.owner_emp_code, 32) || 'ROLE_084',
        validDept,
        cap(b.region_scope, 80) || 'Global & Ethiopia',
        Math.max(0, num(b.estimated_monthly_usd, 0)),
        Math.max(0, num(b.capital_required_usd, 0)),
        cap(b.evidence_summary, 400),
        cap(b.next_step, 240) || 'Assign Global Strategy & Sales specialists to validate demand.',
        now,
        now,
      );
    res.status(201).json({ ok: true, opp_uid: oppUid });
  });

  app.patch('/api/corp/admin/opportunities/:oppUid', ...adminOnly, (req, res) => {
    const oppUid = cap(req.params.oppUid, 60);
    const stage = cap(req.body?.stage, 32);
    if (!['discovered', 'evaluating', 'outreach', 'negotiating', 'won', 'archived'].includes(stage)) {
      return res.status(400).json({ ok: false, error: 'Invalid opportunity stage.' });
    }
    const info = corpDb
      .prepare('UPDATE corp_opportunities SET stage = ?, next_step = COALESCE(NULLIF(?, \'\'), next_step), updated_at = ? WHERE opp_uid = ?')
      .run(stage, cap(req.body?.next_step, 240), new Date().toISOString(), oppUid);
    if (!info.changes) return res.status(404).json({ ok: false, error: 'Opportunity not found.' });
    res.json({ ok: true, opp_uid: oppUid, stage });
  });

  // 9. Inter-Agent / Executive Communication Dispatch
  app.post('/api/corp/admin/comms', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const toCode = cap(b.to_emp_code, 40).toUpperCase();
    const subject = cap(b.subject, 140);
    const body = cap(b.message_body, 600);
    if (!toCode || !subject || !body) {
      return res.status(400).json({ ok: false, error: 'Recipient employee, subject, and message body are required.' });
    }
    const toEmp = corpDb.prepare('SELECT emp_code, title, department_code FROM corp_employees WHERE emp_code = ?').get(toCode) as
      | { emp_code: string; title: string; department_code: string }
      | undefined;
    if (!toEmp) return res.status(404).json({ ok: false, error: 'Recipient AI employee not found.' });

    const fromCode = cap(b.from_emp_code, 40).toUpperCase() || 'ROLE_001';
    const fromEmp = corpDb.prepare('SELECT emp_code, title FROM corp_employees WHERE emp_code = ?').get(fromCode) as
      | { emp_code: string; title: string }
      | undefined;

    const commUid = uid('ccomm');
    corpDb
      .prepare(
        `INSERT INTO corp_comms (
          comm_uid, from_emp_code, from_title, to_emp_code, to_title,
          department_code, channel_type, subject, message_body, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        commUid,
        fromEmp?.emp_code || 'ROLE_001',
        fromEmp?.title || 'AI CEO',
        toEmp.emp_code,
        toEmp.title,
        toEmp.department_code,
        cap(b.channel_type, 24) || 'coordination',
        subject,
        body,
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, comm_uid: commUid });
  });
}

export function startFinditCorpEngineScheduler(): void {
  startFinditCorpScheduler(corpDb, readLiveMarketplaceTelemetry);
}
