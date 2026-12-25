import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Lock,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { fetchSupabasePortalSnapshot, safeFetchJson } from '../lib/safeFetch';
import type { LanguageCode } from '../types/marketplace';

export interface FinditCashflowFirstPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBack: () => void;
  onOpenFindit2070: () => void;
  onNotify?: (msg: string) => void;
}

type CfTab = 'plan' | 'skills' | 'pipeline' | 'no-inventory' | 'pre-validate' | 'recovery' | 'wealth';

interface WealthSummary {
  actual_collected_revenue_etb: number;
  business_expenses_etb: number;
  net_profit_etb: number;
  reinvestment_etb: number;
  available_cash_etb: number;
  outstanding_commissions_etb: number;
  projected_pipeline_etb: number;
  monthly_revenue_target_etb: number;
  monthly_profit_target_etb: number;
  first_milestone_etb: number;
}

interface DayPlanRow {
  day_number: number;
  theme: string;
  revenue_opportunities: string[];
  acquisition_actions: string[];
  supplier_targets: string[];
  follow_up_tasks: string[];
  measurable_result: string;
  completed_items: string[];
  daily_note: string;
}

interface OverviewData {
  stages: string[];
  founderControlCategories: Array<{ key: string; label: string }>;
  wealth: WealthSummary;
  stageCounts: Array<{ stage: string; count: number }>;
  skills: Array<Record<string, unknown>>;
  suppliers: Array<Record<string, unknown>>;
  opportunities: Array<Record<string, unknown>>;
  validations: Array<Record<string, unknown>>;
  recoveries: Array<Record<string, unknown>>;
  quotations: Array<Record<string, unknown>>;
  ledger: Array<Record<string, unknown>>;
  approvals: Array<Record<string, unknown>>;
  sevenDayPlan: DayPlanRow[];
}

function fmtEtb(v: unknown): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return '0 ETB';
  return `${Math.round(n).toLocaleString('en-US')} ETB`;
}

function stageLabel(s: string): string {
  return s.replace(/_/g, ' ');
}

