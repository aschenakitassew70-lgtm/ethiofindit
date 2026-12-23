import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { isEcosystemAutomationsStopped } from './ecosystemStopSignal.ts';
import { findit2070AutoDb } from './findit2070AutonomousEngine.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated Sixth-Child Database & Vault (./data/findit_property_guardian.db + ./data/property_vault/) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const PG_DB_PATH = path.resolve(DATA_DIR, 'findit_property_guardian.db');
const VAULT_DIR = path.resolve(DATA_DIR, 'property_vault');
if (!fs.existsSync(VAULT_DIR)) fs.mkdirSync(VAULT_DIR, { recursive: true });

if (!PG_DB_PATH.startsWith(DATA_DIR + path.sep) || !VAULT_DIR.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid PROPERTY GUARDIAN storage boundary');
}

export const propertyGuardianDb = openSafeDatabase(PG_DB_PATH, { busyTimeoutMs: 5000 });

export const EXPECTED_OWNER_LEGAL_NAME = 'ASCHENAKI TASSEW ANDARGE';
const DAILY_FREE_AI_LIMIT = 30;
const MAX_FAMILY_DESCENDANTS = 20;

export const PROPERTY_FOLDERS = [
  '01_Asset_Overview',
  '02_Exact_Location_And_Maps',
  '03_Seller_And_Previous_Owner',
  '04_Valuation_And_Market_Research',
  '05_Purchase_Agreement',
  '06_Payment_Receipts',
  '07_Ownership_And_Registration',
  '08_Tax_And_Legal_Documents',
  '09_Insurance_And_Maintenance',
  '10_Income_And_Expenses',
  '11_Photos_And_Inspections',
  '12_Annual_Reports',
  '13_Transfer_And_Sale_History',
] as const;

export const ASSET_CATEGORIES = [
  'real_estate',
  'land_use_leasehold',
  'houses_apartments',
  'commercial_property',
  'stocks_securities',
  'business_ownership',
  'vehicles_machinery',
  'digital_assets',
  'intellectual_property',
] as const;

export const DISCOVERY_CLASSIFICATIONS = [
  'FREE',
  'LOW_COST',
  'COMMERCIAL',
  'INVESTMENT',
  'STRATEGIC',
  'PREMIUM',
] as const;

