import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { db as mainDb } from './db.ts';
import { findit2070AutoDb } from './findit2070AutonomousEngine.ts';
import { empireDb } from './finditEmpireEngine.ts';
import { openSafeDatabase } from './safeSqlite.ts';

// ── Isolated Database for FINDIT CIVILIZATION (./data/findit_civilization.db) ──
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const CIV_DB_PATH = path.resolve(DATA_DIR, 'findit_civilization.db');
if (!CIV_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid FINDIT CIVILIZATION database path boundary');
}

export const civDb = openSafeDatabase(CIV_DB_PATH, { busyTimeoutMs: 5000 });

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

export interface CivDepartmentDef {
  dept_code: string;
  dept_number: number;
  name: string;
  short_name: string;
  focus: string;
  disciplines: string;
}

export const CIV_DEPARTMENTS_12: CivDepartmentDef[] = [
  {
    dept_code: 'CIV_01',
    dept_number: 1,
    name: 'FINDIT Knowledge',
    short_name: 'Knowledge Library',
    focus: 'Organize global institutional knowledge by discipline, track sources/authors/dates/confidence, and detect contradictions.',
    disciplines: 'All Disciplines · Open Educational Resources · Citation Maps',
  },
  {
    dept_code: 'CIV_02',
    dept_number: 2,
    name: 'FINDIT Research',
    short_name: 'International Research',
    focus: 'Conduct structured multi-domain research across 14 global academic, industrial, and socio-economic sectors.',
    disciplines: 'Economics, Technology, Engineering, Architecture, Agriculture, Manufacturing, Medicine, Energy, Education',
  },
  {
    dept_code: 'CIV_03',
    dept_number: 3,
    name: 'Science & Invention Laboratory',
    short_name: 'Invention Lab',
    focus: 'Develop practical inventions, engineering prototypes, technical specifications, and prior-art conflict audits.',
    disciplines: 'Applied Physics · Mechanical Prototyping · Materials · IP Verification',
  },
  {
    dept_code: 'CIV_04',
    dept_number: 4,
    name: 'Global Education & Open Curriculum',
    short_name: 'Education Hub',
    focus: 'Create legally reusable educational syllabi, technical manuals, and multilingual vocational training guides.',
    disciplines: 'STEM · Vocational Engineering · Digital Trade · Open Courseware',
  },
  {
    dept_code: 'CIV_05',
    dept_number: 5,
    name: 'Clean Energy & Environmental Resilience',
    short_name: 'Energy & Climate',
    focus: 'Research solar microgrids, rural cold-chain storage, water purification, and circular industrial materials.',
    disciplines: 'Solar PV · Battery Storage · Agro-Ecology · Water Systems',
  },
  {
    dept_code: 'CIV_06',
    dept_number: 6,
    name: 'Medicine & Qualified Public Health Synthesis',
    short_name: 'Public Health',
    focus: 'Curate peer-reviewed public health, clinical guideline summaries, and epidemiology from qualified institutions only.',
    disciplines: 'WHO Guidelines · Peer-Reviewed Medicine · Preventative Health (Advisory Only)',
  },
  {
    dept_code: 'CIV_07',
    dept_number: 7,
    name: 'Architecture, Transport & Civic Infrastructure',
    short_name: 'Infrastructure',
    focus: 'Analyze modular housing, electric two-wheeler transport grids, rural logistics corridors, and resilient urban design.',
    disciplines: 'Urban Architecture · EV Mobility · Transit Systems · Resilient Materials',
  },
  {
    dept_code: 'CIV_08',
    dept_number: 8,
    name: 'Industrial Manufacturing & Tooling',
    short_name: 'Manufacturing',
    focus: 'Document small-scale CNC/fabrication blueprints, spare-parts metallurgy, and quality control workflows.',
    disciplines: 'Industrial Tooling · Local Assembly · Spare-Parts QC',
  },
  {
    dept_code: 'CIV_09',
    dept_number: 9,
    name: 'Computing, Software & Ethical AI Systems',
    short_name: 'Digital & AI',
    focus: 'Research open-source architectures, local-language NLP, low-bandwidth web software, and AI safety controls.',
    disciplines: 'Distributed Systems · Amharic/Multilingual NLP · Open Software',
  },
  {
    dept_code: 'CIV_10',
    dept_number: 10,
    name: 'Source Verification, Licensing & Ethics',
    short_name: 'Verification & IP',
    focus: 'Audit licensing reusability (CC-BY, MIT, Public Domain), flag contradictions, and retire outdated claims.',
    disciplines: 'Open Licensing · Peer Verification · Contradiction Resolution',
  },
  {
    dept_code: 'CIV_11',
    dept_number: 11,
    name: 'Research Projects & AI Workforce Coordination',
    short_name: 'Workforce & Tasks',
    focus: 'Assign structured research tasks across specialized knowledge agents and human reviewers with traceable deliverables.',
    disciplines: 'Task Queues · Agent Peer Review · Human Sign-Off',
  },
  {
    dept_code: 'CIV_12',
    dept_number: 12,
    name: 'Ecosystem Knowledge Analytics & Impact',
    short_name: 'Impact & Analytics',
    focus: 'Measure citation accuracy, research depth, and safe knowledge transfer to FINDIT 2070, EMPIRE, ∞, and Parent.',
    disciplines: 'Research Coverage · Ecosystem Bridges · Source Quality Audit',
  },
];

