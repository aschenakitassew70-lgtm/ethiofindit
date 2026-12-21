import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  Lightbulb,
  Lock,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  Target,
  XCircle,
} from 'lucide-react';
import { Findit2070Icon } from './Findit2070Icon';
import type { LanguageCode } from '../types/marketplace';

export interface Findit2070AutonomousPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBack: () => void;
  onOpenPartsUniverse: () => void;
  onOpenMotorExchange: () => void;
  onNotify?: (msg: string) => void;
}

type DashTab =
  | 'command'
  | 'daily-report'
  | 'first-money'
  | 'opportunities'
  | 'profit-lab'
  | 'suppliers'
  | 'deals'
  | 'approvals';

interface OpportunityTypeDef {
  code: string;
  label: string;
}

interface RankingBreakdown {
  demand_evidence?: number;
  profit_potential?: number;
  customer_acquisition?: number;
  supplier_reliability?: number;
  low_capital?: number;
  speed_to_revenue?: number;
  competitive_advantage?: number;
  total?: number;
}

interface AgentRow {
  agent_code: string;
  agent_number: number;
  name: string;
  description: string;
  state: 'running' | 'paused' | 'stopped';
  interval_minutes: number;
  last_run_at: string | null;
  last_success_at: string | null;
  next_run_at: string | null;
  run_count: number;
  failure_count: number;
  last_error: string;
  last_summary: string;
}

interface DailyReportPayload {
  title: string;
  report_date: string;
  generated_at: string;
  top_five_opportunities: Array<Record<string, unknown>>;
  top_five_leads: Array<Record<string, unknown>>;
  top_five_suppliers: Array<Record<string, unknown>>;
  three_near_zero_capital: Array<Record<string, unknown>>;
  quickest_payment_play: Record<string, unknown> | null;
  pricing_and_cost_note: string;
  exact_next_action: string;
  risks_and_missing_info: string[];
  first_payment_progress: {
    collected_etb: number;
    confirmed_orders: number;
    goal: string;
  };
}

interface ProfitCalculationResult {
  sell_price_etb: number;
  buy_price_etb: number;
  transport_etb: number;
  import_customs_etb: number;
  taxes_etb: number;
  platform_fee_etb: number;
  marketing_etb: number;
  payment_processing_etb: number;
  gross_profit_etb: number;
  total_extra_costs_etb: number;
  net_profit_etb: number;
  net_margin_pct: number;
  capital_required_etb: number;
  verdict: string;
  risk_level: string;
  assumptions: string[];
}

interface OverviewPayload {
  zeroBudgetMode: boolean;
  infrastructureNote: string;
  opportunityTypes: OpportunityTypeDef[];
  sectors: string[];
  kpis: {
    agentsOnline: number;
    agentsTotal: number;
    opportunitiesDiscovered: number;
    verifiedSuppliers: number;
    qualifiedLeads: number;
    activeNegotiations: number;
    pendingApprovals: number;
    inquiriesCount: number;
    confirmedTransactions: number;
    actualRevenueEtb: number;
    expensesEtb: number;
    estimatedNetProfitEtb: number;
    failedJobsCount: number;
    tasksOpen: number;
  };
  firstMoney: {
    hasBuyerLead: boolean;
    hasVerifiedSupplier: boolean;
    hasMatch: boolean;
    hasConfirmedOrder: boolean;
    hasCollectedPayment: boolean;
    actualCollectedEtb: number;
  };
  agents: AgentRow[];
  opportunities: Array<Record<string, unknown>>;
  suppliers: Array<Record<string, unknown>>;
  leads: Array<Record<string, unknown>>;
  matches: Array<Record<string, unknown>>;
  deals: Array<Record<string, unknown>>;
  channels: Array<{
    key: string;
    label: string;
    defaultRateLabel: string;
    projectedPipelineEtb: number;
    actualCollectedEtb: number;
  }>;
  approvals: Array<Record<string, unknown>>;
  expenses: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  reverseIdeas: Array<Record<string, unknown>>;
  dailyReport: DailyReportPayload;
  logs: Array<Record<string, unknown>>;
  alerts: Array<Record<string, unknown>>;
}

function fmtEtb(val: unknown): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return '0 ETB';
  return `${Math.round(n).toLocaleString('en-US')} ETB`;
}

function fmtTime(iso: unknown): string {
  if (!iso) return 'Not yet executed';
  return String(iso).slice(0, 16).replace('T', ' ') + ' UTC';
}

