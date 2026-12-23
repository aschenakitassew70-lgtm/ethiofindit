import { CheckCircle2, ExternalLink, MapPin, Plus, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  computeAcquisitionFundSummary,
  computeTreasuryTotals,
  ZERO_CAPITAL_PROPERTY_PATHWAYS,
  type EcosystemRecord,
} from '../../services/firestoreEcosystem';
import type {
  WealthEmpireAsset,
  WealthEmpireDocument,
  WealthEmpireOpportunity,
} from '../../services/firestorePropertyEmpire';

interface Child6ExpansionPanelsProps {
  mode: 'zero_cap_phase1' | 'acquisition_fund' | 'global_property_map';
  ecoRecords: EcosystemRecord[];
  assets: WealthEmpireAsset[];
  opportunities: WealthEmpireOpportunity[];
  documents: WealthEmpireDocument[];
  busy: boolean;
  onCreateEco: (input: Omit<EcosystemRecord, 'record_uid' | 'created_at' | 'updated_at'>) => Promise<void>;
  onUpdateEco: (rec: EcosystemRecord, patch: Partial<Omit<EcosystemRecord, 'record_uid' | 'created_at'>>) => Promise<void>;
  onOpenAsset: (asset: WealthEmpireAsset) => void;
}

const fmtUsd = (n: number) => `$${Math.round(Number(n) || 0).toLocaleString('en-US')}`;