export function FinditCashflowFirstPortal({
  language,
  isAdmin,
  authToken,
  onBack,
  onOpenFindit2070,
  onNotify,
}: FinditCashflowFirstPortalProps) {
  const isAm = language === 'am';
  const [tab, setTab] = useState<CfTab>('plan');
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [betaSnapshotListings, setBetaSnapshotListings] = useState<number>(0);

  // Forms
  const [oppForm, setOppForm] = useState({
    title: '',
    track: 'personal_skill',
    customer_name: '',
    supplier_name: '',
    capital_required_etb: '0',
    projected_profit_etb: '',
    time_to_payment_days: '5',
    evidence_note: '',
    next_action: '',
  });
  const [payProof, setPayProof] = useState<Record<string, { ref: string; amt: string }>>({});
  const [quoteForm, setQuoteForm] = useState({
    item_or_service: '',
    buyer_name: '',
    supplier_name: 'JTM Trading PLC (JTM Bajaj)',
    supplier_cost_etb: '',
    buyer_quote_etb: '',
    referral_commission_pct: '5',
  });
  const [valForm, setValForm] = useState({
    product_name: '',
    supplier_name: '',
    supplier_quote_etb: '',
    expected_sell_etb: '',
    landed_costs_etb: '',
    notes: '',
  });
  const [recForm, setRecForm] = useState({
    opp_title: '',
    contact_name: '',
    reason_type: 'no_response',
    lost_reason_detail: '',
  });
  const [ledgerForm, setLedgerForm] = useState({
    entry_type: 'expense',
    amount_etb: '',
    description: '',
    payment_reference: '',
  });
  const [targetForm, setTargetForm] = useState({
    monthly_revenue_target_etb: '100000',
    monthly_profit_target_etb: '60000',
    first_milestone_etb: '10000',
  });
  const [approvalForm, setApprovalForm] = useState({
    category: 'spending',
    title: '',
    summary: '',
    amount_etb: '',
  });

  const headers = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const toast = useCallback((m: string) => onNotify?.(m), [onNotify]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await safeFetchJson<OverviewData & { ok?: boolean; error?: string }>('/api/cashflow-first/overview');
    if (res.ok && res.data && res.data.ok !== false) {
      const d = res.data;
      setData(d as OverviewData);
      setTargetForm({
        monthly_revenue_target_etb: String(d.wealth?.monthly_revenue_target_etb ?? 100000),
        monthly_profit_target_etb: String(d.wealth?.monthly_profit_target_etb ?? 60000),
        first_milestone_etb: String(d.wealth?.first_milestone_etb ?? 10000),
      });
    } else {
      const snap = await fetchSupabasePortalSnapshot();
      setBetaSnapshotListings(snap.totalActiveListings);
      setError('coming_soon_beta');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const currentDay = data?.sevenDayPlan.find((d) => d.day_number === selectedDay) || data?.sevenDayPlan[0];

  const toggleDayItem = async (day: DayPlanRow, itemKey: string) => {
    if (!isAdmin) return toast('Sign in as founder/admin to save progress.');
    const exists = day.completed_items.includes(itemKey);
    const next = exists ? day.completed_items.filter((k) => k !== itemKey) : [...day.completed_items, itemKey];
    const r = await safeFetchJson(`/api/cashflow-first/admin/seven-day-plan/${day.day_number}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ completed_items: next, daily_note: day.daily_note }),
    });
    if (r.ok) {
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud sync mutation coming soon (Beta).' : 'Could not update day checklist.');
    }
  };

  const toggleSkillReady = async (skillUid: string, nextReady: boolean) => {
    const r = await safeFetchJson(`/api/cashflow-first/admin/skills/${encodeURIComponent(skillUid)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ portfolio_ready: nextReady }),
    });
    if (r.ok) {
      toast(nextReady ? 'Portfolio marked ready.' : 'Portfolio marked pending.');
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud sync mutation coming soon (Beta).' : 'Admin sign-in required.');
    }
  };

  const handleCreateOpp = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson<{ ok?: boolean; priority_score?: number; error?: string }>(
      '/api/cashflow-first/admin/opportunities',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...oppForm,
          capital_required_etb: Number(oppForm.capital_required_etb) || 0,
          projected_profit_etb: Number(oppForm.projected_profit_etb) || 0,
          time_to_payment_days: Number(oppForm.time_to_payment_days) || 7,
        }),
      },
    );
    if (r.ok && r.data?.ok) {
      toast(`Added to pipeline (Priority Score: ${r.data.priority_score ?? 0}/100).`);
      setOppForm({
        title: '',
        track: 'personal_skill',
        customer_name: '',
        supplier_name: '',
        capital_required_etb: '0',
        projected_profit_etb: '',
        time_to_payment_days: '5',
        evidence_note: '',
        next_action: '',
      });
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud pipeline mutations coming soon (Beta).' : r.error || 'Founder/admin sign-in required.');
    }
  };

  const handleAdvanceStage = async (oppUid: string, stage: string) => {
    const proof = payProof[oppUid] || { ref: '', amt: '' };
    const r = await safeFetchJson<{ ok?: boolean; error?: string }>(
      `/api/cashflow-first/admin/opportunities/${encodeURIComponent(oppUid)}/stage`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          stage,
          payment_reference: proof.ref,
          actual_collected_etb: Number(proof.amt) || 0,
        }),
      },
    );
    if (r.ok && r.data?.ok) {
      toast(`Opportunity moved to ${stageLabel(stage)}.`);
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud pipeline mutations coming soon (Beta).' : r.error || 'Update blocked.');
    }
  };

  const handleCreateQuote = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson<{ ok?: boolean; estimated_commission_etb?: number; error?: string }>(
      '/api/cashflow-first/admin/quotations',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...quoteForm,
          supplier_cost_etb: Number(quoteForm.supplier_cost_etb) || 0,
          buyer_quote_etb: Number(quoteForm.buyer_quote_etb) || 0,
          referral_commission_pct: Number(quoteForm.referral_commission_pct) || 5,
        }),
      },
    );
    if (r.ok && r.data?.ok) {
      toast(`Draft quotation saved (Est. fee: ${fmtEtb(r.data.estimated_commission_etb)}).`);
      setQuoteForm((p) => ({ ...p, item_or_service: '', buyer_name: '', supplier_cost_etb: '', buyer_quote_etb: '' }));
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud quotation builder coming soon (Beta).' : r.error || 'Admin sign-in required.');
    }
  };

  const handleCreateValidation = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson<{ ok?: boolean; error?: string }>(
      '/api/cashflow-first/admin/validations',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...valForm,
          supplier_quote_etb: Number(valForm.supplier_quote_etb) || 0,
          expected_sell_etb: Number(valForm.expected_sell_etb) || 0,
          landed_costs_etb: Number(valForm.landed_costs_etb) || 0,
        }),
      },
    );
    if (r.ok && r.data?.ok) {
      toast('Pre-validation record created. Complete all 6 gates before buying stock.');
      setValForm({ product_name: '', supplier_name: '', supplier_quote_etb: '', expected_sell_etb: '', landed_costs_etb: '', notes: '' });
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud validation gates coming soon (Beta).' : r.error || 'Admin sign-in required.');
    }
  };

  const handleToggleGate = async (val: Record<string, unknown>, gateKey: string) => {
    if (!isAdmin) return toast('Founder/admin sign-in required.');
    const payload = {
      gate_actual_demand: Boolean(val.gate_actual_demand),
      gate_supplier_quote: Boolean(val.gate_supplier_quote),
      gate_complete_costs: Boolean(val.gate_complete_costs),
      gate_buyer_interest_tested: Boolean(val.gate_buyer_interest_tested),
      gate_delivery_payment_terms: Boolean(val.gate_delivery_payment_terms),
      gate_customer_agreement: Boolean(val.gate_customer_agreement),
      [gateKey]: !val[gateKey],
    };
    const r = await safeFetchJson(`/api/cashflow-first/admin/validations/${encodeURIComponent(String(val.val_uid))}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
    });
    if (r.ok) {
      void load();
    } else if (r.isMissingEndpoint) {
      toast('Cloud validation gates coming soon (Beta).');
    }
  };

  const handleCreateRecovery = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson<{ ok?: boolean; error?: string }>(
      '/api/cashflow-first/admin/recoveries',
      {
        method: 'POST',
        headers,
        body: JSON.stringify(recForm),
      },
    );
    if (r.ok && r.data?.ok) {
      toast('Follow-up recovery item & draft created.');
      setRecForm({ opp_title: '', contact_name: '', reason_type: 'no_response', lost_reason_detail: '' });
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud recovery tracking coming soon (Beta).' : r.error || 'Admin sign-in required.');
    }
  };

  const handleRecoveryStatus = async (recUid: string, status: string) => {
    const r = await safeFetchJson(`/api/cashflow-first/admin/recoveries/${encodeURIComponent(recUid)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status }),
    });
    if (r.ok) {
      void load();
    } else if (r.isMissingEndpoint) {
      toast('Cloud recovery tracking coming soon (Beta).');
    }
  };

  const handleLedgerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson<{ ok?: boolean; error?: string }>(
      '/api/cashflow-first/admin/ledger',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...ledgerForm,
          amount_etb: Number(ledgerForm.amount_etb) || 0,
        }),
      },
    );
    if (r.ok && r.data?.ok) {
      toast('Wealth ledger entry recorded.');
      setLedgerForm({ entry_type: 'expense', amount_etb: '', description: '', payment_reference: '' });
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud ledger sync coming soon (Beta).' : r.error || 'Entry rejected — check required payment proof.');
    }
  };

  const handleSaveTargets = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson('/api/cashflow-first/admin/targets', {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        monthly_revenue_target_etb: Number(targetForm.monthly_revenue_target_etb) || 100000,
        monthly_profit_target_etb: Number(targetForm.monthly_profit_target_etb) || 60000,
        first_milestone_etb: Number(targetForm.first_milestone_etb) || 10000,
      }),
    });
    if (r.ok) {
      toast('Monthly financial targets updated.');
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud target settings coming soon (Beta).' : 'Admin sign-in required.');
    }
  };

  const handleCreateApproval = async (e: FormEvent) => {
    e.preventDefault();
    const r = await safeFetchJson('/api/cashflow-first/admin/approvals', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...approvalForm, amount_etb: Number(approvalForm.amount_etb) || 0 }),
    });
    if (r.ok) {
      toast('Founder control decision logged.');
      setApprovalForm({ category: 'spending', title: '', summary: '', amount_etb: '' });
      void load();
    } else {
      toast(r.isMissingEndpoint ? 'Cloud approval desk coming soon (Beta).' : 'Admin sign-in required.');
    }
  };

  const handleDecideApproval = async (uid: string, decision: 'approved' | 'rejected') => {
    const r = await safeFetchJson(`/api/cashflow-first/admin/approvals/${encodeURIComponent(uid)}/decide`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ decision }),
    });
    if (r.ok) {
      toast(`Decision recorded: ${decision}.`);
      void load();
    } else if (r.isMissingEndpoint) {
      toast('Cloud approval desk coming soon (Beta).');
    }
  };

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F7F4EE]">
      {/* Top Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs text-[#9EA8A1] hover:text-[#F7F4EE] cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isAm ? 'ወደ FINDIT መነሻ ተመለስ' : 'Back to Marketplace'}</span>
        </button>
        <div className="flex items-center gap-5 text-xs text-[#9EA8A1]">
          <button type="button" onClick={onOpenFindit2070} className="hover:text-[#DFC48C] cursor-pointer whitespace-nowrap shrink-0">
            FINDIT 2070 Engine
          </button>
          <button type="button" onClick={load} className="inline-flex items-center gap-1.5 hover:text-[#F7F4EE] cursor-pointer whitespace-nowrap shrink-0">
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Hero Header */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#C5A059] uppercase">
              Supplements FINDIT 2070 · Zero-Capital Priority · Founder Controlled
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F7F4EE] mt-1">
              FINDIT Cashflow First
            </h1>
            <p className="text-sm text-[#9EA8A1] mt-1 max-w-2xl">
              The personal wealth accelerator: shortest realistic paths from your existing architecture, design, and sourcing skills to actual collected payment. Success is measured strictly by real money received.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTab('wealth')}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Wallet className="w-4 h-4" />
            Wealth Tracker
          </button>
        </div>

        {/* Honest Wealth Strip */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-white/10 border border-white/10 rounded-xl overflow-hidden">
            {[
              { label: 'Actual Collected', value: fmtEtb(data.wealth.actual_collected_revenue_etb), tone: 'text-[#C5A059]' },
              { label: 'Expenses', value: fmtEtb(data.wealth.business_expenses_etb), tone: 'text-[#F7F4EE]' },
              { label: 'Net Profit', value: fmtEtb(data.wealth.net_profit_etb), tone: 'text-[#6FB5AC]' },
              { label: 'Available Cash', value: fmtEtb(data.wealth.available_cash_etb), tone: 'text-[#F7F4EE]' },
              { label: 'Outstanding Fees', value: fmtEtb(data.wealth.outstanding_commissions_etb), tone: 'text-[#DFC48C]' },
              { label: 'Projected (Unpaid)', value: fmtEtb(data.wealth.projected_pipeline_etb), tone: 'text-[#8C968F]' },
            ].map((k) => (
              <div key={k.label} className="bg-[#101713] px-4 py-3.5">
                <p className="text-[11px] text-[#8C968F]">{k.label}</p>
                <p className={`mt-1 font-mono text-base sm:text-lg font-medium tabular-nums ${k.tone}`}>{k.value}</p>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#C5A059]/40 bg-[#101713] p-5 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-2.5 py-0.5 text-[11px] font-mono uppercase text-[#DFC48C]">
                <Sparkles className="w-3 h-3" />
                Coming Soon / Beta
              </span>
              <span className="text-xs text-[#6FB5AC] font-mono">
                {betaSnapshotListings} live marketplace listings synced via Supabase
              </span>
            </div>
            <p className="text-xs text-[#C8D4CE] leading-relaxed">
              Cashflow First automated ledger &amp; 7-Day worker automation is in Beta on static cloud hosting. Core marketplace buying, selling, Telebirr escrow, and Motor Exchange remain 100% live.
            </p>
          </div>
        )}
      </section>

      {/* Single-Line Navigation Tabs */}
      <div className="sticky top-0 z-20 bg-[#0B100D]/95 backdrop-blur-md border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['plan', '7-Day Plan'],
              ['skills', 'Skills (9)'],
              ['pipeline', 'Pipeline (8 Stages)'],
              ['no-inventory', 'No-Inventory'],
              ['pre-validate', 'Pre-Validate'],
              ['recovery', 'Recovery'],
              ['wealth', 'Wealth & Control'],
            ] as Array<[CfTab, string]>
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

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {loading && !data && <p className="py-12 text-center text-sm text-[#8C968F]">Loading Cashflow First…</p>}

        {!isAdmin && data && (
          <div className="rounded-lg bg-[#101713] border border-white/10 px-4 py-3 text-xs text-[#9EA8A1] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#C5A059] shrink-0" />
            <span>Founder Control active: sign in as administrator to edit pipeline stages, record verified payments, check off daily tasks, or approve commitments.</span>
          </div>
        )}

        {/* TAB 1: FIRST SEVEN DAYS ACTION PLAN */}
        {tab === 'plan' && data && currentDay && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#C5A059]" />
                  First Seven Days Execution Plan
                </h2>
                <p className="text-xs text-[#9EA8A1] mt-1">
                  Every day has 3 revenue opportunities, 5 acquisition actions, supplier targets, follow-ups, and one measurable result.
                </p>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto">
                {data.sevenDayPlan.map((d) => (
                  <button
                    key={d.day_number}
                    type="button"
                    onClick={() => setSelectedDay(d.day_number)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border whitespace-nowrap ${
                      selectedDay === d.day_number
                        ? 'bg-[#C5A059] text-[#0B100D] border-[#C5A059] font-semibold'
                        : 'border-white/15 text-[#9EA8A1] hover:text-[#F7F4EE]'
                    }`}
                  >
                    Day {d.day_number}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-6">
              <div className="border-b border-white/10 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] uppercase text-[#C5A059]">Day {currentDay.day_number} of 7</p>
                  <h3 className="font-display text-2xl text-[#F7F4EE] mt-0.5">{currentDay.theme}</h3>
                </div>
                <p className="text-xs text-[#6FB5AC] font-mono">Target: {currentDay.measurable_result}</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                <div className="space-y-2.5">
                  <p className="font-mono uppercase text-[11px] text-[#DFC48C]">3 Specific Revenue Opportunities</p>
                  {currentDay.revenue_opportunities.map((item, i) => {
                    const key = `opp_${i}`;
                    const done = currentDay.completed_items.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleDayItem(currentDay, key)}
                        className={`w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer ${
                          done ? 'bg-[#18251E] border-[#6FB5AC]/40 text-[#9EA8A1] line-through' : 'bg-[#0B100D] border-white/10 text-[#EAE6DE]'
                        }`}
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${done ? 'text-[#6FB5AC]' : 'text-[#556058]'}`} />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <p className="font-mono uppercase text-[11px] text-[#6FB5AC]">5 Customer Acquisition Actions</p>
                  {currentDay.acquisition_actions.map((item, i) => {
                    const key = `acq_${i}`;
                    const done = currentDay.completed_items.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleDayItem(currentDay, key)}
                        className={`w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer ${
                          done ? 'bg-[#18251E] border-[#6FB5AC]/40 text-[#9EA8A1] line-through' : 'bg-[#0B100D] border-white/10 text-[#EAE6DE]'
                        }`}
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${done ? 'text-[#6FB5AC]' : 'text-[#556058]'}`} />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <p className="font-mono uppercase text-[11px] text-[#C5A059]">Supplier Contact Targets</p>
                  {currentDay.supplier_targets.map((item, i) => {
                    const key = `sup_${i}`;
                    const done = currentDay.completed_items.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleDayItem(currentDay, key)}
                        className={`w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer ${
                          done ? 'bg-[#18251E] border-[#6FB5AC]/40 text-[#9EA8A1] line-through' : 'bg-[#0B100D] border-white/10 text-[#EAE6DE]'
                        }`}
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${done ? 'text-[#6FB5AC]' : 'text-[#556058]'}`} />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <p className="font-mono uppercase text-[11px] text-[#C9D1CC]">Follow-Up Tasks</p>
                  {currentDay.follow_up_tasks.map((item, i) => {
                    const key = `fup_${i}`;
                    const done = currentDay.completed_items.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleDayItem(currentDay, key)}
                        className={`w-full text-left p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer ${
                          done ? 'bg-[#18251E] border-[#6FB5AC]/40 text-[#9EA8A1] line-through' : 'bg-[#0B100D] border-white/10 text-[#EAE6DE]'
                        }`}
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${done ? 'text-[#6FB5AC]' : 'text-[#556058]'}`} />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PERSONAL SKILL MONETIZATION (9 LINES) */}
        {tab === 'skills' && data && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#C5A059]" />
                Personal Skill Monetization (9 Prioritized Services)
              </h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                Zero inventory required. Pricing ranges are editable market benchmarks — adjust to match each client scope before quoting.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {data.skills.map((s) => {
                const ready = Boolean(s.portfolio_ready);
                return (
                  <div key={String(s.skill_uid)} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] text-[#C5A059]">{String(s.category)} · ~{String(s.turnaround_days)}d turnaround</p>
                        <h3 className="text-base font-semibold text-[#F7F4EE] mt-0.5">{String(s.title)}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleSkillReady(String(s.skill_uid), !ready)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border cursor-pointer shrink-0 ${
                          ready ? 'bg-[#18251E] border-[#6FB5AC]/50 text-[#6FB5AC]' : 'border-white/15 text-[#9EA8A1]'
                        }`}
                      >
                        {ready ? 'Portfolio Ready' : 'Mark Ready'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-[11px] bg-[#0B100D] rounded-lg p-3 border border-white/8">
                      <div>
                        <span className="text-[#7E8881] block">Local ETB</span>
                        <span className="text-[#DFC48C]">{String(s.benchmark_price_etb)}</span>
                      </div>
                      <div>
                        <span className="text-[#7E8881] block">Global USD</span>
                        <span className="text-[#6FB5AC]">{String(s.benchmark_price_usd)}</span>
                      </div>
                    </div>
                    <div className="space-y-1 text-[#C9D1CC]">
                      <p><span className="text-[#8C968F]">Starter:</span> {String(s.starter_package)}</p>
                      <p><span className="text-[#8C968F]">Standard:</span> {String(s.standard_package)}</p>
                      <p><span className="text-[#8C968F]">Premium:</span> {String(s.premium_package)}</p>
                    </div>
                    <div className="pt-2 border-t border-white/8 space-y-1 text-[#9EA8A1]">
                      <p><span className="text-[#C9D1CC]">Local clients:</span> {String(s.local_clients)}</p>
                      <p><span className="text-[#C9D1CC]">Global clients:</span> {String(s.global_clients)}</p>
                      <p><span className="text-[#C9D1CC]">Portfolio proof:</span> {String(s.portfolio_checklist)}</p>
                      <p className="italic text-[#DFC48C]/90 pt-1">&ldquo;{String(s.proposal_template)}&rdquo;</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: 8-STAGE PERSONAL OPPORTUNITY PIPELINE */}
        {tab === 'pipeline' && data && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-[#C5A059]" />
                Personal Opportunity Pipeline (8 Stages)
              </h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                Ranked daily by customer probability, speed to payment, zero-capital advantage, net profit, ease of execution, and demand evidence.
              </p>
            </div>

            {/* Stage Funnel Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {data.stageCounts.map((sc) => (
                <div key={sc.stage} className="rounded-lg bg-[#101713] border border-white/10 p-3 text-center">
                  <p className="font-mono text-lg font-semibold tabular-nums text-[#DFC48C]">{sc.count}</p>
                  <p className="text-[10px] text-[#9EA8A1] leading-tight mt-0.5">{stageLabel(sc.stage)}</p>
                </div>
              ))}
            </div>

            {/* Create Opportunity Form */}
            {isAdmin && (
              <form onSubmit={handleCreateOpp} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3 text-xs">
                <p className="font-semibold text-[#F7F4EE]">Add Opportunity to Daily Cashflow Queue</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input required value={oppForm.title} onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} placeholder="Opportunity title…" className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <select value={oppForm.track} onChange={(e) => setOppForm({ ...oppForm, track: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]">
                    <option value="personal_skill">Personal Skill Service</option>
                    <option value="no_inventory">No-Inventory Referral</option>
                    <option value="pre_validated">Pre-Validated Product</option>
                  </select>
                  <input value={oppForm.customer_name} onChange={(e) => setOppForm({ ...oppForm, customer_name: e.target.value })} placeholder="Customer / Lead" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input value={oppForm.supplier_name} onChange={(e) => setOppForm({ ...oppForm, supplier_name: e.target.value })} placeholder="Supplier (if applicable)" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input type="number" min="0" value={oppForm.capital_required_etb} onChange={(e) => setOppForm({ ...oppForm, capital_required_etb: e.target.value })} placeholder="Capital Needed ETB" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input type="number" min="0" value={oppForm.projected_profit_etb} onChange={(e) => setOppForm({ ...oppForm, projected_profit_etb: e.target.value })} placeholder="Projected Profit ETB" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input type="number" min="1" value={oppForm.time_to_payment_days} onChange={(e) => setOppForm({ ...oppForm, time_to_payment_days: e.target.value })} placeholder="Days to Payment" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input value={oppForm.next_action} onChange={(e) => setOppForm({ ...oppForm, next_action: e.target.value })} placeholder="Exact next step…" className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <button type="submit" className="px-4 py-2 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer">
                    Add &amp; Rank
                  </button>
                </div>
              </form>
            )}

            {/* Pipeline List */}
            <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713] text-xs">
              {data.opportunities.length === 0 ? (
                <p className="p-6 text-[#8C968F]">No personal opportunities logged yet. Add a real prospect or service offer above — zero fabricated deals.</p>
              ) : (
                data.opportunities.map((o) => {
                  const id = String(o.opp_uid);
                  const st = String(o.stage);
                  const pf = payProof[id] || { ref: '', amt: '' };
                  return (
                    <div key={id} className="p-5 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#F7F4EE]">{String(o.title)}</p>
                          <p className="text-[#9EA8A1]">
                            {String(o.track).replace(/_/g, ' ')} · Priority <span className="font-mono text-[#6FB5AC]">{Number(o.priority_score)}/100</span> · Capital {fmtEtb(o.capital_required_etb)} · Projected {fmtEtb(o.projected_profit_etb)} · Collected <span className="font-mono text-[#C5A059]">{fmtEtb(o.actual_collected_etb)}</span>
                          </p>
                          <p className="text-[#8C968F] mt-0.5">Next: {String(o.next_action)}</p>
                        </div>
                        <span className="font-mono text-[#DFC48C] shrink-0">{stageLabel(st)}</span>
                      </div>

                      {isAdmin && st !== 'PAYMENT_RECEIVED' && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                          <select
                            value={st}
                            onChange={(e) => {
                              if (e.target.value !== 'PAYMENT_RECEIVED') void handleAdvanceStage(id, e.target.value);
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#0B100D] border border-white/15 text-[#F7F4EE]"
                          >
                            {data.stages.filter((s) => s !== 'PAYMENT_RECEIVED').map((s) => (
                              <option key={s} value={s}>{stageLabel(s)}</option>
                            ))}
                          </select>
                          <input
                            placeholder="Verified payment ref"
                            value={pf.ref}
                            onChange={(e) => setPayProof({ ...payProof, [id]: { ...pf, ref: e.target.value } })}
                            className="px-2.5 py-1.5 rounded bg-[#0B100D] border border-white/10 w-36"
                          />
                          <input
                            type="number"
                            placeholder="Received ETB"
                            value={pf.amt}
                            onChange={(e) => setPayProof({ ...payProof, [id]: { ...pf, amt: e.target.value } })}
                            className="px-2.5 py-1.5 rounded bg-[#0B100D] border border-white/10 w-28"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdvanceStage(id, 'PAYMENT_RECEIVED')}
                            className="px-3 py-1.5 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer"
                          >
                            Mark Payment Received
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 4: NO-INVENTORY COMMERCE */}
        {tab === 'no-inventory' && data && (
          <div className="space-y-8">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE]">No-Inventory Commerce &amp; Quotations</h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                Connect real buyers to suppliers who already own stock. Earn approved referral fees without buying inventory upfront. Never advertise unavailable products as in stock.
              </p>
            </div>

            {isAdmin && (
              <form onSubmit={handleCreateQuote} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3 text-xs">
                <p className="font-semibold text-[#F7F4EE]">Create Draft No-Inventory Quotation Request</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <input required value={quoteForm.item_or_service} onChange={(e) => setQuoteForm({ ...quoteForm, item_or_service: e.target.value })} placeholder="Product / spare part / quantity…" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input required value={quoteForm.buyer_name} onChange={(e) => setQuoteForm({ ...quoteForm, buyer_name: e.target.value })} placeholder="Buyer name / shop" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input required value={quoteForm.supplier_name} onChange={(e) => setQuoteForm({ ...quoteForm, supplier_name: e.target.value })} placeholder="Verified supplier" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input type="number" min="0" value={quoteForm.supplier_cost_etb} onChange={(e) => setQuoteForm({ ...quoteForm, supplier_cost_etb: e.target.value })} placeholder="Supplier cost ETB (0 if unknown)" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input type="number" min="0" value={quoteForm.buyer_quote_etb} onChange={(e) => setQuoteForm({ ...quoteForm, buyer_quote_etb: e.target.value })} placeholder="Buyer quote ETB" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <input type="number" step="0.5" min="0.5" max="35" value={quoteForm.referral_commission_pct} onChange={(e) => setQuoteForm({ ...quoteForm, referral_commission_pct: e.target.value })} placeholder="Referral fee %" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                </div>
                <button type="submit" className="px-4 py-2 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer">Save Draft Quotation</button>
              </form>
            )}

            <div className="space-y-3">
              <h3 className="text-base font-semibold text-[#F7F4EE]">Reachable Verified Suppliers (from FINDIT 2070)</h3>
              <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#101713]">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-white/10 text-[#8C968F]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Supplier</th>
                      <th className="py-3 px-4 font-medium">Sector</th>
                      <th className="py-3 px-4 font-medium">Contact &amp; Terms</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {data.suppliers.map((s) => (
                      <tr key={String(s.supplier_uid)}>
                        <td className="py-3 px-4">
                          <a href={String(s.source_url)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#F7F4EE] hover:text-[#DFC48C] inline-flex items-center gap-1">
                            {String(s.business_name)} <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                        <td className="py-3 px-4 text-[#C9D1CC]">{String(s.sector)}</td>
                        <td className="py-3 px-4 text-[#9EA8A1]">{String(s.public_contact)} · {String(s.listed_price_note)}</td>
                        <td className="py-3 px-4 font-mono text-[#6FB5AC]">{String(s.verification_status).replace(/_/g, ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {data.quotations.length > 0 && (
              <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713] text-xs">
                {data.quotations.map((q) => (
                  <div key={String(q.quote_uid)} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#F7F4EE]">{String(q.item_or_service)}</p>
                      <p className="text-[#9EA8A1]">{String(q.buyer_name)} ↔ {String(q.supplier_name)} · {String(q.terms_note)}</p>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <p className="text-[#DFC48C]">Quote: {fmtEtb(q.buyer_quote_etb)}</p>
                      <p className="text-[#6FB5AC]">Est. fee: {fmtEtb(q.estimated_commission_etb)} ({String(q.referral_commission_pct)}%)</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PRE-VALIDATED COMMERCE (6-GATE CHECKER) */}
        {tab === 'pre-validate' && data && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-[#C5A059]" />
                Pre-Validated Commerce (6-Gate Inventory Safety Lock)
              </h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                Inventory purchases stay strictly blocked until all 6 verification gates pass AND net unit profit is positive.
              </p>
            </div>

            {isAdmin && (
              <form onSubmit={handleCreateValidation} className="rounded-xl bg-[#101713] border border-white/10 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <input required value={valForm.product_name} onChange={(e) => setValForm({ ...valForm, product_name: e.target.value })} placeholder="Product name…" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                <input value={valForm.supplier_name} onChange={(e) => setValForm({ ...valForm, supplier_name: e.target.value })} placeholder="Supplier" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                <input type="number" min="0" value={valForm.supplier_quote_etb} onChange={(e) => setValForm({ ...valForm, supplier_quote_etb: e.target.value })} placeholder="Buy quote ETB" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                <input type="number" min="0" value={valForm.expected_sell_etb} onChange={(e) => setValForm({ ...valForm, expected_sell_etb: e.target.value })} placeholder="Sell price ETB" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                <button type="submit" className="px-4 py-2 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer">Start 6-Gate Check</button>
              </form>
            )}

            <div className="space-y-4">
              {data.validations.length === 0 ? (
                <div className="rounded-xl bg-[#101713] border border-white/10 p-6 text-xs text-[#8C968F]">
                  No inventory purchase tests active. Stay in zero-inventory mode until a product clears all 6 gates.
                </div>
              ) : (
                data.validations.map((v) => {
                  const gates: Array<[string, string]> = [
                    ['gate_actual_demand', '1. Actual Demand Proven'],
                    ['gate_supplier_quote', '2. Written Supplier Quote'],
                    ['gate_complete_costs', '3. Complete Costs Calculated'],
                    ['gate_buyer_interest_tested', '4. Buyer Interest Tested'],
                    ['gate_delivery_payment_terms', '5. Delivery & Payment Terms'],
                    ['gate_customer_agreement', '6. Transparent Customer Agreement'],
                  ];
                  return (
                    <div key={String(v.val_uid)} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#F7F4EE]">{String(v.product_name)}</p>
                          <p className="text-[#9EA8A1]">Unit profit est: <span className="font-mono">{fmtEtb(v.estimated_unit_profit_etb)}</span> · {Number(v.gates_passed)}/6 gates passed</p>
                        </div>
                        <span className={`font-mono ${v.ready_for_inventory_consideration ? 'text-[#6FB5AC]' : 'text-amber-300'}`}>
                          {v.ready_for_inventory_consideration ? 'Cleared for Founder Review' : 'Blocked — Do Not Buy Stock'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {gates.map(([k, label]) => {
                          const on = Boolean(v[k]);
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => handleToggleGate(v, k)}
                              className={`text-left px-3 py-2 rounded-lg border flex items-center gap-2 cursor-pointer ${
                                on ? 'bg-[#18251E] border-[#6FB5AC]/40 text-[#6FB5AC]' : 'bg-[#0B100D] border-white/10 text-[#9EA8A1]'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 6: LOST OPPORTUNITY RECOVERY */}
        {tab === 'recovery' && data && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-[#C5A059]" />
                Lost Opportunity Recovery
              </h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                Track non-responding prospects, unanswered quotes, and abandoned inquiries with respectful follow-up drafts and process improvements.
              </p>
            </div>

            {isAdmin && (
              <form onSubmit={handleCreateRecovery} className="rounded-xl bg-[#101713] border border-white/10 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input required value={recForm.opp_title} onChange={(e) => setRecForm({ ...recForm, opp_title: e.target.value })} placeholder="Quote / inquiry title" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                <input required value={recForm.contact_name} onChange={(e) => setRecForm({ ...recForm, contact_name: e.target.value })} placeholder="Customer name" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                <select value={recForm.reason_type} onChange={(e) => setRecForm({ ...recForm, reason_type: e.target.value })} className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]">
                  <option value="no_response">No Response</option>
                  <option value="unanswered_quote">Unanswered Quotation</option>
                  <option value="abandoned_inquiry">Abandoned Inquiry</option>
                  <option value="price_objection">Price Objection</option>
                </select>
                <button type="submit" className="px-4 py-2 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer">Prepare Follow-Up</button>
              </form>
            )}

            <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713] text-xs">
              {data.recoveries.length === 0 ? (
                <p className="p-6 text-[#8C968F]">No lost or unanswered opportunities tracked yet.</p>
              ) : (
                data.recoveries.map((r) => (
                  <div key={String(r.rec_uid)} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[#F7F4EE]">{String(r.opp_title)} — {String(r.contact_name)}</p>
                      <span className="font-mono text-[#DFC48C]">{String(r.status).replace(/_/g, ' ')}</span>
                    </div>
                    <p className="text-[#C9D1CC] italic">&ldquo;{String(r.follow_up_draft)}&rdquo;</p>
                    <p className="text-[#6FB5AC]">Improvement: {String(r.improvement_tip)}</p>
                    {isAdmin && (
                      <div className="flex flex-wrap gap-2 pt-2">
                        {(['followup_sent', 'recovered', 'closed_lost'] as const).map((st) => (
                          <button key={st} type="button" onClick={() => handleRecoveryStatus(String(r.rec_uid), st)} className="px-2.5 py-1 border border-white/15 rounded text-[11px] cursor-pointer hover:text-[#DFC48C]">
                            Mark {st.replace(/_/g, ' ')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 7: PERSONAL WEALTH TRACKER & FOUNDER CONTROL */}
        {tab === 'wealth' && data && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4 text-xs">
                <h2 className="font-display text-2xl font-semibold text-[#F7F4EE]">Monthly Financial Targets</h2>
                <div className="space-y-2 font-mono tabular-nums">
                  <p className="flex justify-between"><span>First Milestone Goal</span><span className="text-[#C5A059]">{fmtEtb(data.wealth.first_milestone_etb)}</span></p>
                  <p className="flex justify-between"><span>Monthly Revenue Target</span><span className="text-[#F7F4EE]">{fmtEtb(data.wealth.monthly_revenue_target_etb)}</span></p>
                  <p className="flex justify-between"><span>Monthly Net Profit Target</span><span className="text-[#6FB5AC]">{fmtEtb(data.wealth.monthly_profit_target_etb)}</span></p>
                  <p className="flex justify-between border-t border-white/10 pt-2"><span>Reinvestment Reserve</span><span>{fmtEtb(data.wealth.reinvestment_etb)}</span></p>
                </div>
                {isAdmin && (
                  <form onSubmit={handleSaveTargets} className="grid grid-cols-3 gap-2 pt-2">
                    <input type="number" value={targetForm.first_milestone_etb} onChange={(e) => setTargetForm({ ...targetForm, first_milestone_etb: e.target.value })} placeholder="Milestone" className="px-2 py-1.5 rounded bg-[#0B100D] border border-white/10 font-mono" />
                    <input type="number" value={targetForm.monthly_revenue_target_etb} onChange={(e) => setTargetForm({ ...targetForm, monthly_revenue_target_etb: e.target.value })} placeholder="Rev Target" className="px-2 py-1.5 rounded bg-[#0B100D] border border-white/10 font-mono" />
                    <input type="number" value={targetForm.monthly_profit_target_etb} onChange={(e) => setTargetForm({ ...targetForm, monthly_profit_target_etb: e.target.value })} placeholder="Profit Target" className="px-2 py-1.5 rounded bg-[#0B100D] border border-white/10 font-mono" />
                    <button type="submit" className="col-span-3 py-2 border border-[#C5A059]/40 text-[#DFC48C] rounded-lg cursor-pointer">Update Targets</button>
                  </form>
                )}
              </div>

              {isAdmin && (
                <form onSubmit={handleLedgerSubmit} className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-3 text-xs">
                  <h3 className="text-base font-semibold text-[#F7F4EE]">Record Verified Financial Entry</h3>
                  <select value={ledgerForm.entry_type} onChange={(e) => setLedgerForm({ ...ledgerForm, entry_type: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]">
                    <option value="actual_revenue">Actual Collected Revenue (requires payment ref)</option>
                    <option value="expense">Business Expense</option>
                    <option value="reinvestment">Reinvestment</option>
                    <option value="outstanding_commission">Outstanding Commission</option>
                    <option value="projected_pipeline">Projected Pipeline (NOT received)</option>
                  </select>
                  <input required value={ledgerForm.description} onChange={(e) => setLedgerForm({ ...ledgerForm, description: e.target.value })} placeholder="Description" className="w-full px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="number" min="1" value={ledgerForm.amount_etb} onChange={(e) => setLedgerForm({ ...ledgerForm, amount_etb: e.target.value })} placeholder="Amount ETB" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE] font-mono" />
                    <input value={ledgerForm.payment_reference} onChange={(e) => setLedgerForm({ ...ledgerForm, payment_reference: e.target.value })} placeholder="Receipt / Ref #" className="px-3 py-2 rounded-lg bg-[#0B100D] border border-white/10 text-[#F7F4EE] font-mono" />
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-[#C5A059] text-[#0B100D] font-semibold rounded-lg cursor-pointer">Post Entry</button>
                </form>
              )}
            </div>

            {/* Founder Control Governance Matrix */}
            <div className="rounded-xl bg-[#101713] border border-[#C5A059]/35 p-6 space-y-4">
              <h3 className="text-lg font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C5A059]" />
                Founder Control Authority (Final Approval Required)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                {data.founderControlCategories.map((c) => (
                  <div key={c.key} className="rounded-lg bg-[#0B100D] border border-white/10 p-3 text-center">
                    <p className="font-medium text-[#F7F4EE]">{c.label}</p>
                    <p className="font-mono text-[10px] text-[#6FB5AC] mt-1">Founder Only</p>
                  </div>
                ))}
              </div>
              {isAdmin && (
                <form onSubmit={handleCreateApproval} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pt-2">
                  <select value={approvalForm.category} onChange={(e) => setApprovalForm({ ...approvalForm, category: e.target.value })} className="px-3 py-2 rounded bg-[#0B100D] border border-white/10 text-[#F7F4EE]">
                    {data.founderControlCategories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                  <input required value={approvalForm.title} onChange={(e) => setApprovalForm({ ...approvalForm, title: e.target.value })} placeholder="Decision requiring approval…" className="sm:col-span-2 px-3 py-2 rounded bg-[#0B100D] border border-white/10 text-[#F7F4EE]" />
                  <button type="submit" className="px-4 py-2 border border-[#C5A059]/40 text-[#DFC48C] rounded-lg cursor-pointer">Log Gate</button>
                </form>
              )}
              {data.approvals.length > 0 && (
                <div className="divide-y divide-white/8 border-t border-white/10 text-xs">
                  {data.approvals.map((a) => (
                    <div key={String(a.approval_uid)} className="py-3 flex flex-wrap items-center justify-between gap-2">
                      <span><span className="font-mono text-[#C5A059]">{String(a.category)}</span> · {String(a.title)}</span>
                      {a.status === 'pending' && isAdmin ? (
                        <div className="flex gap-2">
                          <button type="button" onClick={() => handleDecideApproval(String(a.approval_uid), 'approved')} className="px-2.5 py-1 bg-[#18251E] text-[#6FB5AC] rounded cursor-pointer">Approve</button>
                          <button type="button" onClick={() => handleDecideApproval(String(a.approval_uid), 'rejected')} className="px-2.5 py-1 border border-white/15 rounded cursor-pointer">Reject</button>
                        </div>
                      ) : (
                        <span className="font-mono text-[#DFC48C]">{String(a.status)}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