function parseBreakdown(raw: unknown): RankingBreakdown | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as RankingBreakdown;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function Findit2070AutonomousPortal({
  language,
  isAdmin,
  authToken,
  onBack,
  onOpenPartsUniverse,
  onOpenMotorExchange,
  onNotify,
}: Findit2070AutonomousPortalProps) {
  const isAm = language === 'am';
  const [tab, setTab] = useState<DashTab>('command');
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAgent, setBusyAgent] = useState<string | null>(null);
  const [refreshingReport, setRefreshingReport] = useState(false);
  const [sectorFilter, setSectorFilter] = useState('All');

  // Lead & Deal & Expense forms
  const [leadForm, setLeadForm] = useState({
    buyer_name: '',
    city: 'Arba Minch',
    sector: 'Motorcycles & Spare Parts',
    requirement: '',
    budget_etb: '',
  });
  const [dealForm, setDealForm] = useState({
    title: '',
    buyer_name: '',
    supplier_name: 'JTM Trading PLC (JTM Bajaj)',
    sector: 'Motorcycles & Spare Parts',
    quoted_amount_etb: '',
    agreed_commission_pct: '5',
    is_first_money_mission: true,
  });
  const [expenseForm, setExpenseForm] = useState({ category: 'operations', description: '', amount_etb: '' });
  const [payStageInputs, setPayStageInputs] = useState<Record<string, { ref: string; amount: string; comm: string }>>({});

  // Reverse Opportunity form (admin)
  const [reverseForm, setReverseForm] = useState({
    problem: '',
    customer: '',
    solution: '',
    route_to_revenue: '',
    sector: 'Motorcycles & Spare Parts',
    capital_needed_label: 'Near-zero (asset-light)',
  });

  // Profit Lab state
  const [profitInput, setProfitInput] = useState({
    sell_price_etb: '45000',
    buy_price_etb: '36000',
    transport_etb: '1200',
    import_customs_etb: '0',
    taxes_etb: '0',
    platform_fee_etb: '1800',
    marketing_etb: '500',
    payment_processing_etb: '0',
  });
  const [profitResult, setProfitResult] = useState<ProfitCalculationResult | null>(null);
  const [profitBusy, setProfitBusy] = useState(false);

  const headers = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const toast = useCallback((m: string) => onNotify?.(m), [onNotify]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch('/api/revenue-engine-2070/overview');
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Could not load FINDIT 2070 Control Center.');
      setData(d as OverviewPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach revenue engine.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRefreshDailyReport = async () => {
    setRefreshingReport(true);
    try {
      const r = await fetch('/api/revenue-engine-2070/daily-report');
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Could not refresh daily report.');
      setData((prev) => (prev ? { ...prev, dailyReport: d.report as DailyReportPayload } : prev));
      toast(`Daily report regenerated (${d.report?.report_date || 'today'}).`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Report refresh failed.');
    } finally {
      setRefreshingReport(false);
    }
  };

  const handleAgentAction = async (code: string, action: 'start' | 'resume' | 'pause' | 'stop' | 'run_now') => {
    setBusyAgent(code);
    try {
      const r = await fetch(`/api/revenue-engine-2070/admin/agents/${encodeURIComponent(code)}/action`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Admin sign-in required.');
      toast(d.result?.summary || `Agent ${action} applied.`);
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyAgent(null);
    }
  };

  const handleApproval = async (uid: string, decision: 'approve' | 'reject') => {
    const r = await fetch(`/api/revenue-engine-2070/admin/approvals/${encodeURIComponent(uid)}/decide`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ decision }),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast(`Approval ${decision}d.`);
      void load();
    } else {
      toast(d?.error || 'Admin authorization required.');
    }
  };

  const handleTaskStatus = async (taskUid: string, status: 'todo' | 'in_progress' | 'done') => {
    const r = await fetch(`/api/revenue-engine-2070/admin/tasks/${encodeURIComponent(taskUid)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status }),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast(`Task marked ${status.replace(/_/g, ' ')}.`);
      void load();
    } else {
      toast(d?.error || 'Admin authorization required.');
    }
  };

  const handleSubmitReverseIdea = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/revenue-engine-2070/reverse-idea', {
      method: 'POST',
      headers,
      body: JSON.stringify(reverseForm),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast(`Reverse opportunity saved (Score: ${d.score?.total ?? 0}/100).`);
      setReverseForm({
        problem: '',
        customer: '',
        solution: '',
        route_to_revenue: '',
        sector: 'Motorcycles & Spare Parts',
        capital_needed_label: 'Near-zero (asset-light)',
      });
      void load();
    } else {
      toast(d?.error || 'Admin sign-in required.');
    }
  };

  const handleProfitCalc = async (e: FormEvent) => {
    e.preventDefault();
    setProfitBusy(true);
    try {
      const r = await fetch('/api/revenue-engine-2070/profit-calc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sell_price_etb: Number(profitInput.sell_price_etb) || 0,
          buy_price_etb: Number(profitInput.buy_price_etb) || 0,
          transport_etb: Number(profitInput.transport_etb) || 0,
          import_customs_etb: Number(profitInput.import_customs_etb) || 0,
          taxes_etb: Number(profitInput.taxes_etb) || 0,
          platform_fee_etb: Number(profitInput.platform_fee_etb) || 0,
          marketing_etb: Number(profitInput.marketing_etb) || 0,
          payment_processing_etb: Number(profitInput.payment_processing_etb) || 0,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Calculation failed.');
      setProfitResult(d.calculation as ProfitCalculationResult);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to calculate profit.');
    } finally {
      setProfitBusy(false);
    }
  };

  const handleSubmitLead = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/revenue-engine-2070/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...leadForm, budget_etb: leadForm.budget_etb ? Number(leadForm.budget_etb) : null }),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast('Consented buyer lead logged & queued for outreach review.');
      setLeadForm({ buyer_name: '', city: 'Arba Minch', sector: 'Motorcycles & Spare Parts', requirement: '', budget_etb: '' });
      void load();
    } else {
      toast(d?.error || 'Could not log lead.');
    }
  };

  const handleCreateDeal = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/revenue-engine-2070/admin/deals', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...dealForm,
        quoted_amount_etb: dealForm.quoted_amount_etb ? Number(dealForm.quoted_amount_etb) : null,
        agreed_commission_pct: Number(dealForm.agreed_commission_pct) || 5,
      }),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast('Deal inquiry created with tracked referral link.');
      setDealForm((p) => ({ ...p, title: '', buyer_name: '', quoted_amount_etb: '' }));
      void load();
    } else {
      toast(d?.error || 'Admin sign-in required.');
    }
  };

  const handleStageUpdate = async (dealUid: string, stage: string) => {
    const inp = payStageInputs[dealUid] || { ref: '', amount: '', comm: '' };
    const r = await fetch(`/api/revenue-engine-2070/admin/deals/${encodeURIComponent(dealUid)}/stage`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        stage,
        payment_reference: inp.ref,
        collected_payment_etb: Number(inp.amount) || 0,
        collected_commission_etb: Number(inp.comm) || 0,
      }),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast(`Deal updated to ${stage.replace(/_/g, ' ')}.`);
      void load();
    } else {
      toast(d?.error || 'Update blocked — verify required proof.');
    }
  };

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/revenue-engine-2070/admin/expenses', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...expenseForm, amount_etb: Number(expenseForm.amount_etb) }),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast('Operating expense recorded.');
      setExpenseForm({ category: 'operations', description: '', amount_etb: '' });
      void load();
    } else {
      toast(d?.error || 'Admin sign-in required.');
    }
  };

  const handleAckAlert = async (alertUid: string) => {
    const r = await fetch(`/api/revenue-engine-2070/admin/alerts/${encodeURIComponent(alertUid)}/ack`, {
      method: 'POST',
      headers,
    });
    if (r.ok) void load();
  };

  const filteredOpps = useMemo(() => {
    if (!data) return [];
    if (sectorFilter === 'All') return data.opportunities;
    return data.opportunities.filter((o) => String(o.sector) === sectorFilter);
  }, [data, sectorFilter]);

  const verdictLabel = (v: string) => {
    if (v === 'viable') return { text: 'Viable Economics', cls: 'text-[#6FB5AC]' };
    if (v === 'thin_margin_caution') return { text: 'Thin Margin — Caution', cls: 'text-[#DFC48C]' };
    if (v === 'rejected_negative_economics') return { text: 'Rejected — Negative Margin', cls: 'text-amber-300' };
    return { text: 'Unproven — Missing Prices', cls: 'text-[#9EA8A1]' };
  };

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F7F4EE]">
      {/* Breadcrumb Top Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs text-[#9EA8A1] hover:text-[#F7F4EE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isAm ? 'ወደ FINDIT መነሻ ተመለስ' : 'Back to Marketplace'}</span>
        </button>
        <div className="flex items-center gap-5 text-xs text-[#9EA8A1]">
          <button type="button" onClick={onOpenPartsUniverse} className="hover:text-[#DFC48C] cursor-pointer whitespace-nowrap shrink-0">
            Motor Parts Universe
          </button>
          <button type="button" onClick={onOpenMotorExchange} className="hover:text-[#6FB5AC] cursor-pointer whitespace-nowrap shrink-0">
            Motor Exchange
          </button>
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 hover:text-[#F7F4EE] cursor-pointer whitespace-nowrap shrink-0">
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Header Identity */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex items-start gap-4">
            <Findit2070Icon className="w-14 h-14 shrink-0" />
            <div>
              <p className="text-xs tracking-[0.2em] text-[#C5A059] uppercase">
                {data?.zeroBudgetMode !== false ? 'Zero-Budget Mode · ' : ''}10 Agents · 25 Opportunity Types · Additive Engine
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F7F4EE] mt-1">
                FINDIT 2070 Opportunity Engine
              </h1>
              <p className="text-sm text-[#9EA8A1] mt-1 max-w-2xl">
                Ten independent operational agents discovering legitimate Ethiopian and global revenue opportunities, verifying free public suppliers, auditing unit economics, and keeping collected revenue strictly separated from estimates.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('daily-report')}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/15 hover:border-[#C5A059]/50 text-[#F7F4EE] text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4 text-[#DFC48C]" />
              Daily Report
            </button>
            <button
              type="button"
              onClick={() => setTab('first-money')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Target className="w-4 h-4" />
              First Money Mission
            </button>
          </div>
        </div>

        {/* Live Control Center KPI Ledger */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-white/10 border border-white/10 rounded-xl overflow-hidden">
            {[
              { label: 'Agents Running', value: `${data.kpis.agentsOnline} / ${data.kpis.agentsTotal}`, tone: 'text-[#6FB5AC]' },
              { label: 'Opportunities', value: data.kpis.opportunitiesDiscovered, tone: 'text-[#F7F4EE]' },
              { label: 'Verified Sources', value: data.kpis.verifiedSuppliers, tone: 'text-[#F7F4EE]' },
              { label: 'Open Tasks', value: data.kpis.tasksOpen ?? 0, tone: 'text-[#DFC48C]' },
              { label: 'Pending Approvals', value: data.kpis.pendingApprovals, tone: 'text-[#DFC48C]' },
              { label: 'Actual Revenue', value: fmtEtb(data.kpis.actualRevenueEtb), tone: 'text-[#C5A059]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#101713] px-4 py-3.5">
                <p className="text-[11px] text-[#8C968F]">{k.label}</p>
                <p className={`mt-1 font-mono text-lg font-medium tabular-nums ${k.tone}`}>{k.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Secondary Financial Distinction Strip + Honest Infrastructure Disclosure */}
        {data && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#9EA8A1] font-mono tabular-nums">
              <span>Leads: {data.kpis.qualifiedLeads}</span>
              <span aria-hidden="true">·</span>
              <span>Inquiries: {data.kpis.inquiriesCount}</span>
              <span aria-hidden="true">·</span>
              <span>Negotiations: {data.kpis.activeNegotiations}</span>
              <span aria-hidden="true">·</span>
              <span>Confirmed: {data.kpis.confirmedTransactions}</span>
              <span aria-hidden="true">·</span>
              <span>Expenses: {fmtEtb(data.kpis.expensesEtb)}</span>
              <span aria-hidden="true">·</span>
              <span>Net Profit: {fmtEtb(data.kpis.estimatedNetProfitEtb)}</span>
              <span aria-hidden="true">·</span>
              <span>Failed Jobs: {data.kpis.failedJobsCount}</span>
            </div>
            {data.infrastructureNote && (
              <p className="text-[11px] text-[#7E8881]">{data.infrastructureNote}</p>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data && data.alerts.length > 0 && (
          <div className="space-y-2">
            {data.alerts.map((al) => (
              <div key={String(al.alert_uid)} className="rounded-lg border border-amber-500/40 bg-amber-950/25 px-4 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-200">
                <span>{String(al.agent_code)}: {String(al.message)}</span>
                {isAdmin && (
                  <button type="button" onClick={() => handleAckAlert(String(al.alert_uid))} className="underline cursor-pointer shrink-0">
                    Acknowledge
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Navigation Tabs */}
      <div className="sticky top-0 z-20 bg-[#0B100D]/95 backdrop-blur-md border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['command', `Command Center (${data?.kpis.agentsTotal ?? 10})`],
              ['daily-report', 'Daily Report'],
              ['first-money', 'First Money'],
              ['opportunities', `25 Opportunities (${data?.opportunityTypes.length ?? 25})`],
              ['profit-lab', 'Profit Lab'],
              ['suppliers', 'Suppliers & Leads'],
              ['deals', 'Deals & Revenue'],
              ['approvals', `Approvals & Tasks${data ? ` (${data.kpis.pendingApprovals})` : ''}`],
            ] as Array<[DashTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-[#18251E] text-[#DFC48C] border border-[#C5A059]/40'
                  : 'text-[#9EA8A1] hover:text-[#F7F4EE] border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {loading && !data && <div className="py-12 text-center text-sm text-[#8C968F]">Loading FINDIT 2070 Control Center…</div>}

        {/* TAB 1: COMMAND CENTER — ALL 10 AGENTS */}
        {tab === 'command' && data && (
          <div className="space-y-6">
            {!isAdmin && (
              <div className="rounded-lg bg-[#101713] border border-white/10 px-4 py-3 text-xs text-[#9EA8A1] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#C5A059] shrink-0" />
                <span>Read-only overview active. Sign in as administrator to start, resume, pause, stop, or manually run any of the 10 agents.</span>
              </div>
            )}

            <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713]">
              {data.agents.map((a) => {
                const isBusy = busyAgent === a.agent_code;
                return (
                  <div key={a.agent_code} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono text-xs text-[#C5A059]">Agent {a.agent_number}</span>
                        <h3 className="text-base font-semibold text-[#F7F4EE]">{a.name}</h3>
                        <span
                          className={`text-xs font-mono ${
                            a.state === 'running'
                              ? 'text-[#6FB5AC]'
                              : a.state === 'paused'
                                ? 'text-[#DFC48C]'
                                : 'text-[#8C968F]'
                          }`}
                        >
                          {a.state}
                        </span>
                      </div>
                      <p className="text-xs text-[#9EA8A1]">{a.description}</p>
                      <p className="text-xs text-[#C9D1CC]">{a.last_summary}</p>
                      {a.last_error && (
                        <p className="text-xs text-amber-300 font-mono">Error: {a.last_error}</p>
                      )}
                      <div className="text-[11px] font-mono text-[#7E8881] tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
                        <span>Runs: {a.run_count}</span>
                        <span>Failures: {a.failure_count}</span>
                        <span>Interval: {a.interval_minutes}m</span>
                        <span>Last success: {fmtTime(a.last_success_at)}</span>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAgentAction(a.agent_code, 'run_now')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C5A059] hover:bg-[#DFC48C] disabled:opacity-50 text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                          Run Test
                        </button>
                        {a.state === 'paused' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAgentAction(a.agent_code, 'resume')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#6FB5AC]/40 text-[#6FB5AC] text-xs rounded-lg cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> Resume
                          </button>
                        ) : a.state === 'stopped' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAgentAction(a.agent_code, 'start')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#6FB5AC]/40 text-[#6FB5AC] text-xs rounded-lg cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> Start
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAgentAction(a.agent_code, 'pause')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#C5A059]/40 text-[#DFC48C] text-xs rounded-lg cursor-pointer"
                          >
                            <Pause className="w-3.5 h-3.5" /> Pause
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy || a.state === 'stopped'}
                          onClick={() => handleAgentAction(a.agent_code, 'stop')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 border border-white/15 text-[#9EA8A1] text-xs rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          <Square className="w-3 h-3" /> Stop
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: DAILY REPORT */}
        {tab === 'daily-report' && data && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-[11px] font-mono text-[#C5A059] uppercase tracking-[0.18em]">
                  Daily Briefing · {data.dailyReport.report_date}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE] mt-1">
                  {data.dailyReport.title}
                </h2>
                <p className="text-xs text-[#8C968F] mt-1 font-mono">
                  Generated {fmtTime(data.dailyReport.generated_at)}
                </p>
              </div>
              <button
                type="button"
                disabled={refreshingReport}
                onClick={handleRefreshDailyReport}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#18251E] border border-[#C5A059]/40 text-[#DFC48C] text-xs font-medium rounded-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingReport ? 'animate-spin' : ''}`} />
                Regenerate Report
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-xl bg-[#101713] border border-[#C5A059]/35 p-5 space-y-2 lg:col-span-2">
                <p className="text-[11px] font-mono uppercase text-[#C5A059]">Exact Next Action</p>
                <p className="text-sm text-[#F7F4EE]">{data.dailyReport.exact_next_action}</p>
              </div>
              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-1.5">
                <p className="text-[11px] font-mono uppercase text-[#6FB5AC]">First Payment Progress</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#C5A059]">
                  {fmtEtb(data.dailyReport.first_payment_progress.collected_etb)}
                </p>
                <p className="text-xs text-[#9EA8A1]">
                  Confirmed orders: {data.dailyReport.first_payment_progress.confirmed_orders} · {data.dailyReport.first_payment_progress.goal}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#F7F4EE]">Top 5 Opportunities</h3>
                <div className="divide-y divide-white/8 text-xs">
                  {data.dailyReport.top_five_opportunities.length === 0 ? (
                    <p className="py-3 text-[#8C968F]">No opportunities discovered yet.</p>
                  ) : (
                    data.dailyReport.top_five_opportunities.map((o) => (
                      <div key={String(o.opp_uid)} className="py-2.5 flex items-baseline justify-between gap-3">
                        <span className="text-[#EAE6DE]">{String(o.title)}</span>
                        <span className="font-mono tabular-nums text-[#6FB5AC] shrink-0">{Number(o.demand_score || 0)}/100</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#F7F4EE]">Top 5 Verified Reachable Suppliers</h3>
                <div className="divide-y divide-white/8 text-xs">
                  {data.dailyReport.top_five_suppliers.length === 0 ? (
                    <p className="py-3 text-[#8C968F]">No verified reachable suppliers yet.</p>
                  ) : (
                    data.dailyReport.top_five_suppliers.map((s) => (
                      <div key={String(s.supplier_uid)} className="py-2.5 flex items-baseline justify-between gap-3">
                        <a href={String(s.source_url)} target="_blank" rel="noopener noreferrer" className="text-[#EAE6DE] hover:text-[#DFC48C] inline-flex items-center gap-1">
                          {String(s.business_name)} <ExternalLink className="w-3 h-3" />
                        </a>
                        <span className="font-mono tabular-nums text-[#6FB5AC] shrink-0">HTTP {String(s.last_http_status ?? '—')}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#F7F4EE]">Top 5 Consented Buyer Leads</h3>
                <div className="divide-y divide-white/8 text-xs">
                  {data.dailyReport.top_five_leads.length === 0 ? (
                    <p className="py-3 text-[#8C968F]">No buyer leads logged yet. Add a real inquiry under First Money.</p>
                  ) : (
                    data.dailyReport.top_five_leads.map((l) => (
                      <div key={String(l.lead_uid)} className="py-2.5">
                        <p className="text-[#EAE6DE] font-medium">{String(l.buyer_name)} · {String(l.city)}</p>
                        <p className="text-[#9EA8A1]">{String(l.requirement)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#F7F4EE]">3 Near-Zero Capital Plays</h3>
                <div className="divide-y divide-white/8 text-xs">
                  {data.dailyReport.three_near_zero_capital.length === 0 ? (
                    <p className="py-3 text-[#8C968F]">Run agents to populate asset-light plays.</p>
                  ) : (
                    data.dailyReport.three_near_zero_capital.map((c) => (
                      <div key={String(c.opp_uid)} className="py-2.5 flex items-baseline justify-between gap-3">
                        <span className="text-[#EAE6DE]">{String(c.title)}</span>
                        <span className="font-mono tabular-nums text-[#DFC48C] shrink-0">{Number(c.demand_score || 0)}/100</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-2 text-xs">
                <p className="font-mono uppercase text-[11px] text-[#C5A059]">Quickest Payment Play</p>
                {data.dailyReport.quickest_payment_play ? (
                  <>
                    <p className="text-sm font-semibold text-[#F7F4EE]">{String(data.dailyReport.quickest_payment_play.title)}</p>
                    <p className="text-[#9EA8A1]">{String(data.dailyReport.quickest_payment_play.evidence_note)}</p>
                  </>
                ) : (
                  <p className="text-[#8C968F]">Pending discovery run.</p>
                )}
                <p className="pt-2 border-t border-white/8 text-[#9EA8A1]">{data.dailyReport.pricing_and_cost_note}</p>
              </div>

              <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-2 text-xs">
                <p className="font-mono uppercase text-[11px] text-amber-300">Risks &amp; Missing Evidence</p>
                <ul className="space-y-1.5 text-[#C9D1CC]">
                  {data.dailyReport.risks_and_missing_info.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-[#8C968F] font-mono">{i + 1}.</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: FIRST MONEY MISSION */}
        {tab === 'first-money' && data && (
          <div className="space-y-8">
            <div className="rounded-xl bg-[#101713] border border-[#C5A059]/35 p-6 space-y-5">
              <div>
                <p className="text-xs text-[#C5A059] uppercase tracking-[0.18em]">Priority Campaign</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE] mt-1">
                  First Money Mission: 1 Buyer · 1 Supplier · 1 Collected Payment
                </h2>
                <p className="text-xs text-[#9EA8A1] mt-1">
                  Focused on immediately actionable Ethiopian categories: Motorcycles, Spare Parts, and Wholesale Distribution.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  ['1. Verified Supplier', data.firstMoney.hasVerifiedSupplier],
                  ['2. Real Buyer Lead', data.firstMoney.hasBuyerLead],
                  ['3. Evidence Match', data.firstMoney.hasMatch],
                  ['4. Confirmed Order', data.firstMoney.hasConfirmedOrder],
                  ['5. Collected Payment', data.firstMoney.hasCollectedPayment],
                ].map(([label, done]) => (
                  <div
                    key={String(label)}
                    className={`rounded-lg p-3.5 border text-xs ${
                      done
                        ? 'bg-[#18251E] border-[#6FB5AC]/45 text-[#F7F4EE]'
                        : 'bg-[#0B100D] border-white/10 text-[#8C968F]'
                    }`}
                  >
                    <div className="font-medium">{String(label)}</div>
                    <div className={`mt-1 font-mono text-[11px] ${done ? 'text-[#6FB5AC]' : 'text-[#77827B]'}`}>
                      {done ? 'Complete' : 'Pending real action'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleSubmitLead} className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#F7F4EE]">Log Consented Real Buyer Lead</h3>
                <p className="text-xs text-[#9EA8A1]">Creates a buyer requirement record and queues an outreach draft for human approval before sending.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required value={leadForm.buyer_name} onChange={(e) => setLeadForm({ ...leadForm, buyer_name: e.target.value })} placeholder="Buyer / Garage / Business Name" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <input value={leadForm.city} onChange={(e) => setLeadForm({ ...leadForm, city: e.target.value })} placeholder="City" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <select value={leadForm.sector} onChange={(e) => setLeadForm({ ...leadForm, sector: e.target.value })} className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]">
                    {data.sectors.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <input type="number" min="1" value={leadForm.budget_etb} onChange={(e) => setLeadForm({ ...leadForm, budget_etb: e.target.value })} placeholder="Budget ETB (optional)" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <textarea required rows={3} value={leadForm.requirement} onChange={(e) => setLeadForm({ ...leadForm, requirement: e.target.value })} placeholder="Exact part, motorcycle, or wholesale order needed…" className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                </div>
                <button type="submit" className="w-full py-2.5 bg-[#C5A059] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer">
                  Save Consented Lead
                </button>
              </form>

              <form onSubmit={handleCreateDeal} className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#F7F4EE]">Create Tracked Mission Deal (Admin)</h3>
                <p className="text-xs text-[#9EA8A1]">Starts cleanly in Inquiry stage with a referral link. Revenue stays 0 ETB until verified payment is collected.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input required value={dealForm.title} onChange={(e) => setDealForm({ ...dealForm, title: e.target.value })} placeholder="Deal title (e.g. Bajaj Boxer 150 Bulk Parts)" className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <input required value={dealForm.buyer_name} onChange={(e) => setDealForm({ ...dealForm, buyer_name: e.target.value })} placeholder="Buyer Name" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <input required value={dealForm.supplier_name} onChange={(e) => setDealForm({ ...dealForm, supplier_name: e.target.value })} placeholder="Verified Supplier" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <input type="number" min="1" value={dealForm.quoted_amount_etb} onChange={(e) => setDealForm({ ...dealForm, quoted_amount_etb: e.target.value })} placeholder="Quoted ETB (optional)" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  <input type="number" step="0.5" min="0.5" max="30" value={dealForm.agreed_commission_pct} onChange={(e) => setDealForm({ ...dealForm, agreed_commission_pct: e.target.value })} placeholder="Commission %" className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                </div>
                <button type="submit" disabled={!isAdmin} className="w-full py-2.5 bg-[#18251E] border border-[#6FB5AC]/45 text-[#6FB5AC] text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-45">
                  Create Deal Inquiry
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 4: 25 OPPORTUNITIES, REVERSE IDEAS & MATCHMAKER */}
        {tab === 'opportunities' && data && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F7F4EE]">25 Opportunity Types (A–Y) &amp; 100-Point Ranking</h2>
                <p className="text-xs text-[#8C968F] mt-0.5">Weighted: Demand 25 · Profit 20 · Acquisition 15 · Supplier 15 · Low Capital 10 · Speed 10 · Advantage 5</p>
              </div>
              <select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)} className="px-3 py-2 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]">
                <option value="All">All {data.opportunityTypes.length} Types (A–Y)</option>
                {data.opportunityTypes.map((t) => (
                  <option key={t.code} value={t.label}>{t.code}. {t.label}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#101713]">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-white/10 text-[#8C968F]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Opportunity</th>
                    <th className="py-3 px-4 font-medium">Type &amp; Capital</th>
                    <th className="py-3 px-4 font-medium">Score / 100</th>
                    <th className="py-3 px-4 font-medium">Evidence &amp; Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {filteredOpps.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 px-4 text-center text-[#8C968F]">
                        No discovered opportunities in this type yet. Zero placeholders invented.
                      </td>
                    </tr>
                  ) : (
                    filteredOpps.map((o) => {
                      const bd = parseBreakdown(o.ranking_breakdown_json);
                      return (
                        <tr key={String(o.opp_uid)}>
                          <td className="py-3 px-4 font-medium text-[#F7F4EE]">
                            {String(o.title)}
                            {Boolean(o.is_first_money_mission) && <span className="ml-2 text-[11px] text-[#C5A059]">First Money</span>}
                          </td>
                          <td className="py-3 px-4 text-[#C9D1CC]">
                            <div>{String(o.sector)}</div>
                            <div className="text-[11px] text-[#8C968F]">{String(o.capital_label || 'Asset-light')}</div>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums">
                            <div className="text-[#6FB5AC] font-medium">{Number(o.demand_score || 0)} / 100</div>
                            {bd && (
                              <div className="text-[10px] text-[#7E8881] mt-0.5 whitespace-nowrap">
                                D:{bd.demand_evidence ?? 0} P:{bd.profit_potential ?? 0} A:{bd.customer_acquisition ?? 0} S:{bd.supplier_reliability ?? 0}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#9EA8A1] max-w-md">
                            <div>{String(o.evidence_note)}</div>
                            {Boolean(o.source_url) && (
                              <a href={String(o.source_url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] text-[#DFC48C] hover:underline mt-1">
                                Source URL <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Reverse Opportunity Discovery */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-[#DFC48C]" />
                Reverse Opportunity Discovery ({data.reverseIdeas.length})
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {data.reverseIdeas.map((idea) => (
                  <div key={String(idea.idea_uid)} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-2 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#C5A059]">{String(idea.sector)}</span>
                      <span className="font-mono tabular-nums text-[#6FB5AC]">{Number(idea.total_score || 0)} / 100</span>
                    </div>
                    <p className="text-sm font-medium text-[#F7F4EE]">{String(idea.problem)}</p>
                    <p className="text-[#9EA8A1]"><span className="text-[#C9D1CC]">Customer:</span> {String(idea.customer)}</p>
                    <p className="text-[#9EA8A1]"><span className="text-[#C9D1CC]">Solution:</span> {String(idea.solution)}</p>
                    <p className="text-[#DFC48C]"><span className="text-[#C9D1CC]">Revenue route:</span> {String(idea.route_to_revenue)}</p>
                  </div>
                ))}
              </div>

              {isAdmin && (
                <form onSubmit={handleSubmitReverseIdea} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                  <p className="text-xs font-semibold text-[#F7F4EE]">Submit Problem → Revenue Concept (Admin)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input required value={reverseForm.problem} onChange={(e) => setReverseForm({ ...reverseForm, problem: e.target.value })} placeholder="Real market problem observed…" className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                    <input required value={reverseForm.customer} onChange={(e) => setReverseForm({ ...reverseForm, customer: e.target.value })} placeholder="Who feels this pain & pays?" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                    <select value={reverseForm.sector} onChange={(e) => setReverseForm({ ...reverseForm, sector: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]">
                      {data.opportunityTypes.map((t) => <option key={t.code} value={t.label}>{t.code}. {t.label}</option>)}
                    </select>
                    <input required value={reverseForm.solution} onChange={(e) => setReverseForm({ ...reverseForm, solution: e.target.value })} placeholder="Asset-light solution" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                    <input required value={reverseForm.route_to_revenue} onChange={(e) => setReverseForm({ ...reverseForm, route_to_revenue: e.target.value })} placeholder="How FINDIT collects money" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                  </div>
                  <button type="submit" className="px-4 py-2 bg-[#C5A059] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer">
                    Save &amp; Score Reverse Idea
                  </button>
                </form>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[#F7F4EE]">Evidence-Gated Matchmaker ({data.matches.length})</h3>
              <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713]">
                {data.matches.length === 0 ? (
                  <p className="p-6 text-xs text-[#8C968F]">Run Agent 6 (Customer Matcher) to analyze matches.</p>
                ) : (
                  data.matches.map((m) => (
                    <div key={String(m.match_uid)} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-medium text-[#F7F4EE]">{String(m.title)}</p>
                        <p className="text-[#9EA8A1] mt-0.5">{String(m.rejection_reason || 'Ready for quotation review')}</p>
                      </div>
                      <span className="font-mono text-[#DFC48C] whitespace-nowrap shrink-0">
                        {String(m.match_status).replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: PROFIT LAB */}
        {tab === 'profit-lab' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleProfitCalc} className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#C5A059]" />
                <h2 className="font-display text-xl font-semibold text-[#F7F4EE]">Unit Economics &amp; Profit Calculator</h2>
              </div>
              <p className="text-xs text-[#9EA8A1]">Enter verified supplier and selling prices in ETB. Negative margins and missing prices are flagged honestly.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {(
                  [
                    ['sell_price_etb', 'Selling Price (ETB)'],
                    ['buy_price_etb', 'Supplier Buy Cost (ETB)'],
                    ['transport_etb', 'Transport / Freight (ETB)'],
                    ['import_customs_etb', 'Import / Customs (ETB)'],
                    ['taxes_etb', 'Taxes / VAT (ETB)'],
                    ['platform_fee_etb', 'Platform / Referral Fee (ETB)'],
                    ['marketing_etb', 'Marketing Cost (ETB)'],
                    ['payment_processing_etb', 'Payment Processing (ETB)'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1">
                    <span className="text-[#9EA8A1] block">{label}</span>
                    <input
                      type="number"
                      min="0"
                      value={profitInput[key]}
                      onChange={(e) => setProfitInput({ ...profitInput, [key]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE] font-mono tabular-nums"
                    />
                  </label>
                ))}
              </div>
              <button
                type="submit"
                disabled={profitBusy}
                className="w-full py-2.5 bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
              >
                {profitBusy ? 'Calculating…' : 'Calculate Net Profit & Verdict'}
              </button>
            </form>

            <div className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-5">
              <h3 className="text-base font-semibold text-[#F7F4EE]">Economics Output</h3>
              {!profitResult ? (
                <p className="text-xs text-[#8C968F]">Run the calculator to evaluate gross profit, net profit, margin %, capital required, and labeled assumptions.</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-white/10">
                    <div>
                      <p className="text-[11px] uppercase font-mono text-[#8C968F]">Verdict</p>
                      <p className={`text-lg font-semibold ${verdictLabel(profitResult.verdict).cls}`}>
                        {verdictLabel(profitResult.verdict).text}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase font-mono text-[#8C968F]">Risk Level</p>
                      <p className="font-mono text-sm uppercase text-[#DFC48C]">{profitResult.risk_level}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                    <div className="rounded-lg bg-[#0B100D] p-3 border border-white/8">
                      <span className="text-[#8C968F] block">Gross Profit</span>
                      <span className="text-base text-[#F7F4EE]">{fmtEtb(profitResult.gross_profit_etb)}</span>
                    </div>
                    <div className="rounded-lg bg-[#0B100D] p-3 border border-white/8">
                      <span className="text-[#8C968F] block">Net Profit</span>
                      <span className={`text-base ${profitResult.net_profit_etb > 0 ? 'text-[#6FB5AC]' : 'text-amber-300'}`}>
                        {fmtEtb(profitResult.net_profit_etb)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#0B100D] p-3 border border-white/8">
                      <span className="text-[#8C968F] block">Net Margin</span>
                      <span className="text-base text-[#C5A059]">{profitResult.net_margin_pct}%</span>
                    </div>
                    <div className="rounded-lg bg-[#0B100D] p-3 border border-white/8">
                      <span className="text-[#8C968F] block">Capital Required</span>
                      <span className="text-base text-[#F7F4EE]">{fmtEtb(profitResult.capital_required_etb)}</span>
                    </div>
                  </div>

                  {profitResult.assumptions.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/10 text-xs">
                      <p className="font-mono uppercase text-[11px] text-[#DFC48C]">Assumptions &amp; Unverified Inputs</p>
                      <ul className="space-y-1 text-[#9EA8A1]">
                        {profitResult.assumptions.map((a, i) => (
                          <li key={i}>• {a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: SUPPLIERS & CONSENTED LEADS */}
        {tab === 'suppliers' && data && (
          <div className="space-y-8">
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE]">Verified Public Suppliers &amp; Sources</h2>
              <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#101713]">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-white/10 text-[#8C968F]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Supplier</th>
                      <th className="py-3 px-4 font-medium">Sector &amp; City</th>
                      <th className="py-3 px-4 font-medium">HTTP Status</th>
                      <th className="py-3 px-4 font-medium">Public Contact &amp; Terms</th>
                      <th className="py-3 px-4 font-medium">Last Checked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {data.suppliers.map((s) => (
                      <tr key={String(s.supplier_uid)}>
                        <td className="py-3 px-4">
                          <a href={String(s.source_url)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#F7F4EE] hover:text-[#DFC48C] inline-flex items-center gap-1">
                            {String(s.business_name)} <ExternalLink className="w-3 h-3" />
                          </a>
                          <div className="text-[11px] text-[#8C968F]">{String(s.product_summary)}</div>
                        </td>
                        <td className="py-3 px-4 text-[#C9D1CC]">{String(s.sector)} · {String(s.city)}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#6FB5AC]">
                          {String(s.last_http_status ?? '—')} · {String(s.verification_status).replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-4 text-[#9EA8A1]">{String(s.public_contact)}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#8C968F]">{fmtTime(s.last_checked_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[#F7F4EE]">Consented Buyer Leads ({data.leads.length})</h3>
              <div className="rounded-xl border border-white/10 bg-[#101713] divide-y divide-white/8">
                {data.leads.length === 0 ? (
                  <p className="p-6 text-xs text-[#8C968F]">No inbound buyer leads logged yet. Log a real lead in First Money Mission or wait for inbound buyer inquiries.</p>
                ) : (
                  data.leads.map((l) => (
                    <div key={String(l.lead_uid)} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-medium text-[#F7F4EE]">{String(l.buyer_name)} · {String(l.city)}</p>
                        <p className="text-[#9EA8A1]">{String(l.requirement)}</p>
                      </div>
                      <span className="font-mono text-[#DFC48C]">
                        {l.outreach_approved ? 'Outreach approved' : 'Awaiting human approval'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: DEALS & 8-CHANNEL REVENUE LEDGER */}
        {tab === 'deals' && data && (
          <div className="space-y-8">
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE]">8 Revenue Channels (Projected vs Collected)</h2>
              <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#101713]">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-white/10 text-[#8C968F]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Channel</th>
                      <th className="py-3 px-4 font-medium">Pricing Model</th>
                      <th className="py-3 px-4 font-medium text-right">Projected Pipeline</th>
                      <th className="py-3 px-4 font-medium text-right">Actual Collected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {data.channels.map((ch) => (
                      <tr key={ch.key}>
                        <td className="py-3 px-4 font-medium text-[#F7F4EE]">{ch.label}</td>
                        <td className="py-3 px-4 text-[#9EA8A1]">{ch.defaultRateLabel}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-[#C9D1CC]">{fmtEtb(ch.projectedPipelineEtb)}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-[#C5A059] font-medium">{fmtEtb(ch.actualCollectedEtb)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[#F7F4EE]">Deal Pipeline ({data.deals.length})</h3>
              <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713]">
                {data.deals.length === 0 ? (
                  <p className="p-6 text-xs text-[#8C968F]">No deals created yet. Inquiries, confirmed orders, and collected payments remain strictly separated.</p>
                ) : (
                  data.deals.map((d) => {
                    const id = String(d.deal_uid);
                    const inp = payStageInputs[id] || { ref: '', amount: '', comm: '' };
                    return (
                      <div key={id} className="p-5 space-y-3 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#F7F4EE]">{String(d.title)}</p>
                            <p className="text-[#9EA8A1]">{String(d.buyer_name)} ↔ {String(d.supplier_name)} · Ref: <span className="font-mono">{String(d.referral_link)}</span></p>
                          </div>
                          <span className="font-mono text-[#6FB5AC]">{String(d.stage).replace(/_/g, ' ')}</span>
                        </div>
                        {isAdmin && d.stage !== 'payment_collected' && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                            <button type="button" onClick={() => handleStageUpdate(id, 'confirmed_order')} className="px-3 py-1.5 border border-white/20 rounded-lg text-[#F7F4EE] cursor-pointer">
                              Mark Confirmed Order
                            </button>
                            <input placeholder="Payment ref" value={inp.ref} onChange={(e) => setPayStageInputs({ ...payStageInputs, [id]: { ...inp, ref: e.target.value } })} className="px-2 py-1.5 rounded bg-[#0B100D] border border-white/10 w-32" />
                            <input type="number" placeholder="Paid ETB" value={inp.amount} onChange={(e) => setPayStageInputs({ ...payStageInputs, [id]: { ...inp, amount: e.target.value } })} className="px-2 py-1.5 rounded bg-[#0B100D] border border-white/10 w-24" />
                            <input type="number" placeholder="Comm ETB" value={inp.comm} onChange={(e) => setPayStageInputs({ ...payStageInputs, [id]: { ...inp, comm: e.target.value } })} className="px-2 py-1.5 rounded bg-[#0B100D] border border-white/10 w-24" />
                            <button type="button" onClick={() => handleStageUpdate(id, 'payment_collected')} className="px-3 py-1.5 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer">
                              Record Collected Payment
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {isAdmin && (
              <form onSubmit={handleAddExpense} className="rounded-xl bg-[#101713] border border-white/10 p-5 flex flex-wrap items-center gap-3">
                <input required value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="Record operating expense…" className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                <input required type="number" min="1" value={expenseForm.amount_etb} onChange={(e) => setExpenseForm({ ...expenseForm, amount_etb: e.target.value })} placeholder="ETB" className="w-28 px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]" />
                <button type="submit" className="px-4 py-2 border border-white/20 text-xs text-[#F7F4EE] rounded-lg cursor-pointer">Log Expense</button>
              </form>
            )}
          </div>
        )}

        {/* TAB 8: HUMAN APPROVALS, EXECUTION TASKS & LOGS */}
        {tab === 'approvals' && data && (
          <div className="space-y-8">
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C5A059]" />
                Controlled Autonomy Approval Queue
              </h2>
              <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713]">
                {data.approvals.length === 0 ? (
                  <p className="p-6 text-xs text-[#8C968F]">No pending approvals right now.</p>
                ) : (
                  data.approvals.map((ap) => (
                    <div key={String(ap.approval_uid)} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <p className="font-medium text-[#F7F4EE]">{String(ap.title)}</p>
                        <p className="text-[#9EA8A1]">{String(ap.summary)}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {ap.status === 'pending' && isAdmin ? (
                          <>
                            <button type="button" onClick={() => handleApproval(String(ap.approval_uid), 'approve')} className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#18251E] text-[#6FB5AC] border border-[#6FB5AC]/40 rounded-lg cursor-pointer">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button type="button" onClick={() => handleApproval(String(ap.approval_uid), 'reject')} className="inline-flex items-center gap-1 px-3 py-1.5 border border-white/15 text-[#9EA8A1] rounded-lg cursor-pointer">
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          </>
                        ) : (
                          <span className="font-mono text-[#DFC48C]">{String(ap.status)}</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#DFC48C]" />
                Execution Manager Action Tasks ({data.tasks.length})
              </h3>
              <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713] text-xs">
                {data.tasks.length === 0 ? (
                  <p className="p-6 text-[#8C968F]">Run Agent 10 (Execution Manager) to generate prioritized execution tasks.</p>
                ) : (
                  data.tasks.map((t) => {
                    const tid = String(t.task_uid);
                    const st = String(t.status || 'todo');
                    return (
                      <div key={tid} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <p className="font-medium text-[#F7F4EE]">{String(t.title)}</p>
                          <p className="text-[#9EA8A1]">{String(t.next_action)}</p>
                          <p className="font-mono text-[11px] text-[#7E8881]">
                            {String(t.sector)} · priority: {String(t.priority)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isAdmin ? (
                            (['todo', 'in_progress', 'done'] as const).map((nextSt) => (
                              <button
                                key={nextSt}
                                type="button"
                                onClick={() => handleTaskStatus(tid, nextSt)}
                                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] cursor-pointer border ${
                                  st === nextSt
                                    ? 'bg-[#18251E] border-[#6FB5AC]/50 text-[#6FB5AC]'
                                    : 'border-white/10 text-[#8C968F] hover:text-[#F7F4EE]'
                                }`}
                              >
                                {nextSt.replace(/_/g, ' ')}
                              </button>
                            ))
                          ) : (
                            <span className="font-mono text-[#DFC48C]">{st.replace(/_/g, ' ')}</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#6FB5AC]" />
                Recent Execution Audit Log
              </h3>
              <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713] text-xs">
                {data.logs.map((l) => (
                  <div key={String(l.log_uid)} className="p-3.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <span className="text-[#EAE6DE]">
                      <span className="font-mono text-[#C5A059]">{String(l.agent_code)}</span> · {String(l.summary)}
                    </span>
                    <span className="font-mono text-[11px] text-[#8C968F] whitespace-nowrap shrink-0 tabular-nums">
                      {String(l.status)} · {Number(l.duration_ms || 0)}ms · {fmtTime(l.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
