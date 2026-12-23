import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Briefcase,
  Building,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Factory,
  Globe2,
  History,
  Layers,
  Lock,
  Package,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  TrendingUp,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';
import { fetchSupabasePortalSnapshot, safeFetchJson } from '../lib/safeFetch';
import { buildEmpireCloudFallback } from '../lib/portalFallbacks';

export interface FinditEmpirePortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBackToParent: () => void;
  onOpenFindit2070: () => void;
  onOpenInfinity?: () => void;
  onOpenAuth?: () => void;
  onNotify?: (msg: string) => void;
}

type EmpireTab =
  | 'portfolio'
  | 'intake-2070'
  | 'factory-builder'
  | 'commerce-crm-logistics'
  | 'performance'
  | 'operations-workforce'
  | 'approvals-history';

interface EmpireOverviewPayload {
  ok: boolean;
  platformName: string;
  subtitle: string;
  globalAutomationsStopped?: boolean;
  architectureHierarchy: { parent: string; child1: string; child2: string };
  exchangeRateEtbPerUsd: number;
  kpis: {
    departments_count: number;
    active_ventures: number;
    pending_2070_intakes: number;
    pending_approvals: number;
    queued_tasks: number;
    verified_revenue_usd: number;
    verified_expenses_usd: number;
    net_profit_usd: number;
  };
  departments: Array<{
    dept_code: string;
    dept_number: number;
    name: string;
    short_name: string;
    mandate: string;
    governance_focus: string;
  }>;
  intake2070: Array<Record<string, unknown>>;
  ventures: Array<Record<string, unknown>>;
  brands: Array<Record<string, unknown>>;
  offerings: Array<Record<string, unknown>>;
  crmSales: Array<Record<string, unknown>>;
  suppliers: Array<Record<string, unknown>>;
  campaigns: Array<Record<string, unknown>>;
  tasks: Array<Record<string, unknown>>;
  financials: Array<Record<string, unknown>>;
  expansionPlans: Array<Record<string, unknown>>;
  workforce: Array<Record<string, unknown>>;
  approvals: Array<Record<string, unknown>>;
  history: Array<Record<string, unknown>>;
  scheduler: Record<string, unknown> | null;
  feed2070: {
    available: boolean;
    opportunities: Array<Record<string, unknown>>;
    feedbackSent: Array<Record<string, unknown>>;
  };
  parentAuthorizedFeed: {
    exchange_rate_etb_per_usd: number;
    verified_parent_sellers: number;
    categories: Array<{ slug: string; name_en: string; product_count?: number }>;
    top_approved_products: Array<{ id: number; title: string; category_slug: string; price_etb: number; price_usd: number }>;
    open_wholesale_rfqs: Array<Record<string, unknown>>;
  };
}