export function Child6ExpansionPanels({
  mode,
  ecoRecords,
  assets,
  opportunities,
  documents,
  busy,
  onCreateEco,
  onUpdateEco,
  onOpenAsset,
}: Child6ExpansionPanelsProps) {
  const [allocationPct, setAllocationPct] = useState(50);

  // Zero-Capital form
  const [zcForm, setZcForm] = useState({
    title: '',
    category: ZERO_CAPITAL_PROPERTY_PATHWAYS[0] as string,
    counterparty: '',
    source_name: '',
    source_url: '',
    amount_usd: '',
    notes: '',
  });

  // Acquisition Fund form
  const [fundForm, setFundForm] = useState({
    category: 'actual_received',
    title: '',
    amount_usd: '',
    evidence_ref: '',
    notes: '',
  });

  const zeroCapDeals = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'zero_cap_property'),
    [ecoRecords],
  );
  const fundEntries = useMemo(
    () => ecoRecords.filter((r) => r.domain === 'acquisition_fund'),
    [ecoRecords],
  );
  const fundSummary = useMemo(() => computeAcquisitionFundSummary(ecoRecords), [ecoRecords]);
  const treasury = useMemo(() => computeTreasuryTotals(ecoRecords), [ecoRecords]);

  // Phase 1: Zero-Capital Property Acquisition
  if (mode === 'zero_cap_phase1') {
    const submitZeroCap = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!zcForm.title.trim()) return;
      await onCreateEco({
        domain: 'zero_cap_property',
        child_id: 'CHILD-06',
        title: zcForm.title.trim(),
        category: zcForm.category,
        status: 'proposed_terms_only',
        counterparty: zcForm.counterparty.trim() || undefined,
        source_name: zcForm.source_name.trim() || 'Direct Scout',
        source_url: zcForm.source_url.trim() || undefined,
        amount_usd: Number(zcForm.amount_usd) || 0,
        is_realized_cash: false,
        notes: zcForm.notes.trim() || undefined,
        next_action: 'Negotiate proposed terms only — owner authorization required before commitment.',
      });
      setZcForm((p) => ({ ...p, title: '', counterparty: '', source_url: '', amount_usd: '', notes: '' }));
    };

    return (
      <div className="space-y-5">
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#C5A059]/12 border border-[#C5A059]/40 text-xs leading-relaxed">
          <ShieldAlert className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C] shrink-0 mt-0.5" />
          <p>
            <strong>Zero-Capital Operating Rule:</strong> Do not wait for acquisition capital. Negotiate{' '}
            <strong>proposed terms only</strong> until owner <strong>ASCHENAKI TASSEW ANDARGE</strong> authorizes any binding commitment.
          </p>
        </div>

        <form onSubmit={submitZeroCap} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3">
          <div className="text-xs font-semibold">Log Zero-Capital Property Opportunity (12 Pathways)</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            <select
              value={zcForm.category}
              onChange={(e) => setZcForm({ ...zcForm, category: e.target.value })}
              className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            >
              {ZERO_CAPITAL_PROPERTY_PATHWAYS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <input required placeholder="Opportunity Title *" value={zcForm.title} onChange={(e) => setZcForm({ ...zcForm, title: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Owner / Counterparty" value={zcForm.counterparty} onChange={(e) => setZcForm({ ...zcForm, counterparty: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Source Name" value={zcForm.source_name} onChange={(e) => setZcForm({ ...zcForm, source_name: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input type="number" min={0} placeholder="Est. Commission / Fee (USD)" value={zcForm.amount_usd} onChange={(e) => setZcForm({ ...zcForm, amount_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>Log Deal</span>
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ZERO_CAPITAL_PROPERTY_PATHWAYS.map((pathway, idx) => {
            const count = zeroCapDeals.filter((d) => d.category === pathway).length;
            return (
              <div key={pathway} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-3.5 flex items-start justify-between gap-2 text-xs">
                <div>
                  <div className="font-mono text-[10px] text-[#A48136] dark:text-[#DFC48C]">PATHWAY {String(idx + 1).padStart(2, '0')}</div>
                  <div className="font-medium mt-0.5 leading-snug">{pathway}</div>
                </div>
                <span className="font-mono text-sm tabular-nums font-semibold shrink-0">{count}</span>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] divide-y divide-[#141916]/8 dark:divide-white/8">
          {zeroCapDeals.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B746E] dark:text-[#8E9B93]">
              No zero-capital property deals logged yet. Use the form above to track real owner outreach and commission proposals.
            </div>
          ) : (
            zeroCapDeals.map((d) => (
              <div key={d.record_uid} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-[#A48136] dark:text-[#DFC48C]">
                    {d.status.replace(/_/g, ' ').toUpperCase()} · {d.category}
                  </div>
                  <div className="font-semibold mt-0.5">{d.title}</div>
                  <div className="text-[#6B746E] dark:text-[#8E9B93] mt-0.5">
                    {d.counterparty || 'Owner TBD'} · Source: {d.source_name || '—'} · Est. Fee {fmtUsd(d.amount_usd || 0)} (not received cash)
                  </div>
                </div>
                <select
                  value={d.status}
                  disabled={busy}
                  onChange={(e) => void onUpdateEco(d, { status: e.target.value })}
                  className="h-8 px-2 text-[11px] rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 shrink-0"
                >
                  <option value="proposed_terms_only">Proposed Terms Only</option>
                  <option value="seller_contacted">Seller Contacted</option>
                  <option value="partnership_proposed">Partnership Proposed</option>
                  <option value="under_verification">Under Verification</option>
                  <option value="awaiting_owner_auth">Awaiting Owner Auth</option>
                  <option value="closed_won">Closed (Record Cash in Fund)</option>
                </select>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Phase 2–3: Dedicated Property Acquisition Fund + Reinvestment Allocation Planner
  if (mode === 'acquisition_fund') {
    const proposedAllocationUsd = Math.max(0, Math.round((treasury.netProfit * allocationPct) / 100));
    const budgetFitOpps = opportunities.filter(
      (o) => (o.asking_price_usd || 0) > 0 && (o.asking_price_usd || 0) <= Math.max(0, fundSummary.availableBalance),
    );

    const submitFund = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!fundForm.title.trim() || !fundForm.amount_usd) return;
      await onCreateEco({
        domain: 'acquisition_fund',
        child_id: 'CHILD-06',
        category: fundForm.category,
        title: fundForm.title.trim(),
        status: fundForm.category === 'actual_received' ? 'cleared_cash' : 'tracked',
        amount_usd: Number(fundForm.amount_usd) || 0,
        is_realized_cash: fundForm.category === 'actual_received',
        evidence_ref: fundForm.evidence_ref.trim() || undefined,
        notes: fundForm.notes.trim() || undefined,
      });
      setFundForm((p) => ({ ...p, title: '', amount_usd: '', evidence_ref: '', notes: '' }));
    };

    const buckets = [
      { label: 'Actual Money Received', val: fundSummary.actualMoneyReceived, accent: true },
      { label: 'Available Cash Balance', val: fundSummary.availableBalance, accent: true },
      { label: 'Reserved Acquisition Capital', val: fundSummary.reservedAcquisitionCapital },
      { label: 'Pending Commissions (Excluded)', val: fundSummary.pendingCommissions },
      { label: 'Operating Costs', val: fundSummary.operatingCosts },
      { label: 'Taxes', val: fundSummary.taxes },
      { label: 'Approved Expenditures', val: fundSummary.approvedExpenditures },
      { label: 'Expected Cash Flow (Excluded)', val: fundSummary.expectedCashflow },
    ];

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {buckets.map((b) => (
            <div key={b.label} className={`rounded-xl border p-4 bg-white dark:bg-[#111B16] ${b.accent ? 'border-[#0F291E]/30 dark:border-[#6FB5AC]/35' : 'border-[#141916]/10 dark:border-white/10'}`}>
              <div className="text-[10px] font-mono uppercase tracking-[0.11em] text-[#6B746E] dark:text-[#8E9B93]">{b.label}</div>
              <div className={`text-xl font-mono tabular-nums font-semibold mt-1 ${b.accent ? 'text-[#0F291E] dark:text-[#6FB5AC]' : ''}`}>{fmtUsd(b.val)}</div>
            </div>
          ))}
        </div>

        {/* Phase 3 Planning Allocation Engine */}
        <div className="rounded-xl border border-[#C5A059]/45 bg-[#0B1F17] text-[#F7F4EE] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#DFC48C]">
                Phase 3 · Continuous Acquisition Planning Allocation
              </div>
              <h3 className="text-sm font-semibold mt-0.5">
                Adjustable Reinvestment Share: <span className="font-mono text-[#DFC48C]">{allocationPct}%</span> of Cleared Net Profit
              </h3>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-mono text-[#9AB5A8]">Proposed Allocation</div>
              <div className="text-xl font-mono tabular-nums font-semibold text-[#DFC48C]">{fmtUsd(proposedAllocationUsd)}</div>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={allocationPct}
            onChange={(e) => setAllocationPct(Number(e.target.value))}
            className="w-full accent-[#C5A059]"
            aria-label="Proposed net profit allocation percentage"
          />
          <p className="text-[11px] text-[#CFD8D3]">
            <strong>Planning allocation only — NOT permission to transfer, borrow, sign, or spend funds.</strong>{' '}
            Coordinated with Child 8 Global Treasury (cleared net profit: {fmtUsd(treasury.netProfit)} · budget-fit candidates: {budgetFitOpps.length}).
          </p>
        </div>

        <form onSubmit={submitFund} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3">
          <div className="text-xs font-semibold">Record Acquisition Fund Entry</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <select value={fundForm.category} onChange={(e) => setFundForm({ ...fundForm, category: e.target.value })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
              <option value="actual_received">Actual Money Received</option>
              <option value="pending_commission">Pending Commission</option>
              <option value="operating_cost">Operating Cost</option>
              <option value="tax">Tax</option>
              <option value="approved_expenditure">Approved Expenditure</option>
              <option value="reserved_capital">Reserved Acquisition Capital</option>
              <option value="expected_cashflow">Expected Cash Flow</option>
            </select>
            <input required placeholder="Description *" value={fundForm.title} onChange={(e) => setFundForm({ ...fundForm, title: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input required type="number" min={0} step="0.01" placeholder="Amount USD *" value={fundForm.amount_usd} onChange={(e) => setFundForm({ ...fundForm, amount_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Bank / Receipt Ref" value={fundForm.evidence_ref} onChange={(e) => setFundForm({ ...fundForm, evidence_ref: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <button type="submit" disabled={busy} className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
              Record Entry
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
          {fundEntries.length === 0 ? (
            <div className="p-8 text-center text-[#6B746E] dark:text-[#8E9B93]">No Acquisition Fund entries logged yet.</div>
          ) : (
            fundEntries.map((f) => (
              <div key={f.record_uid} className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] uppercase text-[#A48136] dark:text-[#DFC48C]">{(f.category || '').replace(/_/g, ' ')}</div>
                  <div className="font-medium truncate">{f.title}</div>
                  <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">{f.evidence_ref || 'No receipt ref attached'} · {f.created_at.slice(0, 10)}</div>
                </div>
                <span className="font-mono tabular-nums font-semibold shrink-0">{fmtUsd(f.amount_usd || 0)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Phase 4–5: Permanent Global Property Map + Daily Results A–K Report
  const today = new Date().toISOString().slice(0, 10);
  const verifiedGeoAssets = assets.filter(
    (a) => a.coord_verified && typeof a.latitude === 'number' && typeof a.longitude === 'number',
  );
  const dailyReport: Array<{ code: string; label: string; value: string }> = [
    { code: 'A', label: 'New opportunities discovered today', value: String(opportunities.filter((o) => o.discovered_date === today).length) },
    { code: 'B', label: 'Zero-capital opportunities active', value: String(zeroCapDeals.length) },
    { code: 'C', label: 'Sellers contacted', value: String(zeroCapDeals.filter((d) => d.status === 'seller_contacted').length) },
    { code: 'D', label: 'Partnerships proposed', value: String(zeroCapDeals.filter((d) => d.status === 'partnership_proposed').length) },
    { code: 'E', label: 'Revenue generated (Gross logged)', value: fmtUsd(treasury.grossRevenueAll) },
    { code: 'F', label: 'Actual money received (Fund)', value: fmtUsd(fundSummary.actualMoneyReceived) },
    { code: 'G', label: 'Acquisition fund available balance', value: fmtUsd(fundSummary.availableBalance) },
    { code: 'H', label: 'Properties under verification', value: String(opportunities.filter((o) => o.workflow_stage === 'VERIFIED').length + zeroCapDeals.filter((d) => d.status === 'under_verification').length) },
    { code: 'I', label: 'Purchases completed (Acquired)', value: String(assets.filter((a) => a.is_acquired && !a.is_disposed).length) },
    { code: 'J', label: 'Documents received in Vault', value: String(documents.length) },
    { code: 'K', label: 'Next acquisition target', value: opportunities[0]?.title || 'Scout 1+ verified opportunity today' },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#C5A059]/40 bg-[#0B1F17] text-[#F7F4EE] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#DFC48C]">
          <span>PHASE 5 · DAILY RESULTS REPORT (A–K)</span>
          <span>{today} · TARGET: 1+ VERIFIED OPP/DAY</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {dailyReport.map((row) => (
            <div key={row.code} className="rounded-lg bg-white/[0.05] border border-white/10 p-3">
              <div className="text-[10px] font-mono text-[#9AB5A8]">{row.code}. {row.label}</div>
              <div className="font-mono tabular-nums font-semibold mt-1 truncate">{row.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <MapPin className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C]" />
            <span>Phase 4 · Permanent Global Property Map ({verifiedGeoAssets.length} Verified Pins)</span>
          </div>
          <span className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">Unverified coordinates are never fabricated</span>
        </div>

        {verifiedGeoAssets.length === 0 ? (
          <p className="text-xs text-[#6B746E] dark:text-[#8E9B93] py-6 text-center">
            No acquired properties have survey-verified GPS coordinates yet. Verify coordinates inside any permanent asset record to display its live OpenStreetMap pin here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {verifiedGeoAssets.map((a) => (
              <div key={a.asset_uid} className="rounded-xl border border-[#141916]/10 dark:border-white/10 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <button type="button" onClick={() => onOpenAsset(a)} className="font-semibold hover:text-[#A48136] cursor-pointer text-left truncate">
                    <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-[#0F291E] dark:text-[#6FB5AC]" />
                    #{a.asset_number} · {a.asset_name}
                  </button>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${a.latitude}&mlon=${a.longitude}#map=15/${a.latitude}/${a.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#0F291E] dark:text-[#DFC48C] shrink-0"
                  >
                    <span>Map</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <iframe
                  title={`Global map pin #${a.asset_number}`}
                  className="w-full h-44 rounded-lg border border-[#141916]/10 dark:border-white/10"
                  loading="lazy"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${a.longitude! - 0.015},${a.latitude! - 0.015},${a.longitude! + 0.015},${a.latitude! + 0.015}&layer=mapnik&marker=${a.latitude},${a.longitude}`}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
