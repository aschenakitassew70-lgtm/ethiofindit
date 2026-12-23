import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bot,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileCheck2,
  FlaskConical,
  Hammer,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { safeFetchJson } from '../lib/safeFetch';
import type { LanguageCode } from '../types/marketplace';
import { VentureFoundryIcon } from './VentureFoundryIcon';

interface VfVenture {
  venture_uid: string;
  code: string;
  name: string;
  sector: string;
  defined_customer: string;
  commercial_offer: string;
  revenue_model: string;
  operating_workflow: string;
  required_permissions: string;
  resource_limit: string;
  success_criteria: string;
  upfront_budget_usd: number;
  commission_rate_pct: number;
  evidence_summary: string;
  status: 'proposed' | 'approved' | 'active' | 'paused' | 'retired';
  approved_by: string;
  approved_at: string;
  launched_at: string;
  confirmed_revenue_usd: number;
  confirmed_cost_usd: number;
  verified_customers_helped: number;
  created_at: string;
  updated_at: string;
}

interface VfConsent {
  consent_uid: string;
  venture_uid: string;
  seller_name: string;
  agreed_commission_pct: number;
  agreed_terms_summary: string;
  consent_status: 'pending_consent' | 'consented' | 'revoked';
  recorded_by: string;
  consented_at: string;
}

interface VfExperiment {
  experiment_uid: string;
  venture_uid: string;
  title: string;
  hypothesis: string;
  test_action: string;
  success_metric: string;
  status: 'planned' | 'running' | 'validated' | 'inconclusive' | 'stopped';
  measured_result: string;
  customer_value_score: number;
}

interface VfInquiry {
  inquiry_uid: string;
  venture_uid: string;
  source_channel: string;
  source_ref: string;
  need_summary: string;
  quantity_or_scope: string;
  status: 'open' | 'matched' | 'converted' | 'closed';
  matched_seller_consent_uid: string;
  notes: string;
  created_at: string;
}

interface VfWorker {
  worker_uid: string;
  venture_uid: string;
  role_name: string;
  specialty: string;
  permissions_guardrail: string;
  resource_limit: string;
  tasks_completed: number;
  status: string;
  last_output: string;
  last_run_at: string;
}

interface VfLedgerEntry {
  entry_uid: string;
  venture_uid: string;
  seller_consent_uid: string;
  entry_kind: 'confirmed_revenue' | 'pending_payment' | 'operating_cost' | 'commission_payout';
  amount_usd: number;
  description: string;
  payment_proof_ref: string;
  verified_by: string;
  recorded_at: string;
}

interface VfOverviewResponse {
  ok: boolean;
  platformName: string;
  subtitle: string;
  foundryPaused: boolean;
  globalStopActive: boolean;
  zeroUpfrontMode: boolean;
  metrics: {
    confirmed_revenue_usd: number;
    confirmed_costs_usd: number;
    sustainable_net_profit_usd: number;
    pending_payments_usd: number;
    venture_proposals: number;
    approved_ventures: number;
    active_launched_ventures: number;
    consented_sellers: number;
    active_experiments: number;
    open_inquiries: number;
    first_payment_progress_pct: number;
  };
  firstPaymentMilestones: Array<{ step: number; title: string; done: boolean }>;
  liveMarketplaceTelemetry: {
    motor_catalog_listings: number;
    motor_exchange_listings: number;
    motor_exchange_inquiries: number;
    verified_sellers: number;
    open_wholesale_rfqs: number;
    open_buyer_alerts: number;
    sample_motor_products: Array<{ id: number; title: string; city: string; price_etb: number; seller_name: string; stock: number }>;
  };
  ventures: VfVenture[];
  consents: VfConsent[];
  experiments: VfExperiment[];
  inquiries: VfInquiry[];
  workforce: VfWorker[];
  ledger: VfLedgerEntry[];
  activity: Array<{ log_uid: string; actor_name: string; action_type: string; summary: string; created_at: string }>;
}

interface FinditVentureFoundryPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken: string | null;
  onBackToParent: () => void;
  onOpenAuth: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

type FoundryTab = 'ventures' | 'studio' | 'experiments_inquiries' | 'finance_mission' | 'workforce';

