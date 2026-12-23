import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Globe2,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';

export interface CorpMoneyEngine {
  engine_code: string;
  engine_number: number;
  name: string;
  category: string;
  department_code: string;
  lead_emp_code: string;
  is_zero_inventory: number;
  revenue_model: string;
  description: string;
  status: string;
  is_custom: number;
  runs_count: number;
  verified_revenue_usd: number;
  last_run_at: string | null;
  last_output_summary: string;
}

export interface CorpGovernance {
  emergency_stop: number;
  auto_scheduler_enabled: number;
  max_daily_ai_budget_usd: number;
  paused_departments: string[];
  updated_at: string;
}

export interface CorpEmpirePayload {
  governance: CorpGovernance;
  permissionMatrix: Array<{ tier: string; label: string; scope: string[] }>;
  engines: CorpMoneyEngine[];
  knowledgeBase: Array<Record<string, unknown>>;
  suppliers: Array<Record<string, unknown>>;
  commissions: Array<Record<string, unknown>>;
  sellerPipeline: Array<Record<string, unknown>>;
  crmLeads: Array<Record<string, unknown>>;
  workspaces: Array<Record<string, unknown>>;
  schedulerJobs: Array<Record<string, unknown>>;
  experiments: Array<Record<string, unknown>>;
  approvals: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
  commanderRuns: Array<Record<string, unknown>>;
  demandRadar: {
    data_honesty_notice: string;
    search_data_status: string;
    top_searched_products: Array<{ query: string; count: number; source: string }>;
    unmet_customer_requests: Array<{ id: number; title: string; category: string; city: string; status: string; created_at: string }>;
    unmet_requests_count: number;
    category_supply_analysis: Array<{ category_slug: string; product_count: number; avg_price_usd: number; supply_status: string }>;
    insufficient_supply_categories: Array<{ category_slug: string; product_count: number }>;
    top_10_zero_inventory_opportunities: Array<Record<string, unknown>>;
  };
  marketing: {
    data_honesty_notice: string;
    observed_page_views_30d: number;
    observed_unique_sessions_30d: number;
    observed_referral_events_30d: number;
    bilingual_en_am_listing_coverage_pct: number;
    seller_registrations_total: number;
    buyer_users_total: number;
    search_console_status: string;
    recommended_organic_priority: string[];
  };
  detailedFinance: {
    daily_benchmark_usd: number;
    observed_collected_revenue_usd: number;
    pending_revenue_usd: number;
    gross_transaction_volume_gmv_usd: number;
    recognized_findit_revenue_note: string;
    refunds_usd: number;
    commissions_expected_usd: number;
    commissions_collected_usd: number;
    operating_expenses_usd: number;
    net_cash_flow_usd: number;
    revenue_by_channel: Array<{ channel: string; usd: number }>;
    revenue_by_department: Array<{ department_code: string; usd: number }>;
    revenue_by_category: Array<{ category: string; usd: number }>;
    forecasts: {
      conservative: { projected_usd: number; assumptions: string };
      realistic: { projected_usd: number; assumptions: string };
      aggressive: { projected_usd: number; assumptions: string };
    };
    cfo_gap_action_plan: string[];
  };
}