export const RESEARCH_DISCIPLINES_14 = [
  'Economics',
  'Technology',
  'Engineering',
  'Architecture',
  'Agriculture',
  'Manufacturing',
  'Medicine & Public Health',
  'Transportation',
  'Energy',
  'Education',
  'Business',
  'Environmental Challenges',
  'Social Development',
  'Emerging Industries',
] as const;

function initCivilizationSchema() {
  civDb.exec(`
    CREATE TABLE IF NOT EXISTS civ_departments (
      dept_code TEXT PRIMARY KEY,
      dept_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      focus TEXT NOT NULL,
      disciplines TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS civ_knowledge_items (
      item_uid TEXT PRIMARY KEY,
      dept_code TEXT NOT NULL DEFAULT 'CIV_01',
      discipline TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      content_body TEXT NOT NULL DEFAULT '',
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT 'Institutional Publication',
      publication_date TEXT NOT NULL DEFAULT '',
      confidence_score INTEGER NOT NULL DEFAULT 75,
      license_status TEXT NOT NULL DEFAULT 'Public / Educational Citation',
      contradiction_note TEXT NOT NULL DEFAULT '',
      outdated_flag INTEGER NOT NULL DEFAULT 0,
      verified_status TEXT NOT NULL DEFAULT 'needs_review',
      linked_topics TEXT NOT NULL DEFAULT '',
      created_by_agent TEXT NOT NULL DEFAULT 'Human Admin',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS civ_research_studies (
      research_uid TEXT PRIMARY KEY,
      dept_code TEXT NOT NULL DEFAULT 'CIV_02',
      discipline TEXT NOT NULL,
      question TEXT NOT NULL,
      structured_findings TEXT NOT NULL,
      methodology TEXT NOT NULL,
      qualified_sources TEXT NOT NULL,
      recommendations TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'peer_review_pending',
      synthesis_provider TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS civ_inventions (
      invention_uid TEXT PRIMARY KEY,
      dept_code TEXT NOT NULL DEFAULT 'CIV_03',
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      hypothesis TEXT NOT NULL,
      technical_spec TEXT NOT NULL,
      prototype_plan TEXT NOT NULL DEFAULT '',
      ip_conflict_note TEXT NOT NULL DEFAULT 'Prior-art search required before public release',
      feasibility_status TEXT NOT NULL DEFAULT 'concept_evaluation',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS civ_education_resources (
      edu_uid TEXT PRIMARY KEY,
      dept_code TEXT NOT NULL DEFAULT 'CIV_04',
      title TEXT NOT NULL,
      discipline TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'Applied Practitioner',
      syllabus_summary TEXT NOT NULL,
      reusable_license TEXT NOT NULL DEFAULT 'CC-BY-4.0 / Open Educational Use',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS civ_workforce_agents (
      agent_uid TEXT PRIMARY KEY,
      dept_code TEXT NOT NULL,
      name TEXT NOT NULL,
      specialization TEXT NOT NULL,
      role_type TEXT NOT NULL DEFAULT 'ai_researcher',
      status TEXT NOT NULL DEFAULT 'active',
      runs_count INTEGER NOT NULL DEFAULT 0,
      last_output TEXT NOT NULL DEFAULT 'Ready for scoped research tasking.',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS civ_projects_tasks (
      task_uid TEXT PRIMARY KEY,
      dept_code TEXT NOT NULL,
      title TEXT NOT NULL,
      details TEXT NOT NULL,
      assigned_agent TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      output_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS civ_governance_config (
      config_key TEXT PRIMARY KEY,
      config_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS civ_activity_history (
      hist_uid TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function recordCivHistory(actor: string, actionType: string, summary: string) {
  civDb
    .prepare('INSERT INTO civ_activity_history (hist_uid, actor, action_type, summary, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(uid('chist'), actor, actionType, summary.slice(0, 480), new Date().toISOString());
}

function seedCivilizationBaseline() {
  const now = new Date().toISOString();
  const insDept = civDb.prepare(
    `INSERT INTO civ_departments (dept_code, dept_number, name, short_name, focus, disciplines, status)
     VALUES (?, ?, ?, ?, ?, ?, 'active')
     ON CONFLICT(dept_code) DO UPDATE SET
       name = excluded.name,
       short_name = excluded.short_name,
       focus = excluded.focus,
       disciplines = excluded.disciplines`,
  );
  for (const d of CIV_DEPARTMENTS_12) {
    insDept.run(d.dept_code, d.dept_number, d.name, d.short_name, d.focus, d.disciplines);
  }

  const agentCount = Number((civDb.prepare('SELECT COUNT(*) AS val FROM civ_workforce_agents').get() as { val?: number })?.val || 0);
  if (agentCount === 0) {
    const starterAgents = [
      ['cag_knowledge', 'CIV_01', 'Archivist Librarian AI', 'Taxonomy indexing, citation provenance & contradiction checking'],
      ['cag_research', 'CIV_02', 'Multidisciplinary Research Director AI', 'Cross-sector synthesis across 14 global disciplines'],
      ['cag_invention', 'CIV_03', 'Prototype & Patent Analyst AI', 'Engineering specs, hardware/software design & IP prior-art screening'],
      ['cag_education', 'CIV_04', 'Curriculum Architect AI', 'Open educational resources & practical vocational skill modules'],
      ['cag_health', 'CIV_06', 'Public Health Evidence Curator AI', 'Strict qualified-source synthesis (WHO/PubMed/peer-reviewed only)'],
      ['cag_governance', 'CIV_10', 'Licensing & Verification Auditor AI', 'Open-license validation & outdated-claim retirement alerts'],
    ];
    const insAgent = civDb.prepare(
      `INSERT INTO civ_workforce_agents (agent_uid, dept_code, name, specialization, role_type, status, runs_count, last_output, updated_at)
       VALUES (?, ?, ?, ?, 'ai_researcher', 'active', 0, 'Initialized inside FINDIT CIVILIZATION.', ?)`,
    );
    for (const [id, dept, name, spec] of starterAgents) {
      insAgent.run(id, dept, name, spec, now);
    }
  }

  const kbCount = Number((civDb.prepare('SELECT COUNT(*) AS val FROM civ_knowledge_items').get() as { val?: number })?.val || 0);
  if (kbCount === 0) {
    const starterKb = [
      {
        uid: 'ckb_solar_coldchain',
        dept: 'CIV_05',
        discipline: 'Energy',
        title: 'Modular Solar DC Cold-Chain Storage for Off-Grid Agricultural Hubs',
        summary: 'Direct-drive DC solar refrigeration using phase-change thermal banks avoids heavy battery degradation and cuts post-harvest horticultural spoilage in rural warm climates.',
        body: 'Public engineering briefs from IRENA and FAO highlight that phase-change thermal storage paired with brushless DC compressors reduces battery replacement cost by avoiding deep lead-acid cycling.',
        source: 'IRENA / FAO Renewable Energy in Agri-Food Chains',
        url: 'https://www.irena.org',
        author: 'International Renewable Energy Agency (IRENA) & FAO',
        date: '2024',
        conf: 88,
        license: 'CC-BY-3.0 IGO (Public Research Citation)',
        topics: 'Energy, Agriculture, Cold-Chain, Solar',
      },
      {
        uid: 'ckb_ev_two_wheeler',
        dept: 'CIV_07',
        discipline: 'Transportation',
        title: 'LFP Battery Swapping vs Plug-In Charging for Urban Two-Wheeler Fleets',
        summary: 'Lithium Iron Phosphate (LFP) chemistries offer superior thermal stability and cycle longevity over NMC in high-utilization East African commercial motorcycle fleets.',
        body: 'Comparative fleet lifecycle evaluations indicate LFP packs sustain 2,000+ cycles at higher ambient temperatures while modular swap cabinets lower upfront rider purchase price.',
        source: 'UNEP Electric Mobility Programme Technical Briefs',
        url: 'https://www.unep.org',
        author: 'United Nations Environment Programme (UNEP)',
        date: '2024',
        conf: 85,
        license: 'Public Institutional Reference',
        topics: 'Transportation, Energy, Manufacturing, Motorcycles',
      },
      {
        uid: 'ckb_open_manufacturing',
        dept: 'CIV_08',
        discipline: 'Manufacturing',
        title: 'ISO-Standardized Quality Control Checklists for Brake & Suspension Spare Parts',
        summary: 'Dimensional tolerance inspection, hardness testing, and batch traceability prevent premature failure of safety-critical aftermarket motorcycle components.',
        body: 'Standardized incoming batch QC (friction material shear test, bearing clearance gauge, fastener tensile checks) separates OEM-grade parts from sub-standard counterfeits.',
        source: 'UNIDO Industrial Quality Infrastructure Guide',
        url: 'https://www.unido.org',
        author: 'United Nations Industrial Development Organization (UNIDO)',
        date: '2023',
        conf: 90,
        license: 'Public Institutional Reference',
        topics: 'Manufacturing, Engineering, Safety QC',
      },
      {
        uid: 'ckb_public_health_note',
        dept: 'CIV_06',
        discipline: 'Medicine & Public Health',
        title: 'WHO Primary Water Safety & Point-of-Use Filtration Guidelines (Informational)',
        summary: 'Multi-barrier household water treatment combining ceramic microfiltration and solar disinfection (SODIS) reduces waterborne pathogen load when central treatment is interrupted.',
        body: 'Educational synthesis from WHO Drinking-Water Quality Guidelines. Non-diagnostic reference strictly summarizing published public health guidance.',
        source: 'World Health Organization (WHO) Drinking-Water Guidelines',
        url: 'https://www.who.int',
        author: 'World Health Organization',
        date: '2024',
        conf: 94,
        license: 'CC-BY-NC-SA-3.0 IGO (Advisory Educational Citation)',
        topics: 'Medicine & Public Health, Environmental Challenges',
      },
    ];
    const insKb = civDb.prepare(
      `INSERT INTO civ_knowledge_items (
        item_uid, dept_code, discipline, title, summary, content_body, source_name, source_url,
        author, publication_date, confidence_score, license_status, contradiction_note, outdated_flag,
        verified_status, linked_topics, created_by_agent, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, 'verified_source', ?, 'Archivist Librarian AI', ?, ?)`,
    );
    for (const k of starterKb) {
      insKb.run(k.uid, k.dept, k.discipline, k.title, k.summary, k.body, k.source, k.url, k.author, k.date, k.conf, k.license, k.topics, now, now);
    }
  }

  const defaults: Array<[string, string]> = [
    ['auto_research_paused', 'false'],
    ['min_citation_confidence', '70'],
    ['medical_source_policy', 'qualified_institutions_only'],
    ['reusable_license_policy', 'cite_public_and_open_licenses_only'],
  ];
  const insCfg = civDb.prepare('INSERT OR IGNORE INTO civ_governance_config (config_key, config_value, updated_at) VALUES (?, ?, ?)');
  for (const [k, v] of defaults) insCfg.run(k, v, now);
}

export function isCivilizationPaused(): boolean {
  try {
    const row = civDb.prepare("SELECT config_value FROM civ_governance_config WHERE config_key = 'auto_research_paused'").get() as
      | { config_value?: string }
      | undefined;
    return row?.config_value === 'true';
  } catch {
    return false;
  }
}

export function setCivilizationPaused(paused: boolean, actor = 'World Engine Governance'): void {
  civDb
    .prepare(
      `INSERT INTO civ_governance_config (config_key, config_value, updated_at) VALUES ('auto_research_paused', ?, ?)
       ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = excluded.updated_at`,
    )
    .run(paused ? 'true' : 'false', new Date().toISOString());
  recordCivHistory(actor, paused ? 'automation_paused' : 'automation_resumed', `Civilization research automation set to ${paused ? 'PAUSED' : 'ACTIVE'}.`);
}

function readEcosystemKnowledgeBridge() {
  let parentCategories = 0;
  let parentProducts = 0;
  let opps2070 = 0;
  let empireVentures = 0;
  try {
    parentCategories = Number((mainDb.prepare('SELECT COUNT(*) AS val FROM categories').get() as { val?: number })?.val || 0);
    parentProducts = Number((mainDb.prepare("SELECT COUNT(*) AS val FROM products WHERE approval_status = 'approved'").get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }
  try {
    opps2070 = Number((findit2070AutoDb.prepare('SELECT COUNT(*) AS val FROM f2070_opportunities').get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }
  try {
    empireVentures = Number((empireDb.prepare('SELECT COUNT(*) AS val FROM emp_ventures').get() as { val?: number })?.val || 0);
  } catch {
    // non-fatal
  }
  return {
    parent_categories: parentCategories,
    parent_approved_products: parentProducts,
    findit_2070_opportunities: opps2070,
    findit_empire_ventures: empireVentures,
  };
}

export function registerFinditCivilizationRoutes(
  app: express.Express,
  deps: {
    attachUser: express.RequestHandler;
    requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => express.RequestHandler;
  },
): void {
  initCivilizationSchema();
  seedCivilizationBaseline();

  const { attachUser, requireRole } = deps;
  const adminOnly = [attachUser, requireRole(['admin'])];

  // Overview
  app.get('/api/civilization/overview', (_req, res) => {
    try {
      const departments = civDb.prepare('SELECT * FROM civ_departments ORDER BY dept_number ASC').all();
      const knowledge = civDb.prepare('SELECT * FROM civ_knowledge_items ORDER BY updated_at DESC LIMIT 80').all();
      const research = civDb.prepare('SELECT * FROM civ_research_studies ORDER BY created_at DESC LIMIT 50').all();
      const inventions = civDb.prepare('SELECT * FROM civ_inventions ORDER BY created_at DESC LIMIT 50').all();
      const education = civDb.prepare('SELECT * FROM civ_education_resources ORDER BY created_at DESC LIMIT 50').all();
      const agents = civDb.prepare('SELECT * FROM civ_workforce_agents ORDER BY dept_code ASC').all();
      const tasks = civDb.prepare('SELECT * FROM civ_projects_tasks ORDER BY created_at DESC LIMIT 80').all();
      const configRows = civDb.prepare('SELECT * FROM civ_governance_config ORDER BY config_key ASC').all();
      const history = civDb.prepare('SELECT * FROM civ_activity_history ORDER BY created_at DESC LIMIT 60').all();

      const verifiedCount = (knowledge as Array<Record<string, unknown>>).filter((k) => k.verified_status === 'verified_source').length;
      const contradictionCount = (knowledge as Array<Record<string, unknown>>).filter(
        (k) => String(k.contradiction_note || '').trim().length > 0 || Number(k.outdated_flag || 0) === 1,
      ).length;

      res.json({
        ok: true,
        platformName: 'FINDIT CIVILIZATION',
        subtitle: 'The Global Knowledge and Innovation Intelligence Network',
        disciplines: RESEARCH_DISCIPLINES_14,
        kpis: {
          departments_count: departments.length,
          knowledge_items: knowledge.length,
          verified_sources: verifiedCount,
          contradictions_or_outdated: contradictionCount,
          research_studies: research.length,
          inventions: inventions.length,
          education_modules: education.length,
          active_agents: agents.length,
          automation_paused: isCivilizationPaused(),
        },
        departments,
        knowledge,
        research,
        inventions,
        education,
        agents,
        tasks,
        config: configRows,
        history,
        ecosystemBridge: readEcosystemKnowledgeBridge(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load FINDIT CIVILIZATION.' });
    }
  });

  // Add Knowledge Item (with Source, Author, Publication Date, Confidence, License)
  app.post('/api/civilization/admin/knowledge', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 200);
    const discipline = cap(b.discipline, 80) || 'Technology';
    const summary = cap(b.summary, 600);
    const sourceName = cap(b.source_name, 160);
    if (!title || !summary || !sourceName) {
      return res.status(400).json({ ok: false, error: 'Title, summary, and cited source are required.' });
    }
    const itemUid = uid('ckb');
    const now = new Date().toISOString();
    const confidence = Math.max(0, Math.min(100, Math.round(num(b.confidence_score, 75))));

    civDb
      .prepare(
        `INSERT INTO civ_knowledge_items (
          item_uid, dept_code, discipline, title, summary, content_body, source_name, source_url,
          author, publication_date, confidence_score, license_status, verified_status, linked_topics,
          created_by_agent, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admin Researcher', ?, ?)`,
      )
      .run(
        itemUid,
        cap(b.dept_code, 20) || 'CIV_01',
        discipline,
        title,
        summary,
        cap(b.content_body, 3000) || summary,
        sourceName,
        cap(b.source_url, 320),
        cap(b.author, 140) || sourceName,
        cap(b.publication_date, 40) || now.slice(0, 10),
        confidence,
        cap(b.license_status, 120) || 'Public / Educational Citation',
        confidence >= 80 ? 'verified_source' : 'needs_review',
        cap(b.linked_topics, 240) || discipline,
        now,
        now,
      );

    recordCivHistory('Admin', 'knowledge_added', `Added knowledge record "${title}" (${discipline}, source: ${sourceName}).`);
    res.status(201).json({ ok: true, item_uid: itemUid });
  });

  // Flag Contradiction or Mark Outdated / Verify
  app.patch('/api/civilization/admin/knowledge/:itemUid/audit', ...adminOnly, (req, res) => {
    const itemUid = cap(req.params.itemUid, 60);
    const b = (req.body || {}) as Record<string, unknown>;
    const contradiction = cap(b.contradiction_note, 320);
    const outdated = b.outdated_flag ? 1 : 0;
    const verified = cap(b.verified_status, 40);

    const existing = civDb.prepare('SELECT title FROM civ_knowledge_items WHERE item_uid = ?').get(itemUid) as
      | { title: string }
      | undefined;
    if (!existing) return res.status(404).json({ ok: false, error: 'Knowledge record not found.' });

    civDb
      .prepare(
        `UPDATE civ_knowledge_items
         SET contradiction_note = COALESCE(NULLIF(?, ''), contradiction_note),
             outdated_flag = ?,
             verified_status = COALESCE(NULLIF(?, ''), verified_status),
             updated_at = ?
         WHERE item_uid = ?`,
      )
      .run(contradiction, outdated, verified, new Date().toISOString(), itemUid);

    recordCivHistory('Verification Auditor (CIV_10)', 'knowledge_audited', `Audited "${existing.title}": status=${verified || 'updated'}, outdated=${outdated}.`);
    res.json({ ok: true, item_uid: itemUid });
  });

  // Run International Research Synthesis across 14 Disciplines
  app.post('/api/civilization/admin/research', ...adminOnly, async (req, res) => {
    if (isCivilizationPaused()) {
      return res.status(423).json({ ok: false, error: 'Global automations are currently paused. Resume automations before running AI research.' });
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const discipline = cap(b.discipline, 80) || 'Engineering';
    const question = cap(b.question, 320);
    if (!question) return res.status(400).json({ ok: false, error: 'Research question is required.' });

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    let findings = '';
    let methodology = 'Comparative literature & local marketplace/ecosystem signal analysis.';
    let sources = 'Public institutional standards, UN/IRENA/UNIDO/WHO guidance, and verified catalog metadata.';
    let recommendations = 'Validate practical engineering requirements with human specialists prior to field pilot.';
    let provider = 'structured_local_synthesis';

    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const ai = createGeminiClient(apiKey);
        const startMs = Date.now();
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-helium',
            input: `Conduct structured multidisciplinary research in discipline "${discipline}" for question: "${question}".
Return concise, factual, grounded technical findings. Explicitly identify uncertainty, methodology, qualified institutional reference types (never fabricate fake citations or URLs), and practical recommendations. For Medicine & Public Health topics, include a strict non-diagnostic educational disclaimer.`,
            system_instruction: 'You are FINDIT CIVILIZATION Research Director (CIV_02). Never fabricate statistics, fake papers, or unverifiable URLs.',
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  structured_findings: { type: 'string' },
                  methodology: { type: 'string' },
                  qualified_sources: { type: 'string' },
                  recommendations: { type: 'string' },
                },
                required: ['structured_findings', 'methodology', 'qualified_sources', 'recommendations'],
              },
            },
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Research synthesis timeout')), 15000)),
        ]);
        const text = interaction.output_text?.trim() || '';
        const parsed = extractJsonObject<Record<string, string>>(text);
        if (parsed?.structured_findings) {
          findings = cap(parsed.structured_findings, 1500);
          methodology = cap(parsed.methodology, 500) || methodology;
          sources = cap(parsed.qualified_sources, 500) || sources;
          recommendations = cap(parsed.recommendations, 600) || recommendations;
          provider = 'gemini_interactions_api';
        }
        const estTokens = Math.round((text.length + 500) / 4);
        logAiUsage({
          providerId: 'gemini',
          taskType: 'civilization_research',
          modelName: 'gemini-helium',
          latencyMs: Date.now() - startMs,
          tokensUsed: estTokens,
          costUsd: Number((estTokens * 0.0000015).toFixed(6)),
          status: 'success',
        });
      } catch (err) {
        findings = `Structured synthesis fallback (${err instanceof Error ? err.message : 'timeout'}): Reviewed "${question}" under ${discipline}. Needs primary human source verification before publication.`;
      }
    } else {
      findings = `Structured synthesis (${discipline}): Framed "${question}" against existing FINDIT CIVILIZATION knowledge base and Parent marketplace category telemetry. Attach peer-reviewed citations before marking verified.`;
    }

    const rUid = uid('cres');
    const now = new Date().toISOString();
    civDb
      .prepare(
        `INSERT INTO civ_research_studies (
          research_uid, dept_code, discipline, question, structured_findings, methodology,
          qualified_sources, recommendations, verification_status, synthesis_provider, created_at
        ) VALUES (?, 'CIV_02', ?, ?, ?, ?, ?, ?, 'peer_review_pending', ?, ?)`,
      )
      .run(rUid, discipline, question, findings, methodology, sources, recommendations, provider, now);

    civDb
      .prepare("UPDATE civ_workforce_agents SET runs_count = runs_count + 1, last_output = ?, updated_at = ? WHERE agent_uid = 'cag_research'")
      .run(`Synthesized study "${question.slice(0, 100)}" (${discipline})`, now);

    recordCivHistory('FINDIT Research (CIV_02)', 'research_completed', `Completed ${discipline} study: "${question.slice(0, 120)}"`);
    res.status(201).json({ ok: true, research_uid: rUid, provider, structured_findings: findings });
  });

  // Create Invention / Technical Blueprint (CIV_03)
  app.post('/api/civilization/admin/inventions', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const category = cap(b.category, 80) || 'Engineering';
    const hypothesis = cap(b.hypothesis, 500);
    const techSpec = cap(b.technical_spec, 1200);
    if (!title || !hypothesis || !techSpec) {
      return res.status(400).json({ ok: false, error: 'Invention title, hypothesis, and technical specification are required.' });
    }
    const invUid = uid('cinv');
    const now = new Date().toISOString();
    civDb
      .prepare(
        `INSERT INTO civ_inventions (
          invention_uid, dept_code, title, category, hypothesis, technical_spec,
          prototype_plan, ip_conflict_note, feasibility_status, created_at
        ) VALUES (?, 'CIV_03', ?, ?, ?, ?, ?, ?, 'concept_evaluation', ?)`,
      )
      .run(
        invUid,
        title,
        category,
        hypothesis,
        techSpec,
        cap(b.prototype_plan, 600) || 'Bench test & materials bill-of-materials audit pending engineering review.',
        cap(b.ip_conflict_note, 320) || 'Prior-art check required across public patent registries before manufacturing.',
        now,
      );
    recordCivHistory('Invention Lab (CIV_03)', 'invention_proposed', `Logged invention blueprint "${title}" (${category}).`);
    res.status(201).json({ ok: true, invention_uid: invUid });
  });

  // Create Open Education Resource (CIV_04)
  app.post('/api/civilization/admin/education', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 180);
    const discipline = cap(b.discipline, 80) || 'Education';
    const syllabus = cap(b.syllabus_summary, 900);
    if (!title || !syllabus) {
      return res.status(400).json({ ok: false, error: 'Title and syllabus summary are required.' });
    }
    const eduUid = uid('cedu');
    civDb
      .prepare(
        `INSERT INTO civ_education_resources (edu_uid, dept_code, title, discipline, level, syllabus_summary, reusable_license, created_at)
         VALUES (?, 'CIV_04', ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        eduUid,
        title,
        discipline,
        cap(b.level, 60) || 'Applied Practitioner',
        syllabus,
        cap(b.reusable_license, 100) || 'CC-BY-4.0 Open Educational Resource',
        new Date().toISOString(),
      );
    recordCivHistory('Education Hub (CIV_04)', 'education_created', `Published open educational guide "${title}".`);
    res.status(201).json({ ok: true, edu_uid: eduUid });
  });

  // Projects & Tasks Queue (CIV_11)
  app.post('/api/civilization/admin/tasks', ...adminOnly, (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = cap(b.title, 160);
    const details = cap(b.details, 500);
    const dept = cap(b.dept_code, 20) || 'CIV_01';
    const agent = cap(b.assigned_agent, 80) || 'Archivist Librarian AI';
    if (!title || !details) return res.status(400).json({ ok: false, error: 'Task title and details are required.' });
    const tUid = uid('ctsk');
    civDb
      .prepare(
        `INSERT INTO civ_projects_tasks (task_uid, dept_code, title, details, assigned_agent, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'queued', ?)`,
      )
      .run(tUid, dept, title, details, agent, new Date().toISOString());
    recordCivHistory('Workforce Lead (CIV_11)', 'task_queued', `Assigned "${title}" to ${agent}.`);
    res.status(201).json({ ok: true, task_uid: tUid });
  });

  app.post('/api/civilization/admin/tasks/:taskUid/execute', ...adminOnly, (req, res) => {
    const taskUid = cap(req.params.taskUid, 60);
    const row = civDb.prepare('SELECT * FROM civ_projects_tasks WHERE task_uid = ?').get(taskUid) as Record<string, unknown> | undefined;
    if (!row) return res.status(404).json({ ok: false, error: 'Task not found.' });
    const summary = cap(req.body?.output_summary, 400) || `Completed "${String(row.title)}" with citation & audit trail attached.`;
    const now = new Date().toISOString();
    civDb
      .prepare("UPDATE civ_projects_tasks SET status = 'completed', output_summary = ?, completed_at = ? WHERE task_uid = ?")
      .run(summary, now, taskUid);
    recordCivHistory(String(row.assigned_agent), 'task_completed', summary);
    res.json({ ok: true, task_uid: taskUid, status: 'completed' });
  });

  // Update Governance Configuration
  app.patch('/api/civilization/admin/config', ...adminOnly, (req, res) => {
    const key = cap(req.body?.config_key, 60);
    const val = cap(req.body?.config_value, 160);
    if (!key || !val) return res.status(400).json({ ok: false, error: 'Config key and value required.' });
    civDb
      .prepare(
        `INSERT INTO civ_governance_config (config_key, config_value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = excluded.updated_at`,
      )
      .run(key, val, new Date().toISOString());
    recordCivHistory('Admin Governance', 'config_updated', `Updated ${key} -> ${val}`);
    res.json({ ok: true, config_key: key, config_value: val });
  });
}

let civTimer: ReturnType<typeof setInterval> | null = null;

export function startFinditCivilizationScheduler(): void {
  if (civTimer) return;
  const tick = () => {
    try {
      if (isCivilizationPaused()) return;
      const kbTotal = Number((civDb.prepare('SELECT COUNT(*) AS val FROM civ_knowledge_items').get() as { val?: number })?.val || 0);
      civDb
        .prepare("UPDATE civ_workforce_agents SET last_output = ?, updated_at = ? WHERE agent_uid = 'cag_knowledge'")
        .run(`Indexed ${kbTotal} citation-tracked knowledge records.`, new Date().toISOString());
    } catch (err) {
      console.error('[FINDIT CIVILIZATION SCHEDULER] Non-fatal error:', err);
    }
  };
  setTimeout(tick, 14_000);
  civTimer = setInterval(tick, 20 * 60_000);
}