function usd(v: number): string {
  return `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function FinditVentureFoundryPortal({
  language,
  isAdmin,
  authToken,
  onBackToParent,
  onOpenAuth,
  onNotify,
}: FinditVentureFoundryPortalProps) {
  const isAm = language === 'am';
  const [data, setData] = useState<VfOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<FoundryTab>('ventures');

  // Studio form for new specialized business child
  const [studioForm, setStudioForm] = useState({
    name: '',
    sector: 'Motorcycles & Spare Parts (Ethiopia)',
    defined_customer: '',
    commercial_offer: '',
    revenue_model: '5% sourcing commission only after verified seller consent & settled payment',
    operating_workflow: '',
    required_permissions: 'Mandatory owner approval before launch/outreach; explicit seller consent required before commission tracking.',
    resource_limit: '$0.00 upfront · Uses existing FINDIT marketplace listings & inquiries',
    success_criteria: 'Positive verified net profit USD and documented customer fulfillment value.',
    commission_rate_pct: '5',
  });

  // Seller Consent form
  const [consentForm, setConsentForm] = useState({
    venture_uid: 'vf_moto_sourcing',
    seller_name: '',
    agreed_commission_pct: '5',
    agreed_terms_summary: 'Seller explicitly consents to 5% commission strictly upon completed buyer payment.',
    consent_status: 'consented' as 'pending_consent' | 'consented',
  });

  // Experiment form
  const [expForm, setExpForm] = useState({
    venture_uid: 'vf_moto_sourcing',
    title: '',
    hypothesis: '',
    test_action: '',
    success_metric: '',
  });

  // Inquiry intake form
  const [inqForm, setInqForm] = useState({
    venture_uid: 'vf_moto_sourcing',
    need_summary: '',
    quantity_or_scope: '',
    notes: '',
  });

  // Ledger form
  const [ledgerForm, setLedgerForm] = useState({
    venture_uid: 'vf_moto_sourcing',
    entry_kind: 'pending_payment' as 'confirmed_revenue' | 'pending_payment' | 'operating_cost' | 'commission_payout',
    seller_consent_uid: '',
    is_commission: false,
    amount_usd: '',
    description: '',
    payment_proof_ref: '',
  });

  const fetchOverview = useCallback(async () => {
    const res = await safeFetchJson<VfOverviewResponse>('/api/venture-foundry/overview', { cache: 'no-store' });
    if (res.ok && res.data && res.data.ok) {
      setData(res.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const adminReq = async (url: string, body: unknown, method: 'POST' | 'PATCH' = 'POST') => {
    if (!authToken) {
      onOpenAuth();
      throw new Error('Owner sign-in required.');
    }
    const res = await safeFetchJson<{ ok?: boolean; error?: string; synced?: number }>(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(body ?? {}),
    });
    if (!res.ok || res.data?.ok === false) {
      throw new Error(res.data?.error || res.error || `Request failed (${res.status})`);
    }
    return res.data || {};
  };

  const handleLifecycle = async (ventureUid: string, action: 'approve' | 'launch' | 'pause' | 'resume' | 'retire') => {
    setBusy(`life_${ventureUid}_${action}`);
    try {
      await adminReq(`/api/venture-foundry/admin/ventures/${ventureUid}/lifecycle`, { action });
      onNotify(`Venture action "${action}" completed.`, 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lifecycle action failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleCreateVenture = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('studio');
    try {
      await adminReq('/api/venture-foundry/admin/ventures', {
        ...studioForm,
        upfront_budget_usd: 0,
        commission_rate_pct: Number(studioForm.commission_rate_pct || 5),
      });
      onNotify('Specialized business child proposed for Owner Approval.', 'success');
      setStudioForm({ ...studioForm, name: '', defined_customer: '', commercial_offer: '', operating_workflow: '' });
      await fetchOverview();
      setTab('ventures');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not propose venture', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleRecordConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('consent');
    try {
      await adminReq('/api/venture-foundry/admin/consents', {
        ...consentForm,
        agreed_commission_pct: Number(consentForm.agreed_commission_pct || 5),
      });
      onNotify('Seller consent & agreed commercial terms recorded.', 'success');
      setConsentForm({ ...consentForm, seller_name: '' });
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save seller consent', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateConsentStatus = async (consentUid: string, nextStatus: 'consented' | 'revoked') => {
    setBusy(`con_${consentUid}`);
    try {
      await adminReq(`/api/venture-foundry/admin/consents/${consentUid}`, { consent_status: nextStatus }, 'PATCH');
      onNotify(`Seller consent updated -> ${nextStatus}.`, 'info');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Consent update failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleCreateExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('exp');
    try {
      await adminReq('/api/venture-foundry/admin/experiments', expForm);
      onNotify('Commercial experiment logged.', 'success');
      setExpForm({ ...expForm, title: '', hypothesis: '', test_action: '', success_metric: '' });
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create experiment', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateExperiment = async (expUid: string, status: 'running' | 'validated' | 'stopped') => {
    setBusy(`exp_${expUid}`);
    try {
      await adminReq(`/api/venture-foundry/admin/experiments/${expUid}`, { status }, 'PATCH');
      onNotify(`Experiment marked ${status}.`, 'info');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Experiment update failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleLogInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('inq');
    try {
      await adminReq('/api/venture-foundry/admin/inquiries', inqForm);
      onNotify('Customer inquiry recorded.', 'success');
      setInqForm({ ...inqForm, need_summary: '', quantity_or_scope: '', notes: '' });
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log inquiry', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleUpdateInquiryStatus = async (inqUid: string, status: 'matched' | 'converted') => {
    setBusy(`inq_${inqUid}`);
    try {
      const consented = (data?.consents || []).find((c) => c.consent_status === 'consented');
      await adminReq(
        `/api/venture-foundry/admin/inquiries/${inqUid}`,
        { status, matched_seller_consent_uid: consented?.consent_uid || '' },
        'PATCH',
      );
      onNotify(`Inquiry updated -> ${status}.`, 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Inquiry update failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleRunWorker = async (workerUid: string) => {
    setBusy(`wk_${workerUid}`);
    try {
      await adminReq(`/api/venture-foundry/admin/workforce/${workerUid}/run`, {});
      onNotify('Venture AI operator executed task cleanly.', 'success');
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Worker run failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleRecordLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('ledger');
    try {
      await adminReq('/api/venture-foundry/admin/ledger', {
        ...ledgerForm,
        amount_usd: Number(ledgerForm.amount_usd || 0),
      });
      onNotify('Financial entry verified & saved.', 'success');
      setLedgerForm({ ...ledgerForm, amount_usd: '', description: '', payment_proof_ref: '' });
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ledger entry rejected', 'error');
    } finally {
      setBusy(null);
    }
  };

  const proposals = useMemo(() => (data?.ventures || []).filter((v) => v.status === 'proposed'), [data?.ventures]);
  const approvedOrLaunched = useMemo(() => (data?.ventures || []).filter((v) => v.status !== 'proposed'), [data?.ventures]);

  if (loading && !data) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-12 flex items-center justify-center gap-3 text-sm">
        <RefreshCw className="w-4 h-4 animate-spin text-[#C5A059]" />
        <span>Loading FINDIT VENTURE FOUNDRY...</span>
      </div>
    );
  }

  const m = data?.metrics;

  return (
    <div className="min-h-screen bg-[#F7F4EE] dark:bg-[#0B100D] text-[#141916] dark:text-[#F2EEE6]">
      {/* TOP FOUNDRY COMMAND HEADER */}
      <div className="bg-[#0F291E] text-[#FAF8F3] border-b border-[#C5A059]/30">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 max-w-3xl">
              <VentureFoundryIcon className="w-11 h-11 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#DFC48C]">
                  <button
                    type="button"
                    onClick={onBackToParent}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#C5A059]/40 hover:bg-white/10 text-[#FAF8F3] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{isAm ? 'ወደ FINDIT ETHIO' : 'Parent Marketplace'}</span>
                  </button>
                  <span className="px-2 py-0.5 rounded bg-[#174E3F] border border-[#286B54] text-white font-semibold">
                    CHILD NO. 5
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-[#DFC48C]">$0 UPFRONT MODE</span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-emerald-200">
                    {data?.foundryPaused ? 'PAUSED' : 'OPERATIONAL'}
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF8F3]">
                  FINDIT VENTURE FOUNDRY
                </h1>
                <p className="text-xs sm:text-sm text-[#C8D4CE]">
                  Transforming verified market demand into small, operational businesses — measured by verified customer value, confirmed revenue, and sustainable profit.
                </p>
                {!loading && !data && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 px-3 py-1 text-[11px] font-mono text-[#DFC48C]">
                    <Sparkles className="w-3 h-3" />
                    <span>Coming Soon / Beta — Autonomous Venture Worker awaits server runtime</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#C5A059] text-[#0B100D] text-xs font-semibold cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Owner Sign-In</span>
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={async () => {
                      setBusy('sync');
                      try {
                        const r = await adminReq('/api/venture-foundry/admin/sync-inquiries', {});
                        onNotify(`Synced ${Number(r.synced || 0)} verified marketplace inquiries.`, 'success');
                        await fetchOverview();
                      } catch (e) {
                        onNotify(e instanceof Error ? e.message : 'Sync failed', 'error');
                      } finally {
                        setBusy(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#C5A059] text-[#0B100D] text-xs font-semibold hover:bg-[#D4B06A] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Sync Real Inquiries</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null || data?.globalStopActive}
                    onClick={async () => {
                      setBusy('pause');
                      try {
                        await adminReq('/api/venture-foundry/admin/toggle-pause', { paused: !data?.foundryPaused });
                        await fetchOverview();
                      } catch (e) {
                        onNotify(e instanceof Error ? e.message : 'Toggle pause failed', 'error');
                      } finally {
                        setBusy(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {data?.foundryPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{data?.foundryPaused ? 'Resume Foundry' : 'Pause Foundry'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* SUSTAINABLE PROFIT & LIVE MARKETPLACE BAR */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {[
              { label: 'Confirmed Revenue', val: usd(m?.confirmed_revenue_usd ?? 0), sub: 'Payment proof verified' },
              { label: 'Confirmed Costs', val: usd(m?.confirmed_costs_usd ?? 0), sub: 'Operating & payouts' },
              { label: 'Sustainable Net Profit', val: usd(m?.sustainable_net_profit_usd ?? 0), sub: 'Revenue minus costs' },
              { label: 'Pending Payments', val: usd(m?.pending_payments_usd ?? 0), sub: 'Not counted as earned' },
              { label: 'Proposals / Active', val: `${m?.venture_proposals ?? 0} / ${m?.active_launched_ventures ?? 0}`, sub: `${m?.consented_sellers ?? 0} consented seller(s)` },
              { label: '1st Payment Mission', val: `${m?.first_payment_progress_pct ?? 0}%`, sub: `${m?.open_inquiries ?? 0} open inquiries` },
            ].map((k) => (
              <div key={k.label} className="rounded-lg bg-[#143527] border border-[#C5A059]/25 p-3">
                <div className="text-[10px] font-mono text-[#DFC48C] uppercase">{k.label}</div>
                <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{k.val}</div>
                <div className="text-[10px] text-[#B7C7BF]">{k.sub}</div>
              </div>
            ))}
          </div>

          {/* 5 TABS COVERING ALL 8 REQUIRED OWNER DASHBOARD PANELS */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
            {(
              [
                { id: 'ventures', label: `Venture Proposals (${proposals.length}) & Approved Ventures (${approvedOrLaunched.length})`, icon: Briefcase },
                { id: 'studio', label: 'Venture Creation Studio', icon: Hammer },
                { id: 'experiments_inquiries', label: `Experiments (${data?.experiments.length ?? 0}) & Inquiries (${data?.inquiries.length ?? 0})`, icon: FlaskConical },
                { id: 'finance_mission', label: 'Revenue, Costs & First Payment Mission', icon: Wallet },
                { id: 'workforce', label: `Venture AI Workforce (${data?.workforce.length ?? 0})`, icon: Bot },
              ] as Array<{ id: FoundryTab; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === t.id
                      ? 'bg-[#C5A059] text-[#0B100D]'
                      : 'bg-white/[0.06] text-[#D7E0DB] hover:bg-white/[0.12] border border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {tab === 'ventures' && (
          <div className="space-y-6">
            {/* 1. VENTURE PROPOSALS */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#C5A059]" />
                  <span>Venture Proposals — Owner Authorization Required ({proposals.length})</span>
                </h2>
                <span className="text-xs text-[#5A635D]">Live Motor Listings: {data?.liveMarketplaceTelemetry.motor_catalog_listings ?? 0} · Motor Exchange: {data?.liveMarketplaceTelemetry.motor_exchange_listings ?? 0}</span>
              </div>

              {proposals.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 text-xs text-[#5A635D]">
                  No pending venture proposals. Use the Venture Creation Studio to design a new specialized business child.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {proposals.map((v) => (
                    <article key={v.venture_uid} className="rounded-xl bg-white dark:bg-[#131B17] border border-[#C5A059]/45 p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#DFC48C] font-bold">{v.code}</span>
                            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 font-bold">PROPOSED (AWAITING OWNER APPROVAL)</span>
                            <span>Upfront: {usd(v.upfront_budget_usd)}</span>
                          </div>
                          <h3 className="text-base font-bold mt-1">{v.name}</h3>
                          <p className="text-xs text-[#5A635D] dark:text-[#9AA69F]">{v.evidence_summary}</p>
                        </div>
                        {isAdmin && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => handleLifecycle(v.venture_uid, 'approve')}
                              className="inline-flex items-center gap-1 h-9 px-3.5 rounded-lg bg-[#174E3F] hover:bg-[#1E6350] text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve Venture</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => handleLifecycle(v.venture_uid, 'retire')}
                              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-red-500/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Retire</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* 7 Mandatory Business Child Specs */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3"><span className="font-semibold">Defined Customer:</span> {v.defined_customer}</div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3"><span className="font-semibold">Commercial Offer:</span> {v.commercial_offer}</div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3"><span className="font-semibold">Revenue Model:</span> {v.revenue_model}</div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3"><span className="font-semibold">Operating Workflow:</span> {v.operating_workflow}</div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3"><span className="font-semibold">Permissions &amp; Limits:</span> {v.required_permissions} ({v.resource_limit})</div>
                        <div className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3"><span className="font-semibold">Success Criteria:</span> {v.success_criteria}</div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* 2. APPROVED / ACTIVE / PAUSED VENTURES */}
            <section className="space-y-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <BadgeCheck className="w-4 h-4 text-[#174E3F]" />
                <span>Approved &amp; Operational Ventures ({approvedOrLaunched.length})</span>
              </h2>
              {approvedOrLaunched.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 text-xs text-[#5A635D]">
                  Approve a proposal above to move it into Approved Ventures ready for independent launch.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {approvedOrLaunched.map((v) => (
                    <article key={v.venture_uid} className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#DFC48C]">{v.code}</span>
                            <span className={`px-2 py-0.5 rounded font-bold ${
                              v.status === 'active' ? 'bg-[#174E3F] text-white' : v.status === 'approved' ? 'bg-sky-700 text-white' : 'bg-slate-600 text-white'
                            }`}>
                              {v.status.toUpperCase()}
                            </span>
                            <span>Confirmed Rev: {usd(v.confirmed_revenue_usd)} · Cost: {usd(v.confirmed_cost_usd)}</span>
                          </div>
                          <h3 className="text-base font-bold mt-1">{v.name}</h3>
                          <p className="text-xs text-[#5A635D]">{v.commercial_offer}</p>
                        </div>

                        {isAdmin && (
                          <div className="flex flex-wrap gap-2">
                            {v.status === 'approved' && (
                              <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => handleLifecycle(v.venture_uid, 'launch')}
                                className="h-8 px-3 rounded bg-[#174E3F] text-white text-xs font-semibold cursor-pointer"
                              >
                                Launch Venture
                              </button>
                            )}
                            {v.status === 'active' && (
                              <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => handleLifecycle(v.venture_uid, 'pause')}
                                className="h-8 px-3 rounded bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Pause
                              </button>
                            )}
                            {v.status === 'paused' && (
                              <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => handleLifecycle(v.venture_uid, 'resume')}
                                className="h-8 px-3 rounded bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                              >
                                Resume
                              </button>
                            )}
                            {v.status !== 'retired' && (
                              <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => handleLifecycle(v.venture_uid, 'retire')}
                                className="h-8 px-3 rounded border border-red-500/40 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                              >
                                Retire
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* SELLER CONSENT & AGREED COMMERCIAL TERMS REGISTRY */}
            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#174E3F]" />
                    <span>Seller Consent &amp; Agreed Commercial Terms (Mandatory Before Tracking Commissions)</span>
                  </h2>
                  <p className="text-xs text-[#5A635D]">
                    Commission tracking is strictly blocked by backend validation unless an active &ldquo;consented&rdquo; seller agreement exists.
                  </p>
                </div>
              </div>

              {isAdmin && (
                <form onSubmit={handleRecordConsent} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs bg-[#F7F4EE] dark:bg-[#0D1410] p-3.5 rounded-lg">
                  <select
                    value={consentForm.venture_uid}
                    onChange={(e) => setConsentForm({ ...consentForm, venture_uid: e.target.value })}
                    className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]"
                  >
                    {(data?.ventures || []).map((v) => (
                      <option key={v.venture_uid} value={v.venture_uid}>{v.code} · {v.name.slice(0, 28)}</option>
                    ))}
                  </select>
                  <input
                    required
                    value={consentForm.seller_name}
                    onChange={(e) => setConsentForm({ ...consentForm, seller_name: e.target.value })}
                    placeholder="Verified Seller / Shop Name"
                    className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]"
                  />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="35"
                    value={consentForm.agreed_commission_pct}
                    onChange={(e) => setConsentForm({ ...consentForm, agreed_commission_pct: e.target.value })}
                    placeholder="Commission %"
                    className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]"
                  />
                  <input
                    required
                    value={consentForm.agreed_terms_summary}
                    onChange={(e) => setConsentForm({ ...consentForm, agreed_terms_summary: e.target.value })}
                    placeholder="Agreed written terms"
                    className="h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]"
                  />
                  <button type="submit" disabled={busy !== null} className="h-9 px-3 rounded bg-[#174E3F] text-white font-semibold cursor-pointer">
                    Record Consented Seller
                  </button>
                </form>
              )}

              <div className="divide-y divide-[#141916]/10 dark:divide-white/10 text-xs">
                {(data?.consents || []).map((c) => (
                  <div key={c.consent_uid} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold">{c.seller_name}</span> · {c.agreed_commission_pct}% ·{' '}
                      <span className="font-mono uppercase">{c.consent_status}</span>
                      <p className="text-[11px] text-[#5A635D]">{c.agreed_terms_summary}</p>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1.5">
                        {c.consent_status !== 'consented' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateConsentStatus(c.consent_uid, 'consented')}
                            className="h-7 px-2.5 rounded bg-[#174E3F] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Mark Consented
                          </button>
                        )}
                        {c.consent_status === 'consented' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateConsentStatus(c.consent_uid, 'revoked')}
                            className="h-7 px-2.5 rounded border border-red-500/40 text-red-700 dark:text-red-300 text-[11px] cursor-pointer"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 3. VENTURE CREATION STUDIO */}
        {tab === 'studio' && (
          <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold">Venture Creation Studio — Propose Specialized Business Child</h2>
              <p className="text-xs text-[#5A635D]">
                Every proposed business child must define all 7 operational specifications and receives $0 upfront budget by default.
              </p>
            </div>
            <form onSubmit={handleCreateVenture} className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <input required placeholder="1. Venture Name" value={studioForm.name} onChange={(e) => setStudioForm({ ...studioForm, name: e.target.value })} className="h-10 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <input required placeholder="Sector" value={studioForm.sector} onChange={(e) => setStudioForm({ ...studioForm, sector: e.target.value })} className="h-10 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <textarea required rows={2} placeholder="2. Defined Customer" value={studioForm.defined_customer} onChange={(e) => setStudioForm({ ...studioForm, defined_customer: e.target.value })} className="p-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <textarea required rows={2} placeholder="3. Commercial Offer" value={studioForm.commercial_offer} onChange={(e) => setStudioForm({ ...studioForm, commercial_offer: e.target.value })} className="p-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <input required placeholder="4. Revenue Model" value={studioForm.revenue_model} onChange={(e) => setStudioForm({ ...studioForm, revenue_model: e.target.value })} className="h-10 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <input required placeholder="5. Resource Limit ($0 default)" value={studioForm.resource_limit} onChange={(e) => setStudioForm({ ...studioForm, resource_limit: e.target.value })} className="h-10 px-3 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <textarea required rows={2} placeholder="6. Operating Workflow" value={studioForm.operating_workflow} onChange={(e) => setStudioForm({ ...studioForm, operating_workflow: e.target.value })} className="p-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <textarea required rows={2} placeholder="7. Required Permissions & Measurable Success Criteria" value={studioForm.success_criteria} onChange={(e) => setStudioForm({ ...studioForm, success_criteria: e.target.value })} className="p-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-[#F7F4EE] dark:bg-[#0D1410]" />
              <div className="md:col-span-2 flex justify-end">
                <button type="submit" disabled={!isAdmin || busy !== null} className="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-[#174E3F] text-white font-semibold disabled:opacity-50 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  <span>Submit Venture Proposal</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* 4 & 5. ACTIVE COMMERCIAL EXPERIMENTS & CUSTOMER INQUIRIES */}
        {tab === 'experiments_inquiries' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-[#C5A059]" />
                <span>Active Commercial Experiments</span>
              </h2>
              {isAdmin && (
                <form onSubmit={handleCreateExperiment} className="space-y-2 text-xs bg-[#F7F4EE] dark:bg-[#0D1410] p-3.5 rounded-lg">
                  <input required placeholder="Experiment title" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="w-full h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]" />
                  <input required placeholder="Hypothesis" value={expForm.hypothesis} onChange={(e) => setExpForm({ ...expForm, hypothesis: e.target.value })} className="w-full h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]" />
                  <input required placeholder="Concrete test action" value={expForm.test_action} onChange={(e) => setExpForm({ ...expForm, test_action: e.target.value })} className="w-full h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]" />
                  <div className="flex gap-2">
                    <input required placeholder="Success metric" value={expForm.success_metric} onChange={(e) => setExpForm({ ...expForm, success_metric: e.target.value })} className="flex-1 h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]" />
                    <button type="submit" disabled={busy !== null} className="h-9 px-3 rounded bg-[#0F291E] text-[#FAF8F3] font-semibold cursor-pointer">Add Experiment</button>
                  </div>
                </form>
              )}
              <div className="space-y-2.5 text-xs">
                {(data?.experiments || []).map((ex) => (
                  <div key={ex.experiment_uid} className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{ex.title}</span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#DFC48C] uppercase">{ex.status}</span>
                    </div>
                    <p><span className="font-semibold">Hypothesis:</span> {ex.hypothesis}</p>
                    <p><span className="font-semibold">Metric:</span> {ex.success_metric}</p>
                    {isAdmin && (
                      <div className="flex gap-1.5 pt-1">
                        {ex.status === 'planned' && (
                          <button type="button" onClick={() => handleUpdateExperiment(ex.experiment_uid, 'running')} className="h-7 px-2.5 rounded bg-[#174E3F] text-white font-semibold cursor-pointer">Start Experiment</button>
                        )}
                        {ex.status === 'running' && (
                          <>
                            <button type="button" onClick={() => handleUpdateExperiment(ex.experiment_uid, 'validated')} className="h-7 px-2.5 rounded bg-emerald-700 text-white font-semibold cursor-pointer">Validate</button>
                            <button type="button" onClick={() => handleUpdateExperiment(ex.experiment_uid, 'stopped')} className="h-7 px-2.5 rounded border border-red-500/40 text-red-700 cursor-pointer">Stop</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#174E3F]" />
                <span>Customer Inquiries ({data?.inquiries.length ?? 0})</span>
              </h2>
              {isAdmin && (
                <form onSubmit={handleLogInquiry} className="space-y-2 text-xs bg-[#F7F4EE] dark:bg-[#0D1410] p-3.5 rounded-lg">
                  <input required placeholder="Real customer need summary" value={inqForm.need_summary} onChange={(e) => setInqForm({ ...inqForm, need_summary: e.target.value })} className="w-full h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]" />
                  <div className="flex gap-2">
                    <input placeholder="Qty / Budget scope" value={inqForm.quantity_or_scope} onChange={(e) => setInqForm({ ...inqForm, quantity_or_scope: e.target.value })} className="flex-1 h-9 px-2.5 rounded border border-[#141916]/15 dark:border-white/15 bg-white dark:bg-[#131B17]" />
                    <button type="submit" disabled={busy !== null} className="h-9 px-3 rounded bg-[#174E3F] text-white font-semibold cursor-pointer">Log Inquiry</button>
                  </div>
                </form>
              )}
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto text-xs">
                {(data?.inquiries || []).length === 0 ? (
                  <p className="text-[#5A635D]">No marketplace inquiries synced yet.</p>
                ) : (
                  (data?.inquiries || []).map((inq) => (
                    <div key={inq.inquiry_uid} className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span>{inq.source_channel} {inq.source_ref ? `(${inq.source_ref})` : ''}</span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-[#17211C] font-bold uppercase">{inq.status}</span>
                      </div>
                      <div className="font-semibold">{inq.need_summary}</div>
                      <div className="text-[11px] text-[#5A635D]">{inq.quantity_or_scope}</div>
                      {isAdmin && inq.status === 'open' && (
                        <div className="flex gap-2 pt-1">
                          <button type="button" onClick={() => handleUpdateInquiryStatus(inq.inquiry_uid, 'matched')} className="h-7 px-2.5 rounded bg-[#0F291E] text-[#FAF8F3] font-semibold cursor-pointer">Match Seller</button>
                          <button type="button" onClick={() => handleUpdateInquiryStatus(inq.inquiry_uid, 'converted')} className="h-7 px-2.5 rounded bg-[#174E3F] text-white font-semibold cursor-pointer">Mark Converted</button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* 6 & 8. CONFIRMED REVENUE & COSTS + FIRST PAYMENT MISSION */}
        {tab === 'finance_mission' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#174E3F]" />
                  <span>First Payment Mission</span>
                </h2>
                <span className="font-mono text-xs font-bold text-[#174E3F]">{m?.first_payment_progress_pct ?? 0}%</span>
              </div>
              <div className="space-y-2">
                {(data?.firstPaymentMilestones || []).map((ms) => (
                  <div
                    key={ms.step}
                    className={`rounded-lg p-3 border text-xs flex items-center gap-3 ${
                      ms.done
                        ? 'bg-[#174E3F] text-white border-[#286B54]'
                        : 'bg-[#F7F4EE] dark:bg-[#0D1410] border-[#141916]/10 dark:border-white/10'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center font-mono font-bold text-[11px] shrink-0 ${ms.done ? 'bg-white/20' : 'bg-[#0F291E] text-[#DFC48C]'}`}>
                      {ms.step}
                    </span>
                    <span className="font-medium">{ms.title}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#C5A059]" />
                <span>Confirmed Revenue &amp; Costs Ledger (Proof + Seller Consent Enforced)</span>
              </h2>
              {isAdmin && (
                <form onSubmit={handleRecordLedger} className="rounded-lg bg-[#F7F4EE] dark:bg-[#0D1410] p-4 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select value={ledgerForm.entry_kind} onChange={(e) => setLedgerForm({ ...ledgerForm, entry_kind: e.target.value as typeof ledgerForm.entry_kind })} className="h-9 px-2.5 rounded border bg-white dark:bg-[#131B17]">
                      <option value="pending_payment">Pending Payment</option>
                      <option value="confirmed_revenue">Confirmed Revenue (Proof Req.)</option>
                      <option value="operating_cost">Operating Cost</option>
                      <option value="commission_payout">Commission Payout (Consent Req.)</option>
                    </select>
                    <input type="number" step="0.01" min="0.01" required placeholder="Amount USD" value={ledgerForm.amount_usd} onChange={(e) => setLedgerForm({ ...ledgerForm, amount_usd: e.target.value })} className="h-9 px-2.5 rounded border bg-white dark:bg-[#131B17]" />
                    <input placeholder="Payment Proof / Tx Ref" value={ledgerForm.payment_proof_ref} onChange={(e) => setLedgerForm({ ...ledgerForm, payment_proof_ref: e.target.value })} className="h-9 px-2.5 rounded border bg-white dark:bg-[#131B17]" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select value={ledgerForm.seller_consent_uid} onChange={(e) => setLedgerForm({ ...ledgerForm, seller_consent_uid: e.target.value })} className="h-9 px-2.5 rounded border bg-white dark:bg-[#131B17]">
                      <option value="">Optional Seller Consent Ref (Mandatory for Commissions)</option>
                      {(data?.consents || []).map((c) => (
                        <option key={c.consent_uid} value={c.consent_uid}>{c.seller_name} ({c.consent_status})</option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-2 px-2">
                      <input type="checkbox" checked={ledgerForm.is_commission} onChange={(e) => setLedgerForm({ ...ledgerForm, is_commission: e.target.checked })} />
                      <span>This entry tracks a seller commission</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <input required placeholder="Description" value={ledgerForm.description} onChange={(e) => setLedgerForm({ ...ledgerForm, description: e.target.value })} className="flex-1 h-9 px-2.5 rounded border bg-white dark:bg-[#131B17]" />
                    <button type="submit" disabled={busy !== null} className="h-9 px-4 rounded bg-[#174E3F] text-white font-semibold cursor-pointer">Save Entry</button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#141916]/10 dark:divide-white/10 text-xs max-h-72 overflow-y-auto">
                {(data?.ledger || []).length === 0 ? (
                  <p className="py-4 text-center text-[#5A635D]">$0.00 verified revenue recorded yet.</p>
                ) : (
                  (data?.ledger || []).map((l) => (
                    <div key={l.entry_uid} className="py-2.5 flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">{l.description}</div>
                        <div className="text-[10px] font-mono text-[#5A635D]">{l.entry_kind} {l.payment_proof_ref ? `· Proof: ${l.payment_proof_ref}` : ''}</div>
                      </div>
                      <span className="font-mono font-bold tabular-nums">{usd(l.amount_usd)}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* 7. VENTURE-SPECIFIC AI WORKFORCE */}
        {tab === 'workforce' && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(data?.workforce || []).map((w) => (
                <div key={w.worker_uid} className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/12 dark:border-white/10 p-5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#DFC48C] uppercase">{w.status}</span>
                    <span className="font-mono text-[10px]">{w.tasks_completed} run(s)</span>
                  </div>
                  <h3 className="text-sm font-bold">{w.role_name}</h3>
                  <p className="text-[#4B554F] dark:text-[#B4C0B9]">{w.specialty}</p>
                  <div className="text-[11px] font-mono text-[#5A635D]">Guardrail: {w.permissions_guardrail}</div>
                  {w.last_output && (
                    <div className="rounded bg-[#F7F4EE] dark:bg-[#0D1410] p-2.5 text-[11px]">{w.last_output}</div>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busy !== null || w.status !== 'active'}
                      onClick={() => handleRunWorker(w.worker_uid)}
                      className="w-full h-8 rounded bg-[#174E3F] text-white font-semibold disabled:opacity-45 cursor-pointer"
                    >
                      {w.status === 'active' ? 'Execute Venture Task' : 'Launch Venture First to Activate'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <footer className="rounded-xl bg-white dark:bg-[#131B17] border border-[#141916]/10 dark:border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A635D]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
            <span>Owner approval, seller consent, and payment proof are enforced before launching ventures or tracking commissions.</span>
          </div>
          <span className="font-mono">FINDIT VENTURE FOUNDRY · findit_venture_foundry.db</span>
        </footer>
      </div>
    </div>
  );
}
