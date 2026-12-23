import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { isEcosystemAutomationsStopped } from './ecosystemStopSignal.ts';
import { findit2070AutoDb } from './findit2070AutonomousEngine.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated Second-Child Database (./data/findit_empire.db) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const EMPIRE_DB_PATH = path.resolve(DATA_DIR, 'findit_empire.db');
if (!EMPIRE_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid FINDIT EMPIRE database path boundary');
}

export const empireDb = openSafeDatabase(EMPIRE_DB_PATH, { busyTimeoutMs: 5000 });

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

function safeScalar(dbConn: typeof empireDb, sql: string, ...params: unknown[]): number {
  try {
    const row = dbConn.prepare(sql).get(...params) as { val?: number | string } | undefined;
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

function getUsdToEtbRate(): number {
  try {
    const row = mainDb
      .prepare("SELECT value FROM platform_settings WHERE key IN ('usd_to_etb', 'USD_ETB', 'rate_usd_etb') LIMIT 1")
      .get() as { value?: string } | undefined;
    const v = Number(row?.value);
    if (Number.isFinite(v) && v > 10) return v;
  } catch {
    // fallback
  }
  return 135;
}

export interface EmpireDepartmentDef {
  dept_code: string;
  dept_number: number;
  name: string;
  short_name: string;
  mandate: string;
  governance_focus: string;
}

export const EMPIRE_DEPARTMENTS_12: EmpireDepartmentDef[] = [
  {
    dept_code: 'DEPT_01',
    dept_number: 1,
    name: 'Venture Studio',
    short_name: 'Venture Studio',
    mandate: 'Create new business ventures, brand identities, ownership structures, and commercial business models.',
    governance_focus: 'Requires admin approval before incorporating or launching a venture.',
  },
  {
    dept_code: 'DEPT_02',
    dept_number: 2,
    name: 'Business Builder',
    short_name: 'Business Builder',
    mandate: 'Build websites, software modules, digital storefronts, products, and commercial service workflows.',
    governance_focus: 'Production launches and paid infrastructure require admin sign-off.',
  },
  {
    dept_code: 'DEPT_03',
    dept_number: 3,
    name: 'Global Commerce',
    short_name: 'Global Commerce',
    mandate: 'Coordinate cross-border B2B trade, export/import corridors, customs compliance, and commercial terms.',
    governance_focus: 'External trade agreements require approval.',
  },
  {
    dept_code: 'DEPT_04',
    dept_number: 4,
    name: 'Sales Corporation',
    short_name: 'Sales Corp',
    mandate: 'Manage qualified buyer/partner CRM leads, closing pipelines, quotes, and B2B partnerships.',
    governance_focus: 'Binding contracts & external price overrides require approval.',
  },
  {
    dept_code: 'DEPT_05',
    dept_number: 5,
    name: 'Marketing Corporation',
    short_name: 'Marketing Corp',
    mandate: 'Build venture brands, organic SEO funnels, bilingual campaigns, and verified customer acquisition.',
    governance_focus: 'Paid ad budgets default to $0 unless explicitly approved.',
  },
  {
    dept_code: 'DEPT_06',
    dept_number: 6,
    name: 'Product Factory',
    short_name: 'Product Factory',
    mandate: 'Develop digital and physical product proposals, SKU specifications, pricing tiers, and packaging briefs.',
    governance_focus: 'Publishing to Parent Marketplace requires approval.',
  },
  {
    dept_code: 'DEPT_07',
    dept_number: 7,
    name: 'Investment Intelligence',
    short_name: 'Investment Intel',
    mandate: 'Evaluate capital requirements, unit economics, downside risk, payback periods, and expected ROI.',
    governance_focus: 'Capital deployment & financial transfers strictly require approval.',
  },
  {
    dept_code: 'DEPT_08',
    dept_number: 8,
    name: 'Operations Management',
    short_name: 'Operations Mgmt',
    mandate: 'Run approved business workflows, SLAs, order quality gates, and persistent operational task queues.',
    governance_focus: 'Monitors compliance with human approval boundaries.',
  },
  {
    dept_code: 'DEPT_09',
    dept_number: 9,
    name: 'Global Logistics',
    short_name: 'Global Logistics',
    mandate: 'Coordinate verified supplier procurement, delivery carriers, freight lanes, and regional distribution.',
    governance_focus: 'Purchase orders & carrier contracts require human approval.',
  },
  {
    dept_code: 'DEPT_10',
    dept_number: 10,
    name: 'Human Workforce',
    short_name: 'Human Workforce',
    mandate: 'Coordinate human operators, domain professionals, and AI workers assigned to active ventures.',
    governance_focus: 'Never fabricates staff or assigns unauthorized payouts.',
  },
  {
    dept_code: 'DEPT_11',
    dept_number: 11,
    name: 'Business Performance',
    short_name: 'Performance & P&L',
    mandate: 'Monitor real verified revenue, expenses, gross/net margins, profitability comparisons, and return lessons to FINDIT 2070.',
    governance_focus: 'Requires verified payment reference before booking revenue.',
  },
  {
    dept_code: 'DEPT_12',
    dept_number: 12,
    name: 'Expansion Department',
    short_name: 'Global Expansion',
    mandate: 'Replicate and scale proven, profitable ventures into additional Ethiopian cities and international countries.',
    governance_focus: 'Only expands ventures backed by verified positive unit economics.',
  },
];

export const RESTRICTED_APPROVAL_TYPES = [
  'venture_launch',
  'legal_registration',
  'capital_deployment',
  'purchase_order',
  'supplier_contract',
  'financial_transfer',
  'major_external_commitment',
  'parent_catalog_publish',
] as const;

function initEmpireSchema(): void {
  empireDb.exec(`
    CREATE TABLE IF NOT EXISTS emp_departments (
      dept_code TEXT PRIMARY KEY,
      dept_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      mandate TEXT NOT NULL,
      governance_focus TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );

    -- Verified opportunities submitted from FINDIT 2070 awaiting evaluation & approval
    CREATE TABLE IF NOT EXISTS emp_intake_2070 (
      intake_uid TEXT PRIMARY KEY,
      source_opp_uid TEXT NOT NULL,
      source_title TEXT NOT NULL,
      sector TEXT NOT NULL,
      demand_score INTEGER NOT NULL DEFAULT 0,
      source_evidence TEXT NOT NULL DEFAULT '',
      estimated_capital_usd REAL NOT NULL DEFAULT 0,
      projected_monthly_usd REAL NOT NULL DEFAULT 0,
      expected_margin_pct REAL NOT NULL DEFAULT 0,
      risk_rating TEXT NOT NULL DEFAULT 'medium',
      business_proposal TEXT NOT NULL,
      launch_plan_json TEXT NOT NULL DEFAULT '[]',
      evaluation_provider TEXT NOT NULL DEFAULT 'deterministic',
      approval_uid TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'awaiting_approval',
      venture_uid TEXT NOT NULL DEFAULT '',
      submitted_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Approved Operating Ventures & Business Projects (zero fake companies)
    CREATE TABLE IF NOT EXISTS emp_ventures (
      venture_uid TEXT PRIMARY KEY,
      source_intake_uid TEXT NOT NULL DEFAULT '',
      source_2070_opp_uid TEXT NOT NULL DEFAULT '',
      venture_name TEXT NOT NULL,
      business_model TEXT NOT NULL,
      ownership_structure TEXT NOT NULL DEFAULT 'FINDIT Venture Portfolio',
      legal_status TEXT NOT NULL DEFAULT 'pending_human_registration',
      operational_stage TEXT NOT NULL DEFAULT 'approved_launching',
      target_market TEXT NOT NULL DEFAULT 'Ethiopia & Global',
      approved_capital_usd REAL NOT NULL DEFAULT 0,
      verified_revenue_usd REAL NOT NULL DEFAULT 0,
      verified_expenses_usd REAL NOT NULL DEFAULT 0,
      net_profit_usd REAL NOT NULL DEFAULT 0,
      margin_pct REAL NOT NULL DEFAULT 0,
      lessons_learned TEXT NOT NULL DEFAULT '',
      synced_to_2070_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Brand Management
    CREATE TABLE IF NOT EXISTS emp_brands (
      brand_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      positioning TEXT NOT NULL DEFAULT '',
      storefront_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );

    -- Product Factory & Business Builder Offerings
    CREATE TABLE IF NOT EXISTS emp_products_services (
      offering_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      title TEXT NOT NULL,
      offering_type TEXT NOT NULL DEFAULT 'physical_product',
      unit_price_usd REAL NOT NULL DEFAULT 0,
      cogs_usd REAL NOT NULL DEFAULT 0,
      build_status TEXT NOT NULL DEFAULT 'proposal',
      parent_product_id INTEGER,
      created_at TEXT NOT NULL
    );

    -- Sales Corporation CRM & Partnerships
    CREATE TABLE IF NOT EXISTS emp_crm_sales (
      crm_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      account_name TEXT NOT NULL,
      contact_channel TEXT NOT NULL DEFAULT '',
      opportunity_type TEXT NOT NULL DEFAULT 'B2B Customer',
      pipeline_value_usd REAL NOT NULL DEFAULT 0,
      stage TEXT NOT NULL DEFAULT 'lead',
      next_action TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Global Logistics & Supplier Registry
    CREATE TABLE IF NOT EXISTS emp_suppliers_logistics (
      sup_log_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      origin_city_country TEXT NOT NULL,
      shipping_corridor TEXT NOT NULL DEFAULT 'Local / Regional',
      moq TEXT NOT NULL DEFAULT '1 unit',
      verification_status TEXT NOT NULL DEFAULT 'pending_verification',
      source_reference TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- Marketing Corporation Campaigns
    CREATE TABLE IF NOT EXISTS emp_campaigns (
      campaign_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      title TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'Organic SEO & Social',
      target_audience TEXT NOT NULL DEFAULT '',
      approved_budget_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'planned',
      created_at TEXT NOT NULL
    );

    -- Persistent Operational Task Queue across 12 Departments
    CREATE TABLE IF NOT EXISTS emp_tasks (
      task_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL DEFAULT '',
      dept_code TEXT NOT NULL,
      assigned_role TEXT NOT NULL,
      worker_type TEXT NOT NULL DEFAULT 'ai_worker',
      title TEXT NOT NULL,
      instructions TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 7,
      status TEXT NOT NULL DEFAULT 'queued',
      result_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    -- Financial Intelligence & Performance Ledger
    CREATE TABLE IF NOT EXISTS emp_financials (
      fin_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      entry_type TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      amount_etb REAL NOT NULL,
      description TEXT NOT NULL,
      payment_or_approval_ref TEXT NOT NULL DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL
    );

    -- International Expansion Plans
    CREATE TABLE IF NOT EXISTS emp_expansion_plans (
      exp_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      target_country TEXT NOT NULL,
      entry_model TEXT NOT NULL DEFAULT 'Cross-Border Distribution',
      compliance_notes TEXT NOT NULL DEFAULT '',
      estimated_setup_usd REAL NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL DEFAULT 'awaiting_approval',
      created_at TEXT NOT NULL
    );

    -- Human Workforce & AI Worker Assignments
    CREATE TABLE IF NOT EXISTS emp_workforce_assignments (
      assign_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL,
      dept_code TEXT NOT NULL,
      worker_type TEXT NOT NULL DEFAULT 'ai_worker',
      role_or_person_label TEXT NOT NULL,
      responsibility TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'assigned',
      created_at TEXT NOT NULL
    );

    -- Mandatory Human Approval Workflows
    CREATE TABLE IF NOT EXISTS emp_approvals (
      approval_uid TEXT PRIMARY KEY,
      approval_type TEXT NOT NULL,
      venture_uid TEXT NOT NULL DEFAULT '',
      intake_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      details TEXT NOT NULL,
      capital_or_commit_usd REAL NOT NULL DEFAULT 0,
      requested_by_dept TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      decision_note TEXT NOT NULL DEFAULT '',
      decided_by TEXT NOT NULL DEFAULT '',
      decided_at TEXT,
      created_at TEXT NOT NULL
    );

    -- Permanent Audit & Business History Log
    CREATE TABLE IF NOT EXISTS emp_history_records (
      hist_uid TEXT PRIMARY KEY,
      venture_uid TEXT NOT NULL DEFAULT '',
      actor TEXT NOT NULL,
      event_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    -- Persistent Server-Side Scheduler Metadata
    CREATE TABLE IF NOT EXISTS emp_scheduler_state (
      worker_key TEXT PRIMARY KEY,
      last_run_at TEXT,
      run_count INTEGER NOT NULL DEFAULT 0,
      last_summary TEXT NOT NULL DEFAULT ''
    );
  `);

  // Safe table in FINDIT 2070 DB (additive only) to store performance feedback & lessons returned from FINDIT EMPIRE
  try {
    findit2070AutoDb.exec(`
      CREATE TABLE IF NOT EXISTS f2070_empire_feedback (
        feedback_uid TEXT PRIMARY KEY,
        source_opp_uid TEXT NOT NULL,
        empire_venture_uid TEXT NOT NULL,
        venture_name TEXT NOT NULL,
        operational_stage TEXT NOT NULL,
        verified_revenue_usd REAL NOT NULL DEFAULT 0,
        verified_expenses_usd REAL NOT NULL DEFAULT 0,
        net_profit_usd REAL NOT NULL DEFAULT 0,
        margin_pct REAL NOT NULL DEFAULT 0,
        lessons_learned TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );
    `);
  } catch {
    // non-fatal
  }
}

function seedEmpireBaseline(): void {
  const stmt = empireDb.prepare(`
    INSERT OR IGNORE INTO emp_departments (dept_code, dept_number, name, short_name, mandate, governance_focus, status)
    VALUES (?, ?, ?, ?, ?, ?, 'active')
  `);
  for (const d of EMPIRE_DEPARTMENTS_12) {
    stmt.run(d.dept_code, d.dept_number, d.name, d.short_name, d.mandate, d.governance_focus);
  }
  empireDb
    .prepare(
      `INSERT OR IGNORE INTO emp_scheduler_state (worker_key, last_run_at, run_count, last_summary)
       VALUES ('empire_ops_loop', ?, 0, 'Initialized FINDIT EMPIRE persistent operations queue.')`,
    )
    .run(new Date().toISOString());
}

function recordHistory(ventureUid: string, actor: string, eventType: string, summary: string): void {
  empireDb
    .prepare(
      `INSERT INTO emp_history_records (hist_uid, venture_uid, actor, event_type, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(uid('ehist'), ventureUid, cap(actor, 80), cap(eventType, 60), cap(summary, 500), new Date().toISOString());
}

function recomputeVenturePnL(ventureUid: string): void {
  const rev = safeScalar(
    empireDb,
    "SELECT COALESCE(SUM(amount_usd), 0) AS val FROM emp_financials WHERE venture_uid = ? AND entry_type = 'verified_revenue' AND verified = 1",
    ventureUid,
  );
  const exp = safeScalar(
    empireDb,
    "SELECT COALESCE(SUM(amount_usd), 0) AS val FROM emp_financials WHERE venture_uid = ? AND entry_type = 'expense'",
    ventureUid,
  );
  const net = Number((rev - exp).toFixed(2));
  const margin = rev > 0 ? Number(((net / rev) * 100).toFixed(1)) : 0;
  empireDb
    .prepare(
      `UPDATE emp_ventures
       SET verified_revenue_usd = ?, verified_expenses_usd = ?, net_profit_usd = ?, margin_pct = ?, updated_at = ?
       WHERE venture_uid = ?`,
    )
    .run(Number(rev.toFixed(2)), Number(exp.toFixed(2)), net, margin, new Date().toISOString(), ventureUid);
}

function syncVentureFeedbackTo2070(ventureUid: string): void {
  const v = empireDb.prepare('SELECT * FROM emp_ventures WHERE venture_uid = ?').get(ventureUid) as
    | Record<string, unknown>
    | undefined;
  if (!v || !String(v.source_2070_opp_uid || '')) return;
  const now = new Date().toISOString();
  try {
    findit2070AutoDb
      .prepare(
        `INSERT INTO f2070_empire_feedback (
          feedback_uid, source_opp_uid, empire_venture_uid, venture_name, operational_stage,
          verified_revenue_usd, verified_expenses_usd, net_profit_usd, margin_pct, lessons_learned, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(feedback_uid) DO UPDATE SET
          operational_stage = excluded.operational_stage,
          verified_revenue_usd = excluded.verified_revenue_usd,
          verified_expenses_usd = excluded.verified_expenses_usd,
          net_profit_usd = excluded.net_profit_usd,
          margin_pct = excluded.margin_pct,
          lessons_learned = excluded.lessons_learned,
          updated_at = excluded.updated_at`,
      )
      .run(
        `fb_${ventureUid}`,
        String(v.source_2070_opp_uid),
        ventureUid,
        String(v.venture_name),
        String(v.operational_stage),
        num(v.verified_revenue_usd),
        num(v.verified_expenses_usd),
        num(v.net_profit_usd),
        num(v.margin_pct),
        String(v.lessons_learned || 'Operating in FINDIT EMPIRE; tracking verified revenue and unit margins.'),
        now,
      );
    empireDb.prepare('UPDATE emp_ventures SET synced_to_2070_at = ? WHERE venture_uid = ?').run(now, ventureUid);
  } catch {
    // non-fatal
  }
}

async function evaluateOpportunityProposal(opp: {
  title: string;
  sector: string;
  evidence_note: string;
  demand_score: number;
  estimated_capital_etb: number;
  estimated_margin_pct: number;
}): Promise<{
  proposal: string;
  launchPlan: Array<{ dept_code: string; role: string; title: string; instructions: string }>;
  estimatedCapitalUsd: number;
  projectedMonthlyUsd: number;
  riskRating: string;
  provider: string;
}> {
  const rate = getUsdToEtbRate();
  const estCapUsd = Number(Math.max(0, opp.estimated_capital_etb / rate).toFixed(2));
  const defaultLaunchPlan = [
    {
      dept_code: 'DEPT_01',
      role: 'Venture Architect',
      title: `Establish brand identity & business model for ${opp.title.slice(0, 70)}`,
      instructions: 'Define ownership structure, value proposition, and compliance checklist before registration.',
    },
    {
      dept_code: 'DEPT_02',
      role: 'Storefront & Product Builder',
      title: `Build digital storefront & order workflow for ${opp.title.slice(0, 60)}`,
      instructions: 'Prepare digital product/service listing draft and pricing page linked to Parent marketplace.',
    },
    {
      dept_code: 'DEPT_09',
      role: 'Global Logistics Lead',
      title: `Verify supplier & shipping corridor for ${opp.sector}`,
      instructions: 'Confirm real wholesale stock, MOQ, and carrier rates prior to accepting customer funds.',
    },
    {
      dept_code: 'DEPT_04',
      role: 'Sales Corp Lead',
      title: `Prepare qualified buyer outreach & B2B quote pack`,
      instructions: 'Match verified Parent buyers/RFQs without unauthorized automated mass messaging.',
    },
    {
      dept_code: 'DEPT_07',
      role: 'Investment Intelligence Analyst',
      title: `Audit unit economics & break-even threshold`,
      instructions: 'Confirm real landed cost, take-rate margin, and human capital sign-off.',
    },
  ];

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      proposal: `Business Proposal (${opp.sector}): Launch a lean, asset-light venture capturing "${opp.title}". Grounded in FINDIT 2070 evidence (${opp.evidence_note || 'verified catalog/demand match'}), starting at ~$${estCapUsd} USD capital with ${opp.estimated_margin_pct || 15}% target gross margin. Requires human administrator approval before legal registration or external commitments.`,
      launchPlan: defaultLaunchPlan,
      estimatedCapitalUsd: estCapUsd,
      projectedMonthlyUsd: Number(Math.max(250, estCapUsd * 2.2 || 800).toFixed(2)),
      riskRating: estCapUsd <= 50 ? 'low' : 'medium',
      provider: 'deterministic_live_telemetry',
    };
  }

  try {
    const ai = createGeminiClient(apiKey);
    const startMs = Date.now();
    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: `Evaluate this verified FINDIT 2070 commercial opportunity for launch inside FINDIT EMPIRE:
Title: "${opp.title}"
Sector: "${opp.sector}"
Demand Score: ${opp.demand_score}/100
Estimated Capital: $${estCapUsd} USD
Target Margin: ${opp.estimated_margin_pct}%
Evidence: "${opp.evidence_note}"
Produce an honest, grounded business proposal, realistic monthly revenue potential estimate (clearly treated as target/projection, never guaranteed), risk rating (low|medium|high), and 4–5 concrete launch tasks mapped to DEPT_01..DEPT_12.`,
        system_instruction: 'You are FINDIT EMPIRE Venture Studio + Investment Intelligence. Never fabricate companies, customers, or guaranteed returns.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              proposal: { type: 'string' },
              projected_monthly_usd: { type: 'number' },
              risk_rating: { type: 'string' },
              launch_plan: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    dept_code: { type: 'string' },
                    role: { type: 'string' },
                    title: { type: 'string' },
                    instructions: { type: 'string' },
                  },
                  required: ['dept_code', 'role', 'title', 'instructions'],
                },
              },
            },
            required: ['proposal', 'projected_monthly_usd', 'risk_rating', 'launch_plan'],
          },
        },
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Gemini Empire evaluation timeout')), 15000)),
    ]);

    const text = interaction.output_text?.trim() || '';
    const parsed = extractJsonObject<{
      proposal?: string;
      projected_monthly_usd?: number;
      risk_rating?: string;
      launch_plan?: Array<{ dept_code?: string; role?: string; title?: string; instructions?: string }>;
    }>(text);

    const estTokens = Math.round((text.length + 600) / 4);
    logAiUsage({
      providerId: 'gemini',
      taskType: 'empire_venture_evaluation',
      modelName: 'gemini-helium',
      latencyMs: Date.now() - startMs,
      tokensUsed: estTokens,
      costUsd: Number((estTokens * 0.0000015).toFixed(6)),
      status: 'success',
    });

    const validPlan =
      Array.isArray(parsed?.launch_plan) && parsed!.launch_plan.length > 0
        ? parsed!.launch_plan.slice(0, 6).map((t) => ({
            dept_code: EMPIRE_DEPARTMENTS_12.some((d) => d.dept_code === String(t.dept_code).toUpperCase())
              ? String(t.dept_code).toUpperCase()
              : 'DEPT_08',
            role: cap(t.role, 60) || 'Venture Specialist',
            title: cap(t.title, 140) || 'Launch Task',
            instructions: cap(t.instructions, 280) || 'Execute approved launch milestone.',
          }))
        : defaultLaunchPlan;

    return {
      proposal: cap(parsed?.proposal, 900) || `Lean venture proposal for ${opp.title}.`,
      launchPlan: validPlan,
      estimatedCapitalUsd: estCapUsd,
      projectedMonthlyUsd: Math.max(0, num(parsed?.projected_monthly_usd, 600)),
      riskRating: ['low', 'medium', 'high'].includes(String(parsed?.risk_rating)) ? String(parsed?.risk_rating) : 'medium',
      provider: 'gemini_interactions_api',
    };
  } catch {
    return {
      proposal: `Business Proposal (${opp.sector}): Venture model for "${opp.title}" backed by ${opp.demand_score}/100 demand score and $${estCapUsd} USD capital profile.`,
      launchPlan: defaultLaunchPlan,
      estimatedCapitalUsd: estCapUsd,
      projectedMonthlyUsd: Number(Math.max(250, estCapUsd * 2 || 650).toFixed(2)),
      riskRating: 'medium',
      provider: 'deterministic_live_telemetry',
    };
  }
}

function readParentAuthorizedFeed() {
  const rate = getUsdToEtbRate();
  let categories: Array<{ slug: string; name_en: string; product_count?: number }> = [];
  let topApprovedProducts: Array<{ id: number; title: string; category_slug: string; price_etb: number; price_usd: number }> = [];
  let openRfqs: Array<Record<string, unknown>> = [];
  let verifiedSellers = 0;

  try {
    categories = mainDb
      .prepare(
        `SELECT c.slug, c.name_en, COUNT(p.id) AS product_count
         FROM categories c
         LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
         GROUP BY c.slug ORDER BY product_count DESC LIMIT 20`,
      )
      .all() as Array<{ slug: string; name_en: string; product_count?: number }>;
  } catch {
    categories = [];
  }

  try {
    const prods = mainDb
      .prepare(
        "SELECT id, title, category_slug, price_etb FROM products WHERE approval_status = 'approved' ORDER BY id DESC LIMIT 12",
      )
      .all() as Array<{ id: number; title: string; category_slug: string; price_etb: number }>;
    topApprovedProducts = prods.map((p) => ({
      ...p,
      price_usd: Number((num(p.price_etb) / rate).toFixed(2)),
    }));
  } catch {
    topApprovedProducts = [];
  }

  try {
    openRfqs = mainDb
      .prepare('SELECT id, company_name, product_interest, quantity, target_budget_etb, status FROM wholesale_rfqs ORDER BY id DESC LIMIT 10')
      .all() as Array<Record<string, unknown>>;
  } catch {
    openRfqs = [];
  }

  try {
    verifiedSellers = Number(
      (mainDb.prepare("SELECT COUNT(*) AS val FROM users WHERE role = 'seller'").get() as { val?: number })?.val || 0,
    );
  } catch {
    verifiedSellers = 0;
  }

  return {
    exchange_rate_etb_per_usd: rate,
    verified_parent_sellers: verifiedSellers,
    categories,
    top_approved_products: topApprovedProducts,
    open_wholesale_rfqs: openRfqs,
  };
}

function read2070VerifiedFeed() {
  try {
    const opportunities = findit2070AutoDb
      .prepare(
        `SELECT opp_uid, title, sector, market_scope, source_type, source_url,
                demand_score, competition_level, estimated_margin_pct,
                evidence_note, is_first_money_mission, status, created_at, updated_at
         FROM f2070_opportunities
         ORDER BY demand_score DESC, updated_at DESC LIMIT 40`,
      )
      .all() as Array<Record<string, unknown>>;
    const feedbackSent = findit2070AutoDb
      .prepare('SELECT * FROM f2070_empire_feedback ORDER BY updated_at DESC LIMIT 30')
      .all();
    return { available: true, opportunities, feedbackSent };
  } catch (err) {
    console.error('[FINDIT_EMPIRE] read2070VerifiedFeed failed:', err instanceof Error ? err.message : err);
    return { available: false, opportunities: [], feedbackSent: [] };
  }
}

function instantiateApprovedVenture(params: {
  ventureName: string;
  businessModel: string;
  targetMarket: string;
  approvedCapitalUsd: number;
  sourceIntakeUid?: string;
  source2070OppUid?: string;
  launchPlan: Array<{ dept_code: string; role: string; title: string; instructions: string }>;
  actor: string;
}): string {
  const ventureUid = uid('ven');
  const now = new Date().toISOString();

  const tx = empireDb.transaction(() => {
    empireDb
      .prepare(
        `INSERT INTO emp_ventures (
          venture_uid, source_intake_uid, source_2070_opp_uid, venture_name, business_model,
          ownership_structure, legal_status, operational_stage, target_market, approved_capital_usd,
          lessons_learned, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'FINDIT Venture Portfolio', 'pending_human_registration', 'approved_launching', ?, ?, 'Newly approved venture; executing initial build & validation queue.', ?, ?)`,
      )
      .run(
        ventureUid,
        params.sourceIntakeUid || '',
        params.source2070OppUid || '',
        params.ventureName,
        params.businessModel,
        params.targetMarket,
        params.approvedCapitalUsd,
        now,
        now,
      );

    empireDb
      .prepare(
        `INSERT INTO emp_brands (brand_uid, venture_uid, brand_name, tagline, positioning, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'active_blueprint', ?)`,
      )
      .run(
        uid('ebrn'),
        ventureUid,
        params.ventureName,
        `Operated by FINDIT EMPIRE · Verified Commerce`,
        params.businessModel,
        now,
      );

    for (const step of params.launchPlan) {
      empireDb
        .prepare(
          `INSERT INTO emp_tasks (
            task_uid, venture_uid, dept_code, assigned_role, worker_type, title, instructions, priority, status, created_at
          ) VALUES (?, ?, ?, ?, 'ai_worker', ?, ?, 8, 'queued', ?)`,
        )
        .run(uid('etask'), ventureUid, step.dept_code, step.role, step.title, step.instructions, now);
    }

    empireDb
      .prepare(
        `INSERT INTO emp_workforce_assignments (
          assign_uid, venture_uid, dept_code, worker_type, role_or_person_label, responsibility, status, created_at
        ) VALUES (?, ?, 'DEPT_08', 'human_approver', 'Venture Administrator', 'Approves contracts, capital deployment, legal filings, and parent catalog sync', 'assigned', ?)`,
      )
      .run(uid('ewrk'), ventureUid, now);

    recordHistory(
      ventureUid,
      params.actor,
      'venture_created',
      `Approved venture "${params.ventureName}" with ${params.launchPlan.length} queued departmental launch tasks.`,
    );
  });
  tx();

  if (params.source2070OppUid) {
    syncVentureFeedbackTo2070(ventureUid);
  }
  return ventureUid;
}

export function registerFinditEmpireRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
): void {
  initEmpireSchema();
  seedEmpireBaseline();

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Overview endpoint (Non-PII telemetry across all 12 departments, portfolio & bridges)
  app.get('/api/empire/overview', (_req, res) => {
    try {
      const rate = getUsdToEtbRate();
      const departments = empireDb.prepare('SELECT * FROM emp_departments ORDER BY dept_number ASC').all();
      const intake2070 = empireDb.prepare('SELECT * FROM emp_intake_2070 ORDER BY updated_at DESC LIMIT 40').all();
      const ventures = empireDb.prepare('SELECT * FROM emp_ventures ORDER BY updated_at DESC LIMIT 40').all() as Array<
        Record<string, unknown>
      >;
      const brands = empireDb.prepare('SELECT * FROM emp_brands ORDER BY created_at DESC LIMIT 40').all();
      const offerings = empireDb.prepare('SELECT * FROM emp_products_services ORDER BY created_at DESC LIMIT 60').all();
      const crmSales = empireDb.prepare('SELECT * FROM emp_crm_sales ORDER BY updated_at DESC LIMIT 60').all();
      const suppliers = empireDb.prepare('SELECT * FROM emp_suppliers_logistics ORDER BY created_at DESC LIMIT 60').all();
      const campaigns = empireDb.prepare('SELECT * FROM emp_campaigns ORDER BY created_at DESC LIMIT 40').all();
      const tasks = empireDb.prepare('SELECT * FROM emp_tasks ORDER BY priority DESC, created_at DESC LIMIT 80').all();
      const financials = empireDb.prepare('SELECT * FROM emp_financials ORDER BY recorded_at DESC LIMIT 60').all();
      const expansionPlans = empireDb.prepare('SELECT * FROM emp_expansion_plans ORDER BY created_at DESC LIMIT 40').all();
      const workforce = empireDb.prepare('SELECT * FROM emp_workforce_assignments ORDER BY created_at DESC LIMIT 60').all();
      const approvals = empireDb.prepare('SELECT * FROM emp_approvals ORDER BY created_at DESC LIMIT 60').all();
      const history = empireDb.prepare('SELECT * FROM emp_history_records ORDER BY created_at DESC LIMIT 60').all();
      const scheduler = empireDb.prepare("SELECT * FROM emp_scheduler_state WHERE worker_key = 'empire_ops_loop'").get();

      const totalRevenueUsd = ventures.reduce((s, v) => s + num(v.verified_revenue_usd), 0);
      const totalExpensesUsd = ventures.reduce((s, v) => s + num(v.verified_expenses_usd), 0);
      const pendingApprovalsCount = (approvals as Array<Record<string, unknown>>).filter((a) => a.status === 'pending').length;

      res.json({
        ok: true,
        platformName: 'FINDIT EMPIRE',
        subtitle: 'Global Business Creation, Ownership & Operations Network (Child Platform #2)',
        globalAutomationsStopped: isEcosystemAutomationsStopped(),
        architectureHierarchy: {
          parent: 'FINDIT ETHIO (Connects the Commercial World)',
          child1: 'FINDIT 2070 (Discovers & Designs)',
          child2: 'FINDIT EMPIRE (Builds & Operates)',
        },
        exchangeRateEtbPerUsd: rate,
        kpis: {
          departments_count: departments.length,
          active_ventures: ventures.length,
          pending_2070_intakes: (intake2070 as Array<Record<string, unknown>>).filter((i) => i.status === 'awaiting_approval').length,
          pending_approvals: pendingApprovalsCount,
          queued_tasks: (tasks as Array<Record<string, unknown>>).filter((t) => t.status === 'queued').length,
          verified_revenue_usd: Number(totalRevenueUsd.toFixed(2)),
          verified_expenses_usd: Number(totalExpensesUsd.toFixed(2)),
          net_profit_usd: Number((totalRevenueUsd - totalExpensesUsd).toFixed(2)),
        },
        departments,
        intake2070,
        ventures,
        brands,
        offerings,
        crmSales,
        suppliers,
        campaigns,
        tasks,
        financials,
        expansionPlans,
        workforce,
        approvals,
        history,
        scheduler,
        feed2070: read2070VerifiedFeed(),
        parentAuthorizedFeed: readParentAuthorizedFeed(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load FINDIT EMPIRE overview.' });
    }
  });

  // 1. Submit Verified Opportunity from FINDIT 2070 -> Evaluate -> Proposal + Launch Plan -> Approval Request
  app.post('/api/empire/admin/intake-2070', ...adminOnly, async (req, res) => {
    const oppUid = cap(req.body?.opp_uid, 80);
    if (!oppUid) return res.status(400).json({ ok: false, error: 'FINDIT 2070 opp_uid is required.' });

    const existing = empireDb
      .prepare('SELECT intake_uid, status FROM emp_intake_2070 WHERE source_opp_uid = ? LIMIT 1')
      .get(oppUid) as { intake_uid: string; status: string } | undefined;
    if (existing) {
      return res.status(409).json({
        ok: false,
        error: `Opportunity ${oppUid} is already submitted to FINDIT EMPIRE (${existing.intake_uid} · ${existing.status}).`,
      });
    }

    const opp = findit2070AutoDb
      .prepare('SELECT * FROM f2070_opportunities WHERE opp_uid = ?')
      .get(oppUid) as Record<string, unknown> | undefined;
    if (!opp) return res.status(404).json({ ok: false, error: 'Opportunity not found in FINDIT 2070 database.' });

    const evalRes = await evaluateOpportunityProposal({
      title: String(opp.title || 'Opportunity'),
      sector: String(opp.sector || 'Commercial'),
      evidence_note: String(opp.evidence_note || ''),
      demand_score: num(opp.demand_score, 65),
      estimated_capital_etb: num(opp.capital_estimate_etb, 0),
      estimated_margin_pct: num(opp.estimated_margin_pct, 18),
    });

    const intakeUid = uid('eint');
    const approvalUid = uid('eapr');
    const now = new Date().toISOString();

    const tx = empireDb.transaction(() => {
      empireDb
        .prepare(
          `INSERT INTO emp_intake_2070 (
            intake_uid, source_opp_uid, source_title, sector, demand_score, source_evidence,
            estimated_capital_usd, projected_monthly_usd, expected_margin_pct, risk_rating,
            business_proposal, launch_plan_json, evaluation_provider, approval_uid, status, submitted_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_approval', ?, ?)`,
        )
        .run(
          intakeUid,
          oppUid,
          cap(opp.title, 180),
          cap(opp.sector, 80),
          Math.round(num(opp.demand_score, 65)),
          cap(opp.evidence_note, 380),
          evalRes.estimatedCapitalUsd,
          evalRes.projectedMonthlyUsd,
          num(opp.estimated_margin_pct, 18),
          evalRes.riskRating,
          evalRes.proposal,
          JSON.stringify(evalRes.launchPlan),
          evalRes.provider,
          approvalUid,
          now,
          now,
        );

      empireDb
        .prepare(
          `INSERT INTO emp_approvals (
            approval_uid, approval_type, intake_uid, title, details,
            capital_or_commit_usd, requested_by_dept, status, created_at
          ) VALUES (?, 'venture_launch', ?, ?, ?, ?, 'DEPT_01', 'pending', ?)`,
        )
        .run(
          approvalUid,
          intakeUid,
          `Launch Venture from FINDIT 2070: ${cap(opp.title, 120)}`,
          evalRes.proposal.slice(0, 480),
          evalRes.estimatedCapitalUsd,
          now,
        );

      recordHistory('', 'FINDIT 2070 Bridge', 'intake_submitted', `Evaluated 2070 opportunity "${cap(opp.title, 80)}" and queued human approval ${approvalUid}.`);
    });
    tx();

    res.status(201).json({
      ok: true,
      intake_uid: intakeUid,
      approval_uid: approvalUid,
      status: 'awaiting_approval',
      proposal: evalRes.proposal,
    });
  });

  // 2. Propose a Brand-New Venture via Venture Studio (still enforces human approval before operating!)
  app.post('/api/empire/admin/ventures/propose', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const name = cap(b.venture_name, 140);
    const model = cap(b.business_model, 240);
    const targetMarket = cap(b.target_market, 120) || 'Ethiopia & Global';
    const capUsd = Math.max(0, num(b.estimated_capital_usd, 0));
    if (!name || !model) {
      return res.status(400).json({ ok: false, error: 'Venture name and business model are required.' });
    }

    const dup = empireDb.prepare('SELECT venture_uid FROM emp_ventures WHERE LOWER(venture_name) = LOWER(?) LIMIT 1').get(name);
    if (dup) return res.status(409).json({ ok: false, error: `A venture named "${name}" already exists.` });

    const intakeUid = uid('eint');
    const approvalUid = uid('eapr');
    const now = new Date().toISOString();
    const launchPlan = [
      { dept_code: 'DEPT_01', role: 'Venture Architect', title: `Finalize brand & ownership charter for ${name}`, instructions: model },
      { dept_code: 'DEPT_02', role: 'Business Builder', title: `Create storefront & product catalog skeleton for ${name}`, instructions: 'Prepare modular digital/commerce store.' },
      { dept_code: 'DEPT_07', role: 'Investment Analyst', title: `Validate unit economics for ${name}`, instructions: `Check $${capUsd} capital budget & break-even.` },
    ];

    const tx = empireDb.transaction(() => {
      empireDb
        .prepare(
          `INSERT INTO emp_intake_2070 (
            intake_uid, source_opp_uid, source_title, sector, demand_score, source_evidence,
            estimated_capital_usd, projected_monthly_usd, expected_margin_pct, risk_rating,
            business_proposal, launch_plan_json, evaluation_provider, approval_uid, status, submitted_at, updated_at
          ) VALUES (?, '', ?, ?, 80, 'Direct Venture Studio Proposal', ?, 0, 20, 'medium', ?, ?, 'venture_studio_manual', ?, 'awaiting_approval', ?, ?)`,
        )
        .run(intakeUid, name, cap(b.sector, 80) || 'Venture Studio', capUsd, model, JSON.stringify(launchPlan), approvalUid, now, now);

      empireDb
        .prepare(
          `INSERT INTO emp_approvals (
            approval_uid, approval_type, intake_uid, title, details, capital_or_commit_usd,
            requested_by_dept, status, created_at
          ) VALUES (?, 'venture_launch', ?, ?, ?, ?, 'DEPT_01', 'pending', ?)`,
        )
        .run(approvalUid, intakeUid, `Approve New Venture: ${name}`, model, capUsd, now);

      recordHistory('', 'Venture Studio', 'venture_proposed', `Proposed "${name}" ($${capUsd} cap); pending human approval.`);
    });
    tx();

    res.status(201).json({ ok: true, intake_uid: intakeUid, approval_uid: approvalUid, status: 'awaiting_approval' });
  });

  // 3. Human Approval Workflow (Legal reg, capital deployment, contracts, venture launches, financial transfers)
  app.post('/api/empire/admin/approvals', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const approvalType = cap(b.approval_type, 40);
    const title = cap(b.title, 160);
    const details = cap(b.details, 500);
    if (!title || !details || !(RESTRICTED_APPROVAL_TYPES as readonly string[]).includes(approvalType)) {
      return res.status(400).json({ ok: false, error: 'Valid approval_type, title, and details are required.' });
    }
    const approvalUid = uid('eapr');
    empireDb
      .prepare(
        `INSERT INTO emp_approvals (
          approval_uid, approval_type, venture_uid, title, details, capital_or_commit_usd,
          requested_by_dept, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      )
      .run(
        approvalUid,
        approvalType,
        cap(b.venture_uid, 60),
        title,
        details,
        Math.max(0, num(b.capital_or_commit_usd, 0)),
        cap(b.requested_by_dept, 20) || 'DEPT_07',
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, approval_uid: approvalUid });
  });

  app.post('/api/empire/admin/approvals/:approvalUid/decide', ...adminOnly, (req, res) => {
    const approvalUid = cap(req.params.approvalUid, 60);
    const decision = cap(req.body?.decision, 16);
    const note = cap(req.body?.note, 300);
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ ok: false, error: 'Decision must be approve or reject.' });
    }

    const apr = empireDb.prepare('SELECT * FROM emp_approvals WHERE approval_uid = ?').get(approvalUid) as
      | Record<string, unknown>
      | undefined;
    if (!apr) return res.status(404).json({ ok: false, error: 'Approval request not found.' });
    if (String(apr.status) !== 'pending') {
      return res.status(409).json({ ok: false, error: `Approval already decided (${String(apr.status)}).` });
    }

    const now = new Date().toISOString();
    const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
    empireDb
      .prepare("UPDATE emp_approvals SET status = ?, decision_note = ?, decided_by = 'admin', decided_at = ? WHERE approval_uid = ?")
      .run(nextStatus, note, now, approvalUid);

    let createdVentureUid = '';
    if (String(apr.approval_type) === 'venture_launch' && String(apr.intake_uid)) {
      const intake = empireDb.prepare('SELECT * FROM emp_intake_2070 WHERE intake_uid = ?').get(String(apr.intake_uid)) as
        | Record<string, unknown>
        | undefined;
      if (intake) {
        if (decision === 'approve') {
          let launchPlan: Array<{ dept_code: string; role: string; title: string; instructions: string }> = [];
          try {
            launchPlan = JSON.parse(String(intake.launch_plan_json || '[]')) as typeof launchPlan;
          } catch {
            launchPlan = [];
          }
          createdVentureUid = instantiateApprovedVenture({
            ventureName: String(intake.source_title),
            businessModel: String(intake.business_proposal),
            targetMarket: 'Ethiopia & Global',
            approvedCapitalUsd: num(intake.estimated_capital_usd, 0),
            sourceIntakeUid: String(intake.intake_uid),
            source2070OppUid: String(intake.source_opp_uid || ''),
            launchPlan,
            actor: 'Human Administrator',
          });
          empireDb
            .prepare("UPDATE emp_intake_2070 SET status = 'approved_operating', venture_uid = ?, updated_at = ? WHERE intake_uid = ?")
            .run(createdVentureUid, now, String(intake.intake_uid));
        } else {
          empireDb
            .prepare("UPDATE emp_intake_2070 SET status = 'rejected', updated_at = ? WHERE intake_uid = ?")
            .run(now, String(intake.intake_uid));
          recordHistory('', 'Human Administrator', 'intake_rejected', `Rejected venture launch for "${String(intake.source_title)}". ${note}`);
        }
      }
    } else if (String(apr.venture_uid)) {
      recordHistory(String(apr.venture_uid), 'Human Administrator', `approval_${nextStatus}`, `${String(apr.approval_type)}: ${String(apr.title)} (${nextStatus}).`);
    }

    res.json({ ok: true, approval_uid: approvalUid, status: nextStatus, venture_uid: createdVentureUid || undefined });
  });

  // 4. Product Factory & Business Builder Offerings
  app.post('/api/empire/admin/offerings', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const title = cap(b.title, 160);
    if (!ventureUid || !title) return res.status(400).json({ ok: false, error: 'Venture and offering title are required.' });
    const v = empireDb.prepare('SELECT venture_uid FROM emp_ventures WHERE venture_uid = ?').get(ventureUid);
    if (!v) return res.status(404).json({ ok: false, error: 'Venture not found.' });

    const offUid = uid('eoff');
    empireDb
      .prepare(
        `INSERT INTO emp_products_services (
          offering_uid, venture_uid, title, offering_type, unit_price_usd, cogs_usd, build_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'ready_for_review', ?)`,
      )
      .run(
        offUid,
        ventureUid,
        title,
        cap(b.offering_type, 40) || 'physical_product',
        Math.max(0, num(b.unit_price_usd, 0)),
        Math.max(0, num(b.cogs_usd, 0)),
        new Date().toISOString(),
      );
    recordHistory(ventureUid, 'Product Factory', 'offering_created', `Built offering proposal "${title}".`);
    res.status(201).json({ ok: true, offering_uid: offUid });
  });

  // 5. Sales Corporation CRM, Suppliers/Logistics, Campaigns & Expansion
  app.post('/api/empire/admin/crm', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const accountName = cap(b.account_name, 140);
    if (!ventureUid || !accountName) return res.status(400).json({ ok: false, error: 'Venture and customer/partner account name required.' });
    const crmUid = uid('ecrm');
    const now = new Date().toISOString();
    empireDb
      .prepare(
        `INSERT INTO emp_crm_sales (
          crm_uid, venture_uid, account_name, contact_channel, opportunity_type, pipeline_value_usd, stage, next_action, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'lead', ?, ?, ?)`,
      )
      .run(
        crmUid,
        ventureUid,
        accountName,
        cap(b.contact_channel, 120) || 'FINDIT Authorized Inquiry',
        cap(b.opportunity_type, 60) || 'B2B Buyer',
        Math.max(0, num(b.pipeline_value_usd, 0)),
        cap(b.next_action, 200) || 'Prepare quotation',
        now,
        now,
      );
    res.status(201).json({ ok: true, crm_uid: crmUid });
  });

  app.post('/api/empire/admin/suppliers', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const supplierName = cap(b.supplier_name, 140);
    if (!ventureUid || !supplierName) return res.status(400).json({ ok: false, error: 'Venture and supplier name required.' });
    const supUid = uid('esup');
    empireDb
      .prepare(
        `INSERT INTO emp_suppliers_logistics (
          sup_log_uid, venture_uid, supplier_name, origin_city_country, shipping_corridor, moq, verification_status, source_reference, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'verified_source', ?, ?)`,
      )
      .run(
        supUid,
        ventureUid,
        supplierName,
        cap(b.origin_city_country, 100) || 'Addis Ababa, Ethiopia',
        cap(b.shipping_corridor, 100) || 'Domestic & Regional',
        cap(b.moq, 60) || '1 unit',
        cap(b.source_reference, 200) || 'Authorized Parent Marketplace',
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, sup_log_uid: supUid });
  });

  app.post('/api/empire/admin/expansion', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const country = cap(b.target_country, 80);
    if (!ventureUid || !country) return res.status(400).json({ ok: false, error: 'Venture and target country/market required.' });
    const expUid = uid('eexp');
    const aprUid = uid('eapr');
    const now = new Date().toISOString();
    const setupUsd = Math.max(0, num(b.estimated_setup_usd, 0));

    empireDb
      .prepare(
        `INSERT INTO emp_expansion_plans (
          exp_uid, venture_uid, target_country, entry_model, compliance_notes, estimated_setup_usd, approval_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'awaiting_approval', ?)`,
      )
      .run(
        expUid,
        ventureUid,
        country,
        cap(b.entry_model, 100) || 'Cross-Border Distribution Partner',
        cap(b.compliance_notes, 300) || 'Customs & local tax review pending human sign-off',
        setupUsd,
        now,
      );

    empireDb
      .prepare(
        `INSERT INTO emp_approvals (
          approval_uid, approval_type, venture_uid, title, details, capital_or_commit_usd,
          requested_by_dept, status, created_at
        ) VALUES (?, 'major_external_commitment', ?, ?, ?, ?, 'DEPT_12', 'pending', ?)`,
      )
      .run(
        aprUid,
        ventureUid,
        `Market Expansion to ${country}`,
        cap(b.compliance_notes, 300) || `Authorize expansion entry model: ${cap(b.entry_model, 100) || 'Partner distribution'}`,
        setupUsd,
        now,
      );

    res.status(201).json({ ok: true, exp_uid: expUid, approval_uid: aprUid });
  });

  // 6. Human Workforce & AI Worker Assignments
  app.post('/api/empire/admin/workforce', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const deptCode = cap(b.dept_code, 20).toUpperCase() || 'DEPT_08';
    const label = cap(b.role_or_person_label, 120);
    const responsibility = cap(b.responsibility, 260);
    if (!ventureUid || !label || !responsibility) {
      return res.status(400).json({ ok: false, error: 'Venture, role/person label, and responsibility are required.' });
    }
    const aUid = uid('ewrk');
    empireDb
      .prepare(
        `INSERT INTO emp_workforce_assignments (
          assign_uid, venture_uid, dept_code, worker_type, role_or_person_label, responsibility, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'assigned', ?)`,
      )
      .run(
        aUid,
        ventureUid,
        deptCode,
        b.worker_type === 'human_professional' ? 'human_professional' : 'ai_worker',
        label,
        responsibility,
        new Date().toISOString(),
      );
    res.status(201).json({ ok: true, assign_uid: aUid });
  });

  // 7. Execute Persistent Operational Task & Update Venture Lessons
  app.post('/api/empire/admin/tasks/:taskUid/execute', ...adminOnly, (req, res) => {
    const taskUid = cap(req.params.taskUid, 60);
    const task = empireDb.prepare('SELECT * FROM emp_tasks WHERE task_uid = ?').get(taskUid) as
      | Record<string, unknown>
      | undefined;
    if (!task) return res.status(404).json({ ok: false, error: 'Task not found.' });

    const now = new Date().toISOString();
    const resultSummary =
      cap(req.body?.result_summary, 400) ||
      `Completed "${String(task.title)}" inside ${String(task.dept_code)} by ${String(task.assigned_role)} using authorized Parent & 2070 telemetry.`;

    empireDb
      .prepare("UPDATE emp_tasks SET status = 'completed', result_summary = ?, completed_at = ? WHERE task_uid = ?")
      .run(resultSummary, now, taskUid);

    if (String(task.venture_uid)) {
      recordHistory(String(task.venture_uid), String(task.assigned_role), 'task_completed', resultSummary);
      syncVentureFeedbackTo2070(String(task.venture_uid));
    }
    res.json({ ok: true, task_uid: taskUid, status: 'completed', result_summary: resultSummary });
  });

  // 8. Financial Ledger (Verified Revenue requires payment_or_approval_ref; Expenses/Capital tracked cleanly)
  app.post('/api/empire/admin/financials', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const ventureUid = cap(b.venture_uid, 60);
    const entryType = cap(b.entry_type, 32);
    const amountUsd = num(b.amount_usd, 0);
    const desc = cap(b.description, 240);
    const ref = cap(b.payment_or_approval_ref, 120);

    if (!ventureUid || !['verified_revenue', 'expense'].includes(entryType) || amountUsd <= 0 || !desc) {
      return res.status(400).json({ ok: false, error: 'Venture, valid entry_type, positive USD amount, and description are required.' });
    }
    if (entryType === 'verified_revenue' && !ref) {
      return res.status(400).json({ ok: false, error: 'Verified payment reference is mandatory before recording venture revenue.' });
    }

    const v = empireDb.prepare('SELECT venture_uid FROM emp_ventures WHERE venture_uid = ?').get(ventureUid);
    if (!v) return res.status(404).json({ ok: false, error: 'Venture not found.' });

    const rate = getUsdToEtbRate();
    const finUid = uid('efin');
    empireDb
      .prepare(
        `INSERT INTO emp_financials (
          fin_uid, venture_uid, entry_type, amount_usd, amount_etb, description, payment_or_approval_ref, verified, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        finUid,
        ventureUid,
        entryType,
        Number(amountUsd.toFixed(2)),
        Math.round(amountUsd * rate),
        desc,
        ref,
        entryType === 'verified_revenue' ? 1 : 0,
        new Date().toISOString(),
      );

    recomputeVenturePnL(ventureUid);
    recordHistory(ventureUid, 'Business Performance (Dept 11)', entryType, `${desc}: $${amountUsd.toFixed(2)} USD (Ref: ${ref || 'Expense'})`);
    syncVentureFeedbackTo2070(ventureUid);

    res.status(201).json({ ok: true, fin_uid: finUid });
  });

  // 9. Update Venture Lessons Learned & Sync Performance Feedback Back to FINDIT 2070
  app.patch('/api/empire/admin/ventures/:ventureUid/lessons', ...adminOnly, (req, res) => {
    const ventureUid = cap(req.params.ventureUid, 60);
    const lessons = cap(req.body?.lessons_learned, 600);
    const stage = cap(req.body?.operational_stage, 48);
    if (!lessons) return res.status(400).json({ ok: false, error: 'Lessons learned summary is required.' });

    const info = empireDb
      .prepare(
        `UPDATE emp_ventures
         SET lessons_learned = ?,
             operational_stage = COALESCE(NULLIF(?, ''), operational_stage),
             updated_at = ?
         WHERE venture_uid = ?`,
      )
      .run(lessons, stage, new Date().toISOString(), ventureUid);
    if (!info.changes) return res.status(404).json({ ok: false, error: 'Venture not found.' });

    syncVentureFeedbackTo2070(ventureUid);
    recordHistory(ventureUid, 'Business Performance', 'feedback_synced_2070', `Returned performance data & lessons to FINDIT 2070: ${lessons.slice(0, 140)}`);
    res.json({ ok: true, venture_uid: ventureUid, synced: true });
  });
}

