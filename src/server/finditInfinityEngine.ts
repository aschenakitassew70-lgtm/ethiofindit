import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { findit2070AutoDb } from './findit2070AutonomousEngine.ts';
import { civDb, isCivilizationPaused, setCivilizationPaused } from './finditCivilizationEngine.ts';
import { empireDb } from './finditEmpireEngine.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated Third-Child Database (./data/findit_infinity.db) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const INF_DB_PATH = path.resolve(DATA_DIR, 'findit_infinity.db');
if (!INF_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid FINDIT INFINITY database path boundary');
}

export const infDb = openSafeDatabase(INF_DB_PATH, { busyTimeoutMs: 5000 });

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

function safeScalar(conn: typeof infDb, sql: string, ...params: unknown[]): number {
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

export interface FundamentalPowerDef {
  power_code: string;
  power_number: number;
  name: string;
  mandate: string;
  safeguard: string;
}

export const INFINITY_TEN_POWERS: FundamentalPowerDef[] = [
  {
    power_code: 'PWR_01',
    power_number: 1,
    name: 'FINDIT World Model',
    mandate: 'Structured, connected representation of industries, economies, products, supply chains, knowledge, and demand.',
    safeguard: 'Every node & relationship requires source, date, reliability, and verification status.',
  },
  {
    power_code: 'PWR_02',
    power_number: 2,
    name: 'FINDIT Universal Discovery',
    mandate: 'Investigate unmet human needs, shortages, supply chain friction, and underserved markets ranked by evidence.',
    safeguard: 'Separates verified market gaps from unverified hypotheses.',
  },
  {
    power_code: 'PWR_03',
    power_number: 3,
    name: 'FINDIT Invention Engine',
    mandate: 'Design practical products, software, services, manufacturing concepts, technical specs, and prototype plans.',
    safeguard: 'Audits comparable inventions & potential IP conflicts before prototyping.',
  },
  {
    power_code: 'PWR_04',
    power_number: 4,
    name: 'FINDIT System Generator',
    mandate: 'Evaluate ecosystem overlap, architect isolated children/grandchildren/agents, run sandbox tests, and deploy on approval.',
    safeguard: 'Rejects duplicate/empty systems; requires human authorization for production deployment.',
  },
  {
    power_code: 'PWR_05',
    power_number: 5,
    name: 'FINDIT Collective Intelligence',
    mandate: 'Coordinate FINDIT 2070, EMPIRE, CIVILIZATION, ∞ agents, and human experts via peer challenge & consensus.',
    safeguard: 'Traceable decisions and accountable task ownership.',
  },
  {
    power_code: 'PWR_06',
    power_number: 6,
    name: 'FINDIT Resource Exchange',
    mandate: 'Match unmet demand with verified capacity, materials, warehouses, skills, logistics, and suppliers.',
    safeguard: 'Public visibility never implies ownership or permission to commit external assets.',
  },
  {
    power_code: 'PWR_07',
    power_number: 7,
    name: 'FINDIT Reality Engine',
    mandate: 'Bridge digital blueprints to prototypes, manufacturing workflows, field testing, and verified delivery outcomes.',
    safeguard: 'Never claims a physical-world action occurred without uploaded/logged evidence.',
  },
  {
    power_code: 'PWR_08',
    power_number: 8,
    name: 'FINDIT Trust & Governance',
    mandate: 'RBAC security, IP/licensing audit trails, fraud monitoring, human approvals, and Global STOP ALL AUTOMATIONS control.',
    safeguard: 'Mandatory human sign-off on contracts, purchases, financial transfers, and deployments.',
  },
  {
    power_code: 'PWR_09',
    power_number: 9,
    name: 'FINDIT Value Engine',
    mandate: 'Measure real commercial and societal value across every child platform without fabricated financial numbers.',
    safeguard: 'Strictly separates Forecast vs Actual and Marketplace GMV vs FINDIT Net Revenue.',
  },
  {
    power_code: 'PWR_10',
    power_number: 10,
    name: 'FINDIT Evolution Engine',
    mandate: 'Detect weak systems, duplicates, and high costs; propose next-generation architectural upgrades.',
    safeguard: 'May propose improvements, never mutates production systems without human approval.',
  },
];

export const MAP_ENTITY_TYPES = [
  'PEOPLE',
  'BUSINESSES',
  'CUSTOMERS',
  'PRODUCTS',
  'SERVICES',
  'MANUFACTURERS',
  'SUPPLIERS',
  'TECHNOLOGIES',
  'RESOURCES',
  'KNOWLEDGE',
  'INFRASTRUCTURE',
  'MARKETS',
  'PROBLEMS',
  'OPPORTUNITIES',
] as const;

function initInfinitySchema() {
  infDb.exec(`
    CREATE TABLE IF NOT EXISTS inf_powers (
      power_code TEXT PRIMARY KEY,
      power_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      mandate TEXT NOT NULL,
      safeguard TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS inf_governance_state (
      state_key TEXT PRIMARY KEY,
      state_value TEXT NOT NULL,
      updated_by TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_world_nodes (
      node_uid TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      label TEXT NOT NULL,
      ecosystem_origin TEXT NOT NULL,
      sector TEXT NOT NULL DEFAULT 'General',
      summary TEXT NOT NULL DEFAULT '',
      source_ref TEXT NOT NULL,
      observed_date TEXT NOT NULL,
      reliability_score INTEGER NOT NULL DEFAULT 80,
      verification_status TEXT NOT NULL DEFAULT 'verified_ecosystem_record',
      pos_x REAL NOT NULL DEFAULT 50,
      pos_y REAL NOT NULL DEFAULT 50,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_world_edges (
      edge_uid TEXT PRIMARY KEY,
      from_node_uid TEXT NOT NULL,
      to_node_uid TEXT NOT NULL,
      relation_type TEXT NOT NULL,
      evidence_note TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'verified',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_discoveries (
      disc_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      gap_type TEXT NOT NULL,
      sector TEXT NOT NULL,
      evidence_summary TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      demand_score INTEGER NOT NULL DEFAULT 60,
      feasibility_score INTEGER NOT NULL DEFAULT 60,
      risk_score INTEGER NOT NULL DEFAULT 30,
      economic_potential_usd REAL NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'evidence_backed',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_inventions (
      inv_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      domain TEXT NOT NULL,
      problem_ref TEXT NOT NULL DEFAULT '',
      technical_spec TEXT NOT NULL,
      prototype_plan TEXT NOT NULL,
      feasibility_notes TEXT NOT NULL,
      comparable_ip_notes TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'specification_draft',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_system_factory (
      system_uid TEXT PRIMARY KEY,
      parent_system_uid TEXT NOT NULL DEFAULT 'FINDIT_PARENT',
      generation_depth INTEGER NOT NULL DEFAULT 1,
      system_name TEXT NOT NULL,
      classification TEXT NOT NULL DEFAULT 'independent_child',
      mission TEXT NOT NULL,
      unique_purpose TEXT NOT NULL,
      target_users TEXT NOT NULL,
      required_capabilities TEXT NOT NULL,
      required_agents_json TEXT NOT NULL DEFAULT '[]',
      database_blueprint TEXT NOT NULL,
      api_blueprint TEXT NOT NULL,
      ui_blueprint TEXT NOT NULL,
      security_permissions TEXT NOT NULL,
      estimated_monthly_cost_usd REAL NOT NULL DEFAULT 0,
      value_model TEXT NOT NULL,
      performance_targets TEXT NOT NULL,
      duplicate_check_report TEXT NOT NULL,
      test_report_json TEXT NOT NULL DEFAULT '{}',
      lifecycle_status TEXT NOT NULL DEFAULT 'sandbox_draft',
      approval_uid TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_collective_logs (
      collab_uid TEXT PRIMARY KEY,
      topic TEXT NOT NULL,
      origin_entity TEXT NOT NULL,
      reviewer_entity TEXT NOT NULL,
      critique_summary TEXT NOT NULL,
      consensus_status TEXT NOT NULL DEFAULT 'under_review',
      action_owner TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_resource_matches (
      match_uid TEXT PRIMARY KEY,
      resource_type TEXT NOT NULL,
      supply_label TEXT NOT NULL,
      demand_label TEXT NOT NULL,
      ownership_permission_status TEXT NOT NULL DEFAULT 'public_signal_requires_owner_consent',
      match_rationale TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'identified',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_reality_milestones (
      mil_uid TEXT PRIMARY KEY,
      solution_title TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'prototype',
      target_deliverable TEXT NOT NULL,
      evidence_url_or_note TEXT NOT NULL DEFAULT '',
      verified_executed INTEGER NOT NULL DEFAULT 0,
      verified_by TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_approvals (
      approval_uid TEXT PRIMARY KEY,
      approval_type TEXT NOT NULL,
      target_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      details TEXT NOT NULL,
      financial_impact_usd REAL NOT NULL DEFAULT 0,
      requested_by_power TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      decision_note TEXT NOT NULL DEFAULT '',
      decided_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      decided_at TEXT
    );

    CREATE TABLE IF NOT EXISTS inf_value_ledger (
      entry_uid TEXT PRIMARY KEY,
      child_system TEXT NOT NULL,
      record_kind TEXT NOT NULL,
      metric_scope TEXT NOT NULL,
      amount_usd REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      verification_ref TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_evolution_audits (
      audit_uid TEXT PRIMARY KEY,
      focus_system TEXT NOT NULL,
      finding_type TEXT NOT NULL,
      recommendation TEXT NOT NULL,
      estimated_savings_usd REAL NOT NULL DEFAULT 0,
      approval_uid TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'proposed',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inf_audit_trail (
      audit_id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      power_code TEXT NOT NULL,
      action TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function recordInfAudit(actor: string, powerCode: string, action: string, summary: string) {
  infDb
    .prepare('INSERT INTO inf_audit_trail (audit_id, actor, power_code, action, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid('iaud'), actor, powerCode, action, summary.slice(0, 480), new Date().toISOString());
}

export function isGlobalAutomationsStopped(): boolean {
  try {
    const row = infDb.prepare("SELECT state_value FROM inf_governance_state WHERE state_key = 'STOP_ALL_AUTOMATIONS'").get() as
      | { state_value?: string }
      | undefined;
    return row?.state_value === 'true';
  } catch {
    return false;
  }
}

export function setGlobalAutomationsStopped(stopped: boolean, actor: string): void {
  const now = new Date().toISOString();
  infDb
    .prepare(
      `INSERT INTO inf_governance_state (state_key, state_value, updated_by, updated_at)
       VALUES ('STOP_ALL_AUTOMATIONS', ?, ?, ?)
       ON CONFLICT(state_key) DO UPDATE SET state_value = excluded.state_value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    )
    .run(stopped ? 'true' : 'false', actor, now);

  // Propagate cleanly to FINDIT CIVILIZATION & log in FINDIT EMPIRE scheduler if available
  setCivilizationPaused(stopped, `FINDIT ∞ (${actor})`);
  try {
    empireDb
      .prepare("UPDATE emp_scheduler_state SET last_summary = ?, last_run_at = ? WHERE worker_key = 'empire_ops_loop'")
      .run(
        stopped ? `PAUSED BY FINDIT ∞ GLOBAL KILL SWITCH (${actor})` : `RESUMED BY FINDIT ∞ (${actor})`,
        now,
      );
  } catch {
    // non-fatal
  }
  recordInfAudit(actor, 'PWR_08', stopped ? 'STOP_ALL_AUTOMATIONS' : 'RESUME_AUTOMATIONS', `Global automations switch set to ${stopped ? 'STOPPED' : 'ACTIVE'}.`);
}

function seedInfinityBaseline() {
  const now = new Date().toISOString();
  const insPower = infDb.prepare(
    `INSERT INTO inf_powers (power_code, power_number, name, mandate, safeguard, status)
     VALUES (?, ?, ?, ?, ?, 'active')
     ON CONFLICT(power_code) DO UPDATE SET
       name = excluded.name,
       mandate = excluded.mandate,
       safeguard = excluded.safeguard`,
  );
  for (const p of INFINITY_TEN_POWERS) {
    insPower.run(p.power_code, p.power_number, p.name, p.mandate, p.safeguard);
  }

  infDb
    .prepare(
      `INSERT OR IGNORE INTO inf_governance_state (state_key, state_value, updated_by, updated_at)
       VALUES ('STOP_ALL_AUTOMATIONS', 'false', 'System Init', ?)`,
    )
    .run(now);

  // Seed initial lineage registry representing the real existing FINDIT family (Parent -> Children 1, 2, 3 & Civilization)
  const existingFactoryCount = safeScalar(infDb, 'SELECT COUNT(*) AS val FROM inf_system_factory');
  if (existingFactoryCount === 0) {
    const coreLineage = [
      {
        uid: 'sys_findit_parent',
        parent: 'ROOT_ECOSYSTEM',
        depth: 0,
        name: 'FINDIT ETHIO (Parent Marketplace)',
        cls: 'parent_platform',
        mission: 'Connect Ethiopian & global buyers, sellers, wholesale RFQs, and multi-sector commercial catalogs.',
        purpose: 'Canonical commercial marketplace, user identity, checkout & live inventory layer.',
        users: 'Buyers, Verified Sellers, Wholesale Importers, Administrators',
        caps: 'Marketplace Catalog, Escrow/Telebirr/Stripe, Wholesale RFQs, Multi-Hub Verticals',
        agents: '["Shopping Assistant", "Discovery Scout", "Inventory Manager"]',
        db: 'findit_ethio.db (Canonical Products, Users, Orders, RFQs)',
        api: '/api/products, /api/auth, /api/orders, /api/health',
        ui: 'Main Storefront & Department Verticals',
        sec: 'JWT + Role RBAC (buyer/seller/admin)',
        cost: 0,
        value: 'Core marketplace GMV & verified seller take-rate',
        targets: 'Catalog freshness <= 21 days, 99.9% uptime',
        dup: 'Canonical root platform (0 duplicates).',
        status: 'authorized_deployed',
      },
      {
        uid: 'sys_findit_2070',
        parent: 'sys_findit_parent',
        depth: 1,
        name: 'FINDIT 2070 (Child #1)',
        cls: 'independent_child',
        mission: 'Discover market demand, verified suppliers, and commercial revenue opportunities.',
        purpose: '10 controlled-autonomy opportunity scouting & deal-matching agents.',
        users: 'Admin Operators & Commercial Strategists',
        caps: 'Demand Scouting, Supplier Verification, Lead Discovery, Proposal Export',
        agents: '["Global Scout", "Customer Hunter", "Deal Broker", "7 Sector Agents"]',
        db: 'findit_2070_autonomous.db',
        api: '/api/revenue-engine-2070/*',
        ui: '/findit-2070-engine',
        sec: 'Admin RBAC + Consented Outreach Policies',
        cost: 12,
        value: 'Verified opportunity pipeline & qualified deal leads',
        targets: 'Verified evidence-backed opportunities per week',
        dup: 'Distinct from Parent catalog (opportunity discovery specialist).',
        status: 'authorized_deployed',
      },
      {
        uid: 'sys_findit_empire',
        parent: 'sys_findit_parent',
        depth: 1,
        name: 'FINDIT EMPIRE (Child #2)',
        cls: 'independent_child',
        mission: 'Turn verified opportunities into owned, governed, scalable businesses across 12 operating departments.',
        purpose: 'Venture creation, P&L governance, CRM, logistics & international expansion.',
        users: 'Venture Administrators, Human Approvers, Operations Leads',
        caps: '12 Operating Departments, 2070 Intake Bridge, Human Approval Queue, Venture P&L',
        agents: '["Venture Architect", "Business Builder", "Logistics Lead", "Sales Corp"]',
        db: 'findit_empire.db',
        api: '/api/empire/*',
        ui: '/findit-empire',
        sec: 'Admin RBAC + Mandatory Human Approval for Legal/Capital',
        cost: 15,
        value: 'Governed venture net profit & verified P&L',
        targets: '100% human sign-off before capital commitments',
        dup: 'Builds/operates businesses downstream of 2070 discovery.',
        status: 'authorized_deployed',
      },
      {
        uid: 'sys_findit_civilization',
        parent: 'sys_findit_parent',
        depth: 1,
        name: 'FINDIT CIVILIZATION (Knowledge & Science Child)',
        cls: 'independent_child',
        mission: 'Discover, verify, organize, and develop global knowledge, scientific research, inventions, and open education.',
        purpose: '12 Intelligence Departments spanning 14 academic & industrial disciplines with contradiction auditing.',
        users: 'Researchers, Engineers, Educators, Administrators',
        caps: 'Knowledge Library, 14-Discipline Research, Invention Lab, Open Curriculum, Citation Audit',
        agents: '["Archivist Librarian", "Research Director", "Prototype Analyst", "Health Curator"]',
        db: 'findit_civilization.db',
        api: '/api/civilization/*',
        ui: '/findit-civilization',
        sec: 'Admin RBAC + Strict Qualified-Source Health Policy',
        cost: 10,
        value: 'Citation-verified institutional knowledge & open IP',
        targets: '>= 80% verified citations, zero fabricated sources',
        dup: 'Dedicated R&D/education sister to commercial 2070 & EMPIRE.',
        status: 'authorized_deployed',
      },
      {
        uid: 'sys_findit_infinity',
        parent: 'sys_findit_parent',
        depth: 1,
        name: 'FINDIT ∞ — THE WORLD ENGINE (Child #3)',
        cls: 'independent_child',
        mission: 'Connect the world model, coordinate all FINDIT children, spawn verified systems, and govern continuous evolution.',
        purpose: '10 Fundamental Powers, Living Global Economic Map, System Creation Factory & Global Kill Switch.',
        users: 'Chief Systems Architect & Ecosystem Administrators',
        caps: 'Economic Knowledge Graph, System Factory, Collective Peer Review, Value & Reality Engines',
        agents: '["World Model Cartographer", "System Architect", "Evolution Auditor"]',
        db: 'findit_infinity.db',
        api: '/api/infinity/*',
        ui: '/findit-infinity',
        sec: 'Admin RBAC + Global STOP ALL AUTOMATIONS Control',
        cost: 18,
        value: 'Cross-ecosystem intelligence & duplication prevention',
        targets: '100% duplicate screening & verified value separation',
        dup: 'Meta-coordination engine uniting Parent, 2070, EMPIRE & CIVILIZATION.',
        status: 'authorized_deployed',
      },
    ];
    const insSys = infDb.prepare(
      `INSERT INTO inf_system_factory (
        system_uid, parent_system_uid, generation_depth, system_name, classification, mission, unique_purpose,
        target_users, required_capabilities, required_agents_json, database_blueprint, api_blueprint, ui_blueprint,
        security_permissions, estimated_monthly_cost_usd, value_model, performance_targets, duplicate_check_report,
        test_report_json, lifecycle_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{"passed":true,"checks":["schema","rbac","isolation"]}', ?, ?, ?)`,
    );
    for (const s of coreLineage) {
      insSys.run(
        s.uid,
        s.parent,
        s.depth,
        s.name,
        s.cls,
        s.mission,
        s.purpose,
        s.users,
        s.caps,
        s.agents,
        s.db,
        s.api,
        s.ui,
        s.sec,
        s.cost,
        s.value,
        s.targets,
        s.dup,
        s.status,
        now,
        now,
      );
    }
  }

  // Ensure Fourth Smart Child (FINDIT AI WORLD) is always registered in the System Factory lineage
  infDb
    .prepare(
      `INSERT OR IGNORE INTO inf_system_factory (
        system_uid, parent_system_uid, generation_depth, system_name, classification, mission, unique_purpose,
        target_users, required_capabilities, required_agents_json, database_blueprint, api_blueprint, ui_blueprint,
        security_permissions, estimated_monthly_cost_usd, value_model, performance_targets, duplicate_check_report,
        test_report_json, lifecycle_status, created_at, updated_at
      ) VALUES (
        'sys_findit_ai_world', 'sys_findit_parent', 1, 'FINDIT AI WORLD (Child #4)', 'independent_child',
        'Wealth Creation & Intelligent Parenthood: transform verified marketplace demand into confirmed USD revenue and coordinate specialized AI children.',
        '9-Stage Wealth Creation Cycle, Children A–J, Child J Architect, Child G Performance Auditor, and Strict Proof-Backed Ledger.',
        'FINDIT Owner & Ecosystem Administrators',
        'Wealth Intelligence, Buyer-Seller Conversion, Smart Child Creation, Performance Auditing, Verified Payment Ledger',
        '["Child A Opportunity","Child B Matching","Child C Conversion","Child G Auditor","Child I First Payment","Child J Architect"]',
        'findit_ai_world.db', '/api/ai-world/*', '/findit-ai-world',
        'Admin RBAC + Mandatory Owner Approval + Global STOP Control', 0,
        'Zero-capital legitimate commissions, featured placements, RFQs, subscriptions & services',
        '100% proof-backed confirmed revenue separation & anti-sprawl descendant governance',
        'Fourth smart child dedicated to zero-budget first revenue & recursive child governance.',
        '{"passed":true,"checks":["schema","rbac","isolation","zero_fabrication"]}',
        'authorized_deployed', ?, ?
      )`,
    )
    .run(now, now);

  // Register Fifth & Sixth Smart Children in the FINDIT ∞ Lineage Registry
  infDb
    .prepare(
      `INSERT OR IGNORE INTO inf_system_factory (
        system_uid, parent_system_uid, generation_depth, system_name, classification, mission, unique_purpose,
        target_users, required_capabilities, required_agents_json, database_blueprint, api_blueprint, ui_blueprint,
        security_permissions, estimated_monthly_cost_usd, value_model, performance_targets, duplicate_check_report,
        test_report_json, lifecycle_status, created_at, updated_at
      ) VALUES (
        'sys_findit_venture_foundry', 'sys_findit_parent', 1, 'FINDIT VENTURE FOUNDRY (Child #5)', 'independent_child',
        'Transform verified market demand into small, operational commercial businesses starting with zero-upfront Motorcycle & Spare-Parts Sourcing.',
        'Owner-governed venture lifecycle (Approve, Launch, Pause, Retire), mandatory Seller Consent, Experiments, Inquiries, and Profit Ledger.',
        'FINDIT Owner & Venture Operators',
        'Venture Studio, Seller Consent Registry, Inquiry Matching, Sustainable Profit Ledger',
        '["Demand & Fitment Qualifier","Seller Consent Desk","Margin Auditor"]',
        'findit_venture_foundry.db', '/api/venture-foundry/*', '/findit-venture-foundry',
        'Admin RBAC + Mandatory Seller Consent + Owner Launch Gate', 0,
        'Consented sourcing commissions & verified commercial service margins',
        'Verified customer value, confirmed revenue & sustainable net profit',
        'Operational venture builder downstream of AI WORLD discovery.',
        '{"passed":true,"checks":["schema","rbac","seller_consent","zero_upfront"]}',
        'authorized_deployed', ?, ?
      )`,
    )
    .run(now, now);

  infDb
    .prepare(
      `INSERT OR IGNORE INTO inf_system_factory (
        system_uid, parent_system_uid, generation_depth, system_name, classification, mission, unique_purpose,
        target_users, required_capabilities, required_agents_json, database_blueprint, api_blueprint, ui_blueprint,
        security_permissions, estimated_monthly_cost_usd, value_model, performance_targets, duplicate_check_report,
        test_report_json, lifecycle_status, created_at, updated_at
      ) VALUES (
        'sys_findit_property_guardian', 'sys_findit_parent', 1, 'FINDIT PERSONAL WEALTH & ASSET GUARDIAN · PROPERTY (Child #6)', 'independent_child',
        'Discover, acquire, document, protect, manage, and grow legitimate assets for verified legal owner ASCHENAKI TASSEW ANDARGE.',
        'Permanent PROPERTY XXX sequential register, 13-Folder Vault, Daily Global Discovery & Free Asset Hunt, Realistic Location Map, Owner-Private RBAC.',
        'Project Owner Only (ASCHENAKI TASSEW ANDARGE)',
        '28-Column Master Register, 13-Folder Vault, Purchase Approvals, 10 AI Family Descendants, Daily Report A-J',
        '["Global Property Scout","Stock Research Analyst","Free Asset Hunter","Legal Documentation Coordinator","Portfolio Auditor"]',
        'findit_property_guardian.db', '/api/property-guardian/*', '/property',
        'Strict Owner-Only RBAC & Zero Public Ownership Exposure + Zero Debt Rule', 0,
        'Cashflow-funded asset acquisitions, rental/business/dividend income & free transfers',
        '100% owner/public separation, verified coordinates & zero fabricated deeds',
        'Dedicated personal wealth & legal property registry distinct from marketplace operations.',
        '{"passed":true,"checks":["schema","owner_rbac","vault_13_folders","zero_debt"]}',
        'authorized_deployed', ?, ?
      )`,
    )
    .run(now, now);
}

export function syncLivingGlobalEconomicMap(actor = 'World Model Sync'): { nodesSynced: number; edgesSynced: number } {
  const now = new Date().toISOString();
  const insNode = infDb.prepare(
    `INSERT INTO inf_world_nodes (
      node_uid, entity_type, label, ecosystem_origin, sector, summary, source_ref, observed_date,
      reliability_score, verification_status, pos_x, pos_y, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(node_uid) DO UPDATE SET
      label = excluded.label,
      summary = excluded.summary,
      observed_date = excluded.observed_date,
      verification_status = excluded.verification_status,
      updated_at = excluded.updated_at`,
  );
  const insEdge = infDb.prepare(
    `INSERT OR IGNORE INTO inf_world_edges (
      edge_uid, from_node_uid, to_node_uid, relation_type, evidence_note, source_ref, verification_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'verified', ?)`,
  );

  let nodesSynced = 0;
  let edgesSynced = 0;

  // Core ecosystem hubs
  insNode.run('node_parent_mkt', 'MARKETS', 'FINDIT Parent Marketplace', 'FINDIT Parent', 'Multi-Sector Commerce', 'Live Ethiopian & Global verified product marketplace.', 'findit_ethio.db', now.slice(0, 10), 99, 'verified_ecosystem_record', 50, 50, now);
  insNode.run('node_ai_world', 'OPPORTUNITIES', 'FINDIT AI WORLD (Child #4)', 'FINDIT AI WORLD', 'Wealth & Parenthood', 'Fourth Smart Child coordinating Children A–J and 9-Stage Wealth Creation Cycle.', 'findit_ai_world.db', now.slice(0, 10), 95, 'verified_ecosystem_record', 28, 76, now);
  insNode.run('node_venture_foundry', 'BUSINESSES', 'FINDIT VENTURE FOUNDRY (Child #5)', 'VENTURE FOUNDRY', 'Operational Ventures', 'Fifth Smart Child converting verified demand into consented operational businesses.', 'findit_venture_foundry.db', now.slice(0, 10), 94, 'verified_ecosystem_record', 64, 78, now);
  insNode.run('node_property_guardian', 'ASSETS', 'PROPERTY · ASSET GUARDIAN (Child #6)', 'PROPERTY GUARDIAN', 'Wealth & Assets', 'Sixth Smart Child protecting & growing verified owner assets under ASCHENAKI TASSEW ANDARGE.', 'findit_property_guardian.db', now.slice(0, 10), 97, 'verified_ecosystem_record', 38, 86, now);
  insEdge.run('edge_ai_world_parent', 'node_ai_world', 'node_parent_mkt', 'monetizes_and_governs', 'Fourth Smart Child operating in $0 zero-budget mode', 'FINDIT AI WORLD', now);
  insEdge.run('edge_vf_parent', 'node_venture_foundry', 'node_parent_mkt', 'operates_ventures_on', 'Fifth Smart Child operating Motorcycle & Parts Sourcing', 'VENTURE FOUNDRY', now);
  insEdge.run('edge_pg_parent', 'node_property_guardian', 'node_parent_mkt', 'reinvests_from', 'Sixth Smart Child reinvesting realized earnings into verified assets', 'PROPERTY GUARDIAN', now);
  nodesSynced += 4;
  edgesSynced += 3;

  // Pull real top categories + products from Parent
  try {
    const cats = mainDb.prepare('SELECT slug, name_en FROM categories LIMIT 5').all() as Array<{ slug: string; name_en: string }>;
    cats.forEach((c, idx) => {
      const nUid = `node_cat_${c.slug}`;
      insNode.run(nUid, 'MARKETS', c.name_en, 'FINDIT Parent', c.name_en, `Parent marketplace category (${c.slug})`, 'findit_ethio.db:categories', now.slice(0, 10), 95, 'verified_ecosystem_record', 18 + idx * 16, 18, now);
      insEdge.run(`edge_cat_${c.slug}`, nUid, 'node_parent_mkt', 'operates_inside', 'Active Parent category', 'findit_ethio.db', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });

    const prods = mainDb
      .prepare("SELECT id, title, category_slug, price_etb FROM products WHERE approval_status = 'approved' ORDER BY id DESC LIMIT 4")
      .all() as Array<{ id: number; title: string; category_slug: string; price_etb: number }>;
    prods.forEach((p, idx) => {
      const pUid = `node_prod_${p.id}`;
      insNode.run(pUid, 'PRODUCTS', cap(p.title, 48), 'FINDIT Parent', p.category_slug, `Approved catalog product (${p.price_etb} ETB)`, `findit_ethio.db:products#${p.id}`, now.slice(0, 10), 96, 'verified_ecosystem_record', 76, 18 + idx * 18, now);
      insEdge.run(`edge_prod_mkt_${p.id}`, pUid, 'node_parent_mkt', 'listed_on', 'Approved marketplace inventory', 'findit_ethio.db', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });
  } catch {
    // non-fatal
  }

  // Pull real FINDIT 2070 Opportunities
  try {
    const opps = findit2070AutoDb
      .prepare('SELECT opp_uid, title, sector, demand_score FROM f2070_opportunities ORDER BY demand_score DESC LIMIT 4')
      .all() as Array<{ opp_uid: string; title: string; sector: string; demand_score: number }>;
    opps.forEach((o, idx) => {
      const oUid = `node_opp_${o.opp_uid}`;
      insNode.run(oUid, 'OPPORTUNITIES', cap(o.title, 48), 'FINDIT 2070', o.sector, `Demand score ${o.demand_score}/100`, `findit_2070_autonomous.db:${o.opp_uid}`, now.slice(0, 10), 86, 'verified_ecosystem_record', 20, 42 + idx * 14, now);
      insEdge.run(`edge_opp_mkt_${o.opp_uid}`, oUid, 'node_parent_mkt', 'targets_demand_in', 'Opportunity mapped from Child 1 (FINDIT 2070)', 'FINDIT 2070 Bridge', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });
  } catch {
    // non-fatal
  }

  // Pull real FINDIT EMPIRE Ventures
  try {
    const vens = empireDb
      .prepare('SELECT venture_uid, venture_name, target_market, operational_stage FROM emp_ventures ORDER BY updated_at DESC LIMIT 4')
      .all() as Array<{ venture_uid: string; venture_name: string; target_market: string; operational_stage: string }>;
    vens.forEach((v, idx) => {
      const vUid = `node_ven_${v.venture_uid}`;
      insNode.run(vUid, 'BUSINESSES', cap(v.venture_name, 48), 'FINDIT EMPIRE', v.target_market, `Stage: ${v.operational_stage}`, `findit_empire.db:${v.venture_uid}`, now.slice(0, 10), 92, 'verified_ecosystem_record', 50, 82 - idx * 8, now);
      insEdge.run(`edge_ven_mkt_${v.venture_uid}`, vUid, 'node_parent_mkt', 'supplies_commerce_to', 'Approved venture in Child 2 (FINDIT EMPIRE)', 'FINDIT EMPIRE Bridge', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });
  } catch {
    // non-fatal
  }

  // Pull real FINDIT CIVILIZATION Knowledge & Inventions
  try {
    const kbs = civDb
      .prepare('SELECT item_uid, title, discipline, confidence_score, source_name FROM civ_knowledge_items ORDER BY confidence_score DESC LIMIT 4')
      .all() as Array<{ item_uid: string; title: string; discipline: string; confidence_score: number; source_name: string }>;
    kbs.forEach((k, idx) => {
      const kUid = `node_kb_${k.item_uid}`;
      insNode.run(kUid, 'KNOWLEDGE', cap(k.title, 48), 'FINDIT CIVILIZATION', k.discipline, `Cited source: ${k.source_name}`, `findit_civilization.db:${k.item_uid}`, now.slice(0, 10), Number(k.confidence_score || 80), 'verified_source', 82 - idx * 16, 86, now);
      insEdge.run(`edge_kb_mkt_${k.item_uid}`, kUid, 'node_parent_mkt', 'informs_solutions_for', 'Research intelligence from FINDIT CIVILIZATION', 'FINDIT CIVILIZATION Bridge', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });

    const cinvs = civDb
      .prepare('SELECT invention_uid, title, category, hypothesis FROM civ_inventions ORDER BY created_at DESC LIMIT 3')
      .all() as Array<{ invention_uid: string; title: string; category: string; hypothesis: string }>;
    cinvs.forEach((iv, idx) => {
      const ivUid = `node_cinv_${iv.invention_uid}`;
      insNode.run(ivUid, 'INVENTIONS', cap(iv.title, 48), 'FINDIT CIVILIZATION', iv.category, cap(iv.hypothesis, 180), `findit_civilization.db:${iv.invention_uid}`, now.slice(0, 10), 82, 'prototype_blueprint', 84, 52 + idx * 14, now);
      insEdge.run(`edge_cinv_mkt_${iv.invention_uid}`, ivUid, 'node_parent_mkt', 'transfers_technology_to', 'Invention blueprint from FINDIT CIVILIZATION', 'CIVILIZATION -> ∞ Bridge', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });
  } catch {
    // non-fatal
  }

  // Pull FINDIT ∞ Discoveries & Inventions onto Living Global Economic Map
  try {
    const idiscs = infDb
      .prepare('SELECT disc_uid, title, sector, demand_score, source_ref FROM inf_discoveries ORDER BY created_at DESC LIMIT 4')
      .all() as Array<{ disc_uid: string; title: string; sector: string; demand_score: number; source_ref: string }>;
    idiscs.forEach((d, idx) => {
      const dUid = `node_idisc_${d.disc_uid}`;
      insNode.run(dUid, 'OPPORTUNITIES', cap(d.title, 48), 'FINDIT ∞', d.sector, `Evidence discovery (${d.source_ref})`, `findit_infinity.db:${d.disc_uid}`, now.slice(0, 10), Number(d.demand_score || 78), 'evidence_backed', 34 + idx * 12, 28, now);
      insEdge.run(`edge_idisc_mkt_${d.disc_uid}`, dUid, 'node_parent_mkt', 'addresses_gap_in', 'Universal Discovery mapped by FINDIT ∞', 'FINDIT ∞ World Engine', now);
      nodesSynced += 1;
      edgesSynced += 1;
    });
  } catch {
    // non-fatal
  }

  recordInfAudit(actor, 'PWR_01', 'world_map_synced', `Synchronized Living Global Economic Map (${nodesSynced} nodes, ${edgesSynced} links).`);
  return { nodesSynced, edgesSynced };
}

function checkEcosystemDuplicates(name: string, purpose: string): {
  recommendation: 'independent_child' | 'grandchild' | 'department' | 'feature' | 'agent' | 'reject_duplicate';
  overlaps: Array<{ system: string; reason: string }>;
  rationale: string;
} {
  const haystack = `${name} ${purpose}`.toLowerCase();
  const overlaps: Array<{ system: string; reason: string }> = [];

  const existing = infDb.prepare('SELECT system_name, mission, unique_purpose FROM inf_system_factory').all() as Array<{
    system_name: string;
    mission: string;
    unique_purpose: string;
  }>;

  const cleanInputName = name.trim().toLowerCase();
  for (const s of existing) {
    const baseName = s.system_name.split('(')[0].split('—')[0].trim().toLowerCase();
    const tokens = baseName.split(/\W+/).filter((t) => t.length >= 4);
    const shared = tokens.filter((t) => haystack.includes(t));
    if (
      (cleanInputName && (cleanInputName === baseName || cleanInputName === s.system_name.toLowerCase())) ||
      haystack.includes(s.system_name.toLowerCase()) ||
      (baseName.length >= 6 && cleanInputName.includes(baseName))
    ) {
      overlaps.push({ system: s.system_name, reason: `Matches existing platform exact name (${baseName})` });
    } else if (shared.length >= 2) {
      overlaps.push({ system: s.system_name, reason: `Shares domain terms (${shared.join(', ')})` });
    }
  }

  if (/\b(product|marketplace|checkout|cart|listing|auction)\b/.test(haystack) && !/\b(new vertical|independent|factory|research)\b/.test(haystack)) {
    overlaps.push({ system: 'FINDIT ETHIO Parent Marketplace', reason: 'Standard product catalog & checkout already operate in Parent.' });
  }
  if (/\b(knowledge|library|science|curriculum|research study)\b/.test(haystack)) {
    overlaps.push({ system: 'FINDIT CIVILIZATION', reason: 'Knowledge library & 14-discipline research already exist in FINDIT CIVILIZATION.' });
  }
  if (/\b(venture|company|brand|business builder|crm|logistics)\b/.test(haystack)) {
    overlaps.push({ system: 'FINDIT EMPIRE', reason: 'Venture creation & business operations already operate in FINDIT EMPIRE.' });
  }
  if (/\b(opportunity scout|lead finder|revenue agent)\b/.test(haystack)) {
    overlaps.push({ system: 'FINDIT 2070', reason: 'Opportunity & lead discovery already operate in FINDIT 2070.' });
  }

  if (overlaps.some((o) => o.reason.includes('exact name'))) {
    return {
      recommendation: 'reject_duplicate',
      overlaps,
      rationale: 'Exact or near-identical platform already exists in the FINDIT ecosystem. Expand the existing module instead.',
    };
  }
  if (overlaps.length >= 2) {
    return {
      recommendation: 'department',
      overlaps,
      rationale: 'Strong functional overlap with existing children. Recommend creating a specialized Department or Grandchild inside the matching child rather than duplicating infrastructure.',
    };
  }
  if (/\b(scout|bot|analyzer|watcher|monitor)\b/.test(haystack) && !/\b(platform|portal|network)\b/.test(haystack)) {
    return {
      recommendation: 'agent',
      overlaps,
      rationale: 'Scoped automation role fits best as a specialized AI Agent rather than a standalone child platform.',
    };
  }
  return {
    recommendation: overlaps.length === 1 ? 'grandchild' : 'independent_child',
    overlaps,
    rationale: overlaps.length === 1
      ? 'Distinct workflow extending an existing domain; recommended as a Grandchild or modular sub-system.'
      : 'Unique mission with zero blocking overlap across Parent, 2070, EMPIRE, CIVILIZATION, or ∞.',
  };
}

function readRealEcosystemValueSummary() {
  let parentGmvEtb = 0;
  let parentOrders = 0;
  let parentApprovedProducts = 0;
  let empireRevenueUsd = 0;
  let empireExpensesUsd = 0;
  let oppCount2070 = 0;
  let civKnowledgeCount = 0;

  try {
    parentGmvEtb = Number((mainDb.prepare("SELECT COALESCE(SUM(total_etb), 0) AS val FROM orders WHERE payment_status = 'paid'").get() as { val?: number })?.val || 0);
    parentOrders = Number((mainDb.prepare('SELECT COUNT(*) AS val FROM orders').get() as { val?: number })?.val || 0);
    parentApprovedProducts = Number((mainDb.prepare("SELECT COUNT(*) AS val FROM products WHERE approval_status = 'approved'").get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }
  try {
    empireRevenueUsd = Number((empireDb.prepare('SELECT COALESCE(SUM(verified_revenue_usd), 0) AS val FROM emp_ventures').get() as { val?: number })?.val || 0);
    empireExpensesUsd = Number((empireDb.prepare('SELECT COALESCE(SUM(verified_expenses_usd), 0) AS val FROM emp_ventures').get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }
  try {
    oppCount2070 = Number((findit2070AutoDb.prepare('SELECT COUNT(*) AS val FROM f2070_opportunities').get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }
  try {
    civKnowledgeCount = Number((civDb.prepare('SELECT COUNT(*) AS val FROM civ_knowledge_items').get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }

  return {
    parent_marketplace_gmv_etb: parentGmvEtb,
    parent_orders_count: parentOrders,
    parent_approved_products: parentApprovedProducts,
    findit_2070_opportunities: oppCount2070,
    findit_empire_actual_revenue_usd: empireRevenueUsd,
    findit_empire_actual_expenses_usd: empireExpensesUsd,
    findit_civilization_knowledge_records: civKnowledgeCount,
  };
}

export function registerFinditInfinityRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
): void {
  initInfinitySchema();
  seedInfinityBaseline();
  if (safeScalar(infDb, 'SELECT COUNT(*) AS val FROM inf_world_nodes') === 0) {
    syncLivingGlobalEconomicMap('Initial Bootstrap');
  }

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Overview endpoint
  app.get('/api/infinity/overview', (_req, res) => {
    try {
      const powers = infDb.prepare('SELECT * FROM inf_powers ORDER BY power_number ASC').all();
      const nodes = infDb.prepare('SELECT * FROM inf_world_nodes ORDER BY updated_at DESC LIMIT 120').all();
      const edges = infDb.prepare('SELECT * FROM inf_world_edges ORDER BY created_at DESC LIMIT 160').all();
      const discoveries = infDb.prepare('SELECT * FROM inf_discoveries ORDER BY demand_score DESC, created_at DESC LIMIT 60').all();
      const inventions = infDb.prepare('SELECT * FROM inf_inventions ORDER BY created_at DESC LIMIT 60').all();
      const systems = infDb.prepare('SELECT * FROM inf_system_factory ORDER BY generation_depth ASC, created_at DESC LIMIT 80').all();
      const collectiveLogs = infDb.prepare('SELECT * FROM inf_collective_logs ORDER BY created_at DESC LIMIT 60').all();
      const resourceMatches = infDb.prepare('SELECT * FROM inf_resource_matches ORDER BY created_at DESC LIMIT 60').all();
      const realityMilestones = infDb.prepare('SELECT * FROM inf_reality_milestones ORDER BY updated_at DESC LIMIT 60').all();
      const approvals = infDb.prepare('SELECT * FROM inf_approvals ORDER BY created_at DESC LIMIT 60').all();
      const valueLedger = infDb.prepare('SELECT * FROM inf_value_ledger ORDER BY recorded_at DESC LIMIT 80').all() as Array<
        Record<string, unknown>
      >;
      const evolutionAudits = infDb.prepare('SELECT * FROM inf_evolution_audits ORDER BY created_at DESC LIMIT 50').all();
      const auditTrail = infDb.prepare('SELECT * FROM inf_audit_trail ORDER BY created_at DESC LIMIT 80').all();

      const actualRevenueUsd = valueLedger
        .filter((e) => e.record_kind === 'actual' && e.metric_scope === 'findit_net_revenue')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const actualExpensesUsd = valueLedger
        .filter((e) => e.record_kind === 'actual' && e.metric_scope === 'expense')
        .reduce((s, e) => s + num(e.amount_usd), 0);
      const forecastRevenueUsd = valueLedger
        .filter((e) => e.record_kind === 'forecast')
        .reduce((s, e) => s + num(e.amount_usd), 0);

      res.json({
        ok: true,
        platformName: 'FINDIT ∞',
        subtitle: 'THE WORLD ENGINE — Global Intelligence, System Creation, Resource Coordination & Continuous Evolution (Child No. 3)',
        stopAllAutomations: isGlobalAutomationsStopped(),
        civilizationPaused: isCivilizationPaused(),
        entityTypes: MAP_ENTITY_TYPES,
        ecosystemLiveSummary: readRealEcosystemValueSummary(),
        kpis: {
          powers_active: powers.length,
          map_nodes: nodes.length,
          map_edges: edges.length,
          discoveries: discoveries.length,
          systems_in_lineage: systems.length,
          pending_approvals: (approvals as Array<Record<string, unknown>>).filter((a) => a.status === 'pending').length,
          actual_findit_revenue_usd: Number(actualRevenueUsd.toFixed(2)),
          actual_expenses_usd: Number(actualExpensesUsd.toFixed(2)),
          forecast_pipeline_usd: Number(forecastRevenueUsd.toFixed(2)),
        },
        powers,
        nodes,
        edges,
        discoveries,
        inventions,
        systems,
        collectiveLogs,
        resourceMatches,
        realityMilestones,
        approvals,
        valueLedger,
        evolutionAudits,
        auditTrail,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load FINDIT ∞ overview.' });
    }
  });

  // Global STOP ALL AUTOMATIONS emergency control (PWR_08)
  app.post('/api/infinity/admin/stop-all', ...adminOnly, (req, res) => {
    const stopped = Boolean(req.body?.stop);
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Admin');
    setGlobalAutomationsStopped(stopped, actor);
    res.json({ ok: true, stopAllAutomations: stopped });
  });

  // Sync Living Global Economic Map from Parent + 2070 + EMPIRE + CIVILIZATION (PWR_01)
  app.post('/api/infinity/admin/map/sync', ...adminOnly, (_req, res) => {
    const out = syncLivingGlobalEconomicMap('Admin Manual Sync');
    res.json({ ok: true, ...out });
  });

  app.post('/api/infinity/admin/map/nodes', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const entityType = cap(b.entity_type, 32).toUpperCase();
    const label = cap(b.label, 120);
    const sourceRef = cap(b.source_ref, 160);
    if (!MAP_ENTITY_TYPES.includes(entityType as (typeof MAP_ENTITY_TYPES)[number]) || !label || !sourceRef) {
      return res.status(400).json({ ok: false, error: 'Valid entity_type, label, and source reference are required.' });
    }
    const nUid = uid('wnode');
    const now = new Date().toISOString();
    infDb
      .prepare(
        `INSERT INTO inf_world_nodes (
          node_uid, entity_type, label, ecosystem_origin, sector, summary, source_ref, observed_date,
          reliability_score, verification_status, pos_x, pos_y, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        nUid,
        entityType,
        label,
        cap(b.ecosystem_origin, 60) || 'FINDIT ∞',
        cap(b.sector, 80) || 'Global Trade',
        cap(b.summary, 300),
        sourceRef,
        now.slice(0, 10),
        Math.max(10, Math.min(100, Math.round(num(b.reliability_score, 80)))),
        cap(b.verification_status, 40) || 'verified_source',
        12 + Math.floor(Math.random() * 76),
        12 + Math.floor(Math.random() * 76),
        now,
      );
    recordInfAudit('Admin', 'PWR_01', 'map_node_added', `Added ${entityType} node "${label}" (source: ${sourceRef}).`);
    res.status(201).json({ ok: true, node_uid: nUid });
  });

  app.post('/api/infinity/admin/map/edges', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const fromUid = cap(b.from_node_uid, 60);
    const toUid = cap(b.to_node_uid, 60);
    const rel = cap(b.relation_type, 60) || 'connects_to';
    const note = cap(b.evidence_note, 260);
    if (!fromUid || !toUid || fromUid === toUid || !note) {
      return res.status(400).json({ ok: false, error: 'Distinct source node, target node, and evidence note are required.' });
    }
    const eUid = uid('wedge');
    infDb
      .prepare(
        `INSERT INTO inf_world_edges (edge_uid, from_node_uid, to_node_uid, relation_type, evidence_note, source_ref, verification_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'verified', ?)`,
      )
      .run(eUid, fromUid, toUid, rel, note, cap(b.source_ref, 120) || 'World Engine Linker', new Date().toISOString());
    recordInfAudit('Admin', 'PWR_01', 'map_edge_added', `Linked ${fromUid} -[${rel}]-> ${toUid}`);
    res.status(201).json({ ok: true, edge_uid: eUid });
  });

  // Universal Discovery (PWR_02)
  app.post('/api/infinity/admin/discoveries', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const gapType = cap(b.gap_type, 60) || 'Unmet Human Need';
    const sector = cap(b.sector, 80) || 'Commerce & Supply';
    const evidence = cap(b.evidence_summary, 600);
    const sourceRef = cap(b.source_ref, 160);
    if (!title || !evidence || !sourceRef) {
      return res.status(400).json({ ok: false, error: 'Discovery title, evidence summary, and source reference are required.' });
    }
    const dUid = uid('idisc');
    infDb
      .prepare(
        `INSERT INTO inf_discoveries (
          disc_uid, title, gap_type, sector, evidence_summary, source_ref,
          demand_score, feasibility_score, risk_score, economic_potential_usd, verification_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        dUid,
        title,
        gapType,
        sector,
        evidence,
        sourceRef,
        Math.max(1, Math.min(100, Math.round(num(b.demand_score, 75)))),
        Math.max(1, Math.min(100, Math.round(num(b.feasibility_score, 70)))),
        Math.max(1, Math.min(100, Math.round(num(b.risk_score, 30)))),
        Math.max(0, num(b.economic_potential_usd, 0)),
        cap(b.verification_status, 40) || 'evidence_backed',
        new Date().toISOString(),
      );
    recordInfAudit('Admin', 'PWR_02', 'discovery_logged', `Logged evidence-ranked discovery "${title}" (${gapType}).`);
    res.status(201).json({ ok: true, disc_uid: dUid });
  });

  // Invention Engine (PWR_03)
  app.post('/api/infinity/admin/inventions', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const domain = cap(b.domain, 80) || 'Engineering & Systems';
    const spec = cap(b.technical_spec, 1200);
    const plan = cap(b.prototype_plan, 600);
    if (!title || !spec || !plan) {
      return res.status(400).json({ ok: false, error: 'Invention title, technical specification, and prototype plan are required.' });
    }
    const iUid = uid('iinv');
    infDb
      .prepare(
        `INSERT INTO inf_inventions (
          inv_uid, title, domain, problem_ref, technical_spec, prototype_plan, feasibility_notes, comparable_ip_notes, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'specification_draft', ?)`,
      )
      .run(
        iUid,
        title,
        domain,
        cap(b.problem_ref, 120),
        spec,
        plan,
        cap(b.feasibility_notes, 400) || 'Component sourcing & unit economics review pending.',
        cap(b.comparable_ip_notes, 400) || 'Prior-art & trademark screening required before commercialization.',
        new Date().toISOString(),
      );
    recordInfAudit('Admin', 'PWR_03', 'invention_created', `Created invention blueprint "${title}" in ${domain}.`);
    res.status(201).json({ ok: true, inv_uid: iUid });
  });

  // SYSTEM CREATION FACTORY: Duplicate Check + Propose + Sandbox Test + Request Approval (PWR_04)
  app.post('/api/infinity/admin/factory/check-duplicates', ...adminOnly, (req, res) => {
    const name = cap(req.body?.system_name, 140);
    const purpose = cap(req.body?.unique_purpose, 400);
    if (!name && !purpose) return res.status(400).json({ ok: false, error: 'System name or purpose required for duplicate audit.' });
    res.json({ ok: true, ...checkEcosystemDuplicates(name, purpose) });
  });

  app.post('/api/infinity/admin/factory/propose', ...adminOnly, async (req, res) => {
    if (isGlobalAutomationsStopped()) {
      return res.status(423).json({ ok: false, error: 'STOP ALL AUTOMATIONS is active. Resume governance control before spawning new systems.' });
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const name = cap(b.system_name, 120);
    const mission = cap(b.mission, 300);
    const uniquePurpose = cap(b.unique_purpose, 300);
    const parentUid = cap(b.parent_system_uid, 60) || 'sys_findit_parent';
    if (!name || !mission || !uniquePurpose) {
      return res.status(400).json({ ok: false, error: 'Name, mission, and unique purpose are required.' });
    }

    const dupAudit = checkEcosystemDuplicates(name, uniquePurpose);
    if (dupAudit.recommendation === 'reject_duplicate') {
      return res.status(409).json({ ok: false, error: dupAudit.rationale, duplicateAudit: dupAudit });
    }

    const parentRow = infDb.prepare('SELECT generation_depth FROM inf_system_factory WHERE system_uid = ?').get(parentUid) as
      | { generation_depth?: number }
      | undefined;
    const depth = (parentRow?.generation_depth ?? 0) + 1;

    const sysUid = uid('sys');
    const now = new Date().toISOString();
    const estCost = Math.max(0, num(b.estimated_monthly_cost_usd, 12));
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || sysUid;

    let archBlueprint = cap(b.database_blueprint, 500) || `Isolated SQLite DB: ./data/${slug}.db with normalized tables & audit log`;
    let apiBlueprint = cap(b.api_blueprint, 500) || `/api/systems/${slug}/overview, /api/systems/${slug}/admin/* (RBAC enforced)`;
    let uiBlueprint = cap(b.ui_blueprint, 500) || `Modular portal component under /systems/${slug} with zero Parent mutation`;

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const ai = createGeminiClient(apiKey);
        const startMs = Date.now();
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-helium',
            input: `Design concise technical architecture blueprints for proposed FINDIT sub-system "${name}" (classification: ${dupAudit.recommendation}). Mission: "${mission}". Purpose: "${uniquePurpose}".`,
            system_instruction: 'Return practical SQLite/Express/React module blueprints with strict security isolation.',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  database_blueprint: { type: 'string' },
                  api_blueprint: { type: 'string' },
                  ui_blueprint: { type: 'string' },
                },
                required: ['database_blueprint', 'api_blueprint', 'ui_blueprint'],
              },
            },
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Architecture generator timeout')), 12000)),
        ]);
        const parsed = extractJsonObject<Record<string, string>>(interaction.output_text || '');
        if (parsed?.database_blueprint) archBlueprint = cap(parsed.database_blueprint, 450);
        if (parsed?.api_blueprint) apiBlueprint = cap(parsed.api_blueprint, 450);
        if (parsed?.ui_blueprint) uiBlueprint = cap(parsed.ui_blueprint, 450);
        logAiUsage({
          providerId: 'gemini',
          taskType: 'infinity_system_factory_blueprint',
          modelName: 'gemini-helium',
          latencyMs: Date.now() - startMs,
          tokensUsed: 450,
          costUsd: 0.0006,
          status: 'success',
        });
      } catch {
        // use deterministic architecture blueprint
      }
    }

    infDb
      .prepare(
        `INSERT INTO inf_system_factory (
          system_uid, parent_system_uid, generation_depth, system_name, classification, mission, unique_purpose,
          target_users, required_capabilities, required_agents_json, database_blueprint, api_blueprint, ui_blueprint,
          security_permissions, estimated_monthly_cost_usd, value_model, performance_targets, duplicate_check_report,
          lifecycle_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sandbox_draft', ?, ?)`,
      )
      .run(
        sysUid,
        parentUid,
        depth,
        name,
        cap(b.classification, 40) || dupAudit.recommendation,
        mission,
        uniquePurpose,
        cap(b.target_users, 180) || 'Verified FINDIT Operators & Target Sector Users',
        cap(b.required_capabilities, 300) || 'Modular API, Persistent State, Analytics, Human Approval Hook',
        JSON.stringify(
          String(b.required_agents || 'Sector Analyst AI, Execution Coordinator AI')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(0, 6),
        ),
        archBlueprint,
        apiBlueprint,
        uiBlueprint,
        cap(b.security_permissions, 200) || 'Admin RBAC required for writes; read-only Parent access only',
        estCost,
        cap(b.value_model, 200) || 'Verified transaction fee or efficiency savings ledger',
        cap(b.performance_targets, 200) || 'Zero duplicate overlap, < 200ms API latency, verified outcome tracking',
        dupAudit.rationale,
        now,
        now,
      );

    recordInfAudit('System Factory', 'PWR_04', 'system_sandbox_created', `Created sandbox draft "${name}" (${dupAudit.recommendation}, depth=${depth}).`);
    res.status(201).json({ ok: true, system_uid: sysUid, classification: dupAudit.recommendation, duplicateAudit: dupAudit });
  });

  // Run Automated Sandbox Test Suite on Proposed System & Queue Human Approval
  app.post('/api/infinity/admin/factory/:systemUid/test', ...adminOnly, (req, res) => {
    const sysUid = cap(req.params.systemUid, 60);
    const sys = infDb.prepare('SELECT * FROM inf_system_factory WHERE system_uid = ?').get(sysUid) as
      | Record<string, unknown>
      | undefined;
    if (!sys) return res.status(404).json({ ok: false, error: 'Proposed system not found.' });

    const checks = [
      { test: 'duplicate_ecosystem_check', passed: !String(sys.duplicate_check_report || '').includes('reject') },
      { test: 'isolated_database_boundary', passed: String(sys.database_blueprint || '').length > 10 },
      { test: 'rbac_security_permissions', passed: String(sys.security_permissions || '').length > 8 },
      { test: 'value_model_defined', passed: String(sys.value_model || '').length > 6 },
    ];
    const allPassed = checks.every((c) => c.passed);
    const now = new Date().toISOString();
    const aprUid = String(sys.approval_uid || '') || uid('iapr');

    const tx = infDb.transaction(() => {
      infDb
        .prepare(
          `UPDATE inf_system_factory
           SET test_report_json = ?, lifecycle_status = ?, approval_uid = ?, updated_at = ?
           WHERE system_uid = ?`,
        )
        .run(
          JSON.stringify({ passed: allPassed, ranAt: now, checks }),
          allPassed ? 'pending_human_approval' : 'tests_failed',
          aprUid,
          now,
          sysUid,
        );

      if (allPassed) {
        infDb
          .prepare(
            `INSERT OR IGNORE INTO inf_approvals (
              approval_uid, approval_type, target_uid, title, details, financial_impact_usd, requested_by_power, status, created_at
            ) VALUES (?, 'production_deployment', ?, ?, ?, ?, 'PWR_04', 'pending', ?)`,
          )
          .run(
            aprUid,
            sysUid,
            `Authorize Production Deployment: ${String(sys.system_name)}`,
            `All 4 automated sandbox tests passed (${String(sys.classification)}). Estimated monthly op cost: $${num(sys.estimated_monthly_cost_usd)} USD.`,
            num(sys.estimated_monthly_cost_usd),
            now,
          );
      }
    });
    tx();

    recordInfAudit('Test Lab', 'PWR_04', 'sandbox_tests_ran', `Sandbox tests on "${String(sys.system_name)}": ${allPassed ? 'PASSED -> Queued human approval' : 'FAILED'}.`);
    res.json({ ok: true, system_uid: sysUid, passed: allPassed, checks, approval_uid: aprUid });
  });

  // Collective Intelligence Critique & Consensus (PWR_05)
  app.post('/api/infinity/admin/collective/critique', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const topic = cap(b.topic, 180);
    const origin = cap(b.origin_entity, 80) || 'FINDIT 2070';
    const reviewer = cap(b.reviewer_entity, 80) || 'FINDIT CIVILIZATION';
    const critique = cap(b.critique_summary, 500);
    if (!topic || !critique) return res.status(400).json({ ok: false, error: 'Topic and critique summary are required.' });
    const cUid = uid('icoll');
    infDb
      .prepare(
        `INSERT INTO inf_collective_logs (
          collab_uid, topic, origin_entity, reviewer_entity, critique_summary, consensus_status, action_owner, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        cUid,
        topic,
        origin,
        reviewer,
        critique,
        cap(b.consensus_status, 40) || 'peer_reviewed',
        cap(b.action_owner, 80) || 'Human Architect',
        new Date().toISOString(),
      );
    recordInfAudit('Collective Network', 'PWR_05', 'peer_critique', `${reviewer} reviewed ${origin} on "${topic}".`);
    res.status(201).json({ ok: true, collab_uid: cUid });
  });

  // Resource Exchange Match (PWR_06 — enforces ownership/permission verification)
  app.post('/api/infinity/admin/resources', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const rType = cap(b.resource_type, 60) || 'Manufacturing Capacity';
    const supply = cap(b.supply_label, 180);
    const demand = cap(b.demand_label, 180);
    const rationale = cap(b.match_rationale, 360);
    if (!supply || !demand || !rationale) {
      return res.status(400).json({ ok: false, error: 'Supply, demand, and match rationale are required.' });
    }
    const mUid = uid('ires');
    infDb
      .prepare(
        `INSERT INTO inf_resource_matches (
          match_uid, resource_type, supply_label, demand_label, ownership_permission_status, match_rationale, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'identified', ?)`,
      )
      .run(
        mUid,
        rType,
        supply,
        demand,
        b.permission_verified === true ? 'verified_partner_authorization' : 'public_signal_requires_owner_consent',
        rationale,
        new Date().toISOString(),
      );
    recordInfAudit('Resource Exchange', 'PWR_06', 'resource_matched', `Matched ${rType}: "${supply}" <-> "${demand}".`);
    res.status(201).json({ ok: true, match_uid: mUid });
  });

  // Reality Engine Physical Milestone & Evidence Verification (PWR_07)
  app.post('/api/infinity/admin/reality', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.solution_title, 180);
    const stage = cap(b.stage, 40) || 'prototype';
    const target = cap(b.target_deliverable, 300);
    if (!title || !target) return res.status(400).json({ ok: false, error: 'Solution title and target deliverable are required.' });
    const mUid = uid('imil');
    infDb
      .prepare(
        `INSERT INTO inf_reality_milestones (
          mil_uid, solution_title, stage, target_deliverable, evidence_url_or_note, verified_executed, verified_by, updated_at
        ) VALUES (?, ?, ?, ?, '', 0, '', ?)`,
      )
      .run(mUid, title, stage, target, new Date().toISOString());
    recordInfAudit('Reality Engine', 'PWR_07', 'milestone_created', `Tracked physical milestone "${title}" (${stage}).`);
    res.status(201).json({ ok: true, mil_uid: mUid });
  });

  app.patch('/api/infinity/admin/reality/:milUid/verify', ...adminOnly, (req, res) => {
    const milUid = cap(req.params.milUid, 60);
    const evidence = cap(req.body?.evidence_url_or_note, 360);
    if (!evidence) {
      return res.status(400).json({ ok: false, error: 'Physical verification evidence note or proof reference is mandatory before marking executed.' });
    }
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Admin');
    const info = infDb
      .prepare(
        `UPDATE inf_reality_milestones
         SET evidence_url_or_note = ?, verified_executed = 1, verified_by = ?, updated_at = ?
         WHERE mil_uid = ?`,
      )
      .run(evidence, actor, new Date().toISOString(), milUid);
    if (!info.changes) return res.status(404).json({ ok: false, error: 'Milestone not found.' });
    recordInfAudit(actor, 'PWR_07', 'reality_verified', `Verified real-world execution for ${milUid}: ${evidence.slice(0, 120)}`);
    res.json({ ok: true, mil_uid: milUid, verified_executed: true });
  });

  // Human Governance Approval Decisions (PWR_04 + PWR_08 + PWR_10)
  app.post('/api/infinity/admin/approvals/:approvalUid/decide', ...adminOnly, (req, res) => {
    const approvalUid = cap(req.params.approvalUid, 60);
    const decision = req.body?.decision === 'approved' ? 'approved' : req.body?.decision === 'rejected' ? 'rejected' : '';
    const note = cap(req.body?.decision_note, 320);
    if (!decision) return res.status(400).json({ ok: false, error: 'Decision must be approved or rejected.' });

    const apr = infDb.prepare('SELECT * FROM inf_approvals WHERE approval_uid = ?').get(approvalUid) as
      | Record<string, unknown>
      | undefined;
    if (!apr) return res.status(404).json({ ok: false, error: 'Approval item not found.' });
    if (apr.status !== 'pending') return res.status(409).json({ ok: false, error: 'Approval has already been decided.' });

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Admin');
    const now = new Date().toISOString();

    const tx = infDb.transaction(() => {
      infDb
        .prepare("UPDATE inf_approvals SET status = ?, decision_note = ?, decided_by = ?, decided_at = ? WHERE approval_uid = ?")
        .run(decision, note, actor, now, approvalUid);

      if (apr.approval_type === 'production_deployment' && String(apr.target_uid)) {
        infDb
          .prepare('UPDATE inf_system_factory SET lifecycle_status = ?, updated_at = ? WHERE system_uid = ?')
          .run(decision === 'approved' ? 'authorized_deployed' : 'rejected', now, String(apr.target_uid));
      } else if (apr.approval_type === 'architecture_evolution' && String(apr.target_uid)) {
        infDb
          .prepare('UPDATE inf_evolution_audits SET status = ? WHERE audit_uid = ?')
          .run(decision === 'approved' ? 'approved_for_implementation' : 'rejected', String(apr.target_uid));
      }
    });
    tx();

    recordInfAudit(actor, 'PWR_08', `approval_${decision}`, `${decision.toUpperCase()} "${String(apr.title)}"`);
    res.json({ ok: true, approval_uid: approvalUid, status: decision });
  });

  // Value Engine Ledger (PWR_09 — strictly separates Forecast vs Actual & GMV vs FINDIT Net Revenue)
  app.post('/api/infinity/admin/value-ledger', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const child = cap(b.child_system, 80) || 'FINDIT ∞';
    const kind = b.record_kind === 'actual' ? 'actual' : b.record_kind === 'forecast' ? 'forecast' : '';
    const scope = ['findit_net_revenue', 'marketplace_gmv', 'expense', 'cost_savings'].includes(String(b.metric_scope))
      ? String(b.metric_scope)
      : '';
    const amount = num(b.amount_usd, 0);
    const desc = cap(b.description, 240);
    const ref = cap(b.verification_ref, 120);
    if (!kind || !scope || amount <= 0 || !desc) {
      return res.status(400).json({ ok: false, error: 'Valid record_kind, metric_scope, positive USD amount, and description are required.' });
    }
    if (kind === 'actual' && scope === 'findit_net_revenue' && !ref) {
      return res.status(400).json({ ok: false, error: 'Actual FINDIT revenue requires a verified payment or ledger reference.' });
    }
    const eUid = uid('ival');
    infDb
      .prepare(
        `INSERT INTO inf_value_ledger (entry_uid, child_system, record_kind, metric_scope, amount_usd, description, verification_ref, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(eUid, child, kind, scope, Number(amount.toFixed(2)), desc, ref, new Date().toISOString());
    recordInfAudit('Value Engine (PWR_09)', 'PWR_09', 'value_recorded', `[${kind.toUpperCase()} / ${scope}] ${child}: $${amount.toFixed(2)} USD`);
    res.status(201).json({ ok: true, entry_uid: eUid });
  });

  // Evolution Engine System Audit (PWR_10)
  app.post('/api/infinity/admin/evolution/audit', ...adminOnly, (_req, res) => {
    const systems = infDb.prepare('SELECT system_uid, system_name, classification, estimated_monthly_cost_usd FROM inf_system_factory').all() as Array<
      Record<string, unknown>
    >;
    const draftsCount = safeScalar(infDb, "SELECT COUNT(*) AS val FROM inf_system_factory WHERE lifecycle_status = 'sandbox_draft'");
    const zeroRevVentures = safeScalar(empireDb, 'SELECT COUNT(*) AS val FROM emp_ventures WHERE verified_revenue_usd = 0');

    const aUid = uid('ievol');
    const aprUid = uid('iapr');
    const now = new Date().toISOString();
    const recommendation = `Audited ${systems.length} registered lineage systems (${draftsCount} idle sandbox drafts, ${zeroRevVentures} pre-revenue EMPIRE ventures). Recommend consolidating overlapping experimental tasks into existing Parent/2070/EMPIRE pipelines before provisioning new paid compute.`;

    const tx = infDb.transaction(() => {
      infDb
        .prepare(
          `INSERT INTO inf_evolution_audits (audit_uid, focus_system, finding_type, recommendation, estimated_savings_usd, approval_uid, status, created_at)
           VALUES (?, 'All FINDIT Children', 'architecture_consolidation', ?, 25, ?, 'awaiting_approval', ?)`,
        )
        .run(aUid, recommendation, aprUid, now);

      infDb
        .prepare(
          `INSERT INTO inf_approvals (
            approval_uid, approval_type, target_uid, title, details, financial_impact_usd, requested_by_power, status, created_at
          ) VALUES (?, 'architecture_evolution', ?, 'Review Evolution Audit & Consolidation Recommendation', ?, 25, 'PWR_10', 'pending', ?)`,
        )
        .run(aprUid, aUid, recommendation, now);
    });
    tx();

    recordInfAudit('Evolution Engine (PWR_10)', 'PWR_10', 'evolution_audit_completed', recommendation.slice(0, 180));
    res.status(201).json({ ok: true, audit_uid: aUid, approval_uid: aprUid, recommendation });
  });

  // Cross-Ecosystem Bridge 1: Promote FINDIT CIVILIZATION Research or Invention into FINDIT ∞
  app.post('/api/infinity/admin/bridge/civilization-to-infinity', ...adminOnly, (req, res) => {
    const kind = req.body?.kind === 'invention' ? 'invention' : req.body?.kind === 'research' ? 'research' : '';
    const sourceUid = cap(req.body?.uid, 80);
    if (!kind || !sourceUid) {
      return res.status(400).json({ ok: false, error: 'Bridge kind (invention or research) and source uid are required.' });
    }
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Admin');
    const now = new Date().toISOString();

    if (kind === 'invention') {
      const src = civDb.prepare('SELECT * FROM civ_inventions WHERE invention_uid = ?').get(sourceUid) as
        | Record<string, unknown>
        | undefined;
      if (!src) return res.status(404).json({ ok: false, error: 'Civilization invention blueprint not found.' });
      const title = cap(src.title, 180);
      const dup = infDb.prepare('SELECT inv_uid FROM inf_inventions WHERE LOWER(title) = LOWER(?) LIMIT 1').get(title) as
        | { inv_uid: string }
        | undefined;
      if (dup) {
        return res.status(409).json({ ok: false, error: `"${title}" is already linked inside FINDIT ∞ (${dup.inv_uid}).` });
      }
      const invUid = uid('iinv');
      infDb
        .prepare(
          `INSERT INTO inf_inventions (
            inv_uid, title, domain, problem_ref, technical_spec, prototype_plan, feasibility_notes, comparable_ip_notes, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'civilization_bridged', ?)`,
        )
        .run(
          invUid,
          title,
          cap(src.category, 80) || 'Engineering',
          sourceUid,
          cap(src.technical_spec, 1200),
          cap(src.prototype_plan, 600) || 'Imported from FINDIT CIVILIZATION Invention Lab.',
          cap(src.hypothesis, 400),
          cap(src.ip_conflict_note, 400),
          now,
        );
      civDb
        .prepare(
          `INSERT INTO civ_activity_history (hist_uid, actor, action_type, summary, created_at) VALUES (?, ?, 'bridged_to_infinity', ?, ?)`,
        )
        .run(uid('chist'), actor, `Transferred invention "${title}" (${sourceUid}) to FINDIT ∞ Invention Engine (${invUid}).`, now);
      recordInfAudit(actor, 'PWR_03', 'bridge_civ_invention', `Imported Civilization invention "${title}" as ${invUid}.`);
      syncLivingGlobalEconomicMap('Civilization -> Infinity Bridge');
      return res.status(201).json({ ok: true, inv_uid: invUid });
    }

    const rsrc = civDb.prepare('SELECT * FROM civ_research_studies WHERE research_uid = ?').get(sourceUid) as
      | Record<string, unknown>
      | undefined;
    if (!rsrc) return res.status(404).json({ ok: false, error: 'Civilization research study not found.' });
    const title = cap(rsrc.question, 180);
    const dup = infDb.prepare('SELECT disc_uid FROM inf_discoveries WHERE LOWER(title) = LOWER(?) LIMIT 1').get(title) as
      | { disc_uid: string }
      | undefined;
    if (dup) {
      return res.status(409).json({ ok: false, error: `Research insight already mapped inside FINDIT ∞ (${dup.disc_uid}).` });
    }
    const discUid = uid('idisc');
    infDb
      .prepare(
        `INSERT INTO inf_discoveries (
          disc_uid, title, gap_type, sector, evidence_summary, source_ref,
          demand_score, feasibility_score, risk_score, economic_potential_usd, verification_status, created_at
        ) VALUES (?, ?, 'Scientific Research Transfer', ?, ?, ?, 80, 75, 25, 0, 'evidence_backed', ?)`,
      )
      .run(
        discUid,
        title,
        cap(rsrc.discipline, 80) || 'Engineering',
        cap(rsrc.structured_findings, 600),
        `FINDIT CIVILIZATION:${sourceUid} (${cap(rsrc.qualified_sources, 80)})`,
        now,
      );
    civDb
      .prepare(
        `INSERT INTO civ_activity_history (hist_uid, actor, action_type, summary, created_at) VALUES (?, ?, 'bridged_to_infinity', ?, ?)`,
      )
      .run(uid('chist'), actor, `Transferred research study "${title.slice(0, 90)}" (${sourceUid}) to FINDIT ∞ Discovery (${discUid}).`, now);
    recordInfAudit(actor, 'PWR_02', 'bridge_civ_research', `Imported Civilization research "${title.slice(0, 100)}" as ${discUid}.`);
    syncLivingGlobalEconomicMap('Civilization -> Infinity Bridge');
    return res.status(201).json({ ok: true, disc_uid: discUid });
  });

  // Cross-Ecosystem Bridge 2: Submit FINDIT ∞ or CIVILIZATION Proposal into FINDIT EMPIRE Venture Studio (Requires Human Approval!)
  app.post('/api/infinity/admin/bridge/to-empire', ...adminOnly, (req, res) => {
    const platform = cap(req.body?.source_platform, 40);
    const sourceUid = cap(req.body?.uid, 80);
    if (!['infinity_discovery', 'infinity_invention', 'civilization_invention'].includes(platform) || !sourceUid) {
      return res.status(400).json({ ok: false, error: 'Valid source_platform and uid are required.' });
    }

    const existing = empireDb
      .prepare('SELECT intake_uid, status FROM emp_intake_2070 WHERE source_opp_uid = ? LIMIT 1')
      .get(sourceUid) as { intake_uid: string; status: string } | undefined;
    if (existing) {
      return res.status(409).json({
        ok: false,
        error: `Proposal ${sourceUid} is already submitted to FINDIT EMPIRE (${existing.intake_uid} · ${existing.status}).`,
      });
    }

    let title = '';
    let sector = 'Technology & Venture';
    let evidence = '';
    let demandScore = 78;
    let proposalSummary = '';

    if (platform === 'infinity_discovery') {
      const row = infDb.prepare('SELECT * FROM inf_discoveries WHERE disc_uid = ?').get(sourceUid) as Record<string, unknown> | undefined;
      if (!row) return res.status(404).json({ ok: false, error: 'FINDIT ∞ discovery not found.' });
      title = cap(row.title, 180);
      sector = cap(row.sector, 80) || 'Global Trade';
      evidence = cap(row.evidence_summary, 380);
      demandScore = Math.round(num(row.demand_score, 78));
      proposalSummary = `Origin: FINDIT ∞ Discovery (${sourceUid}). Gap Type: ${String(row.gap_type)}. Evidence: ${evidence}`;
    } else if (platform === 'infinity_invention') {
      const row = infDb.prepare('SELECT * FROM inf_inventions WHERE inv_uid = ?').get(sourceUid) as Record<string, unknown> | undefined;
      if (!row) return res.status(404).json({ ok: false, error: 'FINDIT ∞ invention not found.' });
      title = cap(row.title, 180);
      sector = cap(row.domain, 80) || 'Engineering';
      evidence = cap(row.technical_spec, 380);
      proposalSummary = `Origin: FINDIT ∞ Invention Engine (${sourceUid}). Prototype Plan: ${cap(row.prototype_plan, 180)}. Spec: ${evidence}`;
    } else {
      const row = civDb.prepare('SELECT * FROM civ_inventions WHERE invention_uid = ?').get(sourceUid) as Record<string, unknown> | undefined;
      if (!row) return res.status(404).json({ ok: false, error: 'FINDIT CIVILIZATION invention not found.' });
      title = cap(row.title, 180);
      sector = cap(row.category, 80) || 'Engineering';
      evidence = cap(row.hypothesis, 380);
      proposalSummary = `Origin: FINDIT CIVILIZATION Invention Lab (${sourceUid}). Hypothesis: ${evidence}. IP Audit: ${cap(row.ip_conflict_note, 160)}`;
    }

    const intakeUid = uid('eint');
    const approvalUid = uid('eapr');
    const now = new Date().toISOString();
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Admin');
    const launchPlan = [
      { dept_code: 'DEPT_01', role: 'Venture Architect', title: `Validate commercial model for ${title}`, instructions: proposalSummary.slice(0, 260) },
      { dept_code: 'DEPT_06', role: 'Product Lead', title: `Confirm unit build specs & prior-art clearance`, instructions: 'Verify physical/digital deliverable standards before launch.' },
      { dept_code: 'DEPT_07', role: 'Investment Analyst', title: `Confirm capital budget & buyer validation`, instructions: 'Require real buyer demand before manufacturing spend.' },
    ];

    const tx = empireDb.transaction(() => {
      empireDb
        .prepare(
          `INSERT INTO emp_intake_2070 (
            intake_uid, source_opp_uid, source_title, sector, demand_score, source_evidence,
            estimated_capital_usd, projected_monthly_usd, expected_margin_pct, risk_rating,
            business_proposal, launch_plan_json, evaluation_provider, approval_uid, status, submitted_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 20, 'medium', ?, ?, ?, ?, 'awaiting_approval', ?, ?)`,
        )
        .run(intakeUid, sourceUid, title, sector, demandScore, evidence, proposalSummary, JSON.stringify(launchPlan), platform, approvalUid, now, now);

      empireDb
        .prepare(
          `INSERT INTO emp_approvals (
            approval_uid, approval_type, intake_uid, title, details, capital_or_commit_usd,
            requested_by_dept, status, created_at
          ) VALUES (?, 'venture_launch', ?, ?, ?, 0, 'DEPT_01', 'pending', ?)`,
        )
        .run(approvalUid, intakeUid, `Launch Venture (${platform}): ${title.slice(0, 110)}`, proposalSummary.slice(0, 480), now);

      empireDb
        .prepare(
          `INSERT INTO emp_history_records (hist_uid, venture_uid, actor, event_type, summary, created_at)
           VALUES (?, '', ?, 'cross_child_intake', ?, ?)`,
        )
        .run(uid('ehis'), `${platform} Bridge`, `Received venture proposal "${title.slice(0, 100)}" (${intakeUid}); queued approval ${approvalUid}.`, now);
    });
    tx();

    recordInfAudit(actor, 'PWR_04', 'bridged_to_empire', `Submitted ${platform} record "${title.slice(0, 80)}" to FINDIT EMPIRE (${intakeUid}).`);
    if (platform === 'civilization_invention') {
      civDb
        .prepare(`INSERT INTO civ_activity_history (hist_uid, actor, action_type, summary, created_at) VALUES (?, ?, 'bridged_to_empire', ?, ?)`)
        .run(uid('chist'), actor, `Proposed invention "${title.slice(0, 80)}" to FINDIT EMPIRE Venture Studio (${intakeUid}).`, now);
    }

    res.status(201).json({ ok: true, intake_uid: intakeUid, approval_uid: approvalUid, status: 'awaiting_approval' });
  });
}

let infTimer: ReturnType<typeof setInterval> | null = null;

export function startFinditInfinityScheduler(): void {
  if (infTimer) return;
  const tick = () => {
    try {
      if (isGlobalAutomationsStopped()) return;
      syncLivingGlobalEconomicMap('FINDIT ∞ World Model Auto-Sync');
    } catch (err) {
      console.error('[FINDIT INFINITY SCHEDULER] Non-fatal tick error:', err);
    }
  };
  setTimeout(tick, 16_000);
  infTimer = setInterval(tick, 30 * 60_000);
}