const fmtUsd = (v: unknown) =>
  `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function FinditEmpirePortal({
  language,
  isAdmin,
  authToken,
  onBackToParent,
  onOpenFindit2070,
  onOpenInfinity,
  onOpenAuth,
  onNotify,
}: FinditEmpirePortalProps) {
  const isAm = language === 'am';
  const [tab, setTab] = useState<EmpireTab>('portfolio');
  const [data, setData] = useState<EmpireOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cloudMode, setCloudMode] = useState(false);

  // Forms
  const [propName, setPropName] = useState('');
  const [propSector, setPropSector] = useState('Venture Studio');
  const [propCap, setPropCap] = useState('0');
  const [propModel, setPropModel] = useState('');

  const [selectedVentureUid, setSelectedVentureUid] = useState('');
  const [offTitle, setOffTitle] = useState('');
  const [offType, setOffType] = useState('digital_storefront');
  const [offPrice, setOffPrice] = useState('');
  const [offCogs, setOffCogs] = useState('');

  const [crmAccount, setCrmAccount] = useState('');
  const [crmVal, setCrmVal] = useState('');
  const [supName, setSupName] = useState('');
  const [supOrigin, setSupOrigin] = useState('Addis Ababa, Ethiopia');
  const [expCountry, setExpCountry] = useState('');
  const [expModel, setExpModel] = useState('Cross-Border Distribution Partner');

  const [finType, setFinType] = useState<'verified_revenue' | 'expense'>('verified_revenue');
  const [finAmount, setFinAmount] = useState('');
  const [finRef, setFinRef] = useState('');
  const [finDesc, setFinDesc] = useState('');
  const [lessonsInput, setLessonsInput] = useState('');

  const [wrkDept, setWrkDept] = useState('DEPT_08');
  const [wrkType, setWrkType] = useState<'human_professional' | 'ai_worker'>('human_professional');
  const [wrkLabel, setWrkLabel] = useState('');
  const [wrkResp, setWrkResp] = useState('');

  const [aprType, setAprType] = useState('capital_deployment');
  const [aprTitle, setAprTitle] = useState('');
  const [aprUsd, setAprUsd] = useState('');
  const [aprDetails, setAprDetails] = useState('');

  const headers = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadData = useCallback(async () => {
    try {
      setErrorMsg(null);
      const res = await safeFetchJson<EmpireOverviewPayload & { error?: string }>('/api/empire/overview');
      if (res.ok && res.data?.ok) {
        setCloudMode(false);
        setData(res.data);
        if (!selectedVentureUid && res.data.ventures.length > 0) {
          setSelectedVentureUid(String(res.data.ventures[0].venture_uid));
        }
        return;
      }
      const snapshot = await fetchSupabasePortalSnapshot();
      const cloud = buildEmpireCloudFallback(snapshot) as EmpireOverviewPayload;
      setCloudMode(true);
      setData(cloud);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach FINDIT EMPIRE.');
    } finally {
      setLoading(false);
    }
  }, [selectedVentureUid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const callAdmin = async (key: string, url: string, method: 'POST' | 'PATCH', body: Record<string, unknown>, okMsg: string) => {
    if (!isAdmin) {
      onNotify?.('Administrator sign-in is required for venture governance and execution.');
      onOpenAuth?.();
      return null;
    }
    setBusyKey(key);
    setErrorMsg(null);
    try {
      const res = await safeFetchJson<Record<string, unknown>>(url, {
        method,
        headers: headers(),
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.data || res.data.ok === false) {
        throw new Error(String(res.data?.error || res.error || 'Action failed.'));
      }
      onNotify?.(okMsg);
      await loadData();
      return res.data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operation error';
      setErrorMsg(msg);
      onNotify?.(msg);
      return null;
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-[65vh] bg-[#07090E] flex items-center justify-center p-8 text-slate-300 text-sm">
        Initializing FINDIT EMPIRE Venture Ownership Network…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-3xl mx-auto my-10 rounded-2xl border border-rose-500/35 bg-[#0C1018] p-6 text-slate-100">
        <p className="font-semibold text-rose-400">FINDIT EMPIRE Unavailable</p>
        <p className="text-xs text-slate-400 mt-1">{errorMsg || 'Failed to connect to FINDIT EMPIRE API.'}</p>
        <button type="button" onClick={onBackToParent} className="mt-4 px-4 py-2 rounded-lg bg-white text-slate-950 text-xs font-semibold">
          Back to FINDIT Parent
        </button>
      </div>
    );
  }

  const { kpis, departments, ventures, approvals } = data;
  const activeVenture = ventures.find((v) => String(v.venture_uid) === selectedVentureUid) || ventures[0];

  const tabs: Array<{ id: EmpireTab; label: string; icon: typeof Building }> = [
    { id: 'portfolio', label: `Portfolio & 12 Depts (${ventures.length})`, icon: Building },
    { id: 'intake-2070', label: `FINDIT 2070 Bridge (${data.feed2070.opportunities.length})`, icon: ArrowRightLeft },
    { id: 'factory-builder', label: 'Builder, Brands & Factory', icon: Factory },
    { id: 'commerce-crm-logistics', label: 'Commerce, CRM & Logistics', icon: Truck },
    { id: 'performance', label: 'Performance & P&L', icon: TrendingUp },
    { id: 'operations-workforce', label: `Ops & Workforce (${kpis.queued_tasks})`, icon: Users },
    { id: 'approvals-history', label: `Approvals (${kpis.pending_approvals}) & History`, icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 pb-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Distinct Futuristic FINDIT EMPIRE Header */}
        <header className="rounded-2xl border border-[#F5B942]/25 bg-gradient-to-br from-[#10131C] via-[#090B11] to-[#120F0A] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              {/* Clear Parent / Child 1 / Child 2 Hierarchy Breadcrumb */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button type="button" onClick={onBackToParent} className="inline-flex items-center gap-1 text-slate-400 hover:text-white font-medium">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  FINDIT (Parent)
                </button>
                <span className="text-slate-600">/</span>
                <button type="button" onClick={onOpenFindit2070} className="text-sky-400 hover:underline font-medium">
                  Child 1: FINDIT 2070
                </button>
                <span className="text-slate-600">/</span>
                <span className="font-mono text-[#F5B942] font-bold tracking-wider">
                  CHILD 2: FINDIT EMPIRE
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {isAm ? 'FINDIT EMPIRE · ዓለም አቀፍ የቢዝነስ መፍጠሪያ መረብ' : 'FINDIT EMPIRE'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
                Global Business Creation, Ownership &amp; Operations Network — turns verified opportunities from FINDIT 2070 into governed, measurable businesses connected to the FINDIT Parent commercial ecosystem.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenFindit2070}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-400/30 bg-sky-950/25 hover:bg-sky-900/35 text-xs font-medium text-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open FINDIT 2070 (Child 1)
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              {onOpenInfinity && (
                <button
                  type="button"
                  onClick={onOpenInfinity}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-400/30 bg-teal-950/25 hover:bg-teal-900/35 text-xs font-medium text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open FINDIT ∞ (Child 3)
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadData()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          </div>

          {data.globalAutomationsStopped && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
              Global STOP ALL AUTOMATIONS is active in FINDIT ∞. Background venture loops are paused while human approvals remain available.
            </div>
          )}

          {/* Real Operational KPI Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-5 border-t border-white/10 tabular-nums">
            <div className="rounded-xl border border-white/10 bg-[#0D1018] p-3">
              <span className="text-[11px] text-slate-400 block">Departments</span>
              <strong className="text-xl text-white">{kpis.departments_count}</strong>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D1018] p-3">
              <span className="text-[11px] text-slate-400 block">Owned Ventures</span>
              <strong className="text-xl text-[#F5B942]">{kpis.active_ventures}</strong>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D1018] p-3">
              <span className="text-[11px] text-slate-400 block">Pending 2070 Intakes</span>
              <strong className="text-xl text-sky-400">{kpis.pending_2070_intakes}</strong>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D1018] p-3">
              <span className="text-[11px] text-slate-400 block">Human Approvals</span>
              <strong className="text-xl text-amber-300">{kpis.pending_approvals}</strong>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D1018] p-3">
              <span className="text-[11px] text-slate-400 block">Verified Revenue</span>
              <strong className="text-xl text-emerald-400">{fmtUsd(kpis.verified_revenue_usd)}</strong>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D1018] p-3">
              <span className="text-[11px] text-slate-400 block">Net Profit USD</span>
              <strong className="text-xl text-white">{fmtUsd(kpis.net_profit_usd)}</strong>
            </div>
          </div>
        </header>

        {!isAdmin && (
          <div className="rounded-xl border border-[#F5B942]/35 bg-[#1B150A] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#F8DDA0]">
              Sign in as administrator to submit FINDIT 2070 opportunities, approve new ventures, deploy capital, or execute departmental tasks.
            </span>
            {onOpenAuth && (
              <button type="button" onClick={onOpenAuth} className="px-3 py-1.5 rounded-lg bg-[#F5B942] text-slate-950 font-bold">
                Admin Sign In
              </button>
            )}
          </div>
        )}

        {cloudMode && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200">
            Cloud Read-Only Mode: Connected to live Supabase parent marketplace telemetry ({data.parentAuthorizedFeed.top_approved_products.length} listings indexed). Venture mutation actions coming soon on cloud mode.
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Distinct FINDIT EMPIRE Navigation */}
        <nav className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  active ? 'bg-[#F5B942] text-slate-950 font-bold' : 'bg-[#0F131C] text-slate-300 border border-white/10 hover:bg-[#161C29]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* TAB 1: PORTFOLIO & 12 DEPARTMENTS */}
        {tab === 'portfolio' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-5">
              {/* Venture Portfolio */}
              <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Owned Business Portfolio ({ventures.length})</h2>
                  <span className="text-xs text-slate-400">Created only after human approval</span>
                </div>
                {ventures.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                    No fake companies seeded. Submit an opportunity from FINDIT 2070 or propose a venture on the right, then approve it under Approvals to create your first live FINDIT EMPIRE venture.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {ventures.map((v) => (
                      <div
                        key={String(v.venture_uid)}
                        onClick={() => setSelectedVentureUid(String(v.venture_uid))}
                        className={`cursor-pointer rounded-xl border p-4 space-y-2 transition-colors ${
                          selectedVentureUid === String(v.venture_uid)
                            ? 'border-[#F5B942] bg-[#141720]'
                            : 'border-white/10 bg-[#10141F] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-[#F5B942]">{String(v.operational_stage)}</span>
                          <span className="text-slate-400">{String(v.legal_status)}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-white">{String(v.venture_name)}</h3>
                        <p className="text-xs text-slate-400 line-clamp-2">{String(v.business_model)}</p>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-[11px] tabular-nums">
                          <div>
                            <span className="text-slate-500 block">Revenue</span>
                            <strong className="text-emerald-400">{fmtUsd(v.verified_revenue_usd)}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Net Profit</span>
                            <strong className="text-white">{fmtUsd(v.net_profit_usd)}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Margin</span>
                            <strong className="text-[#F5B942]">{Number(v.margin_pct || 0)}%</strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Propose New Venture (Venture Studio -> Requires Approval) */}
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const ok = await callAdmin(
                    'propose',
                    '/api/empire/admin/ventures/propose',
                    'POST',
                    {
                      venture_name: propName,
                      sector: propSector,
                      estimated_capital_usd: Number(propCap || 0),
                      business_model: propModel,
                    },
                    'Venture proposal submitted for human approval.',
                  );
                  if (ok) {
                    setPropName('');
                    setPropModel('');
                  }
                }}
                className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3"
              >
                <p className="text-[11px] font-mono uppercase text-[#F5B942]">DEPT 01 · Venture Studio</p>
                <h2 className="text-base font-semibold text-white">Propose New Business Venture</h2>
                <p className="text-xs text-slate-400">Proposals enter the Human Approval queue before spawning a venture or tasks.</p>
                <input value={propName} onChange={(e) => setPropName(e.target.value)} placeholder="Venture Name (e.g. Ethio Solar Fleet Partners)" className="w-full rounded-xl border border-white/10 bg-[#10141F] px-3 py-2 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={propSector} onChange={(e) => setPropSector(e.target.value)} placeholder="Sector" className="rounded-xl border border-white/10 bg-[#10141F] px-3 py-2 text-xs text-white" />
                  <input type="number" min="0" step="1" value={propCap} onChange={(e) => setPropCap(e.target.value)} placeholder="Capital USD" className="rounded-xl border border-white/10 bg-[#10141F] px-3 py-2 text-xs text-white" />
                </div>
                <textarea rows={3} value={propModel} onChange={(e) => setPropModel(e.target.value)} placeholder="Target customer, supplier channel, and monetization model…" className="w-full rounded-xl border border-white/10 bg-[#10141F] px-3 py-2 text-xs text-white" />
                <button type="submit" disabled={!isAdmin || busyKey === 'propose'} className="w-full rounded-xl bg-[#F5B942] hover:bg-[#f7c663] text-slate-950 font-bold text-xs py-2.5 disabled:opacity-45">
                  Submit for Human Approval
                </button>
              </form>
            </div>

            {/* All 12 Empire Departments */}
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5">
              <h2 className="text-base font-semibold text-white mb-4">12 Core Operating Departments of FINDIT EMPIRE</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {departments.map((d) => (
                  <div key={d.dept_code} className="rounded-xl border border-white/10 bg-[#10141F] p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#F5B942]">
                      <span>{String(d.dept_number).padStart(2, '0')} · {d.dept_code}</span>
                      <span className="text-emerald-400">Active</span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{d.name}</h3>
                    <p className="text-xs text-slate-400">{d.mandate}</p>
                    <p className="text-[11px] text-amber-300/80 border-t border-white/5 pt-1.5">{d.governance_focus}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FINDIT 2070 <-> FINDIT EMPIRE TWO-WAY BRIDGE */}
        {tab === 'intake-2070' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-5">
              {/* Verified Opportunities inside Child 1 (FINDIT 2070) ready to submit */}
              <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-mono text-sky-400">CHILD 1 → CHILD 2 PIPELINE</p>
                    <h2 className="text-base font-semibold text-white">Verified FINDIT 2070 Opportunities</h2>
                  </div>
                  <span className="text-xs text-slate-400">{data.feed2070.opportunities.length} available</span>
                </div>
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                  {data.feed2070.opportunities.map((opp) => {
                    const alreadySubmitted = data.intake2070.some((i) => String(i.source_opp_uid) === String(opp.opp_uid));
                    return (
                      <div key={String(opp.opp_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3.5 text-xs space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-sky-400">{String(opp.sector)} · Score {Number(opp.demand_score || 0)}/100</span>
                            <h3 className="text-sm font-semibold text-white mt-0.5">{String(opp.title)}</h3>
                          </div>
                          <button
                            type="button"
                            disabled={!isAdmin || alreadySubmitted || busyKey === `in_${String(opp.opp_uid)}`}
                            onClick={() =>
                              void callAdmin(
                                `in_${String(opp.opp_uid)}`,
                                '/api/empire/admin/intake-2070',
                                'POST',
                                { opp_uid: String(opp.opp_uid) },
                                'Evaluated FINDIT 2070 opportunity and queued Venture Launch proposal for approval.',
                              )
                            }
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-[#F5B942] text-slate-950 font-bold text-[11px] disabled:opacity-45"
                          >
                            {alreadySubmitted ? 'Submitted' : 'Evaluate & Propose'}
                          </button>
                        </div>
                        <p className="text-slate-400">{String(opp.evidence_note || '')}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Intake Evaluations & Returned Performance Feedback to FINDIT 2070 */}
              <div className="space-y-5">
                <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
                  <h2 className="text-base font-semibold text-white">Evaluated Proposals &amp; Launch Plans ({data.intake2070.length})</h2>
                  <div className="space-y-2.5 max-h-60 overflow-y-auto">
                    {data.intake2070.length === 0 ? (
                      <p className="text-xs text-slate-500">Submit an opportunity from FINDIT 2070 on the left to generate a full proposal &amp; launch plan.</p>
                    ) : (
                      data.intake2070.map((item) => (
                        <div key={String(item.intake_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3 text-xs">
                          <div className="flex justify-between font-mono text-[10px]">
                            <span className="text-[#F5B942]">{String(item.status)} · Risk {String(item.risk_rating)}</span>
                            <span className="text-slate-400">Est Cap: {fmtUsd(item.estimated_capital_usd)}</span>
                          </div>
                          <p className="font-semibold text-white mt-1">{String(item.source_title)}</p>
                          <p className="text-slate-400 mt-0.5">{String(item.business_proposal)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-2.5">
                  <h3 className="text-sm font-semibold text-emerald-400">Performance &amp; Lessons Returned to FINDIT 2070 ({data.feed2070.feedbackSent.length})</h3>
                  {data.feed2070.feedbackSent.length === 0 ? (
                    <p className="text-xs text-slate-500">Approved ventures launched from FINDIT 2070 automatically sync P&amp;L and lessons learned back here.</p>
                  ) : (
                    data.feed2070.feedbackSent.map((fb) => (
                      <div key={String(fb.feedback_uid)} className="rounded-xl border border-emerald-500/20 bg-[#10141F] p-3 text-xs">
                        <div className="flex justify-between">
                          <strong className="text-white">{String(fb.venture_name)}</strong>
                          <span className="font-mono text-emerald-400">Rev {fmtUsd(fb.verified_revenue_usd)} · Margin {Number(fb.margin_pct || 0)}%</span>
                        </div>
                        <p className="text-slate-400 mt-1">{String(fb.lessons_learned)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BUSINESS BUILDER, BRANDS, PRODUCT FACTORY & PARENT FEED */}
        {tab === 'factory-builder' && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-5">
              {/* Brands & Product Factory Offerings */}
              <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-4">
                <h2 className="text-base font-semibold text-white">Brands ({data.brands.length}) &amp; Product Factory ({data.offerings.length})</h2>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {data.offerings.map((o) => (
                    <div key={String(o.offering_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3 text-xs flex justify-between">
                      <div>
                        <strong className="text-white">{String(o.title)}</strong>
                        <p className="text-slate-400">{String(o.offering_type)} · {String(o.build_status)}</p>
                      </div>
                      <span className="font-mono text-[#F5B942] tabular-nums">{fmtUsd(o.unit_price_usd)} (COGS {fmtUsd(o.cogs_usd)})</span>
                    </div>
                  ))}
                </div>
                {ventures.length > 0 && (
                  <form
                    onSubmit={async (e: FormEvent) => {
                      e.preventDefault();
                      const res = await callAdmin(
                        'add_off',
                        '/api/empire/admin/offerings',
                        'POST',
                        {
                          venture_uid: activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid,
                          title: offTitle,
                          offering_type: offType,
                          unit_price_usd: Number(offPrice || 0),
                          cogs_usd: Number(offCogs || 0),
                        },
                        'Product/service proposal created in Product Factory.',
                      );
                      if (res) {
                        setOffTitle('');
                        setOffPrice('');
                        setOffCogs('');
                      }
                    }}
                    className="space-y-2 pt-3 border-t border-white/10 text-xs"
                  >
                    <p className="font-semibold text-slate-300">Build Product / Service / Software for Active Venture</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input value={offTitle} onChange={(e) => setOffTitle(e.target.value)} placeholder="Product / Service / Store Title" className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                      <select value={offType} onChange={(e) => setOffType(e.target.value)} className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white">
                        <option value="digital_storefront">Digital Storefront</option>
                        <option value="physical_product">Physical Product</option>
                        <option value="software_saas">Software / SaaS Tool</option>
                        <option value="commercial_service">Commercial Service</option>
                      </select>
                      <input type="number" step="0.01" value={offPrice} onChange={(e) => setOffPrice(e.target.value)} placeholder="Target Price USD" className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                      <input type="number" step="0.01" value={offCogs} onChange={(e) => setOffCogs(e.target.value)} placeholder="Estimated COGS USD" className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                    </div>
                    <button type="submit" disabled={!isAdmin || busyKey === 'add_off'} className="rounded-lg bg-[#F5B942] text-slate-950 font-bold px-4 py-2">
                      Add to Product Factory
                    </button>
                  </form>
                )}
              </div>

              {/* Authorized Read-Only Integration with Parent Marketplace */}
              <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-white">Authorized Parent Marketplace Services (Read-Only)</h2>
                  <span className="text-xs text-emerald-400">{data.parentAuthorizedFeed.verified_parent_sellers} Parent Sellers</span>
                </div>
                <p className="text-xs text-slate-400">
                  FINDIT EMPIRE reads approved Parent listings, categories, and RFQs safely without mutating Parent records.
                </p>
                <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                  {data.parentAuthorizedFeed.top_approved_products.map((p) => (
                    <div key={p.id} className="rounded-xl border border-white/10 bg-[#10141F] p-2.5 flex justify-between">
                      <span className="text-slate-200 truncate pr-2">{p.title}</span>
                      <span className="font-mono text-[#F5B942] shrink-0">${p.price_usd} ({p.price_etb.toLocaleString()} ETB)</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: GLOBAL COMMERCE, SALES CRM, LOGISTICS & EXPANSION */}
        {tab === 'commerce-crm-logistics' && (
          <div className="grid lg:grid-cols-3 gap-5">
            {/* Sales Corp CRM */}
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">DEPT 04 · Sales Corp CRM ({data.crmSales.length})</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                {data.crmSales.map((c) => (
                  <div key={String(c.crm_uid)} className="rounded-lg border border-white/10 bg-[#10141F] p-2.5">
                    <div className="flex justify-between">
                      <strong className="text-white">{String(c.account_name)}</strong>
                      <span className="font-mono text-emerald-400">{fmtUsd(c.pipeline_value_usd)}</span>
                    </div>
                    <p className="text-slate-400">{String(c.stage)} · {String(c.next_action)}</p>
                  </div>
                ))}
              </div>
              {ventures.length > 0 && (
                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin('crm', '/api/empire/admin/crm', 'POST', { venture_uid: activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid, account_name: crmAccount, pipeline_value_usd: Number(crmVal || 0) }, 'CRM buyer/partner lead added.');
                    if (res) { setCrmAccount(''); setCrmVal(''); }
                  }}
                  className="space-y-2 pt-2 border-t border-white/10 text-xs"
                >
                  <input value={crmAccount} onChange={(e) => setCrmAccount(e.target.value)} placeholder="Customer / Partner Account" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <div className="flex gap-2">
                    <input type="number" value={crmVal} onChange={(e) => setCrmVal(e.target.value)} placeholder="Deal Value USD" className="flex-1 rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                    <button type="submit" disabled={!isAdmin} className="rounded-lg bg-[#F5B942] text-slate-950 font-bold px-3">Add Lead</button>
                  </div>
                </form>
              )}
            </div>

            {/* Global Logistics & Suppliers */}
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">DEPT 09 · Suppliers &amp; Logistics ({data.suppliers.length})</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                {data.suppliers.map((s) => (
                  <div key={String(s.sup_log_uid)} className="rounded-lg border border-white/10 bg-[#10141F] p-2.5">
                    <strong className="text-white">{String(s.supplier_name)}</strong>
                    <p className="text-slate-400">{String(s.origin_city_country)} · {String(s.shipping_corridor)}</p>
                  </div>
                ))}
              </div>
              {ventures.length > 0 && (
                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin('sup', '/api/empire/admin/suppliers', 'POST', { venture_uid: activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid, supplier_name: supName, origin_city_country: supOrigin }, 'Verified supplier added.');
                    if (res) setSupName('');
                  }}
                  className="space-y-2 pt-2 border-t border-white/10 text-xs"
                >
                  <input value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier Business Name" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <div className="flex gap-2">
                    <input value={supOrigin} onChange={(e) => setSupOrigin(e.target.value)} placeholder="City / Country" className="flex-1 rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                    <button type="submit" disabled={!isAdmin} className="rounded-lg bg-sky-400 text-slate-950 font-bold px-3">Add</button>
                  </div>
                </form>
              )}
            </div>

            {/* Expansion Department */}
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">DEPT 12 · International Expansion ({data.expansionPlans.length})</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                {data.expansionPlans.map((ep) => (
                  <div key={String(ep.exp_uid)} className="rounded-lg border border-white/10 bg-[#10141F] p-2.5">
                    <div className="flex justify-between">
                      <strong className="text-white">{String(ep.target_country)}</strong>
                      <span className="font-mono text-[#F5B942]">{String(ep.approval_status)}</span>
                    </div>
                    <p className="text-slate-400">{String(ep.entry_model)}</p>
                  </div>
                ))}
              </div>
              {ventures.length > 0 && (
                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin('exp', '/api/empire/admin/expansion', 'POST', { venture_uid: activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid, target_country: expCountry, entry_model: expModel }, 'Expansion plan queued for approval.');
                    if (res) setExpCountry('');
                  }}
                  className="space-y-2 pt-2 border-t border-white/10 text-xs"
                >
                  <input value={expCountry} onChange={(e) => setExpCountry(e.target.value)} placeholder="Target Country (e.g. UAE, Kenya, Germany)" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <div className="flex gap-2">
                    <input value={expModel} onChange={(e) => setExpModel(e.target.value)} placeholder="Entry Model" className="flex-1 rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                    <button type="submit" disabled={!isAdmin} className="rounded-lg bg-emerald-400 text-slate-950 font-bold px-3">Plan</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: BUSINESS PERFORMANCE, P&L COMPARISON & 2070 FEEDBACK */}
        {tab === 'performance' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 overflow-x-auto">
              <h2 className="text-base font-semibold text-white mb-3">Business Performance &amp; Profitability Comparison</h2>
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2 pr-4">Venture</th>
                    <th className="py-2 pr-4">Stage</th>
                    <th className="py-2 pr-4">Approved Cap</th>
                    <th className="py-2 pr-4">Verified Revenue</th>
                    <th className="py-2 pr-4">Expenses</th>
                    <th className="py-2 pr-4">Net Profit</th>
                    <th className="py-2">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {ventures.length === 0 ? (
                    <tr><td colSpan={7} className="py-4 text-slate-500">No active ventures yet.</td></tr>
                  ) : (
                    ventures.map((v) => (
                      <tr key={String(v.venture_uid)}>
                        <td className="py-2.5 pr-4 font-semibold text-white">{String(v.venture_name)}</td>
                        <td className="py-2.5 pr-4 font-mono text-[#F5B942]">{String(v.operational_stage)}</td>
                        <td className="py-2.5 pr-4">{fmtUsd(v.approved_capital_usd)}</td>
                        <td className="py-2.5 pr-4 text-emerald-400">{fmtUsd(v.verified_revenue_usd)}</td>
                        <td className="py-2.5 pr-4 text-rose-300">{fmtUsd(v.verified_expenses_usd)}</td>
                        <td className="py-2.5 pr-4 font-semibold">{fmtUsd(v.net_profit_usd)}</td>
                        <td className="py-2.5">{Number(v.margin_pct || 0)}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {ventures.length > 0 && (
              <div className="grid lg:grid-cols-2 gap-5">
                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin('fin', '/api/empire/admin/financials', 'POST', {
                      venture_uid: activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid,
                      entry_type: finType,
                      amount_usd: Number(finAmount || 0),
                      payment_or_approval_ref: finRef,
                      description: finDesc,
                    }, 'Venture financial transaction recorded.');
                    if (res) { setFinAmount(''); setFinRef(''); setFinDesc(''); }
                  }}
                  className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3 text-xs"
                >
                  <h3 className="text-sm font-semibold text-white">Record Verified Venture Revenue or Expense</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={finType} onChange={(e) => setFinType(e.target.value as 'verified_revenue' | 'expense')} className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white">
                      <option value="verified_revenue">Verified Revenue (Proof Req)</option>
                      <option value="expense">Operating Expense</option>
                    </select>
                    <input type="number" step="0.01" value={finAmount} onChange={(e) => setFinAmount(e.target.value)} placeholder="Amount USD" className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  </div>
                  <input value={finRef} onChange={(e) => setFinRef(e.target.value)} placeholder="Payment Ref / Invoice ID (required for revenue)" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <input value={finDesc} onChange={(e) => setFinDesc(e.target.value)} placeholder="Transaction description" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <button type="submit" disabled={!isAdmin} className="rounded-lg bg-[#F5B942] text-slate-950 font-bold px-4 py-2">Save Financial Entry</button>
                </form>

                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const vUid = activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid;
                    const res = await callAdmin('lessons', `/api/empire/admin/ventures/${vUid}/lessons`, 'PATCH', { lessons_learned: lessonsInput }, 'Returned venture lessons & P&L metrics to FINDIT 2070.');
                    if (res) setLessonsInput('');
                  }}
                  className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3 text-xs"
                >
                  <h3 className="text-sm font-semibold text-white">Sync Performance &amp; Lessons Back to FINDIT 2070</h3>
                  <textarea rows={4} value={lessonsInput} onChange={(e) => setLessonsInput(e.target.value)} placeholder="Document real supplier conversion insights, customer price elasticity, and operational lessons for FINDIT 2070…" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <button type="submit" disabled={!isAdmin} className="rounded-lg bg-sky-400 text-slate-950 font-bold px-4 py-2">Push Feedback to FINDIT 2070</button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: PERSISTENT TASKS & HUMAN/AI WORKFORCE */}
        {tab === 'operations-workforce' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">Persistent Departmental Task Queue ({data.tasks.length})</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
                {data.tasks.length === 0 ? (
                  <p className="text-slate-500">Approve a venture launch to auto-generate departmental launch tasks.</p>
                ) : (
                  data.tasks.map((t) => (
                    <div key={String(t.task_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[#F5B942]">{String(t.dept_code)} · {String(t.assigned_role)} · {String(t.status)}</span>
                        {String(t.status) !== 'completed' && (
                          <button
                            type="button"
                            disabled={!isAdmin || busyKey === `et_${String(t.task_uid)}`}
                            onClick={() => void callAdmin(`et_${String(t.task_uid)}`, `/api/empire/admin/tasks/${String(t.task_uid)}/execute`, 'POST', {}, 'Task completed.')}
                            className="px-2.5 py-1 rounded-lg bg-[#F5B942] text-slate-950 font-bold text-[11px]"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                      <p className="font-semibold text-white">{String(t.title)}</p>
                      <p className="text-slate-400">{String(t.result_summary || t.instructions)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">DEPT 10 · Human Workforce &amp; AI Workers ({data.workforce.length})</h2>
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {data.workforce.map((w) => (
                  <div key={String(w.assign_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3">
                    <div className="flex justify-between font-mono text-[10px] text-sky-400">
                      <span>{String(w.dept_code)} · {String(w.worker_type)}</span>
                      <span>{String(w.status)}</span>
                    </div>
                    <p className="font-semibold text-white mt-0.5">{String(w.role_or_person_label)}</p>
                    <p className="text-slate-400">{String(w.responsibility)}</p>
                  </div>
                ))}
              </div>
              {ventures.length > 0 && (
                <form
                  onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    const res = await callAdmin('wrk', '/api/empire/admin/workforce', 'POST', {
                      venture_uid: activeVenture ? String(activeVenture.venture_uid) : selectedVentureUid,
                      dept_code: wrkDept,
                      worker_type: wrkType,
                      role_or_person_label: wrkLabel,
                      responsibility: wrkResp,
                    }, 'Workforce assignment saved.');
                    if (res) { setWrkLabel(''); setWrkResp(''); }
                  }}
                  className="space-y-2 pt-2 border-t border-white/10 text-xs"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <select value={wrkDept} onChange={(e) => setWrkDept(e.target.value)} className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white">
                      {departments.map((d) => <option key={d.dept_code} value={d.dept_code}>{d.dept_code}: {d.short_name}</option>)}
                    </select>
                    <select value={wrkType} onChange={(e) => setWrkType(e.target.value as 'human_professional' | 'ai_worker')} className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white">
                      <option value="human_professional">Human Professional</option>
                      <option value="ai_worker">AI Worker</option>
                    </select>
                  </div>
                  <input value={wrkLabel} onChange={(e) => setWrkLabel(e.target.value)} placeholder="Role or Verified Professional Name" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <input value={wrkResp} onChange={(e) => setWrkResp(e.target.value)} placeholder="Assigned Operational Responsibility" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                  <button type="submit" disabled={!isAdmin} className="rounded-lg bg-[#F5B942] text-slate-950 font-bold px-4 py-2">Assign to Venture</button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: HUMAN APPROVAL WORKFLOWS & PERMANENT AUDIT HISTORY */}
        {tab === 'approvals-history' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-4">
              <h2 className="text-base font-semibold text-white">Mandatory Human Approval Queue ({approvals.length})</h2>
              <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
                {approvals.length === 0 ? (
                  <p className="text-slate-500">No approval requests queued.</p>
                ) : (
                  approvals.map((a) => (
                    <div key={String(a.approval_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3 space-y-2">
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-[#F5B942]">{String(a.approval_type)} · {String(a.status)}</span>
                        <span className="text-slate-400">{fmtUsd(a.capital_or_commit_usd)}</span>
                      </div>
                      <p className="font-semibold text-white">{String(a.title)}</p>
                      <p className="text-slate-400">{String(a.details)}</p>
                      {String(a.status) === 'pending' && isAdmin && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busyKey === `apr_${String(a.approval_uid)}`}
                            onClick={() => void callAdmin(`apr_${String(a.approval_uid)}`, `/api/empire/admin/approvals/${String(a.approval_uid)}/decide`, 'POST', { decision: 'approve' }, 'Approved! Venture & launch tasks activated.')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `apr_${String(a.approval_uid)}`}
                            onClick={() => void callAdmin(`apr_${String(a.approval_uid)}`, `/api/empire/admin/approvals/${String(a.approval_uid)}/decide`, 'POST', { decision: 'reject' }, 'Request rejected.')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-300 font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault();
                  const res = await callAdmin('req_apr', '/api/empire/admin/approvals', 'POST', {
                    approval_type: aprType,
                    venture_uid: activeVenture ? String(activeVenture.venture_uid) : '',
                    title: aprTitle,
                    capital_or_commit_usd: Number(aprUsd || 0),
                    details: aprDetails,
                  }, 'Governed approval request logged.');
                  if (res) { setAprTitle(''); setAprUsd(''); setAprDetails(''); }
                }}
                className="space-y-2 pt-3 border-t border-white/10 text-xs"
              >
                <p className="font-semibold text-slate-300">Request Human Sign-Off (Legal / Capital / Contracts)</p>
                <div className="grid grid-cols-2 gap-2">
                  <select value={aprType} onChange={(e) => setAprType(e.target.value)} className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white">
                    <option value="capital_deployment">Capital Deployment</option>
                    <option value="legal_registration">Legal Registration</option>
                    <option value="purchase_order">Inventory / Purchase</option>
                    <option value="supplier_contract">Supplier Contract</option>
                    <option value="financial_transfer">Financial Transfer</option>
                    <option value="major_external_commitment">Major Commitment</option>
                  </select>
                  <input type="number" min="0" value={aprUsd} onChange={(e) => setAprUsd(e.target.value)} placeholder="Amount USD" className="rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                </div>
                <input value={aprTitle} onChange={(e) => setAprTitle(e.target.value)} placeholder="Approval Title" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                <input value={aprDetails} onChange={(e) => setAprDetails(e.target.value)} placeholder="Evidence & rationale…" className="w-full rounded-lg border border-white/10 bg-[#10141F] px-3 py-2 text-white" />
                <button type="submit" disabled={!isAdmin} className="rounded-lg bg-[#F5B942] text-slate-950 font-bold px-4 py-2">Submit Request</button>
              </form>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0C1018] p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">Permanent Business History &amp; Audit Records ({data.history.length})</h2>
              <div className="space-y-2 max-h-[480px] overflow-y-auto text-xs">
                {data.history.map((h) => (
                  <div key={String(h.hist_uid)} className="rounded-xl border border-white/10 bg-[#10141F] p-3">
                    <div className="flex justify-between font-mono text-[10px] text-slate-400">
                      <span className="text-[#F5B942]">{String(h.actor)} · {String(h.event_type)}</span>
                      <span>{new Date(String(h.created_at)).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-200 mt-1">{String(h.summary)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
