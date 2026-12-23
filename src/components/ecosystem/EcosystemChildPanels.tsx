import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  computeAcquisitionFundSummary,
  computeTreasuryTotals,
  CORE_CHILD_REGISTRY,
  DEFAULT_REFERENCE_FX_RATES,
  ENTERPRISE_BUILDER_STEPS,
  getNextCustomChildNumber,
  type EcosystemDomain,
  type EcosystemRecord,
} from '../../services/firestoreEcosystem';
import type {
  WealthEmpireAsset,
  WealthEmpireAuditLog,
  WealthEmpireOpportunity,
} from '../../services/firestorePropertyEmpire';

export type EcoTabId =
  | 'command_center'
  | 'wealth_cycle'
  | 'child_08'
  | 'child_09'
  | 'child_10'
  | 'child_11'
  | 'child_12'
  | 'child_13'
  | 'child_14'
  | 'child_15'
  | 'child_16_plus';

interface EcosystemChildPanelsProps {
  activeTab: EcoTabId;
  ecoRecords: EcosystemRecord[];
  assets: WealthEmpireAsset[];
  opportunities: WealthEmpireOpportunity[];
  auditLogs: WealthEmpireAuditLog[];
  busy: boolean;
  onCreate: (input: Omit<EcosystemRecord, 'record_uid' | 'created_at' | 'updated_at'>) => Promise<void>;
  onUpdate: (rec: EcosystemRecord, patch: Partial<Omit<EcosystemRecord, 'record_uid' | 'created_at'>>) => Promise<void>;
  onOpenPropertyEmpire: () => void;
}

const fmtUsd = (n: number) => `$${Math.round(Number(n) || 0).toLocaleString('en-US')}`;