export function GlobalTradeCorridorsMap({
  approvedProducts,
  verifiedSellers,
  openRfqs,
}: {
  approvedProducts: number;
  verifiedSellers: number;
  openRfqs: number;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E2BC5B]">
            FINDIT GLOBAL Trade Network
          </p>
          <h3 className="text-base font-semibold text-white">
            Ethiopia Hub to Global Supply &amp; Diaspora Demand Corridors
          </h3>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-300 tabular-nums">
          <span>Products: <strong className="text-white">{approvedProducts}</strong></span>
          <span>Merchants: <strong className="text-white">{verifiedSellers}</strong></span>
          <span>Open RFQs: <strong className="text-[#38BDF8]">{openRfqs}</strong></span>
        </div>
      </div>

      <div className="relative rounded-xl border border-white/10 bg-[#070B12] p-3">
        <svg viewBox="0 0 820 260" className="w-full h-[210px]" role="img" aria-label="FINDIT Global Trade Corridors Map">
          <defs>
            <linearGradient id="corridorGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.8" />
              <stop offset="50%" stopColor="#E2BC5B" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.8" />
            </linearGradient>
          </defs>
          {/* Subtle coordinate grid */}
          {[45, 95, 145, 195].map((y) => (
            <line key={y} x1="20" y1={y} x2="800" y2={y} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 5" />
          ))}
          {[140, 290, 440, 590, 720].map((x) => (
            <line key={x} x1={x} y1="15" x2={x} y2="245" stroke="rgba(255,255,255,0.05)" strokeDasharray="3 5" />
          ))}

          {/* Trade Corridor Arcs from Addis Ababa HQ (445, 152) */}
          <path d="M 445 152 Q 305 60 155 96" fill="none" stroke="url(#corridorGrad)" strokeWidth="2" opacity="0.85" />
          <path d="M 445 152 Q 410 75 390 64" fill="none" stroke="url(#corridorGrad)" strokeWidth="2" opacity="0.85" />
          <path d="M 445 152 Q 495 110 532 118" fill="none" stroke="url(#corridorGrad)" strokeWidth="2" opacity="0.95" />
          <path d="M 445 152 Q 585 88 692 108" fill="none" stroke="url(#corridorGrad)" strokeWidth="2" opacity="0.85" />
          <path d="M 445 152 Q 440 190 432 215" fill="none" stroke="#10B981" strokeWidth="2" opacity="0.85" />

          {/* Hub Nodes */}
          {[
            { x: 155, y: 96, title: 'North America', sub: 'Diaspora Orders & SaaS', color: '#38BDF8' },
            { x: 390, y: 64, title: 'Europe Hub', sub: 'Specialty Coffee & B2B', color: '#38BDF8' },
            { x: 532, y: 118, title: 'Dubai / GCC', sub: 'Auto, Electronics & Re-Export', color: '#E2BC5B' },
            { x: 692, y: 108, title: 'East Asia', sub: 'OEM Factory & Solar Supply', color: '#10B981' },
            { x: 432, y: 215, title: 'East Africa', sub: 'Arba Minch, Kenya & Corridor', color: '#10B981' },
          ].map((node) => (
            <g key={node.title}>
              <circle cx={node.x} cy={node.y} r="6" fill={node.color} />
              <circle cx={node.x} cy={node.y} r="13" fill="none" stroke={node.color} strokeOpacity="0.35" />
              <text x={node.x + 12} y={node.y - 2} fill="#F8FAFC" fontSize="11" fontWeight="600">
                {node.title}
              </text>
              <text x={node.x + 12} y={node.y + 12} fill="#94A3B8" fontSize="9.5">
                {node.sub}
              </text>
            </g>
          ))}

          {/* Primary HQ Node: Addis Ababa / Ethiopia */}
          <g>
            <circle cx="445" cy="152" r="9" fill="#E2BC5B" />
            <circle cx="445" cy="152" r="19" fill="none" stroke="#E2BC5B" strokeOpacity="0.45" />
            <text x="460" y="149" fill="#FAF8F3" fontSize="12" fontWeight="700">
              FINDIT ETHIO HQ
            </text>
            <text x="460" y="163" fill="#E2BC5B" fontSize="10">
              Addis Ababa · Arba Minch Core
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

export function MoneyMachinePanel({
  engines,
  opportunities,
  isAdmin,
  busyKey,
  onRunEngine,
  onCreateEngine,
  onStageOpp,
}: {
  engines: CorpMoneyEngine[];
  opportunities: Array<Record<string, unknown>>;
  isAdmin: boolean;
  busyKey: string | null;
  onRunEngine: (engineCode: string) => Promise<void>;
  onCreateEngine: (payload: { name: string; category: string; revenue_model: string; description: string }) => Promise<boolean>;
  onStageOpp: (oppUid: string, stage: string) => Promise<void>;
}) {
  const [oppFilter, setOppFilter] = useState<'all' | 'zero_inv' | 'highest_profit' | 'fastest_sale' | 'international'>('all');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('AI-Discovered Model');
  const [newModel, setNewModel] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const filteredOpps = [...opportunities]
    .filter((o) => {
      if (oppFilter === 'zero_inv') return Number(o.is_zero_inventory ?? 1) === 1;
      if (oppFilter === 'international') return /global|export|import|diaspora|dubai|uae|eu|us/i.test(String(o.country || o.region_scope || ''));
      return true;
    })
    .sort((a, b) => {
      if (oppFilter === 'highest_profit') return Number(b.net_profit_usd || b.estimated_monthly_usd || 0) - Number(a.net_profit_usd || a.estimated_monthly_usd || 0);
      if (oppFilter === 'fastest_sale') return Number(a.time_to_first_tx_days || 14) - Number(b.time_to_first_tx_days || 14);
      return Number(b.estimated_monthly_usd || 0) - Number(a.estimated_monthly_usd || 0);
    });

  const handleSubmitEngine = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onCreateEngine({ name: newName, category: newCat, revenue_model: newModel, description: newDesc });
    if (ok) {
      setNewName('');
      setNewModel('');
      setNewDesc('');
    }
  };

  return (
    <div className="space-y-6">
      {/* 25+ Autonomous Money-Generating Engines Grid */}
      <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E2BC5B]">
              Section 8 &amp; 9 · FINDIT MONEY MACHINE
            </p>
            <h3 className="text-lg font-semibold text-white">
              {engines.length} Autonomous Commercial Revenue Engines (Zero-Inventory Priority)
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Estimates represent modeled opportunities — never booked as earned revenue until paid.
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {engines.map((eng) => (
            <div key={eng.engine_code} className="rounded-xl border border-white/10 bg-[#101826] p-3.5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{eng.engine_code} · Dept {eng.department_code}</span>
                  <span>{eng.is_zero_inventory ? 'Zero-Cap' : 'Capital'}</span>
                </div>
                <h4 className="text-sm font-semibold text-white mt-1">{eng.name}</h4>
                <p className="text-[11px] text-[#E2BC5B] mt-0.5">{eng.revenue_model}</p>
                <p className="text-xs text-slate-400 mt-2 line-clamp-2">{eng.description}</p>
                {eng.last_output_summary && (
                  <p className="mt-2 text-[11px] text-emerald-300/90 border-t border-white/5 pt-1.5 line-clamp-2">
                    {eng.last_output_summary}
                  </p>
                )}
              </div>
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">Runs: {eng.runs_count}</span>
                <button
                  type="button"
                  disabled={!isAdmin || busyKey === `engine_${eng.engine_code}`}
                  onClick={() => void onRunEngine(eng.engine_code)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C59B38]/15 hover:bg-[#C59B38]/25 text-[#E2BC5B] text-xs font-semibold disabled:opacity-45"
                >
                  <Play className="w-3 h-3" />
                  {busyKey === `engine_${eng.engine_code}` ? 'Running…' : 'Discover Deal'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Engine 26+ (AI-Discovered New Business Model) */}
      <form onSubmit={handleSubmitEngine} className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
          <Plus className="w-4 h-4 text-[#E2BC5B]" />
          Launch New Commercial Engine (#26+ Open Expansion)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Engine Name (e.g. Solar Micro-Financing Leads)"
            className="rounded-xl border border-white/10 bg-[#101826] px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Category"
            className="rounded-xl border border-white/10 bg-[#101826] px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <input
            value={newModel}
            onChange={(e) => setNewModel(e.target.value)}
            placeholder="Revenue Model (e.g. Lead Commission)"
            className="rounded-xl border border-white/10 bg-[#101826] px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!isAdmin || busyKey === 'create_engine'}
            className="rounded-xl bg-[#C59B38] hover:bg-[#d4a942] text-[#090D12] font-semibold text-sm px-4 py-2 disabled:opacity-45"
          >
            {busyKey === 'create_engine' ? 'Adding…' : 'Activate New Engine'}
          </button>
        </div>
        <input
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          placeholder="How this commercial model connects real buyers, verified suppliers, and earns measurable USD revenue…"
          className="mt-2.5 w-full rounded-xl border border-white/10 bg-[#101826] px-3 py-2 text-sm text-white placeholder:text-slate-500"
        />
      </form>

      {/* Section 17: Opportunity Radar & Unit Economics */}
      <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#38BDF8]">
              Section 17 · FINDIT OPPORTUNITY RADAR
            </p>
            <h3 className="text-base font-semibold text-white">Evaluated Opportunities &amp; Zero-Inventory Unit Economics</h3>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              { id: 'all', label: 'All Deals' },
              { id: 'zero_inv', label: 'Zero-Inventory' },
              { id: 'highest_profit', label: 'Highest Profit' },
              { id: 'fastest_sale', label: 'Fastest First Sale' },
              { id: 'international', label: 'International' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOppFilter(f.id as typeof oppFilter)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                  oppFilter === f.id
                    ? 'border-[#E2BC5B] bg-[#E2BC5B]/15 text-[#E2BC5B]'
                    : 'border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          {filteredOpps.slice(0, 12).map((o) => (
            <div key={String(o.opp_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono text-[#38BDF8]">
                    {String(o.engine_code || 'ENGINE')} · {String(o.country || o.region_scope || 'Global')}
                  </span>
                  <h4 className="text-sm font-semibold text-white mt-0.5">{String(o.title)}</h4>
                </div>
                <select
                  value={String(o.stage || 'discovered')}
                  disabled={!isAdmin}
                  onChange={(e) => void onStageOpp(String(o.opp_uid), e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#080C12] px-2 py-1 text-xs text-slate-200"
                >
                  {['discovered', 'evaluating', 'outreach', 'negotiating', 'won', 'archived'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-slate-400">{String(o.evidence_summary || '')}</p>
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/10 text-[11px] tabular-nums">
                <div>
                  <span className="text-slate-500 block">Capital</span>
                  <span className="text-white font-semibold">${Number(o.capital_required_usd || 0)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Margin %</span>
                  <span className="text-emerald-400 font-semibold">{Number(o.gross_margin_pct || 0)}%</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Net / Unit</span>
                  <span className="text-[#E2BC5B] font-semibold">${Number(o.net_profit_usd || o.commission_usd || 0)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Est. Mo Potential</span>
                  <span className="text-white font-semibold">${Number(o.estimated_monthly_usd || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GovernanceAndTestsPanel({
  empire,
  isAdmin,
  busyKey,
  onUpdateGovernance,
  onReviewApproval,
  onRunScheduler,
  onRunAcceptanceSuite,
  acceptanceReport,
}: {
  empire: CorpEmpirePayload;
  isAdmin: boolean;
  busyKey: string | null;
  onUpdateGovernance: (payload: Partial<{ emergency_stop: boolean; auto_scheduler_enabled: boolean; max_daily_ai_budget_usd: number; paused_departments: string[] }>) => Promise<void>;
  onReviewApproval: (approvalUid: string, status: 'approved' | 'rejected') => Promise<void>;
  onRunScheduler: (jobCode: string) => Promise<void>;
  onRunAcceptanceSuite: () => Promise<void>;
  acceptanceReport: Record<string, unknown> | null;
}) {
  const gov = empire.governance;
  const [budgetInput, setBudgetInput] = useState(String(gov.max_daily_ai_budget_usd ?? 0.5));

  return (
    <div className="space-y-6">
      {/* Emergency Stop & Zero-Budget Cost Guardrails */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className={`rounded-2xl border p-5 ${gov.emergency_stop ? 'border-rose-500/60 bg-rose-950/20' : 'border-white/10 bg-[#0B111B]'}`}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-400">
                Section 21 · Enterprise Safety Switch
              </p>
              <h3 className="text-base font-semibold text-white mt-0.5">
                Global Emergency Stop &amp; Autonomous Scheduler Control
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Immediately halts all autonomous engine runs, Commander delegations, and background schedulers while keeping the marketplace live.
              </p>
            </div>
            <button
              type="button"
              disabled={!isAdmin || busyKey === 'gov'}
              onClick={() => void onUpdateGovernance({ emergency_stop: gov.emergency_stop !== 1 })}
              className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 ${
                gov.emergency_stop
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-rose-600 text-white hover:bg-rose-500'
              } disabled:opacity-45`}
            >
              {gov.emergency_stop ? 'RESUME CORPORATION' : 'EMERGENCY STOP'}
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Daily AI Cost Cap ($ USD):</span>
              <input
                type="number"
                step="0.10"
                min="0"
                max="25"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="w-20 rounded-lg border border-white/10 bg-[#101826] px-2.5 py-1 text-white tabular-nums"
              />
              <button
                type="button"
                disabled={!isAdmin || busyKey === 'gov'}
                onClick={() => void onUpdateGovernance({ max_daily_ai_budget_usd: Number(budgetInput) || 0.5 })}
                className="px-3 py-1 rounded-lg border border-white/15 hover:bg-white/10 text-xs text-white"
              >
                Save Cap
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={gov.auto_scheduler_enabled === 1}
                disabled={!isAdmin}
                onChange={(e) => void onUpdateGovernance({ auto_scheduler_enabled: e.target.checked })}
              />
              24/7 Server Scheduler Enabled
            </label>
          </div>
        </div>

        {/* 4-Tier Permission Matrix */}
        <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E2BC5B]">
            Permission-Based Autonomy Matrix
          </p>
          <div className="mt-3 grid sm:grid-cols-2 gap-2.5">
            {empire.permissionMatrix.map((pm) => (
              <div key={pm.tier} className="rounded-xl border border-white/10 bg-[#101826] p-3">
                <p className="text-xs font-semibold text-white">{pm.tier}</p>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{pm.scope.join(' · ')}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Persistent 24/7 Server Scheduler */}
      <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#38BDF8]">
              Section 16 · Persistent 24/7 Operation Engine
            </p>
            <h3 className="text-base font-semibold text-white">Server-Side Cadence Jobs (Restart-Safe SQLite Queue)</h3>
          </div>
        </div>
        <div className="grid md:grid-cols-5 gap-3">
          {empire.schedulerJobs.map((job) => (
            <div key={String(job.job_code)} className="rounded-xl border border-white/10 bg-[#101826] p-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#E2BC5B]">
                  <span>{String(job.cadence)}</span>
                  <span>Runs: {Number(job.run_count || 0)}</span>
                </div>
                <h4 className="text-xs font-semibold text-white mt-1">{String(job.name)}</h4>
                <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-3">{String(job.last_summary || '')}</p>
              </div>
              <button
                type="button"
                disabled={!isAdmin || busyKey === `sched_${String(job.job_code)}`}
                onClick={() => void onRunScheduler(String(job.job_code))}
                className="mt-3 w-full rounded-lg border border-white/10 hover:bg-white/10 py-1.5 text-xs font-medium text-white disabled:opacity-45"
              >
                {busyKey === `sched_${String(job.job_code)}` ? 'Running…' : 'Run Cycle Now'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Pending Administrative Approvals */}
      {empire.approvals.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Administrative Approval Queue</h3>
          <div className="space-y-2">
            {empire.approvals.map((ap) => (
              <div key={String(ap.approval_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono text-[#E2BC5B]">{String(ap.action_type)} · {String(ap.status)}</span>
                  <p className="text-sm font-medium text-white">{String(ap.title)}</p>
                  <p className="text-xs text-slate-400">{String(ap.details)}</p>
                </div>
                {String(ap.status) === 'pending' && isAdmin && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void onReviewApproval(String(ap.approval_uid), 'approved')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void onReviewApproval(String(ap.approval_uid), 'rejected')}
                      className="px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-300 text-xs font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 24: 20-Point Acceptance Suite & Implementation Report */}
      <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
              Section 24 · Automated Acceptance Verification
            </p>
            <h3 className="text-base font-semibold text-white">20-Point Enterprise Readiness &amp; Non-Regression Test Suite</h3>
          </div>
          <button
            type="button"
            disabled={!isAdmin || busyKey === 'acceptance'}
            onClick={() => void onRunAcceptanceSuite()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-4 py-2 disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyKey === 'acceptance' ? 'animate-spin' : ''}`} />
            {busyKey === 'acceptance' ? 'Verifying 20 Systems…' : 'Run 20-Point Acceptance Suite'}
          </button>
        </div>

        {acceptanceReport ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
                <span className="text-slate-400 block">Tests Passed</span>
                <strong className="text-lg text-emerald-400">
                  {String(acceptanceReport.tests_passed)} / {String(acceptanceReport.tests_total)}
                </strong>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                <span className="text-slate-400 block">Operational Engines</span>
                <strong className="text-lg text-white">{String(acceptanceReport.operational_engines)}</strong>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                <span className="text-slate-400 block">AI Employees</span>
                <strong className="text-lg text-white">{String(acceptanceReport.completed_employees)}</strong>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                <span className="text-slate-400 block">Actual Infra Cost</span>
                <strong className="text-lg text-[#E2BC5B]">${Number(acceptanceReport.actual_infrastructure_cost_usd || 0).toFixed(4)}</strong>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {((acceptanceReport.tests as Array<{ id: number; name: string; passed: boolean; detail: string }>) || []).map((t) => (
                <div key={t.id} className="rounded-lg border border-white/10 bg-[#101826] p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-slate-400">#{t.id}</span>
                    {t.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                    )}
                  </div>
                  <p className="font-medium text-white mt-1">{t.name}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.detail}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Click &ldquo;Run 20-Point Acceptance Suite&rdquo; as administrator to validate employee registry, duplicate blocking, scheduler recovery, USD math, commission gates, emergency stop, and existing FINDIT ETHIO data integrity.
          </p>
        )}
      </div>
    </div>
  );
}

export function EmployeeWorkspaceModal({
  workspace,
  onClose,
}: {
  workspace: {
    employee: Record<string, unknown>;
    metrics: Record<string, number>;
    tasks: Array<Record<string, unknown>>;
    comms: Array<Record<string, unknown>>;
  } | null;
  onClose: () => void;
}) {
  if (!workspace) return null;
  const emp = workspace.employee;
  let tools: string[] = [];
  try {
    tools = JSON.parse(String(emp.authorized_tools_json || '[]')) as string[];
  } catch {
    tools = [];
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0C121C] text-slate-100 p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono text-[#E2BC5B]">
              {String(emp.emp_code)} · Dept {String(emp.department_code)} · Reports to {String(emp.reports_to_code)}
            </p>
            <h3 className="text-xl font-semibold text-white mt-0.5">
              {String(emp.agent_name || emp.title)}
            </h3>
            <p className="text-xs text-slate-400 mt-1">{String(emp.title)} — {String(emp.authority_scope)}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-white/10 hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Full Section 5 Specifications */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="rounded-xl border border-white/10 bg-[#111927] p-3">
            <span className="text-slate-400 block">Provider / Model</span>
            <strong className="text-white">{String(emp.ai_provider || 'gemini')} · {String(emp.ai_model || 'gemini-helium')}</strong>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111927] p-3">
            <span className="text-slate-400 block">Permission &amp; Cadence</span>
            <strong className="text-[#38BDF8]">{String(emp.permission_tier || 'AUTONOMOUS')} · {String(emp.work_schedule || 'daily')}</strong>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111927] p-3">
            <span className="text-slate-400 block">Tasks Done / Failed</span>
            <strong className="text-emerald-400">{workspace.metrics.tasks_completed} / {workspace.metrics.tasks_failed}</strong>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111927] p-3">
            <span className="text-slate-400 block">Cost/Task · Quality</span>
            <strong className="text-[#E2BC5B]">${workspace.metrics.cost_per_task_usd} · {workspace.metrics.quality_score}%</strong>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-300 mb-1.5">Authorized Tools &amp; KPI</p>
          <p className="text-xs text-slate-400 mb-2">Objective: {String(emp.kpi_metric)}</p>
          <div className="flex flex-wrap gap-1.5">
            {tools.map((t) => (
              <span key={t} className="text-[11px] font-mono px-2.5 py-1 rounded-lg border border-white/10 bg-[#111927] text-slate-300">
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-white/10 bg-[#111927] p-3.5">
            <h4 className="text-xs font-semibold text-white mb-2">Recent Task History ({workspace.tasks.length})</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {workspace.tasks.length === 0 ? (
                <p className="text-xs text-slate-500">No tasks executed yet.</p>
              ) : (
                workspace.tasks.map((t) => (
                  <div key={String(t.task_uid)} className="border-b border-white/5 pb-2 text-xs">
                    <p className="font-medium text-white">{String(t.title)}</p>
                    <p className="text-[11px] text-slate-400">{String(t.status)} · {String(t.output_summary || t.brief)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111927] p-3.5">
            <h4 className="text-xs font-semibold text-white mb-2">Inter-Agent Comms ({workspace.comms.length})</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {workspace.comms.length === 0 ? (
                <p className="text-xs text-slate-500">No messages recorded yet.</p>
              ) : (
                workspace.comms.map((c) => (
                  <div key={String(c.comm_uid)} className="border-b border-white/5 pb-2 text-xs">
                    <p className="font-medium text-[#E2BC5B]">{String(c.subject)}</p>
                    <p className="text-[11px] text-slate-400">{String(c.from_title)} → {String(c.to_title)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