let empireTimer: ReturnType<typeof setInterval> | null = null;

export function startFinditEmpireScheduler(): void {
  if (empireTimer) return;
  const tick = () => {
    try {
      if (isEcosystemAutomationsStopped()) {
        empireDb
          .prepare("UPDATE emp_scheduler_state SET last_summary = ? WHERE worker_key = 'empire_ops_loop'")
          .run('PAUSED BY FINDIT ∞ GLOBAL STOP ALL AUTOMATIONS');
        return;
      }
      const queued = safeScalar(empireDb, "SELECT COUNT(*) AS val FROM emp_tasks WHERE status = 'queued'");
      const pendingApr = safeScalar(empireDb, "SELECT COUNT(*) AS val FROM emp_approvals WHERE status = 'pending'");
      const activeVen = safeScalar(empireDb, 'SELECT COUNT(*) AS val FROM emp_ventures');
      empireDb
        .prepare(
          `UPDATE emp_scheduler_state
           SET last_run_at = ?, run_count = run_count + 1, last_summary = ?
           WHERE worker_key = 'empire_ops_loop'`,
        )
        .run(
          new Date().toISOString(),
          `Active ventures: ${activeVen} · Queued dept tasks: ${queued} · Pending human approvals: ${pendingApr}`,
        );
    } catch (err) {
      console.error('[FINDIT EMPIRE SCHEDULER] Non-fatal tick error:', err);
    }
  };
  setTimeout(tick, 12_000);
  empireTimer = setInterval(tick, 15 * 60_000);
}