export function EcosystemChildPanels({
  activeTab,
  ecoRecords,
  assets,
  opportunities,
  auditLogs,
  busy,
  onCreate,
  onUpdate,
  onOpenPropertyEmpire,
}: EcosystemChildPanelsProps) {
  const [allocPct, setAllocPct] = useState(50);

  // Child 8 Treasury form
  const [trForm, setTrForm] = useState({
    child_id: 'CHILD-06',
    category: 'revenue',
    title: '',
    amount_usd: '',
    cost_usd: '',
    currency: 'USD',
    is_realized_cash: false,
    eliminated_intercompany: false,
    evidence_ref: '',
  });

  // Child 9 Landed Cost calculator
  const [landed, setLanded] = useState({
    buy: '1000',
    transport: '120',
    customs: '80',
    tax: '150',
    ops: '40',
    sell: '1650',
  });

  // Shared domain entry form (Children 9–15)
  const [itemForm, setItemForm] = useState({
    title: '',
    category: '',
    counterparty: '',
    source_name: '',
    amount_usd: '',
    cost_usd: '',
    status: '',
    risk_level: 'medium',
    notes: '',
    next_action: '',
  });

  // Child 16+ Custom child proposal form
  const [customForm, setCustomForm] = useState({
    name: '',
    mission: '',
    responsibilities: '',
    kpi_target: '',
    budget_cap_usd: '0',
    permissions_note: 'Advisory & research only; owner authorization required to spend or sign.',
  });

  // Task / Approval form
  const [taskForm, setTaskForm] = useState({
    domain: 'owner_task' as 'owner_task' | 'approval_request',
    child_id: 'CHILD-06',
    title: '',
    status: 'scheduled',
    scheduled_for: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const treasury = useMemo(() => computeTreasuryTotals(ecoRecords), [ecoRecords]);
  const fund = useMemo(() => computeAcquisitionFundSummary(ecoRecords), [ecoRecords]);
  const customChildren = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'custom_child'),
    [ecoRecords],
  );
  const acquiredAssets = useMemo(
    () => assets.filter((a) => a.is_acquired && !a.is_disposed),
    [assets],
  );
  const portfolioValue = useMemo(
    () => acquiredAssets.reduce((s, a) => s + (a.current_market_value_usd || 0), 0),
    [acquiredAssets],
  );
  const pendingApprovals = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'approval_request' && r.status === 'pending'),
    [ecoRecords],
  );
  const failedTasks = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'owner_task' && r.status === 'failed'),
    [ecoRecords],
  );
  const nextTasks = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'owner_task' && (r.status === 'scheduled' || r.status === 'in_progress')),
    [ecoRecords],
  );
  const venturesOperating = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'enterprise_venture' && r.status !== 'paused').length,
    [ecoRecords],
  );
  const activeChildrenCount =
    CORE_CHILD_REGISTRY.length + customChildren.filter((c) => c.status === 'active').length;

  const submitSimpleItem = async (
    e: React.FormEvent,
    domain: EcosystemDomain,
    childId: string,
    defaultStatus: string,
    defaultCategory: string,
  ) => {
    e.preventDefault();
    if (!itemForm.title.trim()) return;
    await onCreate({
      domain,
      child_id: childId,
      title: itemForm.title.trim(),
      category: itemForm.category.trim() || defaultCategory,
      counterparty: itemForm.counterparty.trim() || undefined,
      source_name: itemForm.source_name.trim() || undefined,
      amount_usd: Number(itemForm.amount_usd) || 0,
      cost_usd: Number(itemForm.cost_usd) || 0,
      status: itemForm.status.trim() || defaultStatus,
      risk_level: domain === 'risk_alert' ? itemForm.risk_level : undefined,
      notes: itemForm.notes.trim() || undefined,
      next_action: itemForm.next_action.trim() || undefined,
    });
    setItemForm({
      title: '',
      category: '',
      counterparty: '',
      source_name: '',
      amount_usd: '',
      cost_usd: '',
      status: '',
      risk_level: 'medium',
      notes: '',
      next_action: '',
    });
  };

  // ==================== PART L: OWNER'S COMMAND CENTER ====================
  if (activeTab === 'command_center') {
    const today = new Date().toISOString().slice(0, 10);
    const totalOpps =
      opportunities.length +
      ecoRecords.filter((r) => ['zero_cap_property', 'trade_opp', 'infra_project'].includes(r.domain)).length;
    const kpis = [
      { n: '01', label: 'Total Active AI Children', value: String(activeChildrenCount) },
      { n: '02', label: 'Revenue Generated Today', value: fmtUsd(treasury.revenueToday) },
      { n: '03', label: 'Revenue This Month', value: fmtUsd(treasury.revenueThisMonth) },
      { n: '04', label: 'Actual Cash Received', value: fmtUsd(treasury.realizedCashReceived) },
      { n: '05', label: 'Net Profit (Cleared − Exp)', value: fmtUsd(treasury.netProfit) },
      { n: '06', label: 'Acquisition Fund Balance', value: fmtUsd(fund.availableBalance) },
      { n: '07', label: 'Property Portfolio Value', value: fmtUsd(portfolioValue) },
      { n: '08', label: 'Verified Acquired Assets', value: String(acquiredAssets.length) },
      { n: '09', label: 'Opportunities Discovered', value: String(totalOpps) },
      { n: '10', label: 'Businesses Operating (C14)', value: String(venturesOperating) },
      { n: '11', label: 'Pending Owner Approvals', value: String(pendingApprovals.length) },
      { n: '12', label: 'Failed Tasks / Recovery', value: String(failedTasks.length) },
      { n: '13', label: 'Next Scheduled Activities', value: String(nextTasks.length) },
    ];

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {kpis.map((k) => (
            <div key={k.n} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-3.5">
              <div className="text-[10px] font-mono text-[#6B746E] dark:text-[#8E9B93]">
                {k.n} · {k.label}
              </div>
              <div className="text-xl font-mono tabular-nums font-semibold mt-1">{k.value}</div>
            </div>
          ))}
        </div>

        {/* Log real owner task or approval request */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!taskForm.title.trim()) return;
            await onCreate({
              domain: taskForm.domain,
              child_id: taskForm.child_id,
              title: taskForm.title.trim(),
              status: taskForm.domain === 'approval_request' ? 'pending' : taskForm.status,
              scheduled_for: taskForm.scheduled_for,
              notes: taskForm.notes.trim() || undefined,
            });
            setTaskForm((p) => ({ ...p, title: '', notes: '' }));
          }}
          className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3"
        >
          <div className="text-xs font-semibold">Add Operational Task or Owner Approval Item ({today})</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <select value={taskForm.domain} onChange={(e) => setTaskForm({ ...taskForm, domain: e.target.value as 'owner_task' | 'approval_request' })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
              <option value="owner_task">Scheduled / Failed Task</option>
              <option value="approval_request">Pending Owner Approval</option>
            </select>
            <select value={taskForm.child_id} onChange={(e) => setTaskForm({ ...taskForm, child_id: e.target.value })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
              {CORE_CHILD_REGISTRY.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.name}</option>)}
              {customChildren.map((c) => <option key={c.record_uid} value={c.child_id}>{c.child_id} · {c.title}</option>)}
            </select>
            <input required placeholder="Task / Approval Description *" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input type="date" value={taskForm.scheduled_for} onChange={(e) => setTaskForm({ ...taskForm, scheduled_for: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <button type="submit" disabled={busy} className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
              Save Item
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2.5">
            <div className="text-xs font-semibold">Pending Owner Approvals ({pendingApprovals.length})</div>
            {pendingApprovals.length === 0 ? (
              <p className="text-xs text-[#6B746E] dark:text-[#8E9B93]">Zero pending commitments requiring sign-off.</p>
            ) : (
              pendingApprovals.map((a) => (
                <div key={a.record_uid} className="p-3 rounded-lg border border-[#C5A059]/35 bg-[#F7F4EE]/60 dark:bg-[#0B100D] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-[#A48136] dark:text-[#DFC48C]">{a.child_id}</div>
                    <div className="font-medium truncate">{a.title}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" disabled={busy} onClick={() => void onUpdate(a, { status: 'approved' })} className="px-2.5 py-1 rounded bg-[#0F291E] text-[#DFC48C] text-[11px] font-semibold cursor-pointer">Approve</button>
                    <button type="button" disabled={busy} onClick={() => void onUpdate(a, { status: 'rejected' })} className="px-2.5 py-1 rounded border border-[#141916]/20 dark:border-white/20 text-[11px] cursor-pointer">Reject</button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2.5">
            <div className="text-xs font-semibold">Scheduled Activities &amp; Failed Task Recovery</div>
            {[...failedTasks, ...nextTasks].length === 0 ? (
              <p className="text-xs text-[#6B746E] dark:text-[#8E9B93]">No scheduled or failed tasks logged. Real status only — no simulated activity.</p>
            ) : (
              [...failedTasks, ...nextTasks].slice(0, 8).map((t) => (
                <div key={t.record_uid} className="p-3 rounded-lg border border-[#141916]/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className={`font-mono text-[10px] uppercase ${t.status === 'failed' ? 'text-red-600 dark:text-red-400' : 'text-[#6B746E] dark:text-[#8E9B93]'}`}>
                      {t.child_id} · {t.status} · {t.scheduled_for || '—'}
                    </div>
                    <div className="font-medium truncate">{t.title}</div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {t.status === 'failed' ? (
                      <button type="button" disabled={busy} onClick={() => void onUpdate(t, { status: 'scheduled' })} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-amber-500/50 text-[11px] cursor-pointer">
                        <RefreshCw className="w-3 h-3" />Retry
                      </button>
                    ) : (
                      <>
                        <button type="button" disabled={busy} onClick={() => void onUpdate(t, { status: 'completed' })} className="px-2 py-1 rounded bg-[#0F291E] text-[#DFC48C] text-[11px] cursor-pointer">Done</button>
                        <button type="button" disabled={busy} onClick={() => void onUpdate(t, { status: 'failed' })} className="px-2 py-1 rounded border border-red-500/40 text-red-600 dark:text-red-400 text-[11px] cursor-pointer">Fail</button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2">
          <div className="text-xs font-semibold">Permanent Audit Trail (Latest {Math.min(10, auditLogs.length)})</div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#6B746E] dark:text-[#8E9B93]">Audit trail populates automatically on every Firestore write.</p>
          ) : (
            auditLogs.slice(0, 10).map((log) => (
              <div key={log.log_uid} className="py-2 border-b last:border-b-0 border-[#141916]/8 dark:border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="truncate"><strong className="font-mono text-[10px] text-[#A48136] dark:text-[#DFC48C] mr-2">{log.action_type}</strong>{log.summary}</span>
                <span className="font-mono text-[10px] text-[#6B746E] dark:text-[#8E9B93] shrink-0">{log.created_at.slice(0, 16).replace('T', ' ')}</span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // ==================== PART K: CONTINUOUS WEALTH CYCLE ====================
  if (activeTab === 'wealth_cycle') {
    const allocUsd = Math.max(0, Math.round((treasury.netProfit * allocPct) / 100));
    const steps = [
      { s: '01', name: 'Discover Opportunity', metric: `${opportunities.length + ecoRecords.filter((r) => ['zero_cap_property', 'trade_opp', 'infra_project'].includes(r.domain)).length} logged` },
      { s: '02', name: 'Validate Demand', metric: `${opportunities.filter((o) => o.workflow_stage !== 'DISCOVERED').length} screened` },
      { s: '03', name: 'Build Product / Service', metric: `${ecoRecords.filter((r) => r.domain === 'enterprise_venture' || r.domain === 'ip_asset').length} items` },
      { s: '04', name: 'Find Customer', metric: `${ecoRecords.filter((r) => r.domain === 'distribution_lead').length} leads` },
      { s: '05', name: 'Generate Real Revenue', metric: fmtUsd(treasury.grossRevenueAll) },
      { s: '06', name: 'Record Received Money', metric: fmtUsd(treasury.realizedCashReceived) },
      { s: '07', name: 'Pay Approved Expenses', metric: fmtUsd(treasury.expenses) },
      { s: '08', name: 'Calculate Net Profit', metric: fmtUsd(treasury.netProfit) },
      { s: '09', name: `Allocate Approved Share (${allocPct}%)`, metric: `${fmtUsd(allocUsd)} plan` },
      { s: '10', name: 'Build Acquisition Capital', metric: fmtUsd(fund.availableBalance) },
      { s: '11', name: 'Acquire Real Assets', metric: `${acquiredAssets.length} owned` },
      { s: '12', name: 'Document Ownership', metric: `${acquiredAssets.length} #IDs` },
      { s: '13', name: 'Generate Additional Income', metric: `${fmtUsd(acquiredAssets.reduce((s, a) => s + (a.monthly_income_usd || 0), 0))}/mo` },
      { s: '14', name: 'Repeat & Expand (Child 16+)', metric: `${activeChildrenCount} children` },
    ];
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#C5A059]/40 bg-[#0B1F17] text-[#F7F4EE] p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#DFC48C]">Part K · Zero-Capital → Compounding Growth</div>
            <h2 className="text-lg font-semibold mt-0.5">The 14-Stage Continuous Wealth Cycle</h2>
          </div>
          <button type="button" onClick={onOpenPropertyEmpire} className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#C5A059] text-[#0B100D] whitespace-nowrap shrink-0 cursor-pointer">
            <span>Open Child 6 Property Register</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {steps.map((st) => (
            <div key={st.s} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-1">
              <div className="text-[10px] font-mono text-[#A48136] dark:text-[#DFC48C]">STAGE {st.s}</div>
              <div className="text-xs font-semibold">{st.name}</div>
              <div className="text-lg font-mono tabular-nums font-semibold text-[#0F291E] dark:text-[#6FB5AC]">{st.metric}</div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold">Planning Allocation Slider: <span className="font-mono text-[#A48136] dark:text-[#DFC48C]">{allocPct}%</span></span>
          <input type="range" min={0} max={100} step={5} value={allocPct} onChange={(e) => setAllocPct(Number(e.target.value))} className="flex-1 min-w-[180px] accent-[#C5A059]" />
          <span className="text-[#6B746E] dark:text-[#8E9B93]">Planning only — never authorizes transfers</span>
        </div>
      </div>
    );
  }

  // ==================== CHILD 8: GLOBAL CAPITAL & TREASURY ====================
  if (activeTab === 'child_08') {
    const ledger = ecoRecords.filter((r) => r.domain === 'treasury_ledger');
    const byChild = [...CORE_CHILD_REGISTRY.map((c) => c.id), ...customChildren.map((c) => c.child_id)].map((id) => {
      const rows = ledger.filter((r) => r.child_id === id && !r.eliminated_intercompany);
      const rev = rows.filter((r) => r.category !== 'expense').reduce((s, r) => s + (r.amount_usd || 0), 0);
      const cash = rows.filter((r) => r.is_realized_cash && r.category !== 'expense').reduce((s, r) => s + (r.amount_usd || 0), 0);
      const exp = rows.reduce((s, r) => s + (r.category === 'expense' ? r.amount_usd || 0 : r.cost_usd || 0), 0);
      return { id, rev, cash, exp, net: cash - exp };
    }).filter((x) => x.rev > 0 || x.exp > 0 || ['CHILD-06', 'CHILD-08', 'CHILD-09'].includes(x.id));

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4"><div className="text-[10px] font-mono uppercase text-[#6B746E]">Gross Revenue (Unique)</div><div className="text-xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(treasury.grossRevenueAll)}</div></div>
          <div className="rounded-xl border border-[#0F291E]/30 dark:border-[#6FB5AC]/35 bg-white dark:bg-[#111B16] p-4"><div className="text-[10px] font-mono uppercase text-[#6B746E]">Cleared Cash Received</div><div className="text-xl font-mono tabular-nums font-semibold mt-1 text-[#0F291E] dark:text-[#6FB5AC]">{fmtUsd(treasury.realizedCashReceived)}</div></div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4"><div className="text-[10px] font-mono uppercase text-[#6B746E]">Operating Expenses</div><div className="text-xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(treasury.expenses)}</div></div>
          <div className="rounded-xl border border-[#C5A059]/45 bg-white dark:bg-[#111B16] p-4"><div className="text-[10px] font-mono uppercase text-[#A48136] dark:text-[#DFC48C]">Net Profit (Elim: {treasury.eliminatedIntercompanyCount})</div><div className="text-xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(treasury.netProfit)}</div></div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!trForm.title.trim() || !trForm.amount_usd) return;
            await onCreate({
              domain: 'treasury_ledger',
              child_id: trForm.child_id,
              category: trForm.category,
              title: trForm.title.trim(),
              status: trForm.is_realized_cash ? 'cleared_cash' : 'accrued_not_cash',
              amount_usd: Number(trForm.amount_usd) || 0,
              cost_usd: Number(trForm.cost_usd) || 0,
              currency: trForm.currency,
              is_realized_cash: trForm.is_realized_cash,
              eliminated_intercompany: trForm.eliminated_intercompany,
              evidence_ref: trForm.evidence_ref.trim() || undefined,
            });
            setTrForm((p) => ({ ...p, title: '', amount_usd: '', cost_usd: '', evidence_ref: '' }));
          }}
          className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3"
        >
          <div className="text-xs font-semibold">Record Per-Child Ledger Entry (Anti Double-Counting)</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <select value={trForm.child_id} onChange={(e) => setTrForm({ ...trForm, child_id: e.target.value })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
              {CORE_CHILD_REGISTRY.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
              {customChildren.map((c) => <option key={c.record_uid} value={c.child_id}>{c.child_id}</option>)}
            </select>
            <select value={trForm.category} onChange={(e) => setTrForm({ ...trForm, category: e.target.value })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
              <option value="revenue">Revenue</option>
              <option value="commission">Commission</option>
              <option value="expense">Expense</option>
              <option value="investment_return">Investment Return</option>
            </select>
            <input required placeholder="Description *" value={trForm.title} onChange={(e) => setTrForm({ ...trForm, title: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input required type="number" min={0} step="0.01" placeholder="Amount USD *" value={trForm.amount_usd} onChange={(e) => setTrForm({ ...trForm, amount_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Bank / Invoice Ref" value={trForm.evidence_ref} onChange={(e) => setTrForm({ ...trForm, evidence_ref: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <button type="submit" disabled={busy} className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">Log Ledger</button>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={trForm.is_realized_cash} onChange={(e) => setTrForm({ ...trForm, is_realized_cash: e.target.checked })} />Cleared cash actually received</label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={trForm.eliminated_intercompany} onChange={(e) => setTrForm({ ...trForm, eliminated_intercompany: e.target.checked })} />Internal transfer (exclude from consolidated revenue)</label>
          </div>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2 text-xs">
            <div className="font-semibold">Department Profit Comparison (Separate Ledgers)</div>
            {byChild.map((row) => (
              <div key={row.id} className="py-2 border-b last:border-b-0 border-[#141916]/8 dark:border-white/8 flex items-center justify-between">
                <span className="font-mono font-semibold">{row.id}</span>
                <span className="font-mono tabular-nums text-[#6B746E] dark:text-[#8E9B93]">Rev {fmtUsd(row.rev)} · Cash {fmtUsd(row.cash)} · Exp {fmtUsd(row.exp)} · Net <strong className="text-[#141916] dark:text-[#F2EEE6]">{fmtUsd(row.net)}</strong></span>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2 text-xs">
            <div className="font-semibold">Currency &amp; Exchange-Rate Monitor</div>
            {DEFAULT_REFERENCE_FX_RATES.map((fx) => (
              <div key={fx.code} className="py-2 border-b last:border-b-0 border-[#141916]/8 dark:border-white/8 flex items-center justify-between">
                <span className="font-mono font-semibold">{fx.code}</span>
                <span className="text-[#6B746E] dark:text-[#8E9B93]">{fx.perUsd} per USD · {fx.note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== CHILD 9: GLOBAL COMMERCE & TRADE ====================
  if (activeTab === 'child_09') {
    const items = ecoRecords.filter((r) => r.domain === 'trade_opp');
    const totalCost =
      (Number(landed.buy) || 0) +
      (Number(landed.transport) || 0) +
      (Number(landed.customs) || 0) +
      (Number(landed.tax) || 0) +
      (Number(landed.ops) || 0);
    const netMargin = (Number(landed.sell) || 0) - totalCost;
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#C5A059]/40 bg-white dark:bg-[#111B16] p-4 space-y-3 text-xs">
          <div className="font-semibold">Landed Cost &amp; Cross-Border Margin Calculator (Zero-Inventory Priority)</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {[
              ['buy', 'Supplier Cost'],
              ['transport', 'Transport'],
              ['customs', 'Customs'],
              ['tax', 'Tax'],
              ['ops', 'Ops / Fees'],
              ['sell', 'Sale Price'],
            ].map(([k, lbl]) => (
              <label key={k} className="space-y-1">
                <span className="text-[10px] text-[#6B746E]">{lbl}</span>
                <input
                  type="number"
                  min={0}
                  value={landed[k as keyof typeof landed]}
                  onChange={(e) => setLanded({ ...landed, [k]: e.target.value })}
                  className="w-full h-8 px-2 font-mono tabular-nums rounded bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                />
              </label>
            ))}
            <div className="flex flex-col justify-end">
              <span className="text-[10px] text-[#6B746E]">Est. Margin</span>
              <span className={`font-mono tabular-nums text-base font-semibold ${netMargin >= 0 ? 'text-[#0F291E] dark:text-[#6FB5AC]' : 'text-red-600'}`}>{fmtUsd(netMargin)}</span>
            </div>
          </div>
        </div>
        {renderDomainModule('trade_opp', 'CHILD-09', 'sourcing_commission', 'Global Trade Opportunity', 'buyer_supplier_match', items)}
      </div>
    );
  }

  // ==================== CHILD 10–15 SPECIALIZED MODULES ====================
  const mapConfig: Partial<Record<EcoTabId, { domain: EcosystemDomain; childId: string; status: string; category: string; placeholder: string; notice?: string }>> = {
    child_10: { domain: 'infra_project', childId: 'CHILD-10', status: 'researching', category: 'solar_renewable', placeholder: 'Solar, energy storage, water, building material, or ag-infra project' },
    child_11: { domain: 'ip_asset', childId: 'CHILD-11', status: 'in_development', category: 'software_platform', placeholder: 'Software, subscription, research, tool, brand, or licensed IP' },
    child_12: { domain: 'distribution_lead', childId: 'CHILD-12', status: 'lead_identified', category: 'wholesale_channel', placeholder: 'Manufacturer, wholesaler, distributor, logistics, or commission agent' },
    child_13: { domain: 'rd_concept', childId: 'CHILD-13', status: 'concept_only', category: 'emerging_tech', placeholder: 'Research concept, automation idea, or prototype', notice: 'Honesty rule: Never claim an invention exists until it has actually been developed and tested.' },
    child_14: { domain: 'enterprise_venture', childId: 'CHILD-14', status: ENTERPRISE_BUILDER_STEPS[0], category: 'low_cost_launch', placeholder: 'New income-producing business concept' },
    child_15: { domain: 'risk_alert', childId: 'CHILD-15', status: 'open_watch', category: 'legal_compliance', placeholder: 'Risk, compliance gap, fraud alert, loss, liability, or failed project', notice: 'Transparency rule: Never conceal losses, liabilities, or failed projects.' },
  };

  if (mapConfig[activeTab]) {
    const cfg = mapConfig[activeTab]!;
    const rows = ecoRecords.filter((r) => r.domain === cfg.domain);
    return (
      <div className="space-y-5">
        {cfg.notice && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-[#C5A059]/12 border border-[#C5A059]/40 text-xs">
            <ShieldAlert className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C] shrink-0 mt-0.5" />
            <span>{cfg.notice}</span>
          </div>
        )}
        {activeTab === 'child_14' && (
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
            {ENTERPRISE_BUILDER_STEPS.map((st) => (
              <div key={st} className="p-2 rounded bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/8 dark:border-white/8 font-medium">{st}</div>
            ))}
          </div>
        )}
        {renderDomainModule(cfg.domain, cfg.childId, cfg.category, cfg.placeholder, cfg.status, rows)}
      </div>
    );
  }

  // ==================== CHILD 16+: INFINITE SPECIALIZATION ENGINE ====================
  const nextNum = getNextCustomChildNumber(ecoRecords);
  const nextId = `CHILD-${nextNum}`;
  const submitCustomChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customForm.name.trim() || !customForm.mission.trim()) return;
    await onCreate({
      domain: 'custom_child',
      child_id: nextId,
      title: customForm.name.trim(),
      mission: customForm.mission.trim(),
      responsibilities: customForm.responsibilities.trim() || undefined,
      kpi_target: customForm.kpi_target.trim() || undefined,
      budget_cap_usd: Number(customForm.budget_cap_usd) || 0,
      permissions_note: customForm.permissions_note.trim(),
      status: 'proposed',
    });
    setCustomForm((p) => ({ ...p, name: '', mission: '', responsibilities: '', kpi_target: '', budget_cap_usd: '0' }));
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#C5A059]/45 bg-[#0B1F17] text-[#F7F4EE] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#DFC48C] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />No Fixed Maximum · Next Auto ID: {nextId}
          </div>
          <h2 className="text-lg font-semibold mt-0.5">Infinite Specialization Engine (Child 16 Onward)</h2>
          <p className="text-xs text-[#CFD8D3] mt-0.5">Propose only genuinely distinct, commercially worthwhile specialized AI children — zero duplicates.</p>
        </div>
        <div className="text-right font-mono">
          <div className="text-[10px] text-[#9AB5A8]">Total Active</div>
          <div className="text-2xl tabular-nums font-semibold text-[#DFC48C]">{activeChildrenCount}</div>
        </div>
      </div>

      <form onSubmit={submitCustomChild} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3 text-xs">
        <div className="font-semibold">Propose Specialized Child ({nextId})</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <input required placeholder="Specialized Child Name *" value={customForm.name} onChange={(e) => setCustomForm({ ...customForm, name: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
          <input required placeholder="Independent Mission (Capability Gap) *" value={customForm.mission} onChange={(e) => setCustomForm({ ...customForm, mission: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
          <input placeholder="Measurable Revenue / Value KPI" value={customForm.kpi_target} onChange={(e) => setCustomForm({ ...customForm, kpi_target: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
          <input placeholder="Core Responsibilities" value={customForm.responsibilities} onChange={(e) => setCustomForm({ ...customForm, responsibilities: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
          <input type="number" min={0} placeholder="Budget Cap USD (0 default)" value={customForm.budget_cap_usd} onChange={(e) => setCustomForm({ ...customForm, budget_cap_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
          <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 h-9 px-3 font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
            <Plus className="w-3.5 h-3.5" />Propose {nextId}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {customChildren.length === 0 ? (
          <div className="md:col-span-2 rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-8 text-center text-xs text-[#6B746E] dark:text-[#8E9B93]">
            No Child 16+ specialized children created yet. Core Children 1–15 are preserved above.
          </div>
        ) : (
          customChildren.map((c) => (
            <div key={c.record_uid} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold inline-flex items-center gap-1.5"><Cpu className="w-3.5 h-3.5 text-[#A48136] dark:text-[#DFC48C]" />{c.child_id} · {c.title}</span>
                <span className="font-mono text-[10px] uppercase text-[#0F291E] dark:text-[#6FB5AC]">{c.status}</span>
              </div>
              <p className="text-[#4F5852] dark:text-[#C9D1CC]">{c.mission}</p>
              <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">KPI: {c.kpi_target || 'Define before activation'} · Budget Cap: {fmtUsd(c.budget_cap_usd || 0)}</div>
              <div className="flex gap-2 pt-1">
                {c.status !== 'active' && (
                  <button type="button" disabled={busy} onClick={() => void onUpdate(c, { status: 'active' })} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F291E] text-[#DFC48C] font-semibold cursor-pointer">
                    <CheckCircle2 className="w-3 h-3" />Activate
                  </button>
                )}
                {c.status === 'active' && (
                  <button type="button" disabled={busy} onClick={() => void onUpdate(c, { status: 'paused' })} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-500/50 text-amber-700 dark:text-amber-300 cursor-pointer">
                    <AlertTriangle className="w-3 h-3" />Pause
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => void onUpdate(c, { status: 'retired' })} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#141916]/15 dark:border-white/15 cursor-pointer">
                  <XCircle className="w-3 h-3" />Retire
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  function renderDomainModule(
    domain: EcosystemDomain,
    childId: string,
    defaultCategory: string,
    titlePlaceholder: string,
    defaultStatus: string,
    rows: EcosystemRecord[],
  ) {
    return (
      <div className="space-y-4">
        <form
          onSubmit={(e) => void submitSimpleItem(e, domain, childId, defaultStatus, defaultCategory)}
          className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3 text-xs"
        >
          <div className="font-semibold">Log Record — {childId}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input required placeholder={`${titlePlaceholder} *`} value={itemForm.title} onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Category / Type" value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Counterparty / Partner" value={itemForm.counterparty} onChange={(e) => setItemForm({ ...itemForm, counterparty: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input type="number" min={0} placeholder="Est. Value / Rev (USD)" value={itemForm.amount_usd} onChange={(e) => setItemForm({ ...itemForm, amount_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input type="number" min={0} placeholder="Cost / Liability (USD)" value={itemForm.cost_usd} onChange={(e) => setItemForm({ ...itemForm, cost_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Source / Reference" value={itemForm.source_name} onChange={(e) => setItemForm({ ...itemForm, source_name: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            {domain === 'risk_alert' ? (
              <select value={itemForm.risk_level} onChange={(e) => setItemForm({ ...itemForm, risk_level: e.target.value })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
                <option value="low">Low Risk</option>
                <option value="medium">Medium Risk</option>
                <option value="high">High Risk</option>
                <option value="critical">Critical Risk (Escalate)</option>
              </select>
            ) : (
              <input placeholder="Next Action" value={itemForm.next_action} onChange={(e) => setItemForm({ ...itemForm, next_action: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            )}
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 h-9 px-3 font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
              <Plus className="w-3.5 h-3.5" />Save Record
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-[#6B746E] dark:text-[#8E9B93]">No records logged yet for {childId}.</div>
          ) : (
            rows.map((r) => (
              <div key={r.record_uid} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase text-[#A48136] dark:text-[#DFC48C]">
                    {r.status.replace(/_/g, ' ')} {r.risk_level ? `· ${r.risk_level} risk` : ''} · {r.category}
                  </div>
                  <div className="font-semibold mt-0.5">{r.title}</div>
                  <div className="text-[#6B746E] dark:text-[#8E9B93]">
                    {r.counterparty ? `${r.counterparty} · ` : ''}Val/Rev {fmtUsd(r.amount_usd || 0)} · Cost/Liab {fmtUsd(r.cost_usd || 0)}
                    {r.source_name ? ` · Source: ${r.source_name}` : ''}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#6B746E] dark:text-[#8E9B93] shrink-0">{r.updated_at.slice(0, 10)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }
}
