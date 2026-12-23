import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Cpu,
  Database as DbIcon,
  DollarSign,
  GitBranch,
  Globe2,
  Layers,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Terminal,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';
import {
  EmployeeWorkspaceModal,
  GlobalTradeCorridorsMap,
  GovernanceAndTestsPanel,
  MoneyMachinePanel,
  type CorpEmpirePayload,
} from './FinditCorpEmpirePanels';
import { fetchSupabasePortalSnapshot, safeFetchJson } from '../lib/safeFetch';
import { buildCorpCloudFallback } from '../lib/portalFallbacks';

export interface FinditAiCorporationPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBack: () => void;
  onOpenCashflowFirst?: () => void;
  onOpenAuth?: () => void;
  onNotify?: (msg: string) => void;
}

type CorpWorkspaceTab =
  | 'overview'
  | 'money-machine'
  | 'demand-suppliers'
  | 'workforce'
  | 'sales-sellers'
  | 'finance'
  | 'ops-comms'
  | 'governance';

interface ExecutiveProfile {
  emp_code: string;
  executive_title: string;
  short_title: string;
  mandate_points: string[];
}

interface CorpDepartment {
  code: string;
  name: string;
  name_am: string;
  mandate: string;
  head_role_code: string;
  total_employees: number;
  active_employees: number;
  queued_tasks: number;
  completed_tasks: number;
}

interface CorpEmployee {
  emp_code: string;
  emp_number: number;
  title: string;
  agent_name?: string;
  ai_provider?: string;
  ai_model?: string;
  permission_tier?: string;
  work_schedule?: string;
  department_code: string;
  rank: 'c_suite' | 'director' | 'manager' | 'specialist';
  is_executive: number;
  reports_to_code: string;
  authority_scope: string;
  kpi_metric: string;
  data_domain: string;
  deliverable_type: string;
  cooldown_minutes: number;
  operational_status: 'active' | 'standby' | 'paused';
  is_custom: number;
  tasks_completed: number;
  tasks_failed?: number;
  total_duration_ms?: number;
  attributed_revenue_usd?: number;
  quality_score?: number;
  deliverables_generated: number;
  tokens_spent_usd: number;
  last_run_at: string | null;
  last_output_summary: string;
}

interface CorpOverviewPayload {
  ok: boolean;
  corporationName: string;
  executiveCouncil: ExecutiveProfile[];
  workforceSummary: {
    total_employees: number;
    initial_blueprint_count: number;
    custom_provisioned_count: number;
    active_employees: number;
    standby_or_paused: number;
    department_count: number;
  };
  telemetry: {
    exchange_rate_etb_per_usd: number;
    approved_products: number;
    active_categories: number;
    total_users: number;
    verified_sellers: number;
    pending_seller_apps: number;
    total_orders: number;
    paid_orders_count: number;
    verified_marketplace_revenue_etb: number;
    verified_marketplace_revenue_usd: number;
    total_order_gmv_usd: number;
    open_inquiries: number;
    open_wholesale_rfqs: number;
    active_chat_threads: number;
    ai_month_spend_usd: number;
  };
  finance: {
    primary_currency: string;
    secondary_currency: string;
    exchange_rate_etb_per_usd: number;
    monthly_revenue_target_usd: number;
    monthly_revenue_target_etb: number;
    observed_verified_revenue_usd: number;
    observed_verified_revenue_etb: number;
    marketplace_paid_usd: number;
    cashflow_verified_usd: number;
    corp_ledger_verified_usd: number;
    operating_expenses_usd: number;
    net_profit_usd: number;
    pipeline_potential_usd: number;
    gap_to_target_usd: number;
    target_progress_pct: number;
  };
  departments: CorpDepartment[];
  employees: CorpEmployee[];
  directives: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  comms: Array<Record<string, unknown>>;
  ledger: Array<Record<string, unknown>>;
  opportunities: Array<Record<string, unknown>>;
  executiveReports: Array<{
    report_uid: string;
    provider_used: string;
    headline: string;
    ceo_assessment: string;
    cfo_usd_summary: string;
    coo_ops_summary: string;
    growth_priority: string;
    priority_actions: string[];
    observed_revenue_usd: number;
    monthly_target_usd: number;
    ai_cost_usd: number;
    created_at: string;
  }>;
}