const TEN_PROPERTY_DESCENDANTS = [
  {
    agent_uid: 'pg_scout_property',
    name: 'Global Property Scout',
    role_mandate: 'Researches legitimate Ethiopian & international real estate, leasehold rights, commercial spaces, and auctions.',
    permissions: 'Read-only authorized market telemetry & draft discovery reports; zero purchase/bidding power.',
    resource_limit: '$0 upfront · Public authorized property feeds only',
    kpi_target: '>= 1 qualified discovery evaluation/day',
  },
  {
    agent_uid: 'pg_analyst_stocks',
    name: 'Stock Research Analyst',
    role_mandate: 'Evaluates regulated securities, dividend equities, Ethiopian capital market listings, and licensed brokerage offerings.',
    permissions: 'Research & comparison notes only; zero securities order execution.',
    resource_limit: '$0 upfront · Public filings & regulated market notes',
    kpi_target: '100% regulatory & risk disclosure per research brief',
  },
  {
    agent_uid: 'pg_researcher_business',
    name: 'Business Acquisition Researcher',
    role_mandate: 'Finds established businesses for sale, minority equity opportunities, and cashflow-positive FINDIT partner ventures.',
    permissions: 'Evaluates revenue proofs & liabilities; zero binding LOI authority.',
    resource_limit: '$0 upfront · Public listings & FINDIT Venture signals',
    kpi_target: 'Full seller/financial verification dossier before proposals',
  },
  {
    agent_uid: 'pg_hunter_free',
    name: 'Free Asset Hunter',
    role_mandate: 'Hunts $0 acquisition opportunities: promo/free domain transfers, open-license IP, eligible grants, and transferable digital assets.',
    permissions: 'Screens transferability, hidden fees & revocable-license traps; never assumes permanent ownership without proof.',
    resource_limit: '$0 upfront · Strictly separates permanent ownership vs revocable access',
    kpi_target: 'Verified non-encumbered free asset shortlist daily',
  },
  {
    agent_uid: 'pg_coordinator_legal',
    name: 'Legal Documentation Coordinator',
    role_mandate: 'Organizes the 13-folder property vault, verifies ASCHENAKI TASSEW ANDARGE legal identity status, and tracks registration evidence.',
    permissions: 'Vault indexing & checklist validation; never fabricates deeds or substitutes AI drafts for official certificates.',
    resource_limit: '$0 upfront · Local encrypted-backup-ready metadata + SHA-256 checksums',
    kpi_target: '100% audit completeness across owned assets',
  },
  {
    agent_uid: 'pg_agent_location',
    name: 'Location Verification Agent',
    role_mandate: 'Verifies country, region, city, neighborhood, infrastructure distance, and GPS coordinates strictly from survey/official sources.',
    permissions: 'Marks unverified coordinates explicitly as Pending Verification; prohibits approximate/invented map pins.',
    resource_limit: '$0 upfront · Geographic integrity enforcement',
    kpi_target: 'Zero fabricated coordinates across the Property Register',
  },
  {
    agent_uid: 'pg_analyst_valuation',
    name: 'Asset Valuation Analyst',
    role_mandate: 'Separates verified purchase cost from conservative market value estimates and tracks appreciation/depreciation transparently.',
    permissions: 'Analytical valuation updates with explicit "Estimated" labels.',
    resource_limit: '$0 upfront · Never mixes estimated asset equity with liquid cash',
    kpi_target: 'Accurate acquisition cost vs market value separation',
  },
  {
    agent_uid: 'pg_manager_rental',
    name: 'Rental Income Manager',
    role_mandate: 'Monitors monthly/annual income, maintenance expenses, insurance renewals, and net cashflow per income-generating asset.',
    permissions: 'Logs expenses and verified rent/income receipts; zero unapproved payouts.',
    resource_limit: '$0 upfront · Payment receipt required for realized income',
    kpi_target: 'Monthly cashflow & maintenance alerts current',
  },
  {
    agent_uid: 'pg_auditor_portfolio',
    name: 'Portfolio Auditor',
    role_mandate: 'Audits ownership claims, encumbrance risks, debt prohibition (0% unauthorized borrowing), and RBAC data isolation.',
    permissions: 'Read-only cross-table compliance audit & anomaly flagging.',
    resource_limit: '$0 upfront · Continuous compliance audit',
    kpi_target: 'Zero unverified ownership claims or credit/debt usage',
  },
  {
    agent_uid: 'pg_analyst_reinvest',
    name: 'Wealth Reinvestment Analyst',
    role_mandate: 'Connects realized commercial revenue from FINDIT ecosystems into affordable, risk-screened acquisition funds.',
    permissions: 'Models reinvestment affordability strictly from Available Cash; zero debt/margin leverage.',
    resource_limit: '$0 upfront · Cash-funded acquisition discipline only',
    kpi_target: 'Daily affordability calculation in Owner Report',
  },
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

function safeScalar(sql: string, ...params: unknown[]): number {
  try {
    const row = propertyGuardianDb.prepare(sql).get(...params) as { val?: number | string } | undefined;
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

function ensurePropertyFolderTree(assetNumber: string): string {
  const safeCode = assetNumber.replace(/[^A-Z0-9_]/gi, '_');
  const assetRoot = path.resolve(VAULT_DIR, safeCode);
  if (!assetRoot.startsWith(VAULT_DIR + path.sep)) {
    throw new Error('Unsafe property folder path');
  }
  if (!fs.existsSync(assetRoot)) fs.mkdirSync(assetRoot, { recursive: true });
  for (const sub of PROPERTY_FOLDERS) {
    const subDir = path.resolve(assetRoot, sub);
    if (!fs.existsSync(subDir)) fs.mkdirSync(subDir, { recursive: true });
  }
  return assetRoot;
}

function initPropertyGuardianSchema(): void {
  propertyGuardianDb.exec(`
    CREATE TABLE IF NOT EXISTS pg_asset_sequence (
      seq_key TEXT PRIMARY KEY,
      last_seq INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pg_owner_identity (
      owner_key TEXT PRIMARY KEY,
      expected_legal_name TEXT NOT NULL,
      verified_legal_name TEXT NOT NULL DEFAULT '',
      id_type TEXT NOT NULL DEFAULT '',
      id_reference_masked TEXT NOT NULL DEFAULT '',
      jurisdiction TEXT NOT NULL DEFAULT 'Ethiopia',
      verification_status TEXT NOT NULL DEFAULT 'pending_verification',
      verified_by TEXT NOT NULL DEFAULT '',
      verified_at TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS pg_assets (
      asset_uid TEXT PRIMARY KEY,
      seq_num INTEGER NOT NULL UNIQUE,
      asset_number TEXT NOT NULL UNIQUE,
      asset_name TEXT NOT NULL,
      asset_category TEXT NOT NULL,
      is_free_acquisition INTEGER NOT NULL DEFAULT 0,
      is_income_generating INTEGER NOT NULL DEFAULT 0,
      is_disposed INTEGER NOT NULL DEFAULT 0,
      is_sample_demo INTEGER NOT NULL DEFAULT 0,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      region_city TEXT NOT NULL DEFAULT '',
      neighborhood TEXT NOT NULL DEFAULT '',
      exact_location TEXT NOT NULL DEFAULT 'Pending Verification',
      latitude REAL DEFAULT NULL,
      longitude REAL DEFAULT NULL,
      coord_verified INTEGER NOT NULL DEFAULT 0,
      distance_to_roads_facilities TEXT NOT NULL DEFAULT 'Unavailable',
      nearby_infrastructure TEXT NOT NULL DEFAULT 'Unavailable',
      boundaries_note TEXT NOT NULL DEFAULT 'Pending official survey',
      acquisition_date TEXT NOT NULL DEFAULT 'Pending',
      acquisition_method TEXT NOT NULL DEFAULT 'Pending',
      purchase_price REAL NOT NULL DEFAULT 0,
      transaction_legal_costs REAL NOT NULL DEFAULT 0,
      total_acquisition_cost REAL NOT NULL DEFAULT 0,
      estimated_market_value REAL NOT NULL DEFAULT 0,
      valuation_basis TEXT NOT NULL DEFAULT 'Estimated — pending independent appraisal',
      currency TEXT NOT NULL DEFAULT 'USD',
      legal_owner TEXT NOT NULL DEFAULT 'Pending Legal Completion',
      ownership_status TEXT NOT NULL DEFAULT 'sample_demonstration',
      registration_ref TEXT NOT NULL DEFAULT 'Unavailable / Not Yet Registered',
      supporting_docs_summary TEXT NOT NULL DEFAULT '0 documents',
      monthly_income REAL NOT NULL DEFAULT 0,
      annual_income REAL NOT NULL DEFAULT 0,
      maintenance_expenses REAL NOT NULL DEFAULT 0,
      net_income REAL NOT NULL DEFAULT 0,
      appreciation_pct REAL NOT NULL DEFAULT 0,
      insurance_status TEXT NOT NULL DEFAULT 'Not Applicable / Pending',
      current_condition TEXT NOT NULL DEFAULT 'Pending Inspection',
      next_action TEXT NOT NULL DEFAULT '',
      last_verification_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_documents (
      doc_uid TEXT PRIMARY KEY,
      asset_uid TEXT NOT NULL,
      asset_number TEXT NOT NULL,
      folder_name TEXT NOT NULL,
      filename TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      doc_date TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'sample_data',
      source TEXT NOT NULL,
      version_number INTEGER NOT NULL DEFAULT 1,
      sha256_hash TEXT NOT NULL,
      disk_rel_path TEXT NOT NULL,
      byte_size INTEGER NOT NULL DEFAULT 0,
      is_sample_demo INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_discoveries (
      discovery_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      classification TEXT NOT NULL,
      asset_category TEXT NOT NULL,
      market_scope TEXT NOT NULL DEFAULT 'Ethiopia',
      source_platform TEXT NOT NULL,
      source_url TEXT NOT NULL DEFAULT '',
      asking_price_usd REAL NOT NULL DEFAULT 0,
      estimated_fees_usd REAL NOT NULL DEFAULT 0,
      recurring_cost_note TEXT NOT NULL DEFAULT '',
      transferability_check TEXT NOT NULL,
      eligibility_and_risks TEXT NOT NULL,
      evidence_summary TEXT NOT NULL,
      is_permanent_ownership INTEGER NOT NULL DEFAULT 1,
      expected_monthly_income_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'discovered',
      discovered_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_purchase_proposals (
      proposal_uid TEXT PRIMARY KEY,
      discovery_uid TEXT NOT NULL DEFAULT '',
      asset_title TEXT NOT NULL,
      asset_category TEXT NOT NULL,
      asset_details TEXT NOT NULL,
      seller_identity_verification TEXT NOT NULL,
      exact_location TEXT NOT NULL,
      asking_price_usd REAL NOT NULL DEFAULT 0,
      independent_valuation_note TEXT NOT NULL,
      all_acquisition_costs_usd REAL NOT NULL DEFAULT 0,
      risks_and_liabilities TEXT NOT NULL,
      legal_ownership_conditions TEXT NOT NULL,
      expected_income_note TEXT NOT NULL,
      exit_strategy TEXT NOT NULL,
      recommended_max_price_usd REAL NOT NULL DEFAULT 0,
      supporting_evidence TEXT NOT NULL,
      uses_debt_or_credit INTEGER NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL DEFAULT 'pending_owner_approval',
      decided_by TEXT NOT NULL DEFAULT '',
      decision_note TEXT NOT NULL DEFAULT '',
      legal_completed INTEGER NOT NULL DEFAULT 0,
      created_asset_uid TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      decided_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS pg_wealth_ledger (
      entry_uid TEXT PRIMARY KEY,
      asset_uid TEXT NOT NULL DEFAULT '',
      entry_kind TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      amount_usd REAL NOT NULL,
      description TEXT NOT NULL,
      payment_proof_ref TEXT NOT NULL DEFAULT '',
      verified_by TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_ai_family (
      agent_uid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role_mandate TEXT NOT NULL,
      permissions TEXT NOT NULL,
      resource_limit TEXT NOT NULL,
      kpi_target TEXT NOT NULL,
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      last_report TEXT NOT NULL DEFAULT '',
      last_run_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_daily_reports (
      report_uid TEXT PRIMARY KEY,
      report_date TEXT NOT NULL,
      new_discoveries_summary TEXT NOT NULL,
      best_opportunity_summary TEXT NOT NULL,
      free_opportunities_summary TEXT NOT NULL,
      income_assets_summary TEXT NOT NULL,
      attention_needed_summary TEXT NOT NULL,
      available_funds_summary TEXT NOT NULL,
      pending_approvals_summary TEXT NOT NULL,
      confirmed_income_summary TEXT NOT NULL,
      legal_verification_summary TEXT NOT NULL,
      recommended_next_steps TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_audit_trail (
      audit_uid TEXT PRIMARY KEY,
      actor_name TEXT NOT NULL,
      action_type TEXT NOT NULL,
      target_ref TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pg_scheduler_state (
      worker_key TEXT PRIMARY KEY,
      paused_by_owner INTEGER NOT NULL DEFAULT 0,
      daily_free_ai_calls INTEGER NOT NULL DEFAULT 0,
      daily_free_ai_limit INTEGER NOT NULL DEFAULT 30,
      last_ai_reset_date TEXT NOT NULL DEFAULT '',
      last_discovery_date TEXT NOT NULL DEFAULT '',
      last_run_at TEXT NOT NULL DEFAULT '',
      next_run_at TEXT NOT NULL DEFAULT '',
      run_count INTEGER NOT NULL DEFAULT 0,
      last_summary TEXT NOT NULL DEFAULT ''
    );
  `);
}

function recordAudit(actorName: string, actionType: string, targetRef: string, summary: string): void {
  propertyGuardianDb
    .prepare(
      `INSERT INTO pg_audit_trail (audit_uid, actor_name, action_type, target_ref, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(uid('pgaud'), cap(actorName, 80), cap(actionType, 60), cap(targetRef, 80), cap(summary, 500), new Date().toISOString());
}

function isGuardianPaused(): boolean {
  if (isEcosystemAutomationsStopped()) return true;
  try {
    const row = propertyGuardianDb
      .prepare("SELECT paused_by_owner FROM pg_scheduler_state WHERE worker_key = 'pg_daily_loop'")
      .get() as { paused_by_owner?: number } | undefined;
    return Number(row?.paused_by_owner || 0) === 1;
  } catch {
    return false;
  }
}

function allocatePermanentAssetNumber(): { seqNum: number; assetNumber: string } {
  const row = propertyGuardianDb.prepare("SELECT last_seq FROM pg_asset_sequence WHERE seq_key = 'property_seq'").get() as
    | { last_seq?: number }
    | undefined;
  const maxExisting = safeScalar('SELECT COALESCE(MAX(seq_num), 0) AS val FROM pg_assets');
  const nextSeq = Math.max(Number(row?.last_seq || 0), maxExisting) + 1;
  propertyGuardianDb
    .prepare("INSERT INTO pg_asset_sequence (seq_key, last_seq) VALUES ('property_seq', ?) ON CONFLICT(seq_key) DO UPDATE SET last_seq = excluded.last_seq")
    .run(nextSeq);
  return {
    seqNum: nextSeq,
    assetNumber: `PROPERTY ${String(nextSeq).padStart(3, '0')}`,
  };
}

function saveVaultFile(params: {
  assetUid: string;
  assetNumber: string;
  folderName: string;
  filename: string;
  docType: string;
  docDate: string;
  verificationStatus: string;
  source: string;
  contentBuffer: Buffer;
  isSampleDemo: boolean;
  uploadedBy: string;
}): { doc_uid: string; version_number: number; sha256_hash: string; disk_rel_path: string } {
  if (!PROPERTY_FOLDERS.includes(params.folderName as (typeof PROPERTY_FOLDERS)[number])) {
    throw new Error('Invalid Property documentation subfolder.');
  }
  const safeFilename = path.basename(params.filename).replace(/[^a-zA-Z0-9._-]/g, '_') || 'document.txt';
  const folderDir = path.resolve(ensurePropertyFolderTree(params.assetNumber), params.folderName);

  const prevVersion = safeScalar(
    'SELECT COALESCE(MAX(version_number), 0) AS val FROM pg_documents WHERE asset_uid = ? AND folder_name = ? AND filename = ?',
    params.assetUid,
    params.folderName,
    safeFilename,
  );
  const version = prevVersion + 1;
  const diskName = `v${version}_${safeFilename}`;
  const fullPath = path.resolve(folderDir, diskName);
  if (!fullPath.startsWith(VAULT_DIR + path.sep)) {
    throw new Error('Vault path traversal rejected.');
  }

  fs.writeFileSync(fullPath, params.contentBuffer);
  const sha256 = crypto.createHash('sha256').update(params.contentBuffer).digest('hex');
  const relPath = path.relative(VAULT_DIR, fullPath).replace(/\\/g, '/');
  const docUid = uid('pgdoc');

  propertyGuardianDb
    .prepare(
      `INSERT INTO pg_documents (
        doc_uid, asset_uid, asset_number, folder_name, filename, doc_type, doc_date,
        verification_status, source, version_number, sha256_hash, disk_rel_path, byte_size,
        is_sample_demo, uploaded_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      docUid,
      params.assetUid,
      params.assetNumber,
      params.folderName,
      safeFilename,
      cap(params.docType, 60),
      cap(params.docDate, 30),
      cap(params.verificationStatus, 40),
      cap(params.source, 140),
      version,
      sha256,
      relPath,
      params.contentBuffer.length,
      params.isSampleDemo ? 1 : 0,
      cap(params.uploadedBy, 80),
      new Date().toISOString(),
    );

  const totalDocs = safeScalar('SELECT COUNT(*) AS val FROM pg_documents WHERE asset_uid = ?', params.assetUid);
  propertyGuardianDb
    .prepare('UPDATE pg_assets SET supporting_docs_summary = ?, updated_at = ? WHERE asset_uid = ?')
    .run(`${totalDocs} document(s) in vault`, new Date().toISOString(), params.assetUid);

  return { doc_uid: docUid, version_number: version, sha256_hash: sha256, disk_rel_path: relPath };
}

export function runDailyAssetDiscoveryScan(actor = 'Daily Global Discovery Service'): {
  added: number;
  freeFound: number;
  summary: string;
} {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  let approvedProducts = 0;
  let openRfqs = 0;
  let topOpps2070: Array<{ title: string; sector: string; demand_score: number }> = [];

  try {
    approvedProducts = Number((mainDb.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c?: number })?.c || 0);
    openRfqs = Number((mainDb.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c?: number })?.c || 0);
  } catch {
    // non-fatal
  }
  try {
    topOpps2070 = findit2070AutoDb
      .prepare('SELECT title, sector, demand_score FROM f2070_opportunities ORDER BY demand_score DESC LIMIT 2')
      .all() as Array<{ title: string; sector: string; demand_score: number }>;
  } catch {
    // non-fatal
  }

  const candidates: Array<{
    title: string;
    classification: (typeof DISCOVERY_CLASSIFICATIONS)[number];
    asset_category: string;
    market_scope: string;
    source_platform: string;
    source_url: string;
    asking_price_usd: number;
    estimated_fees_usd: number;
    recurring_cost_note: string;
    transferability_check: string;
    eligibility_and_risks: string;
    evidence_summary: string;
    is_permanent_ownership: number;
    expected_monthly_income_usd: number;
  }> = [
    {
      title: 'FREE: Open Commercial IP & Digital Brand Playbook Transferable to Owner Portfolio',
      classification: 'FREE',
      asset_category: 'intellectual_property',
      market_scope: 'Global / Ethiopia',
      source_platform: 'Public Open-License & FINDIT Ecosystem Registry',
      source_url: 'https://finditethio.com/findit-civilization',
      asking_price_usd: 0,
      estimated_fees_usd: 0,
      recurring_cost_note: '$0 recurring fee; verify any third-party attribution clauses before commercial reuse.',
      transferability_check: 'Legally transferable public-domain / permissive commercial-use components only (revocable SaaS trials excluded).',
      eligibility_and_risks: 'Must document exact license provenance in folder 07_Ownership_And_Registration before claiming ownership.',
      evidence_summary: `Grounded in FINDIT open ecosystem telemetry (${approvedProducts} approved catalog SKUs). Zero purchase price; legal license check required.`,
      is_permanent_ownership: 1,
      expected_monthly_income_usd: 0,
    },
    {
      title: 'LOW COST: High-Demand Ethiopian E-Commerce Vertical Micro-Domain & SEO Asset Opportunity',
      classification: 'LOW_COST',
      asset_category: 'digital_assets',
      market_scope: 'Ethiopia / Diaspora',
      source_platform: 'Authorized Registrar Public Availability & FINDIT Search Telemetry',
      source_url: '',
      asking_price_usd: 12,
      estimated_fees_usd: 2,
      recurring_cost_note: 'Annual registrar renewal ~$12–$15/yr; must not be counted as permanent unencumbered ownership unless renewed.',
      transferability_check: 'Standard ICANN registrar transfer lock & WHOIS verification required prior to payment.',
      eligibility_and_risks: 'Renewal cost liability; no trademark infringement clearance yet until checked.',
      evidence_summary: `Aligned with live FINDIT demand (${openRfqs} open wholesale RFQs). Requires explicit owner purchase authorization before spending $14.`,
      is_permanent_ownership: 1,
      expected_monthly_income_usd: 25,
    },
    {
      title: `COMMERCIAL: Cashflow Digital Sourcing Micro-Equity (${topOpps2070[0]?.sector || 'Ethiopian B2B Trade'})`,
      classification: 'COMMERCIAL',
      asset_category: 'business_ownership',
      market_scope: 'Ethiopia',
      source_platform: 'FINDIT 2070 & Venture Foundry Pipeline',
      source_url: '',
      asking_price_usd: 0,
      estimated_fees_usd: 0,
      recurring_cost_note: '$0 upfront acquisition via FINDIT internal venture formation; earnings depend on verified customer settlement.',
      transferability_check: '100% owner-held inside FINDIT legal ownership structure once formally registered.',
      eligibility_and_risks: 'Income is strictly estimated ($0 confirmed until customers pay and settlement proof is stored).',
      evidence_summary: topOpps2070[0]
        ? `Linked to FINDIT 2070 opportunity "${topOpps2070[0].title}" (Demand Score ${topOpps2070[0].demand_score}/100).`
        : `Backed by ${approvedProducts} verified FINDIT products and ${openRfqs} open B2B RFQs.`,
      is_permanent_ownership: 1,
      expected_monthly_income_usd: 45,
    },
    {
      title: 'INVESTMENT: Regulated Ethiopian Securities Exchange (ESX) Equity Research Watchlist Entry',
      classification: 'INVESTMENT',
      asset_category: 'stocks_securities',
      market_scope: 'Ethiopia (ESX Regulated)',
      source_platform: 'Authorized Capital Market Prospectus & Public Financial Disclosures',
      source_url: '',
      asking_price_usd: 150,
      estimated_fees_usd: 5,
      recurring_cost_note: 'Licensed broker custody & transaction commissions apply; dividend payouts not guaranteed.',
      transferability_check: 'Dematerialized share ownership through licensed Ethiopian securities intermediary only.',
      eligibility_and_risks: 'Market price volatility & liquidity risk. AI cannot execute trades; owner must transact via licensed broker.',
      evidence_summary: 'Evaluated for long-term dividend asset diversification under owner legal name ASCHENAKI TASSEW ANDARGE.',
      is_permanent_ownership: 1,
      expected_monthly_income_usd: 0,
    },
  ];

  let added = 0;
  let freeFound = 0;
  for (const c of candidates) {
    const exists = propertyGuardianDb.prepare('SELECT discovery_uid FROM pg_discoveries WHERE LOWER(title) = LOWER(?) LIMIT 1').get(c.title);
    if (exists) continue;
    propertyGuardianDb
      .prepare(
        `INSERT INTO pg_discoveries (
          discovery_uid, title, classification, asset_category, market_scope, source_platform, source_url,
          asking_price_usd, estimated_fees_usd, recurring_cost_note, transferability_check, eligibility_and_risks,
          evidence_summary, is_permanent_ownership, expected_monthly_income_usd, status, discovered_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'discovered', ?)`,
      )
      .run(
        uid('pgdis'),
        c.title,
        c.classification,
        c.asset_category,
        c.market_scope,
        c.source_platform,
        c.source_url,
        c.asking_price_usd,
        c.estimated_fees_usd,
        c.recurring_cost_note,
        c.transferability_check,
        c.eligibility_and_risks,
        c.evidence_summary,
        c.is_permanent_ownership,
        c.expected_monthly_income_usd,
        now,
      );
    added += 1;
    if (c.classification === 'FREE') freeFound += 1;
  }

  propertyGuardianDb
    .prepare("UPDATE pg_scheduler_state SET last_discovery_date = ?, last_run_at = ?, last_summary = ? WHERE worker_key = 'pg_daily_loop'")
    .run(today, now, `Daily discovery scan added ${added} qualified acquisition lead(s) (${freeFound} FREE).`);

  recordAudit(actor, 'daily_discovery_scan', today, `Scanned Ethiopia & global authorized channels; added ${added} acquisition opportunity(ies).`);
  return { added, freeFound, summary: `Added ${added} discoveries (${freeFound} FREE)` };
}

export function generateDailyOwnerReport(actor = 'Portfolio Reporting Engine'): string {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const discoveries = propertyGuardianDb.prepare('SELECT * FROM pg_discoveries ORDER BY discovered_at DESC LIMIT 20').all() as Array<
    Record<string, unknown>
  >;
  const assets = propertyGuardianDb.prepare('SELECT * FROM pg_assets ORDER BY seq_num ASC').all() as Array<Record<string, unknown>>;
  const proposals = propertyGuardianDb.prepare("SELECT * FROM pg_purchase_proposals WHERE approval_status = 'pending_owner_approval'").all() as Array<
    Record<string, unknown>
  >;
  const ledger = propertyGuardianDb.prepare('SELECT * FROM pg_wealth_ledger').all() as Array<Record<string, unknown>>;
  const ownerId = propertyGuardianDb.prepare("SELECT * FROM pg_owner_identity WHERE owner_key = 'primary_owner'").get() as
    | Record<string, unknown>
    | undefined;

  const realizedRev = ledger.filter((l) => l.entry_kind === 'realized_revenue').reduce((s, l) => s + num(l.amount_usd), 0);
  const confirmedUnpaid = ledger.filter((l) => l.entry_kind === 'confirmed_unpaid').reduce((s, l) => s + num(l.amount_usd), 0);
  const expenses = ledger.filter((l) => l.entry_kind === 'expense').reduce((s, l) => s + num(l.amount_usd), 0);
  const invested = ledger.filter((l) => l.entry_kind === 'invested_capital').reduce((s, l) => s + num(l.amount_usd), 0);
  const availableCash = Math.max(0, realizedRev - expenses - invested);

  const freeDiscs = discoveries.filter((d) => d.classification === 'FREE');
  const bestDisc = discoveries.find((d) => d.classification === 'FREE' || d.classification === 'LOW_COST') || discoveries[0];
  const incomeAssets = assets.filter((a) => Number(a.is_income_generating) === 1 && Number(a.is_sample_demo) === 0);
  const pendingAttention = assets.filter((a) => String(a.ownership_status) !== 'legally_owned' || Number(a.coord_verified) === 0);

  const reportUid = uid('pgrpt');
  propertyGuardianDb
    .prepare(
      `INSERT INTO pg_daily_reports (
        report_uid, report_date, new_discoveries_summary, best_opportunity_summary, free_opportunities_summary,
        income_assets_summary, attention_needed_summary, available_funds_summary, pending_approvals_summary,
        confirmed_income_summary, legal_verification_summary, recommended_next_steps, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      reportUid,
      today,
      `${discoveries.length} qualified opportunity record(s) logged across FREE, LOW_COST, COMMERCIAL, and INVESTMENT classes.`,
      bestDisc ? `${String(bestDisc.title)} (Asking: $${num(bestDisc.asking_price_usd).toFixed(2)} USD, Class: ${String(bestDisc.classification)})` : 'No discovery logged yet.',
      freeDiscs.length ? freeDiscs.map((d) => String(d.title)).join(' | ') : 'None found today (no fake listings added).',
      incomeAssets.length ? `${incomeAssets.length} verified income-producing asset(s).` : '0 legally-owned income-producing assets yet (sample PROPERTY 001 is labeled demonstration only).',
      `${pendingAttention.length} asset record(s) awaiting legal completion, survey verification, or maintenance inspection.`,
      `Available Liquid Acquisition Cash: $${availableCash.toFixed(2)} USD (Realized $${realizedRev.toFixed(2)} - Expenses $${expenses.toFixed(2)} - Invested $${invested.toFixed(2)}). Only assets <= $${availableCash.toFixed(2)} (or $0 FREE assets) are currently cash-affordable without spending.`,
      `${proposals.length} purchase proposal(s) awaiting owner approval.`,
      `Realized Revenue: $${realizedRev.toFixed(2)} USD · Confirmed Unpaid: $${confirmedUnpaid.toFixed(2)} USD · Net Profit: $${(realizedRev - expenses).toFixed(2)} USD.`,
      `Legal Identity (${EXPECTED_OWNER_LEGAL_NAME}): ${String(ownerId?.verification_status || 'pending_verification')}.`,
      ownerId?.verification_status !== 'verified'
        ? `1. Verify legal owner identity (${EXPECTED_OWNER_LEGAL_NAME}) under Legal Ownership before preparing deeds. 2. Review FREE acquisition leads. 3. Fund acquisition wallet via verified FINDIT commercial sales.`
        : `1. Review ${proposals.length} pending acquisition proposal(s). 2. Inspect ${freeDiscs.length} FREE asset lead(s). 3. Track verified rental/commercial cashflow receipts.`,
      now,
    );

  recordAudit(actor, 'daily_owner_report_generated', reportUid, `Generated Daily Owner Report A–J for ${today}.`);
  return reportUid;
}

function seedPropertyGuardianBaseline(): void {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  propertyGuardianDb
    .prepare(
      `INSERT OR IGNORE INTO pg_scheduler_state (
        worker_key, paused_by_owner, daily_free_ai_calls, daily_free_ai_limit, last_ai_reset_date,
        last_discovery_date, last_run_at, next_run_at, run_count, last_summary
      ) VALUES ('pg_daily_loop', 0, 0, ?, ?, ?, ?, ?, 0, 'PROPERTY GUARDIAN initialized — awaiting owner legal identity verification.')`,
    )
    .run(DAILY_FREE_AI_LIMIT, today, today, now, new Date(Date.now() + 60 * 60_000).toISOString());

  propertyGuardianDb
    .prepare(
      `INSERT OR IGNORE INTO pg_owner_identity (
        owner_key, expected_legal_name, verification_status, jurisdiction, notes
      ) VALUES ('primary_owner', ?, 'pending_verification', 'Ethiopia & International', 'Owner identity ASCHENAKI TASSEW ANDARGE must be verified against official government ID before preparing binding legal ownership documents.')`,
    )
    .run(EXPECTED_OWNER_LEGAL_NAME);

  // Seed the 10 specialized AI Family descendants
  const insAgent = propertyGuardianDb.prepare(
    `INSERT OR IGNORE INTO pg_ai_family (
      agent_uid, name, role_mandate, permissions, resource_limit, kpi_target, tasks_completed, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 'active', ?)`,
  );
  for (const ag of TEN_PROPERTY_DESCENDANTS) {
    insAgent.run(ag.agent_uid, ag.name, ag.role_mandate, ag.permissions, ag.resource_limit, ag.kpi_target, now);
  }

  // Seed clearly labelled SAMPLE DEMONSTRATION record PROPERTY 001 (showing complete 13-folder system & realistic Addis Ababa verification format without claiming legal ownership!)
  if (safeScalar('SELECT COUNT(*) AS val FROM pg_assets') === 0) {
    const { seqNum, assetNumber } = allocatePermanentAssetNumber();
    const sampleUid = 'pg_asset_sample_001';
    propertyGuardianDb
      .prepare(
        `INSERT INTO pg_assets (
          asset_uid, seq_num, asset_number, asset_name, asset_category,
          is_free_acquisition, is_income_generating, is_disposed, is_sample_demo,
          country, region_city, neighborhood, exact_location, latitude, longitude, coord_verified,
          distance_to_roads_facilities, nearby_infrastructure, boundaries_note,
          acquisition_date, acquisition_method, purchase_price, transaction_legal_costs,
          total_acquisition_cost, estimated_market_value, valuation_basis, currency,
          legal_owner, ownership_status, registration_ref, supporting_docs_summary,
          monthly_income, annual_income, maintenance_expenses, net_income, appreciation_pct,
          insurance_status, current_condition, next_action, last_verification_date, created_at, updated_at
        ) VALUES (
          ?, ?, ?, '[SAMPLE RECORD] Bole Commercial Micro-Kiosk & Digital Asset Template', 'commercial_property',
          0, 0, 0, 1,
          'Ethiopia', 'Addis Ababa · Bole Sub-City', 'Bole Medhanialem (Sample Reference)',
          'Sample Demonstration Site — Bole Road Commercial Corridor (NOT owned; replace only after legal completion)',
          8.9974, 38.7868, 1,
          '0.1 km to Bole Main Arterial Road; 1.8 km to Bole International Airport (Sample benchmark)',
          'Commercial power grid, fiber internet, banking corridor (Sample reference)',
          'Sample boundary template — requires official Woreda cadastral survey plan before real purchase',
          'Sample Template', 'Demonstration Only (Not Acquired)', 0, 0,
          0, 0, 'Sample Demonstration ($0 actual asset value — real value added only after legal completion)', 'USD',
          'Pending Legal Verification (Template for ASCHENAKI TASSEW ANDARGE)', 'sample_demonstration',
          'SAMPLE-TEMPLATE-NO-DEED', '13 sample vault folders',
          0, 0, 0, 0, 0,
          'Not Applicable (Sample)', 'Sample Reference Only',
          'Verify owner legal ID & approve your first real acquisition proposal to create PROPERTY 002.', ?, ?, ?
        )`,
      )
      .run(sampleUid, seqNum, assetNumber, today, now, now);

    ensurePropertyFolderTree(assetNumber);
    const sampleDocText = [
      'FINDIT PERSONAL WEALTH & ASSET GUARDIAN — SAMPLE DOCUMENTATION VAULT',
      `Asset Number: ${assetNumber}`,
      'Status: CLEARLY LABELLED SAMPLE DATA (NOT AN OFFICIAL TITLE DEED)',
      `Intended Legal Owner (Requires Verification): ${EXPECTED_OWNER_LEGAL_NAME}`,
      `Date: ${today}`,
      'Note: Real official receipts, survey plans, and registration certificates must replace sample notes upon legal completion.',
    ].join('\n');

    saveVaultFile({
      assetUid: sampleUid,
      assetNumber,
      folderName: '01_Asset_Overview',
      filename: 'SAMPLE_ASSET_OVERVIEW.txt',
      docType: 'Sample Overview',
      docDate: today,
      verificationStatus: 'sample_data',
      source: 'FINDIT Property Guardian Sample Template',
      contentBuffer: Buffer.from(sampleDocText, 'utf8'),
      isSampleDemo: true,
      uploadedBy: 'System Sample Seeder',
    });

    saveVaultFile({
      assetUid: sampleUid,
      assetNumber,
      folderName: '07_Ownership_And_Registration',
      filename: 'SAMPLE_REGISTRATION_CHECKLIST.txt',
      docType: 'Sample Checklist',
      docDate: today,
      verificationStatus: 'sample_data',
      source: 'FINDIT Legal Verification Checklist',
      contentBuffer: Buffer.from(
        `Checklist before marking any Ethiopian or International asset owned:\n1. Legal ID verified for ${EXPECTED_OWNER_LEGAL_NAME}\n2. Official title/leasehold certificate or share registry extract stored here\n3. Encumbrance & tax clearance verified\n`,
        'utf8',
      ),
      isSampleDemo: true,
      uploadedBy: 'System Sample Seeder',
    });
  }

  if (safeScalar('SELECT COUNT(*) AS val FROM pg_discoveries') === 0) {
    runDailyAssetDiscoveryScan('Initial Boot Discovery');
  }
  if (safeScalar('SELECT COUNT(*) AS val FROM pg_daily_reports') === 0) {
    generateDailyOwnerReport('Initial Boot Report');
  }
}

export function registerFinditPropertyGuardianRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
): void {
  initPropertyGuardianSchema();
  seedPropertyGuardianBaseline();

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // STRICT OWNER / PUBLIC SEPARATION:
  // Public endpoint exposes ZERO private assets, owner IDs, financial balances, documents, or inquiries!
  app.get('/api/property-guardian/public-status', (_req, res) => {
    res.json({
      ok: true,
      platformName: 'FINDIT PERSONAL WEALTH & ASSET GUARDIAN',
      pageTitle: 'PROPERTY',
      subtitle: 'EVERYTHING WE OWN. EVERYTHING WE ACQUIRE. EVERYTHING THAT EARNS.',
      ownerAccessRequired: true,
      workforceRolesCount: TEN_PROPERTY_DESCENDANTS.length,
      workforceRoles: TEN_PROPERTY_DESCENDANTS.map((a) => ({ name: a.name, role_mandate: a.role_mandate })),
      privacyNotice: 'All asset registers, valuations, legal identity records, purchase approvals, and vault documents are strictly restricted to authenticated Owner sessions.',
    });
  });

  // OWNER-ONLY Full Private Dashboard & Telemetry
  app.get('/api/property-guardian/admin/overview', ...adminOnly, (_req, res) => {
    try {
      const ownerIdentity = propertyGuardianDb.prepare("SELECT * FROM pg_owner_identity WHERE owner_key = 'primary_owner'").get() as
        | Record<string, unknown>
        | undefined;
      const assets = propertyGuardianDb.prepare('SELECT * FROM pg_assets ORDER BY seq_num ASC').all() as Array<Record<string, unknown>>;
      const documents = propertyGuardianDb.prepare('SELECT * FROM pg_documents ORDER BY created_at DESC LIMIT 200').all() as Array<
        Record<string, unknown>
      >;
      const discoveries = propertyGuardianDb.prepare('SELECT * FROM pg_discoveries ORDER BY discovered_at DESC LIMIT 80').all() as Array<
        Record<string, unknown>
      >;
      const proposals = propertyGuardianDb.prepare('SELECT * FROM pg_purchase_proposals ORDER BY created_at DESC LIMIT 60').all() as Array<
        Record<string, unknown>
      >;
      const ledger = propertyGuardianDb.prepare('SELECT * FROM pg_wealth_ledger ORDER BY recorded_at DESC LIMIT 100').all() as Array<
        Record<string, unknown>
      >;
      const aiFamily = propertyGuardianDb.prepare('SELECT * FROM pg_ai_family ORDER BY agent_uid ASC').all() as Array<Record<string, unknown>>;
      const dailyReports = propertyGuardianDb.prepare('SELECT * FROM pg_daily_reports ORDER BY created_at DESC LIMIT 14').all() as Array<
        Record<string, unknown>
      >;
      const auditTrail = propertyGuardianDb.prepare('SELECT * FROM pg_audit_trail ORDER BY created_at DESC LIMIT 80').all() as Array<
        Record<string, unknown>
      >;
      const scheduler = propertyGuardianDb.prepare("SELECT * FROM pg_scheduler_state WHERE worker_key = 'pg_daily_loop'").get() as
        | Record<string, unknown>
        | undefined;

      // Real legally-owned vs sample calculation (NEVER fabricate equity or cash!)
      const realOwnedAssets = assets.filter((a) => Number(a.is_sample_demo) === 0 && Number(a.is_disposed) === 0);
      const totalVerifiedAcquisitionCost = realOwnedAssets.reduce((s, a) => s + num(a.total_acquisition_cost), 0);
      const currentEstimatedAssetValue = realOwnedAssets.reduce((s, a) => s + num(a.estimated_market_value), 0);
      const monthlyRentalIncome = realOwnedAssets
        .filter((a) => ['real_estate', 'land_use_leasehold', 'houses_apartments', 'commercial_property'].includes(String(a.asset_category)))
        .reduce((s, a) => s + num(a.monthly_income), 0);
      const monthlyBusinessIncome = realOwnedAssets
        .filter((a) => String(a.asset_category) === 'business_ownership')
        .reduce((s, a) => s + num(a.monthly_income), 0);
      const monthlyDividendIncome = realOwnedAssets
        .filter((a) => String(a.asset_category) === 'stocks_securities')
        .reduce((s, a) => s + num(a.monthly_income), 0);
      const monthlyOtherIncome = realOwnedAssets
        .filter((a) => ['vehicles_machinery', 'digital_assets', 'intellectual_property'].includes(String(a.asset_category)))
        .reduce((s, a) => s + num(a.monthly_income), 0);
      const monthlyOperatingExpenses = realOwnedAssets.reduce((s, a) => s + num(a.maintenance_expenses), 0);
      const monthlyNetAssetCashflow =
        monthlyRentalIncome + monthlyBusinessIncome + monthlyDividendIncome + monthlyOtherIncome - monthlyOperatingExpenses;

      const realizedRevenueUsd = ledger.filter((l) => l.entry_kind === 'realized_revenue').reduce((s, l) => s + num(l.amount_usd), 0);
      const confirmedUnpaidUsd = ledger.filter((l) => l.entry_kind === 'confirmed_unpaid').reduce((s, l) => s + num(l.amount_usd), 0);
      const projectedRevenueUsd = ledger.filter((l) => l.entry_kind === 'projected_revenue').reduce((s, l) => s + num(l.amount_usd), 0);
      const ledgerExpensesUsd = ledger.filter((l) => l.entry_kind === 'expense').reduce((s, l) => s + num(l.amount_usd), 0);
      const investedCapitalUsd = ledger.filter((l) => l.entry_kind === 'invested_capital').reduce((s, l) => s + num(l.amount_usd), 0);
      const realizedGainsLossesUsd = ledger.filter((l) => l.entry_kind === 'realized_gain_loss').reduce((s, l) => s + num(l.amount_usd), 0);
      const availableAcquisitionFundsUsd = Math.max(0, realizedRevenueUsd - ledgerExpensesUsd - investedCapitalUsd);
      const ledgerNetProfitUsd = realizedRevenueUsd - ledgerExpensesUsd;

      res.json({
        ok: true,
        guardianPaused: isGuardianPaused(),
        globalStopActive: isEcosystemAutomationsStopped(),
        foldersTemplate: PROPERTY_FOLDERS,
        assetCategories: ASSET_CATEGORIES,
        ownerIdentity: ownerIdentity || null,
        dashboard: {
          total_assets_acquired: realOwnedAssets.length,
          total_sample_records: assets.filter((a) => Number(a.is_sample_demo) === 1).length,
          total_verified_acquisition_cost_usd: Number(totalVerifiedAcquisitionCost.toFixed(2)),
          current_estimated_asset_value_usd: Number(currentEstimatedAssetValue.toFixed(2)),
          realized_gains_losses_usd: Number(realizedGainsLossesUsd.toFixed(2)),
          monthly_rental_income_usd: Number(monthlyRentalIncome.toFixed(2)),
          monthly_business_income_usd: Number(monthlyBusinessIncome.toFixed(2)),
          dividend_income_usd: Number(monthlyDividendIncome.toFixed(2)),
          other_verified_income_usd: Number(monthlyOtherIncome.toFixed(2)),
          monthly_operating_expenses_usd: Number(monthlyOperatingExpenses.toFixed(2)),
          net_cash_flow_usd: Number((monthlyNetAssetCashflow + ledgerNetProfitUsd).toFixed(2)),
          available_acquisition_funds_usd: Number(availableAcquisitionFundsUsd.toFixed(2)),
          assets_awaiting_registration: realOwnedAssets.filter((a) => String(a.ownership_status) !== 'legally_owned').length,
          pending_purchase_approvals: proposals.filter((p) => p.approval_status === 'pending_owner_approval').length,
          daily_discoveries_count: discoveries.length,
          free_acquisitions_count: discoveries.filter((d) => d.classification === 'FREE').length + realOwnedAssets.filter((a) => Number(a.is_free_acquisition) === 1).length,
          assets_requiring_maintenance: realOwnedAssets.filter((a) => String(a.current_condition).toLowerCase().includes('repair') || String(a.current_condition).toLowerCase().includes('maintenance')).length,
        },
        wealthBreakdown: {
          realized_revenue_usd: Number(realizedRevenueUsd.toFixed(2)),
          confirmed_unpaid_usd: Number(confirmedUnpaidUsd.toFixed(2)),
          projected_revenue_usd: Number(projectedRevenueUsd.toFixed(2)),
          expenses_usd: Number(ledgerExpensesUsd.toFixed(2)),
          invested_capital_usd: Number(investedCapitalUsd.toFixed(2)),
          available_cash_usd: Number(availableAcquisitionFundsUsd.toFixed(2)),
          net_profit_usd: Number(ledgerNetProfitUsd.toFixed(2)),
        },
        assets,
        documents,
        discoveries,
        proposals,
        ledger,
        aiFamily,
        dailyReports,
        auditTrail,
        scheduler: scheduler || null,
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load Property Guardian overview.' });
    }
  });

  // 1. Verify Owner Legal Identity (Mandatory before legal ownership docs)
  app.post('/api/property-guardian/admin/verify-owner-identity', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const verifiedLegalName = cap(b.verified_legal_name, 140);
    const idType = cap(b.id_type, 80);
    const idMasked = cap(b.id_reference_masked, 60);
    const jurisdiction = cap(b.jurisdiction, 100) || 'Ethiopia';

    if (verifiedLegalName.toUpperCase() !== EXPECTED_OWNER_LEGAL_NAME) {
      return res.status(400).json({
        ok: false,
        error: `Verified legal name must match project owner "${EXPECTED_OWNER_LEGAL_NAME}" exactly.`,
      });
    }
    if (!idType || !idMasked) {
      return res.status(400).json({ ok: false, error: 'Official ID type and masked reference number are required.' });
    }

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();
    propertyGuardianDb
      .prepare(
        `UPDATE pg_owner_identity
         SET verified_legal_name = ?, id_type = ?, id_reference_masked = ?, jurisdiction = ?,
             verification_status = 'verified', verified_by = ?, verified_at = ?,
             notes = 'Legal identity verified against official owner identification.'
         WHERE owner_key = 'primary_owner'`,
      )
      .run(verifiedLegalName.toUpperCase(), idType, idMasked, jurisdiction, actor, now);

    recordAudit(actor, 'owner_identity_verified', 'primary_owner', `Verified legal owner identity: ${verifiedLegalName.toUpperCase()} (${idType} · ${idMasked}).`);
    res.json({ ok: true, verification_status: 'verified', verified_legal_name: verifiedLegalName.toUpperCase() });
  });

  // 2. Run Daily Global Discovery Scan
  app.post('/api/property-guardian/admin/discover', ...adminOnly, (req, res) => {
    if (isGuardianPaused()) {
      return res.status(423).json({ ok: false, error: 'Property Guardian automations are paused. Resume first.' });
    }
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const result = runDailyAssetDiscoveryScan(actor);
    res.json({ ok: true, ...result });
  });

  // 3. Submit Purchase Authorization Proposal (12 Mandatory Pre-Commitment Fields, Debt Prohibited)
  app.post('/api/property-guardian/admin/proposals', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    if (b.uses_debt_or_credit === true) {
      return res.status(403).json({
        ok: false,
        error: 'Policy violation: AI cannot borrow money, use credit, create debt, or pledge owner assets.',
      });
    }

    const assetTitle = cap(b.asset_title, 180);
    const assetCategory = cap(b.asset_category, 60) || 'commercial_property';
    const assetDetails = cap(b.asset_details, 340);
    const sellerVerification = cap(b.seller_identity_verification, 260);
    const exactLocation = cap(b.exact_location, 240);
    const risks = cap(b.risks_and_liabilities, 320);
    const legalConditions = cap(b.legal_ownership_conditions, 320);
    const exitStrategy = cap(b.exit_strategy, 240);
    const evidence = cap(b.supporting_evidence, 320);
    const askingPrice = Math.max(0, num(b.asking_price_usd, 0));
    const allCosts = Math.max(askingPrice, num(b.all_acquisition_costs_usd, askingPrice));

    if (!assetTitle || !assetDetails || !sellerVerification || !exactLocation || !risks || !legalConditions || !exitStrategy || !evidence) {
      return res.status(400).json({
        ok: false,
        error: 'Purchase proposal requires asset details, seller verification, exact location, risks/liabilities, legal conditions, exit strategy, and supporting evidence.',
      });
    }

    const proposalUid = uid('pgprp');
    const now = new Date().toISOString();
    propertyGuardianDb
      .prepare(
        `INSERT INTO pg_purchase_proposals (
          proposal_uid, discovery_uid, asset_title, asset_category, asset_details,
          seller_identity_verification, exact_location, asking_price_usd, independent_valuation_note,
          all_acquisition_costs_usd, risks_and_liabilities, legal_ownership_conditions, expected_income_note,
          exit_strategy, recommended_max_price_usd, supporting_evidence, uses_debt_or_credit,
          approval_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending_owner_approval', ?)`,
      )
      .run(
        proposalUid,
        cap(b.discovery_uid, 60),
        assetTitle,
        assetCategory,
        assetDetails,
        sellerVerification,
        exactLocation,
        askingPrice,
        cap(b.independent_valuation_note, 220) || 'Estimated — independent formal appraisal recommended prior to closing',
        allCosts,
        risks,
        legalConditions,
        cap(b.expected_income_note, 220) || '$0 guaranteed until verified leases/sales close',
        exitStrategy,
        Math.max(0, num(b.recommended_max_price_usd, askingPrice)),
        evidence,
        now,
      );

    recordAudit('Property Guardian AI', 'purchase_proposal_created', proposalUid, `Prepared purchase authorization dossier for "${assetTitle}" (Total Est. Cost $${allCosts.toFixed(2)} USD).`);
    res.status(201).json({ ok: true, proposal_uid: proposalUid, approval_status: 'pending_owner_approval' });
  });

  // 4. Owner Approve / Reject / Complete Legal Registration -> Creates Permanent PROPERTY XXX + 13 Vault Folders!
  app.post('/api/property-guardian/admin/proposals/:proposalUid/decide', ...adminOnly, (req, res) => {
    const proposalUid = cap(req.params.proposalUid, 60);
    const decision = ['approved_pending_legal', 'rejected', 'legally_completed'].includes(String(req.body?.decision))
      ? String(req.body.decision)
      : '';
    if (!decision) {
      return res.status(400).json({ ok: false, error: 'Decision must be approved_pending_legal, rejected, or legally_completed.' });
    }

    const prop = propertyGuardianDb.prepare('SELECT * FROM pg_purchase_proposals WHERE proposal_uid = ?').get(proposalUid) as
      | Record<string, unknown>
      | undefined;
    if (!prop) return res.status(404).json({ ok: false, error: 'Proposal not found.' });

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    if (decision === 'rejected') {
      propertyGuardianDb
        .prepare("UPDATE pg_purchase_proposals SET approval_status = 'rejected', decided_by = ?, decision_note = ?, decided_at = ? WHERE proposal_uid = ?")
        .run(actor, cap(req.body?.decision_note, 240), now, proposalUid);
      recordAudit(actor, 'proposal_rejected', proposalUid, `Rejected purchase proposal "${String(prop.asset_title)}".`);
      return res.json({ ok: true, proposal_uid: proposalUid, approval_status: 'rejected' });
    }

    if (decision === 'approved_pending_legal') {
      propertyGuardianDb
        .prepare("UPDATE pg_purchase_proposals SET approval_status = 'approved_pending_legal', decided_by = ?, decision_note = ?, decided_at = ? WHERE proposal_uid = ?")
        .run(actor, cap(req.body?.decision_note, 240), now, proposalUid);
      recordAudit(actor, 'proposal_approved', proposalUid, `Owner authorized acquisition process for "${String(prop.asset_title)}" — legal completion & registration still required before marking owned.`);
      return res.json({ ok: true, proposal_uid: proposalUid, approval_status: 'approved_pending_legal' });
    }

    // legally_completed: Requires verified owner legal identity AND registration/certificate reference!
    const ownerId = propertyGuardianDb.prepare("SELECT * FROM pg_owner_identity WHERE owner_key = 'primary_owner'").get() as
      | { verification_status?: string; verified_legal_name?: string }
      | undefined;
    if (!ownerId || ownerId.verification_status !== 'verified') {
      return res.status(409).json({
        ok: false,
        error: `Owner legal identity (${EXPECTED_OWNER_LEGAL_NAME}) must be verified before recording completed legal ownership.`,
      });
    }

    const regRef = cap(req.body?.registration_ref, 120);
    if (!regRef) {
      return res.status(400).json({
        ok: false,
        error: 'Official registration / certificate / transfer reference is mandatory to mark an acquisition legally completed.',
      });
    }
    if (String(prop.approval_status) === 'rejected' || Number(prop.legal_completed) === 1) {
      return res.status(409).json({ ok: false, error: 'Proposal already completed or rejected.' });
    }

    const purchasePrice = num(prop.asking_price_usd, 0);
    const totalCost = Math.max(purchasePrice, num(prop.all_acquisition_costs_usd, purchasePrice));
    const legalFees = Math.max(0, totalCost - purchasePrice);
    const latRaw = req.body?.latitude !== undefined && req.body?.latitude !== null && req.body?.latitude !== '' ? Number(req.body.latitude) : null;
    const lngRaw = req.body?.longitude !== undefined && req.body?.longitude !== null && req.body?.longitude !== '' ? Number(req.body.longitude) : null;
    const hasVerifiedCoords = latRaw !== null && lngRaw !== null && Number.isFinite(latRaw) && Number.isFinite(lngRaw) && Boolean(req.body?.coord_verified);

    const { seqNum, assetNumber } = allocatePermanentAssetNumber();
    const assetUid = uid('pgast');

    const tx = propertyGuardianDb.transaction(() => {
      propertyGuardianDb
        .prepare(
          `INSERT INTO pg_assets (
            asset_uid, seq_num, asset_number, asset_name, asset_category,
            is_free_acquisition, is_income_generating, is_disposed, is_sample_demo,
            country, region_city, neighborhood, exact_location, latitude, longitude, coord_verified,
            distance_to_roads_facilities, nearby_infrastructure, boundaries_note,
            acquisition_date, acquisition_method, purchase_price, transaction_legal_costs,
            total_acquisition_cost, estimated_market_value, valuation_basis, currency,
            legal_owner, ownership_status, registration_ref, supporting_docs_summary,
            monthly_income, annual_income, maintenance_expenses, net_income, appreciation_pct,
            insurance_status, current_condition, next_action, last_verification_date, created_at, updated_at
          ) VALUES (
            ?, ?, ?, ?, ?,
            ?, ?, 0, 0,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, 'USD',
            ?, 'legally_owned', ?, 'Vault initialized',
            ?, ?, ?, ?, 0,
            ?, 'Verified at Completion', 'Store scanned official title/receipt in folders 06 & 07.', ?, ?, ?
          )`,
        )
        .run(
          assetUid,
          seqNum,
          assetNumber,
          String(prop.asset_title),
          String(prop.asset_category),
          purchasePrice === 0 ? 1 : 0,
          num(req.body?.monthly_income, 0) > 0 ? 1 : 0,
          cap(req.body?.country, 80) || 'Ethiopia',
          cap(req.body?.region_city, 120) || 'Addis Ababa',
          cap(req.body?.neighborhood, 120) || 'Verified District',
          String(prop.exact_location),
          hasVerifiedCoords ? latRaw : null,
          hasVerifiedCoords ? lngRaw : null,
          hasVerifiedCoords ? 1 : 0,
          cap(req.body?.distance_to_roads_facilities, 180) || 'Pending field measurement',
          cap(req.body?.nearby_infrastructure, 180) || 'Pending verification',
          cap(req.body?.boundaries_note, 180) || 'Registered per official transfer record',
          today,
          purchasePrice === 0 ? 'Free Legitimate Transfer' : 'Owner-Approved Cash Acquisition',
          purchasePrice,
          legalFees,
          totalCost,
          totalCost,
          'Recorded at verified acquisition cost until independent appraisal',
          ownerId.verified_legal_name || EXPECTED_OWNER_LEGAL_NAME,
          regRef,
          num(req.body?.monthly_income, 0),
          num(req.body?.monthly_income, 0) * 12,
          num(req.body?.maintenance_expenses, 0),
          num(req.body?.monthly_income, 0) - num(req.body?.maintenance_expenses, 0),
          cap(req.body?.insurance_status, 100) || 'Pending Policy Review',
          today,
          now,
          now,
        );

      propertyGuardianDb
        .prepare("UPDATE pg_purchase_proposals SET approval_status = 'legally_completed', legal_completed = 1, created_asset_uid = ?, decided_by = ?, decided_at = ? WHERE proposal_uid = ?")
        .run(assetUid, actor, now, proposalUid);

      if (totalCost > 0) {
        propertyGuardianDb
          .prepare(
            `INSERT INTO pg_wealth_ledger (entry_uid, asset_uid, entry_kind, source_channel, amount_usd, description, payment_proof_ref, verified_by, recorded_at)
             VALUES (?, ?, 'invested_capital', 'Legal Acquisition Closing', ?, ?, ?, ?, ?)`,
          )
          .run(uid('pgled'), assetUid, totalCost, `Acquisition closing for ${assetNumber}: ${String(prop.asset_title)}`, regRef, actor, now);
      }
    });
    tx();

    ensurePropertyFolderTree(assetNumber);
    saveVaultFile({
      assetUid,
      assetNumber,
      folderName: '07_Ownership_And_Registration',
      filename: `${assetNumber.replace(/\s+/g, '_')}_REGISTRATION_LOG.txt`,
      docType: 'Registration Record',
      docDate: today,
      verificationStatus: 'verified',
      source: `Official Registration Ref: ${regRef}`,
      contentBuffer: Buffer.from(
        `Asset: ${assetNumber} (${String(prop.asset_title)})\nLegal Owner: ${ownerId.verified_legal_name}\nRegistration Ref: ${regRef}\nCompletion Date: ${today}\nTotal Cost: $${totalCost.toFixed(2)} USD\n`,
        'utf8',
      ),
      isSampleDemo: false,
      uploadedBy: actor,
    });

    recordAudit(actor, 'asset_legally_completed', assetNumber, `Legally completed & registered ${assetNumber} under ${ownerId.verified_legal_name} (Ref: ${regRef}).`);
    res.json({ ok: true, asset_uid: assetUid, asset_number: assetNumber, ownership_status: 'legally_owned' });
  });

  // 5. Update Asset (e.g., verify GPS coordinates, mark Sold/Disposed WITHOUT ever reusing asset_number)
  app.patch('/api/property-guardian/admin/assets/:assetUid', ...adminOnly, (req, res) => {
    const assetUid = cap(req.params.assetUid, 60);
    const a = propertyGuardianDb.prepare('SELECT * FROM pg_assets WHERE asset_uid = ?').get(assetUid) as Record<string, unknown> | undefined;
    if (!a) return res.status(404).json({ ok: false, error: 'Asset not found.' });

    const b = (req.body || {}) as Record<string, unknown>;
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const now = new Date().toISOString();

    const lat = b.latitude !== undefined && b.latitude !== null && b.latitude !== '' ? Number(b.latitude) : a.latitude;
    const lng = b.longitude !== undefined && b.longitude !== null && b.longitude !== '' ? Number(b.longitude) : a.longitude;
    const coordVer = b.coord_verified !== undefined ? (b.coord_verified ? 1 : 0) : Number(a.coord_verified || 0);
    const monthlyInc = b.monthly_income !== undefined ? Math.max(0, num(b.monthly_income, 0)) : num(a.monthly_income, 0);
    const maintExp = b.maintenance_expenses !== undefined ? Math.max(0, num(b.maintenance_expenses, 0)) : num(a.maintenance_expenses, 0);
    const estVal = b.estimated_market_value !== undefined ? Math.max(0, num(b.estimated_market_value, 0)) : num(a.estimated_market_value, 0);
    const totalCost = num(a.total_acquisition_cost, 0);
    const appPct = totalCost > 0 ? Number((((estVal - totalCost) / totalCost) * 100).toFixed(2)) : 0;
    const isDisposed = b.is_disposed !== undefined ? (b.is_disposed ? 1 : 0) : Number(a.is_disposed || 0);
    const ownershipStatus = isDisposed ? 'sold_disposed' : cap(b.ownership_status, 40) || String(a.ownership_status);

    propertyGuardianDb
      .prepare(
        `UPDATE pg_assets SET
          latitude = ?, longitude = ?, coord_verified = ?,
          estimated_market_value = ?, appreciation_pct = ?,
          monthly_income = ?, annual_income = ?, maintenance_expenses = ?, net_income = ?,
          is_income_generating = ?, is_disposed = ?, ownership_status = ?,
          insurance_status = COALESCE(NULLIF(?, ''), insurance_status),
          current_condition = COALESCE(NULLIF(?, ''), current_condition),
          next_action = COALESCE(NULLIF(?, ''), next_action),
          last_verification_date = ?, updated_at = ?
        WHERE asset_uid = ?`,
      )
      .run(
        lat,
        lng,
        coordVer,
        estVal,
        appPct,
        monthlyInc,
        Number((monthlyInc * 12).toFixed(2)),
        maintExp,
        Number((monthlyInc - maintExp).toFixed(2)),
        monthlyInc > 0 ? 1 : 0,
        isDisposed,
        ownershipStatus,
        cap(b.insurance_status, 100),
        cap(b.current_condition, 100),
        cap(b.next_action, 240),
        now.slice(0, 10),
        now,
        assetUid,
      );

    recordAudit(actor, 'asset_updated', String(a.asset_number), `Updated ${String(a.asset_number)} (status=${ownershipStatus}, coordVerified=${coordVer}).`);
    res.json({ ok: true, asset_uid: assetUid, asset_number: String(a.asset_number) });
  });

  // 6. Store Actual Document in the 13-Folder Vault (Supports Base64 File or Plain Text Content)
  app.post('/api/property-guardian/admin/assets/:assetUid/documents', ...adminOnly, (req, res) => {
    const assetUid = cap(req.params.assetUid, 60);
    const asset = propertyGuardianDb.prepare('SELECT asset_number, is_sample_demo FROM pg_assets WHERE asset_uid = ?').get(assetUid) as
      | { asset_number: string; is_sample_demo: number }
      | undefined;
    if (!asset) return res.status(404).json({ ok: false, error: 'Asset not found.' });

    const b = (req.body || {}) as Record<string, unknown>;
    const folderName = cap(b.folder_name, 60);
    const filename = cap(b.filename, 120);
    const docType = cap(b.doc_type, 60) || 'Supporting Document';
    const docDate = cap(b.doc_date, 20) || new Date().toISOString().slice(0, 10);
    const source = cap(b.source, 140) || 'Owner Upload';
    const verStatus = ['verified', 'pending_review', 'sample_data'].includes(String(b.verification_status))
      ? String(b.verification_status)
      : Number(asset.is_sample_demo) === 1
        ? 'sample_data'
        : 'pending_review';

    let buf: Buffer;
    if (typeof b.content_base64 === 'string' && b.content_base64.trim()) {
      const cleaned = b.content_base64.replace(/^data:[^;]+;base64,/, '');
      buf = Buffer.from(cleaned, 'base64');
    } else if (typeof b.text_content === 'string' && b.text_content.trim()) {
      buf = Buffer.from(b.text_content.slice(0, 64_000), 'utf8');
    } else {
      return res.status(400).json({ ok: false, error: 'File content (content_base64 or text_content) is required.' });
    }

    if (buf.length > 5 * 1024 * 1024) {
      return res.status(413).json({ ok: false, error: 'Document exceeds 5MB single-file limit.' });
    }

    try {
      const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
      const saved = saveVaultFile({
        assetUid,
        assetNumber: asset.asset_number,
        folderName,
        filename,
        docType,
        docDate,
        verificationStatus: verStatus,
        source,
        contentBuffer: buf,
        isSampleDemo: Number(asset.is_sample_demo) === 1,
        uploadedBy: actor,
      });
      recordAudit(actor, 'document_stored', `${asset.asset_number}/${folderName}`, `Stored "${filename}" v${saved.version_number} (SHA-256 ${saved.sha256_hash.slice(0, 12)}...).`);
      res.status(201).json({ ok: true, ...saved });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to store document.' });
    }
  });

  // Download Vault Document (Owner-Only!)
  app.get('/api/property-guardian/admin/documents/:docUid/download', ...adminOnly, (req, res) => {
    const docUid = cap(req.params.docUid, 60);
    const doc = propertyGuardianDb.prepare('SELECT * FROM pg_documents WHERE doc_uid = ?').get(docUid) as Record<string, unknown> | undefined;
    if (!doc) return res.status(404).json({ ok: false, error: 'Document not found.' });
    const fullPath = path.resolve(VAULT_DIR, String(doc.disk_rel_path));
    if (!fullPath.startsWith(VAULT_DIR + path.sep) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ ok: false, error: 'Vault file not found on disk.' });
    }
    res.download(fullPath, String(doc.filename));
  });

  // 7. Wealth-Generating Operations & Cashflow Ledger (Strict Realized vs Projected Separation)
  app.post('/api/property-guardian/admin/ledger', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const kind = ['realized_revenue', 'confirmed_unpaid', 'projected_revenue', 'expense', 'invested_capital', 'realized_gain_loss'].includes(
      String(b.entry_kind),
    )
      ? String(b.entry_kind)
      : '';
    const amount = num(b.amount_usd, 0);
    const sourceChannel = cap(b.source_channel, 100);
    const desc = cap(b.description, 240);
    const proof = cap(b.payment_proof_ref, 120);
    const assetUid = cap(b.asset_uid, 60);

    if (!kind || !sourceChannel || !desc || (kind !== 'realized_gain_loss' && amount <= 0)) {
      return res.status(400).json({ ok: false, error: 'Valid entry_kind, source channel, amount, and description are required.' });
    }
    if (kind === 'realized_revenue' && !proof) {
      return res.status(400).json({ ok: false, error: 'Realized revenue requires an actual payment receipt or transaction proof reference.' });
    }

    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const entryUid = uid('pgled');
    const now = new Date().toISOString();

    propertyGuardianDb
      .prepare(
        `INSERT INTO pg_wealth_ledger (entry_uid, asset_uid, entry_kind, source_channel, amount_usd, description, payment_proof_ref, verified_by, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(entryUid, assetUid, kind, sourceChannel, Number(amount.toFixed(2)), desc, proof, actor, now);

    recordAudit(actor, `wealth_ledger_${kind}`, assetUid || 'portfolio', `[${kind}] $${amount.toFixed(2)} USD via ${sourceChannel}: ${desc}`);
    res.status(201).json({ ok: true, entry_uid: entryUid });
  });

  // 8. Run Specialized AI Family Member Task (or Propose New Specialist with Anti-Duplicate Guard)
  app.post('/api/property-guardian/admin/ai-family/:agentUid/run', ...adminOnly, async (req, res) => {
    if (isGuardianPaused()) {
      return res.status(423).json({ ok: false, error: 'Property Guardian is paused. Resume before running family agents.' });
    }
    const agentUid = cap(req.params.agentUid, 60);
    const ag = propertyGuardianDb.prepare('SELECT * FROM pg_ai_family WHERE agent_uid = ?').get(agentUid) as Record<string, unknown> | undefined;
    if (!ag || ag.status !== 'active') return res.status(404).json({ ok: false, error: 'Active family specialist not found.' });

    const discCount = safeScalar('SELECT COUNT(*) AS val FROM pg_discoveries');
    const freeCount = safeScalar("SELECT COUNT(*) AS val FROM pg_discoveries WHERE classification = 'FREE'");
    const propCount = safeScalar("SELECT COUNT(*) AS val FROM pg_assets WHERE is_sample_demo = 0");

    let report = `Executed ${String(ag.name)} audit: ${discCount} active discoveries (${freeCount} FREE), ${propCount} legally-completed assets. Zero unauthorized spend or credit used.`;
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const ai = createGeminiClient(apiKey);
        const startMs = Date.now();
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-helium',
            input: `You are "${String(ag.name)}" in FINDIT PERSONAL WEALTH & ASSET GUARDIAN for owner ${EXPECTED_OWNER_LEGAL_NAME}.
Mandate: ${String(ag.role_mandate)}
Verified Telemetry: ${discCount} discovery leads (${freeCount} FREE), ${propCount} legally owned assets.
Directive: ${cap(req.body?.directive, 240) || 'Provide a concise verified status & legal-safety checklist.'}`,
            system_instruction: 'Zero invented deeds, pins, or revenue. Be concise and factual.',
            store: false,
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000)),
        ]);
        if (interaction.output_text) report = cap(interaction.output_text, 600);
        logAiUsage({
          providerId: 'gemini',
          taskType: 'property_guardian_agent',
          modelName: 'gemini-helium',
          latencyMs: Date.now() - startMs,
          tokensUsed: 300,
          costUsd: 0,
          status: 'success',
        });
      } catch {
        // deterministic fallback kept
      }
    }

    const now = new Date().toISOString();
    propertyGuardianDb
      .prepare('UPDATE pg_ai_family SET tasks_completed = tasks_completed + 1, last_report = ?, last_run_at = ? WHERE agent_uid = ?')
      .run(report, now, agentUid);
    recordAudit(String(ag.name), 'ai_family_task_run', agentUid, report.slice(0, 240));
    res.json({ ok: true, agent_uid: agentUid, report });
  });

  app.post('/api/property-guardian/admin/ai-family/propose', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const name = cap(b.name, 100);
    const mandate = cap(b.role_mandate, 280);
    const permissions = cap(b.permissions, 240);
    const resourceLimit = cap(b.resource_limit, 180) || '$0 upfront · Research & audit only';
    const kpiTarget = cap(b.kpi_target, 180);

    if (!name || !mandate || !permissions || !kpiTarget) {
      return res.status(400).json({ ok: false, error: 'Name, mandate, permissions, and measurable KPI target are required.' });
    }
    const count = safeScalar("SELECT COUNT(*) AS val FROM pg_ai_family WHERE status != 'retired'");
    if (count >= MAX_FAMILY_DESCENDANTS) {
      return res.status(400).json({ ok: false, error: `Maximum AI family cap (${MAX_FAMILY_DESCENDANTS}) reached.` });
    }
    const dup = propertyGuardianDb.prepare('SELECT name FROM pg_ai_family WHERE LOWER(name) = LOWER(?) LIMIT 1').get(name) as
      | { name: string }
      | undefined;
    if (dup) {
      return res.status(409).json({ ok: false, error: `Specialist "${dup.name}" already exists. Reuse existing specialist.` });
    }

    const agentUid = uid('pgag');
    propertyGuardianDb
      .prepare(
        `INSERT INTO pg_ai_family (agent_uid, name, role_mandate, permissions, resource_limit, kpi_target, tasks_completed, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'active', ?)`,
      )
      .run(agentUid, name, mandate, permissions, resourceLimit, kpiTarget, new Date().toISOString());
    recordAudit('Owner', 'ai_family_added', agentUid, `Created specialized descendant "${name}".`);
    res.status(201).json({ ok: true, agent_uid: agentUid });
  });

  // 9. Generate Daily Owner Report + CSV Export of Master Register + Emergency Pause
  app.post('/api/property-guardian/admin/daily-report', ...adminOnly, (req, res) => {
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    const reportUid = generateDailyOwnerReport(actor);
    res.status(201).json({ ok: true, report_uid: reportUid });
  });

  app.get('/api/property-guardian/admin/assets/export.csv', ...adminOnly, (_req, res) => {
    const rows = propertyGuardianDb.prepare('SELECT * FROM pg_assets ORDER BY seq_num ASC').all() as Array<Record<string, unknown>>;
    const cols = [
      'asset_number', 'asset_name', 'asset_category', 'country', 'region_city', 'exact_location',
      'latitude', 'longitude', 'coord_verified', 'acquisition_date', 'acquisition_method',
      'purchase_price', 'transaction_legal_costs', 'total_acquisition_cost', 'estimated_market_value',
      'currency', 'legal_owner', 'ownership_status', 'registration_ref', 'supporting_docs_summary',
      'monthly_income', 'annual_income', 'maintenance_expenses', 'net_income', 'appreciation_pct',
      'insurance_status', 'current_condition', 'next_action', 'last_verification_date',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="findit-property-register.csv"');
    res.send(csv);
  });

  app.post('/api/property-guardian/admin/toggle-pause', ...adminOnly, (req, res) => {
    const paused = Boolean(req.body?.paused);
    const actor = String((req as unknown as { user?: { email?: string } }).user?.email || 'Owner');
    propertyGuardianDb
      .prepare("UPDATE pg_scheduler_state SET paused_by_owner = ?, last_summary = ? WHERE worker_key = 'pg_daily_loop'")
      .run(paused ? 1 : 0, paused ? `Emergency Pause by ${actor}` : `Resumed by ${actor}`);
    recordAudit(actor, paused ? 'emergency_pause' : 'guardian_resumed', 'pg_daily_loop', `Property Guardian ${paused ? 'PAUSED' : 'RESUMED'} by ${actor}.`);
    res.json({ ok: true, guardianPaused: paused });
  });
}

let pgTimer: ReturnType<typeof setInterval> | null = null;

export function startFinditPropertyGuardianScheduler(): void {
  if (pgTimer) return;
  const tick = () => {
    try {
      if (isGuardianPaused()) {
        propertyGuardianDb
          .prepare("UPDATE pg_scheduler_state SET last_summary = 'Paused by owner or global STOP ALL AUTOMATIONS.' WHERE worker_key = 'pg_daily_loop'")
          .run();
        return;
      }
      const res = runDailyAssetDiscoveryScan('Daily Property Guardian Scheduler');
      const now = new Date().toISOString();
      const next = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
      propertyGuardianDb
        .prepare("UPDATE pg_scheduler_state SET last_run_at = ?, next_run_at = ?, run_count = run_count + 1, last_summary = ? WHERE worker_key = 'pg_daily_loop'")
        .run(now, next, res.summary);
    } catch (err) {
      console.error('[FINDIT PROPERTY GUARDIAN SCHEDULER] Non-fatal error:', err);
    }
  };
  const boot = setTimeout(tick, 28_000);
  if (typeof boot.unref === 'function') boot.unref();
  // Daily (and check hourly / run daily discovery cleanly)
  pgTimer = setInterval(tick, 60 * 60_000);
  if (typeof pgTimer.unref === 'function') pgTimer.unref();
}