const formatUsd = (amount: number) =>
  `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatEtb = (amount: number) => `${Math.round(amount).toLocaleString('en-US')} ETB`;

export function FinditAiCorporationPortal({
  language,
  isAdmin,
  authToken,
  onBack,
  onOpenCashflowFirst,
  onOpenAuth,
  onNotify,
}: FinditAiCorporationPortalProps) {
  const isAm = language === 'am';
  const [tab, setTab] = useState<CorpWorkspaceTab>('overview');
  const [overview, setOverview] = useState<CorpOverviewPayload | null>(null);
  const [empire, setEmpire] = useState<CorpEmpirePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [cloudMode, setCloudMode] = useState(false);

  // Commander (Section 18)
  const [commandInput, setCommandInput] = useState('');
  const [lastCommandResult, setLastCommandResult] = useState<{
    interpreted_objective: string;
    outcome_report: string;
    assigned_tasks: Array<{ emp_code: string; emp_title: string; task_title: string }>;
  } | null>(null);

  // Workforce Filters & Modal
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [roleSearch, setRoleSearch] = useState('');
  const [customFocusMap, setCustomFocusMap] = useState<Record<string, string>>({});
  const [activeWorkspace, setActiveWorkspace] = useState<{
    employee: Record<string, unknown>;
    metrics: Record<string, number>;
    tasks: Array<Record<string, unknown>>;
    comms: Array<Record<string, unknown>>;
  } | null>(null);

  // Hire Employee Form
  const [hireTitle, setHireTitle] = useState('');
  const [hireDept, setHireDept] = useState('C');
  const [hireRank, setHireRank] = useState<'specialist' | 'manager' | 'director'>('specialist');
  const [hireScope, setHireScope] = useState('');
  const [hireKpi, setHireKpi] = useState('');

  // Knowledge Base Form
  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState('market_research');
  const [kbSource, setKbSource] = useState('');
  const [kbContent, setKbContent] = useState('');

  // Supplier Form
  const [supName, setSupName] = useState('');
  const [supCats, setSupCats] = useState('');
  const [supLoc, setSupLoc] = useState('Addis Ababa, Ethiopia');
  const [supContact, setSupContact] = useState('');

  // Finance / Commission / Ledger
  const [ledgerType, setLedgerType] = useState<'verified_revenue' | 'expense'>('verified_revenue');
  const [ledgerCategory, setLedgerCategory] = useState('B2B Wholesale Commission');
  const [ledgerUsd, setLedgerUsd] = useState('');
  const [ledgerDesc, setLedgerDesc] = useState('');
  const [ledgerRef, setLedgerRef] = useState('');
  const [commDeal, setCommDeal] = useState('');
  const [commExpectedUsd, setCommExpectedUsd] = useState('');
  const [commTerms, setCommTerms] = useState('10% supplier referral commission upon verified delivery');

  // Seller Acquisition Form
  const [selName, setSelName] = useState('');
  const [selCat, setSelCat] = useState('Motorcycles & Spare Parts');
  const [selCity, setSelCity] = useState('Addis Ababa, Ethiopia');

  // Comms / Experiment
  const [commTo, setCommTo] = useState('ROLE_025');
  const [commSubject, setCommSubject] = useState('');
  const [commBody, setCommBody] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expHyp, setExpHyp] = useState('');
  const [expMetric, setExpMetric] = useState('Inquiry-to-paid conversion %');

  // Section 24 Acceptance Suite
  const [acceptanceReport, setAcceptanceReport] = useState<Record<string, unknown> | null>(null);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadAll = useCallback(async () => {
    try {
      setErrorBanner(null);
      const [ovRes, empRes] = await Promise.all([
        safeFetchJson<CorpOverviewPayload>('/api/corp/overview'),
        safeFetchJson<CorpEmpirePayload & { ok?: boolean }>('/api/corp/empire'),
      ]);
      if (ovRes.ok && ovRes.data?.ok) {
        setCloudMode(false);
        setOverview(ovRes.data);
        if (empRes.ok && empRes.data?.ok) setEmpire(empRes.data);
        return;
      }
      const snapshot = await fetchSupabasePortalSnapshot();
      const cloud = buildCorpCloudFallback(snapshot);
      setCloudMode(true);
      setOverview(cloud.overview as CorpOverviewPayload);
      setEmpire(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load corporate telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const runAdminAction = async (key: string, url: string, method: 'POST' | 'PATCH', body: Record<string, unknown>, okMsg: string) => {
    if (!isAdmin) {
      onNotify?.('Administrator sign-in is required for corporate commands.');
      onOpenAuth?.();
      return null;
    }
    setBusyKey(key);
    setErrorBanner(null);
    try {
      const res = await safeFetchJson<Record<string, unknown>>(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.data || res.data.ok === false) {
        throw new Error(String(res.data?.error || res.error || 'Corporate command failed.'));
      }
      onNotify?.(okMsg);
      await loadAll();
      return res.data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Command error';
      setErrorBanner(msg);
      onNotify?.(msg);
      return null;
    } finally {
      setBusyKey(null);
    }
  };

  const handleCommanderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    const res = await runAdminAction(
      'commander',
      '/api/corp/admin/commander',
      'POST',
      { command: commandInput.trim() },
      'Commander Findit Global decomposed and assigned the directive.',
    );
    if (res) {
      setLastCommandResult({
        interpreted_objective: String(res.interpreted_objective || ''),
        outcome_report: String(res.outcome_report || ''),
        assigned_tasks: (res.assigned_tasks as Array<{ emp_code: string; emp_title: string; task_title: string }>) || [],
      });
      setCommandInput('');
    }
  };

  const handleOpenWorkspace = async (empCode: string) => {
    try {
      const res = await safeFetchJson<{
        ok?: boolean;
        employee: Record<string, unknown>;
        metrics: Record<string, number>;
        tasks: Array<Record<string, unknown>>;
        comms: Array<Record<string, unknown>>;
      }>(`/api/corp/employees/${encodeURIComponent(empCode)}/workspace`);
      if (res.ok && res.data?.ok) {
        setActiveWorkspace(res.data);
      } else {
        onNotify?.(res.isMissingEndpoint ? 'Employee workspace runner coming soon on cloud mode.' : res.error || 'Workspace unavailable.');
      }
    } catch {
      onNotify?.('Failed to open employee workspace.');
    }
  };

  const filteredEmployees = useMemo(() => {
    if (!overview) return [];
    const q = roleSearch.trim().toLowerCase();
    return overview.employees.filter((emp) => {
      if (deptFilter !== 'ALL' && emp.department_code !== deptFilter) return false;
      if (!q) return true;
      return (
        emp.title.toLowerCase().includes(q) ||
        String(emp.agent_name || '').toLowerCase().includes(q) ||
        emp.emp_code.toLowerCase().includes(q) ||
        emp.authority_scope.toLowerCase().includes(q)
      );
    });
  }, [overview, deptFilter, roleSearch]);

  if (loading && !overview) {
    return (
      <div className="min-h-[65vh] bg-[#080C12] flex items-center justify-center p-8 text-slate-300 text-sm">
        Initializing FINDIT GLOBAL AI CORPORATION Command Center…
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="max-w-3xl mx-auto my-12 rounded-2xl border border-rose-500/30 bg-[#0B111B] p-6 text-slate-100">
        <p className="font-semibold text-rose-400">Corporate Command Center Unavailable</p>
        <p className="text-sm text-slate-400 mt-1">{errorBanner || 'Could not reach corporate backend.'}</p>
        <button type="button" onClick={onBack} className="mt-4 px-4 py-2 rounded-lg bg-white text-slate-900 text-xs font-semibold">
          Return to Marketplace
        </button>
      </div>
    );
  }

  const { finance, telemetry, workforceSummary, departments, executiveCouncil, executiveReports } = overview;
  const emergencyActive = empire?.governance?.emergency_stop === 1;
  const latestReport = executiveReports[0];

  const workspaceTabs: Array<{ id: CorpWorkspaceTab; label: string; icon: typeof Building2 }> = [
    { id: 'overview', label: '1. Command & Org (10 C-Suite)', icon: Building2 },
    { id: 'money-machine', label: `2. Money Machine (${empire?.engines?.length || 25} Engines)`, icon: TrendingUp },
    { id: 'demand-suppliers', label: '3. Demand, Suppliers & Brain', icon: Search },
    { id: 'workforce', label: `4. AI Workforce (${workforceSummary.total_employees})`, icon: Users },
    { id: 'sales-sellers', label: '5. Sellers, CRM & Marketing', icon: Store },
    { id: 'finance', label: '6. Financial Control ($1M USD)', icon: DollarSign },
    { id: 'ops-comms', label: '7. Comms, Tasks & Experiments', icon: MessageSquare },
    { id: 'governance', label: '8. Security, 24/7 Cron & Tests', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#070B11] text-slate-100 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Top Futuristic 2070 Corporate Banner */}
        <header className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#0D1522] via-[#090E17] to-[#0A131C] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  FINDIT ETHIO
                </button>
                <span className="text-slate-600">/</span>
                <span className="font-mono text-[#E2BC5B] font-semibold tracking-wider uppercase">
                  FINDIT GLOBAL · AUTONOMOUS COMMERCIAL ENTERPRISE
                </span>
                {emergencyActive && (
                  <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px]">
                    EMERGENCY STOP ACTIVE
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {isAm ? 'FINDIT GLOBAL AI ኮርፖሬሽን' : 'FINDIT GLOBAL AI CORPORATION'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
                10 AI Executives · {workforceSummary.department_count} Departments · {workforceSummary.total_employees} Operational AI Employees · {empire?.engines?.length || 25} Revenue Engines · 24/7 Persistent Operations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenCashflowFirst && (
                <button
                  type="button"
                  onClick={onOpenCashflowFirst}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200"
                >
                  Cashflow First
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync Telemetry
              </button>
              <button
                type="button"
                onClick={() =>
                  void runAdminAction(
                    'ceo_briefing',
                    '/api/corp/admin/ceo/briefing',
                    'POST',
                    { force: true },
                    'AI CEO compiled executive report & cross-department delegations.',
                  )
                }
                disabled={busyKey === 'ceo_briefing'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C59B38] hover:bg-[#d5aa44] text-[#080C12] text-xs font-bold disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {busyKey === 'ceo_briefing' ? 'Synthesizing…' : 'Run AI CEO Briefing'}
              </button>
            </div>
          </div>

          {cloudMode && (
            <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200">
              Cloud Read-Only Mode: Showing live Supabase marketplace &amp; seller telemetry. 24/7 autonomous server execution workers are coming soon.
            </div>
          )}

          {/* Primary Financial Mission KPI Strip (USD Primary + ETB Secondary) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-5 pt-5 border-t border-white/10">
            <div className="rounded-xl border border-white/10 bg-[#101826]/90 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">Monthly Revenue Objective</p>
              <p className="text-xl font-semibold text-white tabular-nums mt-0.5">$1,000,000.00</p>
              <p className="text-[11px] text-[#E2BC5B] tabular-nums mt-0.5">
                Benchmark: {formatUsd(empire?.detailedFinance?.daily_benchmark_usd || 33333.33)}/day
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#101826]/90 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">Observed Collected USD</p>
              <p className="text-xl font-semibold text-emerald-400 tabular-nums mt-0.5">
                {formatUsd(finance.observed_verified_revenue_usd)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                {formatEtb(finance.observed_verified_revenue_etb)} · Verified only
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#101826]/90 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">Pending &amp; Pipeline Value</p>
              <p className="text-xl font-semibold text-[#38BDF8] tabular-nums mt-0.5">
                {formatUsd(finance.pipeline_potential_usd)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                GMV: {formatUsd(telemetry.total_order_gmv_usd)} · RFQs: {telemetry.open_wholesale_rfqs}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#101826]/90 p-3.5">
              <p className="text-[11px] font-medium text-slate-400">AI &amp; Operating Cost</p>
              <p className="text-xl font-semibold text-white tabular-nums mt-0.5">
                ${finance.operating_expenses_usd.toFixed(4)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                Daily Cap: ${empire?.governance?.max_daily_ai_budget_usd?.toFixed(2) || '0.50'}/day
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#101826]/90 p-3.5 col-span-2 lg:col-span-1">
              <p className="text-[11px] font-medium text-slate-400">Workforce &amp; Live Supply</p>
              <p className="text-xl font-semibold text-white tabular-nums mt-0.5">
                {workforceSummary.active_employees} / {workforceSummary.total_employees} AI
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                {telemetry.approved_products} Products · {telemetry.verified_sellers} Sellers
              </p>
            </div>
          </div>

          {/* Section 18: COMMAND FINDIT GLOBAL (Natural-Language Executive Command Bar) */}
          <form onSubmit={handleCommanderSubmit} className="mt-4 pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[260px] relative">
                <Terminal className="w-4 h-4 text-[#E2BC5B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder='COMMAND FINDIT GLOBAL · e.g. "Find 20 zero-inventory opportunities with highest margin"'
                  className="w-full rounded-xl border border-white/15 bg-[#06090F] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#E2BC5B] outline-hidden"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === 'commander'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] hover:bg-[#5ecbfa] text-[#06090F] font-bold text-xs px-4 py-2.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {busyKey === 'commander' ? 'Orchestrating…' : 'Execute Command'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[
                'Find 20 opportunities to generate revenue without buying inventory',
                'Identify highest-demand motorcycle spare parts and verified suppliers',
                'Create execution plan to convert open wholesale RFQs into USD commissions',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCommandInput(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-400 hover:text-slate-200"
                >
                  {preset}
                </button>
              ))}
            </div>

            {lastCommandResult && (
              <div className="mt-3 rounded-xl border border-[#38BDF8]/35 bg-[#0A1624] p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#38BDF8]">COMMANDER DECOMPOSITION RESULT</span>
                  <span className="text-slate-400">{lastCommandResult.assigned_tasks.length} tasks queued</span>
                </div>
                <p className="text-white font-medium">{lastCommandResult.outcome_report}</p>
                <div className="flex flex-wrap gap-2">
                  {lastCommandResult.assigned_tasks.map((t, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-lg border border-white/10 bg-[#0D1A2B] text-slate-200">
                      <strong className="text-[#E2BC5B]">{t.emp_title}:</strong> {t.task_title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </form>
        </header>

        {!isAdmin && (
          <div className="rounded-xl border border-[#E2BC5B]/35 bg-[#19150B] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-[#F3DE9C]">
              Live corporate telemetry &amp; 100+ AI workforce analytics are visible. Sign in as administrator to run Commander directives, AI engines, governance controls, or acceptance tests.
            </p>
            {onOpenAuth && (
              <button type="button" onClick={onOpenAuth} className="px-3 py-1.5 rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold">
                Admin Sign In
              </button>
            )}
          </div>
        )}

        {errorBanner && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {errorBanner}
          </div>
        )}

        {/* Section 19 Multi-Workspace Navigation Ribbon */}
        <nav aria-label="Corporate Command Sections" className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2.5">
          {workspaceTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#E2BC5B] text-[#080C12] font-bold'
                    : 'bg-[#0F1622] text-slate-300 hover:bg-[#172133] border border-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* WORKSPACE 1: COMMAND OVERVIEW, GLOBAL MAP, 10 C-SUITE & 9 DEPARTMENTS */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <GlobalTradeCorridorsMap
              approvedProducts={telemetry.approved_products}
              verifiedSellers={telemetry.verified_sellers}
              openRfqs={telemetry.open_wholesale_rfqs}
            />

            {latestReport && (
              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
                      Latest AI CEO Executive Report · {latestReport.provider_used}
                    </p>
                    <h2 className="text-lg font-semibold text-white mt-0.5">{latestReport.headline}</h2>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {new Date(latestReport.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="grid md:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-xl border border-white/10 bg-[#101826] p-4">
                    <p className="font-semibold text-[#E2BC5B] mb-1">AI CEO Assessment</p>
                    <p className="text-slate-300 leading-relaxed">{latestReport.ceo_assessment}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#101826] p-4">
                    <p className="font-semibold text-emerald-400 mb-1">AI CFO USD Intelligence</p>
                    <p className="text-slate-300 leading-relaxed">{latestReport.cfo_usd_summary}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#101826] p-4">
                    <p className="font-semibold text-[#38BDF8] mb-1">AI COO Operations</p>
                    <p className="text-slate-300 leading-relaxed">{latestReport.coo_ops_summary}</p>
                  </div>
                </div>
              </div>
            )}

            {/* 10 C-Suite Executive Leadership Council */}
            <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
              <h3 className="text-base font-semibold text-white mb-4">
                Executive Leadership Council (10 AI C-Suite Roles)
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {executiveCouncil.map((exec) => {
                  const emp = overview.employees.find((e) => e.emp_code === exec.emp_code);
                  return (
                    <div key={exec.emp_code} className="rounded-xl border border-white/10 bg-[#101826] p-3.5 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-mono text-[#E2BC5B]">{exec.emp_code} · {emp?.ai_model || 'gemini-helium'}</span>
                        <h4 className="text-sm font-semibold text-white mt-0.5">{exec.executive_title}</h4>
                        <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-3">{exec.mandate_points[0]}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleOpenWorkspace(exec.emp_code)}
                        className="mt-3 text-left text-[11px] font-medium text-[#38BDF8] hover:underline"
                      >
                        Open Executive Workspace →
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 9 Corporate Departments */}
            <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-[#E2BC5B]" />
                  Organizational Structure (9 Corporate Departments A–I)
                </h3>
                <span className="text-xs text-slate-400">Dept I coordinates digital/partner workflows only</span>
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                {departments.map((d) => (
                  <div key={d.code} className="rounded-xl border border-white/10 bg-[#101826] p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs font-mono text-[#E2BC5B]">
                        <span>DEPARTMENT {d.code}</span>
                        <span>{d.active_employees}/{d.total_employees} Active</span>
                      </div>
                      <h4 className="text-sm font-semibold text-white mt-1">{isAm ? d.name_am : d.name}</h4>
                      <p className="text-xs text-slate-400 mt-1">{d.mandate}</p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400 tabular-nums">Queued: {d.queued_tasks} · Done: {d.completed_tasks}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDeptFilter(d.code);
                          setTab('workforce');
                        }}
                        className="text-[#38BDF8] hover:underline font-medium"
                      >
                        Inspect Team →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* WORKSPACE 2: 25+ MONEY MACHINE ENGINES, ZERO-INVENTORY & OPPORTUNITY RADAR */}
        {tab === 'money-machine' && empire && (
          <MoneyMachinePanel
            engines={empire.engines}
            opportunities={overview.opportunities}
            isAdmin={isAdmin}
            busyKey={busyKey}
            onRunEngine={async (code) => {
              await runAdminAction(`engine_${code}`, `/api/corp/admin/engines/${code}/run`, 'POST', {}, `${code} discovered a new zero-inventory commercial offer.`);
            }}
            onCreateEngine={async (payload) => {
              const res = await runAdminAction('create_engine', '/api/corp/admin/engines', 'POST', payload, 'New commercial engine launched.');
              return Boolean(res);
            }}
            onStageOpp={async (oppUid, stage) => {
              await runAdminAction(`opp_${oppUid}`, `/api/corp/admin/opportunities/${oppUid}`, 'PATCH', { stage }, 'Opportunity stage updated.');
            }}
          />
        )}

        {/* WORKSPACE 3: DEMAND RADAR, GLOBAL SUPPLIER NETWORK & CORPORATE BRAIN */}
        {tab === 'demand-suppliers' && empire && (
          <div className="space-y-6">
            {/* Section 10: Demand Radar */}
            <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#38BDF8]">
                    Section 10 · FINDIT DEMAND RADAR
                  </p>
                  <h3 className="text-base font-semibold text-white">Live Marketplace Demand, Unmet Requests &amp; Supply Gaps</h3>
                </div>
                <span className="text-xs text-slate-400">{empire.demandRadar.search_data_status}</span>
              </div>
              <p className="text-xs text-slate-400 bg-[#101826] border border-white/10 rounded-xl px-3.5 py-2">
                {empire.demandRadar.data_honesty_notice}
              </p>
              <div className="grid lg:grid-cols-3 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#101826] p-4">
                  <h4 className="text-xs font-semibold text-[#E2BC5B] mb-2">
                    Unmet Buyer Requests ({empire.demandRadar.unmet_requests_count})
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                    {empire.demandRadar.unmet_customer_requests.length === 0 ? (
                      <p className="text-slate-500">Zero open unmet inquiries right now.</p>
                    ) : (
                      empire.demandRadar.unmet_customer_requests.slice(0, 12).map((r) => (
                        <div key={r.id} className="border-b border-white/5 pb-1.5">
                          <p className="font-medium text-white">{r.title}</p>
                          <p className="text-[11px] text-slate-400">{r.category} · {r.city} · {r.status}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#101826] p-4">
                  <h4 className="text-xs font-semibold text-emerald-400 mb-2">
                    Category Supply Depth &amp; Avg Price (USD)
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto text-xs tabular-nums">
                    {empire.demandRadar.category_supply_analysis.slice(0, 12).map((c) => (
                      <div key={c.category_slug} className="flex items-center justify-between border-b border-white/5 pb-1.5">
                        <span className="text-slate-200">{c.category_slug}</span>
                        <span className="text-slate-400">{c.product_count} SKUs · ${c.avg_price_usd}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#101826] p-4">
                  <h4 className="text-xs font-semibold text-[#38BDF8] mb-2">
                    Observed Search Terms &amp; Low-Supply Gaps
                  </h4>
                  {empire.demandRadar.top_searched_products.length > 0 ? (
                    <div className="space-y-1.5 text-xs">
                      {empire.demandRadar.top_searched_products.slice(0, 10).map((s, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>{s.query}</span>
                          <span className="font-mono text-[#E2BC5B]">{s.count}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Low search-event volume in analytics logs; prioritizing {empire.demandRadar.insufficient_supply_categories.length} low-supply catalog categories first.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 8B: Global Supplier Registry & Section 6: Corporate Brain KB */}
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
                <h3 className="text-base font-semibold text-white">Verified Global &amp; Local Supplier Network ({empire.suppliers.length})</h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {empire.suppliers.map((s) => (
                    <div key={String(s.supplier_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 text-xs">
                      <div className="flex justify-between">
                        <strong className="text-white">{String(s.business_name)}</strong>
                        <span className="font-mono text-emerald-400">{String(s.verification_status)}</span>
                      </div>
                      <p className="text-slate-400 mt-0.5">{String(s.categories)} · {String(s.location)}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">MOQ: {String(s.moq)} · Contact: {String(s.public_contact || 'Platform')}</p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await runAdminAction(
                      'add_sup',
                      '/api/corp/admin/suppliers',
                      'POST',
                      { business_name: supName, categories: supCats, location: supLoc, public_contact: supContact },
                      'Verified supplier dossier stored.',
                    );
                    if (res) {
                      setSupName('');
                      setSupCats('');
                      setSupContact('');
                    }
                  }}
                  className="grid sm:grid-cols-2 gap-2 pt-3 border-t border-white/10"
                >
                  <input value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier Name" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <input value={supCats} onChange={(e) => setSupCats(e.target.value)} placeholder="Categories (e.g. Solar, Parts)" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <input value={supLoc} onChange={(e) => setSupLoc(e.target.value)} placeholder="City / Country" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <input value={supContact} onChange={(e) => setSupContact(e.target.value)} placeholder="Public Phone / Website" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <button type="submit" disabled={!isAdmin || busyKey === 'add_sup'} className="sm:col-span-2 rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold text-xs py-2 disabled:opacity-45">
                    Register Supplier Dossier
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <DbIcon className="w-4 h-4 text-[#E2BC5B]" />
                  FINDIT CORPORATE BRAIN Knowledge Base ({empire.knowledgeBase.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {empire.knowledgeBase.map((kb) => (
                    <div key={String(kb.kb_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 text-xs">
                      <div className="flex justify-between font-mono text-[10px]">
                        <span className="text-[#38BDF8]">{String(kb.category)} · Dept {String(kb.department_code)}</span>
                        <span className="text-emerald-400">{String(kb.verification_status)} ({Number(kb.confidence_level)}%)</span>
                      </div>
                      <p className="font-semibold text-white mt-1">{String(kb.title)}</p>
                      <p className="text-slate-400 mt-0.5">{String(kb.content)}</p>
                      <p className="text-[10px] text-slate-500 mt-1">Source: {String(kb.source)} · Recorded: {String(kb.recorded_date)}</p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await runAdminAction(
                      'add_kb',
                      '/api/corp/admin/knowledge',
                      'POST',
                      { title: kbTitle, category: kbCategory, source: kbSource, content: kbContent },
                      'Knowledge record saved to Corporate Brain.',
                    );
                    if (res) {
                      setKbTitle('');
                      setKbSource('');
                      setKbContent('');
                    }
                  }}
                  className="space-y-2 pt-3 border-t border-white/10"
                >
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} placeholder="Knowledge Title" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                    <input value={kbSource} onChange={(e) => setKbSource(e.target.value)} placeholder="Verifiable Source / URL" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  </div>
                  <div className="flex gap-2">
                    <select value={kbCategory} onChange={(e) => setKbCategory(e.target.value)} className="rounded-lg border border-white/10 bg-[#101826] px-2.5 py-2 text-xs text-white">
                      {['market_research', 'verified_supplier', 'pricing_intel', 'customer_demand', 'successful_workflow', 'lesson_learned'].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <input value={kbContent} onChange={(e) => setKbContent(e.target.value)} placeholder="Verified findings / pricing benchmark…" className="flex-1 rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                    <button type="submit" disabled={!isAdmin || busyKey === 'add_kb'} className="rounded-lg bg-[#38BDF8] text-[#080C12] font-bold text-xs px-4 disabled:opacity-45">
                      Save Fact
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* WORKSPACE 4: 100+ AI WORKFORCE, METRICS, WORKSPACES & DYNAMIC PROVISIONING */}
        {tab === 'workforce' && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-xl border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white">
                  <option value="ALL">All Departments ({overview.employees.length})</option>
                  {departments.map((d) => (
                    <option key={d.code} value={d.code}>Dept {d.code}: {d.name} ({d.total_employees})</option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input value={roleSearch} onChange={(e) => setRoleSearch(e.target.value)} placeholder="Search role, name, or KPI…" className="rounded-xl border border-white/10 bg-[#101826] pl-8 pr-3 py-2 text-xs text-white" />
                </div>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">Showing {filteredEmployees.length} operational AI employees</span>
            </div>

            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredEmployees.map((emp) => (
                <div key={emp.emp_code} className="rounded-xl border border-white/10 bg-[#0B111B] p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>#{emp.emp_number} · {emp.emp_code} · Dept {emp.department_code}</span>
                      <span className={emp.operational_status === 'paused' ? 'text-rose-400' : 'text-emerald-400'}>
                        {emp.operational_status}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-white mt-1">{emp.title}</h4>
                    <p className="text-[11px] text-[#E2BC5B]">{emp.agent_name || emp.emp_code} · {emp.ai_model || 'gemini-helium'} · {emp.work_schedule || 'daily'}</p>
                    <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{emp.authority_scope}</p>
                    {emp.last_output_summary && (
                      <p className="mt-2 rounded-lg border border-white/5 bg-[#101826] p-2 text-[11px] text-slate-300 line-clamp-2">
                        {emp.last_output_summary}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <span>Runs: {emp.tasks_completed} · Quality: {emp.quality_score || 92}%</span>
                      <button type="button" onClick={() => void handleOpenWorkspace(emp.emp_code)} className="text-[#38BDF8] hover:underline font-medium">
                        Workspace →
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={customFocusMap[emp.emp_code] || ''}
                        onChange={(e) => setCustomFocusMap((p) => ({ ...p, [emp.emp_code]: e.target.value }))}
                        placeholder="Task instruction…"
                        className="flex-1 rounded-lg border border-white/10 bg-[#101826] px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={!isAdmin || emp.operational_status === 'paused' || busyKey === `run_${emp.emp_code}`}
                        onClick={() =>
                          void runAdminAction(
                            `run_${emp.emp_code}`,
                            `/api/corp/admin/employees/${emp.emp_code}/execute`,
                            'POST',
                            { focus: customFocusMap[emp.emp_code] || undefined, force: true },
                            `${emp.title} completed assigned deliverable.`,
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#E2BC5B] text-[#080C12] text-xs font-bold disabled:opacity-40"
                      >
                        Run
                      </button>
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() =>
                          void runAdminAction(
                            `tog_${emp.emp_code}`,
                            `/api/corp/admin/employees/${emp.emp_code}`,
                            'PATCH',
                            { operational_status: emp.operational_status === 'paused' ? 'active' : 'paused' },
                            'Employee operational status updated.',
                          )
                        }
                        className="px-2 py-1.5 rounded-lg border border-white/10 hover:bg-white/10 text-xs"
                        aria-label="Toggle pause"
                      >
                        {emp.operational_status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Dynamic Provisioning Form (>100 with duplicate check) */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await runAdminAction(
                  'hire',
                  '/api/corp/admin/employees',
                  'POST',
                  { title: hireTitle, department_code: hireDept, rank: hireRank, authority_scope: hireScope, kpi_metric: hireKpi },
                  `Provisioned specialized AI employee #${workforceSummary.total_employees + 1}.`,
                );
                if (res) {
                  setHireTitle('');
                  setHireScope('');
                  setHireKpi('');
                }
              }}
              className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold text-white">Provision New AI Employee (#{workforceSummary.total_employees + 1}+ Expandable Workforce)</h3>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <input value={hireTitle} onChange={(e) => setHireTitle(e.target.value)} placeholder="Role Title (e.g. EU Coffee Export Broker)" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                <select value={hireDept} onChange={(e) => setHireDept(e.target.value)} className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white">
                  {departments.map((d) => <option key={d.code} value={d.code}>Dept {d.code}: {d.name}</option>)}
                </select>
                <select value={hireRank} onChange={(e) => setHireRank(e.target.value as 'specialist' | 'manager' | 'director')} className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white">
                  <option value="specialist">Specialist</option>
                  <option value="manager">Manager</option>
                  <option value="director">Director</option>
                </select>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <input value={hireScope} onChange={(e) => setHireScope(e.target.value)} placeholder="Responsibilities & Authority Scope" className="sm:col-span-2 rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'hire'} className="rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold text-xs py-2 disabled:opacity-45">
                  Hire AI Specialist
                </button>
              </div>
            </form>
          </div>
        )}

        {/* WORKSPACE 5: SELLER ACQUISITION (10-STAGE), CRM & MARKETING INTELLIGENCE */}
        {tab === 'sales-sellers' && empire && (
          <div className="space-y-6">
            {/* Marketing Intelligence */}
            <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-semibold text-white">Section 13 · Global Marketing &amp; Organic Growth Intelligence</h3>
                <span className="text-xs text-slate-400">GSC: {empire.marketing.search_console_status}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
                <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                  <span className="text-slate-400 block">30d Page Views</span>
                  <strong className="text-lg text-white">{empire.marketing.observed_page_views_30d}</strong>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                  <span className="text-slate-400 block">30d Sessions</span>
                  <strong className="text-lg text-[#38BDF8]">{empire.marketing.observed_unique_sessions_30d}</strong>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                  <span className="text-slate-400 block">Referral Events</span>
                  <strong className="text-lg text-emerald-400">{empire.marketing.observed_referral_events_30d}</strong>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                  <span className="text-slate-400 block">Bilingual EN/AM SEO</span>
                  <strong className="text-lg text-[#E2BC5B]">{empire.marketing.bilingual_en_am_listing_coverage_pct}%</strong>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#101826] p-3">
                  <span className="text-slate-400 block">Registered Users</span>
                  <strong className="text-lg text-white">{empire.marketing.buyer_users_total}</strong>
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              {/* Seller Acquisition 10-Stage Funnel */}
              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
                <h3 className="text-base font-semibold text-white">Section 12 · Global Seller Acquisition 10-Stage Funnel ({empire.sellerPipeline.length})</h3>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {empire.sellerPipeline.map((s) => (
                    <div key={String(s.prospect_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-white">{String(s.business_name)}</p>
                        <p className="text-slate-400">{String(s.category)} · {String(s.city_country)}</p>
                      </div>
                      <select
                        value={String(s.funnel_stage)}
                        disabled={!isAdmin}
                        onChange={(e) =>
                          void runAdminAction(
                            `sel_${String(s.prospect_uid)}`,
                            `/api/corp/admin/sellers-pipeline/${String(s.prospect_uid)}`,
                            'PATCH',
                            { funnel_stage: e.target.value },
                            'Seller funnel stage updated.',
                          )
                        }
                        className="rounded-lg border border-white/10 bg-[#080C12] px-2 py-1 text-[11px] text-[#E2BC5B]"
                      >
                        {['DISCOVERED', 'QUALIFIED', 'CONTACT_PREPARED', 'CONTACTED', 'RESPONDED', 'REGISTERED', 'VERIFIED', 'ACTIVE', 'FIRST_LISTING', 'FIRST_SALE'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await runAdminAction(
                      'add_sel',
                      '/api/corp/admin/sellers-pipeline',
                      'POST',
                      { business_name: selName, category: selCat, city_country: selCity },
                      'Seller prospect added to recruitment funnel.',
                    );
                    if (res) setSelName('');
                  }}
                  className="grid sm:grid-cols-3 gap-2 pt-3 border-t border-white/10"
                >
                  <input value={selName} onChange={(e) => setSelName(e.target.value)} placeholder="Merchant Business Name" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <input value={selCat} onChange={(e) => setSelCat(e.target.value)} placeholder="Category" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <button type="submit" disabled={!isAdmin || busyKey === 'add_sel'} className="rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold text-xs py-2 disabled:opacity-45">
                    Add Prospect
                  </button>
                </form>
              </div>

              {/* Section 14: Sales CRM Leads (Real Inquiries & RFQs) */}
              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
                <h3 className="text-base font-semibold text-white">Section 14 · Sales CRM &amp; Inquiry Pipeline ({empire.crmLeads.length})</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {empire.crmLeads.length === 0 ? (
                    <p className="text-xs text-slate-500">No open inquiries or RFQs synced yet.</p>
                  ) : (
                    empire.crmLeads.map((l) => (
                      <div key={String(l.lead_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-white">{String(l.customer_or_biz_name)}</strong>
                          <span className="font-mono text-[#38BDF8]">Score {Number(l.qualification_score || 70)}</span>
                        </div>
                        <p className="text-slate-300">{String(l.requirement_summary)}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-slate-400">{String(l.contact_channel)} · ${Number(l.opportunity_value_usd || 0)} USD</span>
                          <select
                            value={String(l.conversion_stage)}
                            disabled={!isAdmin}
                            onChange={(e) =>
                              void runAdminAction(
                                `crm_${String(l.lead_uid)}`,
                                `/api/corp/admin/crm-leads/${String(l.lead_uid)}`,
                                'PATCH',
                                { conversion_stage: e.target.value },
                                'CRM conversion stage updated.',
                              )
                            }
                            className="rounded-lg border border-white/10 bg-[#080C12] px-2 py-1 text-[11px] text-emerald-400"
                          >
                            {['Opportunity discovered', 'Supplier verified', 'Offer prepared', 'Customer inquiry', 'Negotiation', 'Order confirmation', 'Payment verification', 'Revenue reconciliation'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WORKSPACE 6: FINANCIAL CONTROL CENTER, FORECASTS & COMMISSION INTELLIGENCE */}
        {tab === 'finance' && (
          <div className="space-y-6">
            {empire && (
              <>
                <div className="grid md:grid-cols-3 gap-4">
                  {[
                    { key: 'Conservative', data: empire.detailedFinance.forecasts.conservative, color: 'text-slate-200' },
                    { key: 'Realistic', data: empire.detailedFinance.forecasts.realistic, color: 'text-[#38BDF8]' },
                    { key: 'Aggressive', data: empire.detailedFinance.forecasts.aggressive, color: 'text-[#E2BC5B]' },
                  ].map((f) => (
                    <div key={f.key} className="rounded-2xl border border-white/10 bg-[#0B111B] p-4">
                      <p className="text-[11px] font-mono uppercase text-slate-400">{f.key} Monthly Forecast (USD)</p>
                      <p className={`text-2xl font-semibold tabular-nums mt-1 ${f.color}`}>{formatUsd(f.data.projected_usd)}</p>
                      <p className="text-xs text-slate-400 mt-1.5">{f.data.assumptions}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h3 className="text-base font-semibold text-white">CFO Revenue Gap Action Plan ($1,000,000/mo Target)</h3>
                    <span className="text-xs text-slate-400">FX: 1 USD = {finance.exchange_rate_etb_per_usd} ETB</span>
                  </div>
                  <p className="text-xs text-slate-400">{empire.detailedFinance.recognized_findit_revenue_note}</p>
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {empire.detailedFinance.cfo_gap_action_plan.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-[#E2BC5B]">0{i + 1}.</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            <div className="grid lg:grid-cols-2 gap-5">
              {/* Record Verified USD Ledger Entry */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await runAdminAction(
                    'ledger',
                    '/api/corp/admin/ledger',
                    'POST',
                    { entry_type: ledgerType, category: ledgerCategory, amount_usd: Number(ledgerUsd), description: ledgerDesc, payment_reference: ledgerRef },
                    'Verified corporate USD financial record saved.',
                  );
                  if (res) {
                    setLedgerUsd('');
                    setLedgerDesc('');
                    setLedgerRef('');
                  }
                }}
                className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-3"
              >
                <h3 className="text-base font-semibold text-white">Book Verified USD Revenue or Expense</h3>
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  <select value={ledgerType} onChange={(e) => setLedgerType(e.target.value as 'verified_revenue' | 'expense')} className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-white">
                    <option value="verified_revenue">Verified Revenue (Proof Required)</option>
                    <option value="expense">Operating Expense</option>
                  </select>
                  <input value={ledgerCategory} onChange={(e) => setLedgerCategory(e.target.value)} placeholder="Channel / Category" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-white" />
                  <input type="number" step="0.01" value={ledgerUsd} onChange={(e) => setLedgerUsd(e.target.value)} placeholder="Amount (USD)" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-white" />
                  <input value={ledgerRef} onChange={(e) => setLedgerRef(e.target.value)} placeholder="Payment Ref / Invoice ID" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-white" />
                </div>
                <input value={ledgerDesc} onChange={(e) => setLedgerDesc(e.target.value)} placeholder="Transaction details…" className="w-full rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'ledger'} className="rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold text-xs px-4 py-2 disabled:opacity-45">
                  Record Financial Entry
                </button>
              </form>

              {/* Commission Intelligence System */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await runAdminAction(
                    'comm_rec',
                    '/api/corp/admin/commissions',
                    'POST',
                    { deal_title: commDeal, expected_commission_usd: Number(commExpectedUsd || 0), commission_terms: commTerms, payment_status: 'agreed' },
                    'Agreed commission agreement recorded.',
                  );
                  if (res) {
                    setCommDeal('');
                    setCommExpectedUsd('');
                  }
                }}
                className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-3"
              >
                <h3 className="text-base font-semibold text-white">Section 8G · Commission Intelligence System</h3>
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  <input value={commDeal} onChange={(e) => setCommDeal(e.target.value)} placeholder="Deal / Supplier Agreement Title" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-white" />
                  <input type="number" step="0.01" value={commExpectedUsd} onChange={(e) => setCommExpectedUsd(e.target.value)} placeholder="Expected Commission (USD)" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-white" />
                </div>
                <input value={commTerms} onChange={(e) => setCommTerms(e.target.value)} placeholder="Commission Terms" className="w-full rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'comm_rec'} className="rounded-lg bg-[#38BDF8] text-[#080C12] font-bold text-xs px-4 py-2 disabled:opacity-45">
                  Log Commission Agreement
                </button>
              </form>
            </div>
          </div>
        )}

        {/* WORKSPACE 7: AI COMMUNICATIONS, TASK QUEUE & EXPERIMENTS */}
        {tab === 'ops-comms' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-3">
                <h3 className="text-base font-semibold text-white">Task Command Queue ({overview.tasks.length})</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {overview.tasks.map((t) => (
                    <div key={String(t.task_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[#E2BC5B]">{String(t.assigned_emp_title)} · {String(t.status)}</span>
                        {String(t.status) !== 'completed' && (
                          <button
                            type="button"
                            disabled={!isAdmin || busyKey === `task_${String(t.task_uid)}`}
                            onClick={() =>
                              void runAdminAction(
                                `task_${String(t.task_uid)}`,
                                `/api/corp/admin/tasks/${String(t.task_uid)}/execute`,
                                'POST',
                                {},
                                'Specialist completed queued task.',
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold text-[11px] disabled:opacity-45"
                          >
                            Execute
                          </button>
                        )}
                      </div>
                      <p className="font-semibold text-white">{String(t.title)}</p>
                      <p className="text-slate-400">{String(t.output_summary || t.brief)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-3">
                <h3 className="text-base font-semibold text-white">Inter-Agent Communications ({overview.comms.length})</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {overview.comms.slice(0, 15).map((c) => (
                    <div key={String(c.comm_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3 text-xs">
                      <p className="font-mono text-[11px] text-[#38BDF8]">
                        {String(c.from_title)} → {String(c.to_title)} ({String(c.channel_type)})
                      </p>
                      <p className="font-semibold text-white mt-0.5">{String(c.subject)}</p>
                      <p className="text-slate-400 mt-0.5">{String(c.message_body)}</p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await runAdminAction(
                      'comm',
                      '/api/corp/admin/comms',
                      'POST',
                      { to_emp_code: commTo, subject: commSubject, message_body: commBody },
                      'Inter-agent message dispatched.',
                    );
                    if (res) {
                      setCommSubject('');
                      setCommBody('');
                    }
                  }}
                  className="space-y-2 pt-2 border-t border-white/10"
                >
                  <div className="flex gap-2">
                    <select value={commTo} onChange={(e) => setCommTo(e.target.value)} className="rounded-lg border border-white/10 bg-[#101826] px-2.5 py-2 text-xs text-white">
                      {overview.employees.slice(0, 35).map((e) => (
                        <option key={e.emp_code} value={e.emp_code}>{e.emp_code} · {e.title}</option>
                      ))}
                    </select>
                    <input value={commSubject} onChange={(e) => setCommSubject(e.target.value)} placeholder="Subject" className="flex-1 rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  </div>
                  <div className="flex gap-2">
                    <input value={commBody} onChange={(e) => setCommBody(e.target.value)} placeholder="Handoff instruction or escalation note…" className="flex-1 rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                    <button type="submit" disabled={!isAdmin || busyKey === 'comm'} className="rounded-lg bg-[#38BDF8] text-[#080C12] font-bold text-xs px-4">
                      Send
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {empire && (
              <div className="rounded-2xl border border-white/10 bg-[#0B111B] p-5 space-y-4">
                <h3 className="text-base font-semibold text-white">Section 20 · AI Self-Improvement Experiments ({empire.experiments.length})</h3>
                <div className="grid md:grid-cols-2 gap-3">
                  {empire.experiments.map((ex) => (
                    <div key={String(ex.exp_uid)} className="rounded-xl border border-white/10 bg-[#101826] p-3.5 text-xs">
                      <div className="flex justify-between font-mono text-[10px] text-[#E2BC5B]">
                        <span>{String(ex.status)} · Risk {String(ex.risk_level)}</span>
                        <span>Est Cost ${Number(ex.estimated_cost_usd || 0)}</span>
                      </div>
                      <p className="font-semibold text-white mt-1">{String(ex.title)}</p>
                      <p className="text-slate-400 mt-1">{String(ex.hypothesis)}</p>
                      <p className="text-emerald-400 text-[11px] mt-1">Metric: {String(ex.success_metric)}</p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await runAdminAction(
                      'add_exp',
                      '/api/corp/admin/experiments',
                      'POST',
                      { title: expTitle, hypothesis: expHyp, success_metric: expMetric, estimated_cost_usd: 0 },
                      'Commercial experiment proposed.',
                    );
                    if (res) {
                      setExpTitle('');
                      setExpHyp('');
                    }
                  }}
                  className="grid sm:grid-cols-4 gap-2 pt-2 border-t border-white/10"
                >
                  <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Experiment Title" className="rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <input value={expHyp} onChange={(e) => setExpHyp(e.target.value)} placeholder="Hypothesis" className="sm:col-span-2 rounded-lg border border-white/10 bg-[#101826] px-3 py-2 text-xs text-white" />
                  <button type="submit" disabled={!isAdmin || busyKey === 'add_exp'} className="rounded-lg bg-[#E2BC5B] text-[#080C12] font-bold text-xs py-2">
                    Propose Zero-Cost Trial
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* WORKSPACE 8: GOVERNANCE, 24/7 SCHEDULER & 20-POINT ACCEPTANCE SUITE */}
        {tab === 'governance' && empire && (
          <GovernanceAndTestsPanel
            empire={empire}
            isAdmin={isAdmin}
            busyKey={busyKey}
            onUpdateGovernance={async (payload) => {
              await runAdminAction('gov', '/api/corp/admin/governance', 'POST', payload, 'Corporate governance controls updated.');
            }}
            onReviewApproval={async (approvalUid, status) => {
              await runAdminAction(`app_${approvalUid}`, `/api/corp/admin/approvals/${approvalUid}`, 'PATCH', { status }, `Approval marked ${status}.`);
            }}
            onRunScheduler={async (jobCode) => {
              await runAdminAction(`sched_${jobCode}`, `/api/corp/admin/scheduler/${jobCode}/run`, 'POST', {}, `${jobCode} execution cycle completed.`);
            }}
            onRunAcceptanceSuite={async () => {
              const res = await runAdminAction('acceptance', '/api/corp/admin/acceptance-suite', 'POST', {}, '20-point corporate acceptance suite completed.');
              if (res?.report) setAcceptanceReport(res.report as Record<string, unknown>);
            }}
            acceptanceReport={acceptanceReport}
          />
        )}
      </div>

      <EmployeeWorkspaceModal workspace={activeWorkspace} onClose={() => setActiveWorkspace(null)} />
    </div>
  );
}
