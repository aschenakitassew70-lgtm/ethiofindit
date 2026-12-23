import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatEthiopiaRightLabel,
  isEthiopiaCountry,
  PORTFOLIO_OWNER_LEGAL_NAME,
  PROPERTY_ROOT_FOLDERS,
  THIRTEEN_ASSET_SUBFOLDERS,
  WEALTH_WORKFLOW_STAGES,
  type EthiopiaRightClass,
  type WealthAssetCategory,
  type WealthCostTier,
  type WealthDocVerificationStatus,
  type WealthEmpireAsset,
  type WealthEmpireAuditLog,
  type WealthEmpireDocument,
  type WealthEmpireIncomeEntry,
  type WealthEmpireMeta,
  type WealthEmpireOpportunity,
  type WealthIncomeEntryType,
  type WealthWorkflowStage,
} from '../../services/firestorePropertyEmpire';
import {
  ASSET_CATEGORY_LABELS,
  COMPLIANCE_CHECKLIST_ITEMS,
  GUARDIAN_TEN_ROLES,
  WEALTH_SECTIONS,
  WORKFLOW_STAGE_META,
  type WealthSectionId,
} from './wealthEmpireConfig';

interface SharedSectionProps {
  activeSection: WealthSectionId;
  meta: WealthEmpireMeta;
  assets: WealthEmpireAsset[];
  opportunities: WealthEmpireOpportunity[];
  incomeEntries: WealthEmpireIncomeEntry[];
  documents: WealthEmpireDocument[];
  auditLogs: WealthEmpireAuditLog[];
  busy: boolean;
  onSelectSection: (id: WealthSectionId) => void;
  onOpenAsset: (asset: WealthEmpireAsset) => void;
  onCreateOpportunity: (input: Omit<WealthEmpireOpportunity, 'opp_uid' | 'updated_at' | 'workflow_stage'>) => Promise<void>;
  onAdvanceOpportunity: (opp: WealthEmpireOpportunity, nextStage: WealthWorkflowStage, authorized: boolean) => Promise<void>;
  onRegisterAsset: (
    input: Omit<WealthEmpireAsset, 'asset_uid' | 'seq_num' | 'asset_number' | 'updated_at'>,
    fromOppUid?: string,
  ) => Promise<void>;
  onAddIncomeEntry: (input: Omit<WealthEmpireIncomeEntry, 'entry_uid' | 'created_at'>) => Promise<void>;
  onAddDocument: (input: Omit<WealthEmpireDocument, 'doc_uid' | 'created_at'>) => Promise<void>;
  onUpdateOwnerMeta: (patch: Partial<Omit<WealthEmpireMeta, 'meta_id' | 'updated_at'>>) => Promise<void>;
}

const fmtUsd = (n: number | undefined | null) =>
  `$${Math.round(Number(n) || 0).toLocaleString('en-US')}`;

export function WealthEmpireSections({
  activeSection,
  meta,
  assets,
  opportunities,
  incomeEntries,
  documents,
  auditLogs,
  busy,
  onSelectSection,
  onOpenAsset,
  onCreateOpportunity,
  onAdvanceOpportunity,
  onRegisterAsset,
  onAddIncomeEntry,
  onAddDocument,
  onUpdateOwnerMeta,
}: SharedSectionProps) {
  const [searchText, setSearchText] = useState('');
  const [costFilter, setCostFilter] = useState<'all' | WealthCostTier>('all');
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [showAddOpp, setShowAddOpp] = useState(false);
  const [selectedRootFolder, setSelectedRootFolder] = useState<string>(PROPERTY_ROOT_FOLDERS[0]);
  const [selectedSubfolder, setSelectedSubfolder] = useState<string>('ALL');
  const [authModalOpp, setAuthModalOpp] = useState<{
    opp: WealthEmpireOpportunity;
    nextStage: WealthWorkflowStage;
    promoteToAsset: boolean;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [checklist, setChecklist] = useState<Record<number, boolean>>({});
  const [idNote, setIdNote] = useState(meta.owner_id_verification_note || '');

  // Quick Asset registration form
  const [assetForm, setAssetForm] = useState({
    asset_name: '',
    asset_category: 'buildings_apartments' as WealthAssetCategory,
    country: 'Ethiopia',
    city: 'Arba Minch',
    district: '',
    exact_location: '',
    description: '',
    land_area: '',
    building_area: '',
    purchase_price: '',
    currency: 'USD',
    exchange_rate_to_usd: '1',
    acquisition_date: new Date().toISOString().slice(0, 10),
    seller_identity: '',
    previous_ownership: '',
    legal_owner: PORTFOLIO_OWNER_LEGAL_NAME,
    ownership_pct: '100',
    ethiopia_right_class: 'private_building_on_leasehold' as EthiopiaRightClass,
    company_vs_beneficial_note: '',
    registration_ref: '',
    title_status: 'Pending independent verification',
    current_market_value_usd: '',
    outstanding_liabilities_usd: '',
    monthly_income_usd: '',
    insurance_info: '',
    next_action: 'File verified title and inspection report in Vault.',
    owner_authorized: false,
  });

  // Quick Opportunity form (with 9-metric economics)
  const [oppForm, setOppForm] = useState({
    title: '',
    asset_category: 'commercial_property' as WealthAssetCategory,
    cost_tier: 'low_cost' as WealthCostTier,
    country: 'Ethiopia',
    city: '',
    exact_location: '',
    source_name: '',
    source_url: '',
    asking_price_usd: '',
    initial_capital_usd: '',
    operating_expenses_monthly_usd: '',
    revenue_potential_monthly_usd: '',
    time_to_first_revenue: '1–3 months',
    risks_summary: '',
    legal_requirements: '',
    reinvestment_potential: '',
    ethiopia_right_note: '',
  });

  // Income entry form
  const [incomeForm, setIncomeForm] = useState({
    asset_number: '',
    entry_type: 'realized_received' as WealthIncomeEntryType,
    label: '',
    source_or_tenant: '',
    amount_usd: '',
    original_currency: 'USD',
    entry_date: new Date().toISOString().slice(0, 10),
    evidence_ref: '',
    notes: '',
  });

  // Document form
  const [docForm, setDocForm] = useState({
    asset_number: '',
    root_folder: '01_REAL_ESTATE',
    subfolder_name: '01_OWNERSHIP_TITLES',
    filename: '',
    doc_type: 'Title / Leasehold Certificate',
    verification_status: 'pending_verification' as WealthDocVerificationStatus,
    source: '',
    doc_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const activeMeta = useMemo(
    () => WEALTH_SECTIONS.find((s) => s.id === activeSection) || WEALTH_SECTIONS[0],
    [activeSection],
  );

  // Strict financial totals — never mixing projected with realized
  const totals = useMemo(() => {
    const acquiredAssets = assets.filter((a) => a.is_acquired && !a.is_disposed);
    const totalMarketVal = acquiredAssets.reduce((s, a) => s + (a.current_market_value_usd || 0), 0);
    const totalLiabilities = acquiredAssets.reduce((s, a) => s + (a.outstanding_liabilities_usd || 0), 0);
    const totalNetEquity = totalMarketVal - totalLiabilities;
    const realizedReceived = incomeEntries
      .filter((e) => e.entry_type === 'realized_received')
      .reduce((s, e) => s + e.amount_usd, 0);
    const confirmedUnpaid = incomeEntries
      .filter((e) => e.entry_type === 'confirmed_unpaid')
      .reduce((s, e) => s + e.amount_usd, 0);
    const projectedOnly = incomeEntries
      .filter((e) => e.entry_type === 'projected_estimate')
      .reduce((s, e) => s + e.amount_usd, 0);
    const expenses = incomeEntries
      .filter((e) => e.entry_type === 'operating_expense')
      .reduce((s, e) => s + e.amount_usd, 0);
    const investedCapital = incomeEntries
      .filter((e) => e.entry_type === 'invested_capital')
      .reduce((s, e) => s + e.amount_usd, 0);
    const todayStr = new Date().toISOString().slice(0, 10);
    const discoveredToday = opportunities.filter((o) => o.discovered_date === todayStr).length;

    return {
      acquiredCount: acquiredAssets.length,
      registeredCount: assets.length,
      oppCount: opportunities.length,
      totalMarketVal,
      totalLiabilities,
      totalNetEquity,
      realizedReceived,
      confirmedUnpaid,
      projectedOnly,
      expenses,
      investedCapital,
      netRealizedCash: realizedReceived - expenses,
      discoveredToday,
    };
  }, [assets, incomeEntries, opportunities]);

  const filteredOpps = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (costFilter !== 'all' && o.cost_tier !== costFilter) return false;
      if (!q) return true;
      return `${o.title} ${o.country || ''} ${o.city || ''} ${o.source_name}`.toLowerCase().includes(q);
    });
  }, [opportunities, costFilter, searchText]);

  const submitAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.asset_name.trim() || !assetForm.owner_authorized) return;
    const price = Number(assetForm.purchase_price) || 0;
    const market = Number(assetForm.current_market_value_usd) || 0;
    const liab = Number(assetForm.outstanding_liabilities_usd) || 0;
    const eth = isEthiopiaCountry(assetForm.country);
    await onRegisterAsset({
      asset_name: assetForm.asset_name.trim(),
      asset_category: assetForm.asset_category,
      workflow_stage: 'REGISTERED',
      is_acquired: true,
      is_free_acquisition: price === 0,
      is_income_generating: (Number(assetForm.monthly_income_usd) || 0) > 0,
      is_disposed: false,
      country: assetForm.country.trim(),
      city: assetForm.city.trim(),
      district: assetForm.district.trim(),
      exact_location: assetForm.exact_location.trim(),
      coord_verified: false,
      description: assetForm.description.trim(),
      land_area: assetForm.land_area.trim(),
      building_area: assetForm.building_area.trim(),
      purchase_price: price,
      currency: assetForm.currency,
      exchange_rate_to_usd: Number(assetForm.exchange_rate_to_usd) || 1,
      acquisition_date: assetForm.acquisition_date,
      seller_identity: assetForm.seller_identity.trim(),
      previous_ownership: assetForm.previous_ownership.trim(),
      legal_owner: assetForm.legal_owner.trim() || PORTFOLIO_OWNER_LEGAL_NAME,
      ownership_pct: Math.max(0, Math.min(100, Number(assetForm.ownership_pct) || 0)),
      ethiopia_right_class: eth ? assetForm.ethiopia_right_class : 'not_ethiopia',
      company_vs_beneficial_note: assetForm.company_vs_beneficial_note.trim(),
      registration_ref: assetForm.registration_ref.trim(),
      title_status: assetForm.title_status.trim(),
      current_market_value_usd: market,
      outstanding_liabilities_usd: liab,
      estimated_net_equity_usd: market - liab,
      monthly_income_usd: Number(assetForm.monthly_income_usd) || 0,
      insurance_info: assetForm.insurance_info.trim(),
      next_action: assetForm.next_action.trim(),
      owner_authorized: true,
      owner_authorized_at: new Date().toISOString(),
    });
    setShowAddAsset(false);
    setAssetForm((prev) => ({ ...prev, asset_name: '', description: '', owner_authorized: false }));
  };

  const submitOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oppForm.title.trim() || !oppForm.source_name.trim()) return;
    const initCap = Number(oppForm.initial_capital_usd) || 0;
    const opex = Number(oppForm.operating_expenses_monthly_usd) || 0;
    const rev = Number(oppForm.revenue_potential_monthly_usd) || 0;
    const profit = rev - opex;
    const payback = profit > 0 && initCap > 0 ? Math.round((initCap / profit) * 10) / 10 : 0;
    await onCreateOpportunity({
      title: oppForm.title.trim(),
      asset_category: oppForm.asset_category,
      cost_tier: oppForm.cost_tier,
      country: oppForm.country.trim(),
      city: oppForm.city.trim(),
      exact_location: oppForm.exact_location.trim(),
      source_name: oppForm.source_name.trim(),
      source_url: oppForm.source_url.trim(),
      discovered_date: new Date().toISOString().slice(0, 10),
      asking_price_usd: Number(oppForm.asking_price_usd) || 0,
      initial_capital_usd: initCap,
      operating_expenses_monthly_usd: opex,
      revenue_potential_monthly_usd: rev,
      expected_profit_monthly_usd: profit,
      time_to_first_revenue: oppForm.time_to_first_revenue.trim(),
      risks_summary: oppForm.risks_summary.trim(),
      legal_requirements: oppForm.legal_requirements.trim(),
      capital_recovery_months: payback,
      reinvestment_potential: oppForm.reinvestment_potential.trim(),
      ethiopia_right_note: isEthiopiaCountry(oppForm.country)
        ? oppForm.ethiopia_right_note.trim() || 'Land-use / leasehold right separate from building ownership.'
        : oppForm.ethiopia_right_note.trim(),
    });
    setShowAddOpp(false);
    setOppForm((prev) => ({ ...prev, title: '', source_name: '', source_url: '', risks_summary: '' }));
  };

  const submitIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incomeForm.label.trim() || !incomeForm.amount_usd) return;
    await onAddIncomeEntry({
      asset_number: incomeForm.asset_number.trim() || undefined,
      entry_type: incomeForm.entry_type,
      label: incomeForm.label.trim(),
      source_or_tenant: incomeForm.source_or_tenant.trim() || undefined,
      amount_usd: Number(incomeForm.amount_usd) || 0,
      original_currency: incomeForm.original_currency,
      entry_date: incomeForm.entry_date,
      evidence_ref: incomeForm.evidence_ref.trim() || undefined,
      notes: incomeForm.notes.trim() || undefined,
    });
    setIncomeForm((prev) => ({ ...prev, label: '', amount_usd: '', evidence_ref: '', notes: '' }));
  };

  const submitDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm.filename.trim()) return;
    await onAddDocument({
      asset_number: docForm.asset_number.trim() || undefined,
      root_folder: docForm.root_folder,
      subfolder_name: docForm.subfolder_name,
      filename: docForm.filename.trim(),
      doc_type: docForm.doc_type,
      verification_status: docForm.verification_status,
      source: docForm.source.trim() || undefined,
      doc_date: docForm.doc_date,
      notes: docForm.notes.trim() || undefined,
    });
    setDocForm((prev) => ({ ...prev, filename: '', notes: '' }));
  };

  const renderAssetTable = (list: WealthEmpireAsset[], emptyLabel: string) => (
    <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] overflow-x-auto">
      <table className="w-full text-left border-collapse min-w-[680px]">
        <thead>
          <tr className="border-b border-[#141916]/10 dark:border-white/10 text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">
            <th className="py-3 px-4">ID</th>
            <th className="py-3 px-3">Asset Name</th>
            <th className="py-3 px-3">Location &amp; Right Type</th>
            <th className="py-3 px-3">Stage</th>
            <th className="py-3 px-3 text-right">Market Value</th>
            <th className="py-3 px-3 text-right">Net Equity</th>
            <th className="py-3 px-4 text-right">Record</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
          {list.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-10 px-4 text-center text-[#6B746E] dark:text-[#8E9B93]">
                {emptyLabel}
              </td>
            </tr>
          ) : (
            list.map((asset) => {
              const eq = asset.estimated_net_equity_usd ?? (asset.current_market_value_usd || 0) - (asset.outstanding_liabilities_usd || 0);
              return (
                <tr key={asset.asset_uid} className="hover:bg-[#F7F4EE]/70 dark:hover:bg-white/[0.03] transition-colors">
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                    #{asset.asset_number}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-[#141916] dark:text-[#F2EEE6]">{asset.asset_name}</div>
                    <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">
                      {ASSET_CATEGORY_LABELS[asset.asset_category].label} · {asset.legal_owner}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div>{[asset.city, asset.country].filter(Boolean).join(', ') || 'Pending verification'}</div>
                    <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">
                      {isEthiopiaCountry(asset.country)
                        ? formatEthiopiaRightLabel(asset.ethiopia_right_class)
                        : asset.title_status || 'Title pending verification'}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px] text-[#4F5852] dark:text-[#C9D1CC]">
                    {asset.workflow_stage}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">{fmtUsd(asset.current_market_value_usd)}</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">{fmtUsd(eq)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenAsset(asset)}
                      className="text-xs font-semibold text-[#0F291E] dark:text-[#DFC48C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open 31-Field File
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  const renderAddAssetForm = () =>
    showAddAsset && (
      <form
        onSubmit={submitAsset}
        className="rounded-xl border border-[#C5A059]/45 bg-white dark:bg-[#111B16] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Register Permanent Asset (Next Sequential ID #{String(meta.next_seq_num || 1).padStart(3, '0')})
          </h3>
          <button
            type="button"
            onClick={() => setShowAddAsset(false)}
            className="text-xs text-[#6B746E] hover:underline cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium">Asset Name *</span>
            <input
              required
              value={assetForm.asset_name}
              onChange={(e) => setAssetForm({ ...assetForm, asset_name: e.target.value })}
              placeholder="e.g., Arba Minch Commercial Shop Unit A"
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium">Asset Class</span>
            <select
              value={assetForm.asset_category}
              onChange={(e) => setAssetForm({ ...assetForm, asset_category: e.target.value as WealthAssetCategory })}
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            >
              {Object.entries(ASSET_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium">Country</span>
            <input
              value={assetForm.country}
              onChange={(e) => setAssetForm({ ...assetForm, country: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium">City / District</span>
            <input
              value={assetForm.city}
              onChange={(e) => setAssetForm({ ...assetForm, city: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium">Ownership / Right Type</span>
            <select
              value={assetForm.ethiopia_right_class}
              onChange={(e) => setAssetForm({ ...assetForm, ethiopia_right_class: e.target.value as EthiopiaRightClass })}
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            >
              <option value="private_building_on_leasehold">Ethiopia: Private Building on Leasehold Land</option>
              <option value="leasehold_land_use_only">Ethiopia: Land-use / Leasehold Right Only</option>
              <option value="building_and_leasehold_verified">Ethiopia: Verified Building + Leasehold Cert</option>
              <option value="non_land_asset">Non-Land Movable / Business / Digital Asset</option>
              <option value="not_ethiopia">Non-Ethiopia Jurisdiction Title</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium">Legal Owner</span>
            <input
              value={assetForm.legal_owner}
              onChange={(e) => setAssetForm({ ...assetForm, legal_owner: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium">Purchase Price</span>
            <input
              type="number"
              min={0}
              value={assetForm.purchase_price}
              onChange={(e) => setAssetForm({ ...assetForm, purchase_price: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium">Current Conservative Value (USD)</span>
            <input
              type="number"
              min={0}
              value={assetForm.current_market_value_usd}
              onChange={(e) => setAssetForm({ ...assetForm, current_market_value_usd: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium">Registration / Title Ref</span>
            <input
              value={assetForm.registration_ref}
              onChange={(e) => setAssetForm({ ...assetForm, registration_ref: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
            />
          </label>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#C5A059]/10 border border-[#C5A059]/35 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={assetForm.owner_authorized}
            onChange={(e) => setAssetForm({ ...assetForm, owner_authorized: e.target.checked })}
            className="mt-0.5"
          />
          <span>
            I confirm this is a <strong>legally acquired or explicitly authorized asset</strong> (not an unverified listing) and authorize assigning the permanent non-reusable ID.
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <button
            type="submit"
            disabled={busy || !assetForm.owner_authorized}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] disabled:opacity-45 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Assign Permanent ID &amp; Save</span>
          </button>
        </div>
      </form>
    );

  // ==================== SECTION RENDERERS ====================

  // 1. My Properties
  if (activeSection === 'my_properties') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Acquired Assets</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{totals.acquiredCount}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Next ID #{String(meta.next_seq_num || 1).padStart(3, '0')}</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Estimated Net Equity</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.totalNetEquity)}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Market {fmtUsd(totals.totalMarketVal)} · Debt {fmtUsd(totals.totalLiabilities)}</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Realized Cash Received</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1 text-[#0F291E] dark:text-[#6FB5AC]">{fmtUsd(totals.realizedReceived)}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Projected excluded: {fmtUsd(totals.projectedOnly)}</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Scouted Opportunities</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{totals.oppCount}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Not acquired · Today: {totals.discoveredToday} / 1 target</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#6B746E] dark:text-[#8E9B93]">
            Legal owner: <strong className="text-[#141916] dark:text-[#F2EEE6]">{PORTFOLIO_OWNER_LEGAL_NAME}</strong> ·{' '}
            {meta.owner_id_verified ? 'ID Verified' : 'ID Verification Pending'}
          </div>
          <button
            type="button"
            onClick={() => setShowAddAsset((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Acquired Asset</span>
          </button>
        </div>

        {renderAddAssetForm()}
        {renderAssetTable(
          assets,
          'No acquired assets registered yet. Opportunities live strictly in Global Real Estate Scout until owner-authorized and registered with permanent ID #001.',
        )}
      </div>
    );
  }

  // 2. Property Acquisition — 9-Stage Gated Workflow
  if (activeSection === 'property_acquisition') {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
          <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93] mb-3">
            9-Stage Owner-Gated Acquisition Pipeline
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {WEALTH_WORKFLOW_STAGES.map((stage) => {
              const sm = WORKFLOW_STAGE_META[stage];
              const count =
                opportunities.filter((o) => o.workflow_stage === stage).length +
                assets.filter((a) => a.workflow_stage === stage).length;
              return (
                <div
                  key={stage}
                  className="p-2.5 rounded-lg border border-[#141916]/10 dark:border-white/10 bg-[#F7F4EE] dark:bg-[#0B100D]"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#6B746E] dark:text-[#8E9B93]">
                    <span>0{sm.step}</span>
                    {sm.requiresOwnerAuth && <Lock className="w-3 h-3 text-[#A48136] dark:text-[#DFC48C]" />}
                  </div>
                  <div className="text-[11px] font-semibold mt-1 truncate">{stage}</div>
                  <div className="text-lg font-mono tabular-nums mt-0.5">{count}</div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[#6B746E] dark:text-[#8E9B93] mt-3">
            Lock icon indicates explicit authorization required from <strong>{PORTFOLIO_OWNER_LEGAL_NAME}</strong> before spending money, signing agreements, transferring funds, or registering ownership.
          </p>
        </div>

        <div className="space-y-3">
          {opportunities.length === 0 ? (
            <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-8 text-center text-xs text-[#6B746E] dark:text-[#8E9B93]">
              No active acquisition candidates yet. Add verified leads in{' '}
              <button
                type="button"
                onClick={() => onSelectSection('global_scout')}
                className="font-semibold text-[#0F291E] dark:text-[#DFC48C] hover:underline cursor-pointer"
              >
                Global Real Estate Scout
              </button>
              .
            </div>
          ) : (
            opportunities.map((opp) => {
              const curIdx = WEALTH_WORKFLOW_STAGES.indexOf(opp.workflow_stage);
              const nextStage = WEALTH_WORKFLOW_STAGES[curIdx + 1];
              const promotes = nextStage === 'PURCHASED' && !opp.promoted_asset_number;
              return (
                <div
                  key={opp.opp_uid}
                  className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[#A48136] dark:text-[#DFC48C]">
                      {opp.workflow_stage} · {ASSET_CATEGORY_LABELS[opp.asset_category].label} · {opp.cost_tier.toUpperCase()}
                      {opp.promoted_asset_number ? ` · ASSIGNED #${opp.promoted_asset_number}` : ''}
                    </div>
                    <div className="text-sm font-semibold mt-0.5 truncate">{opp.title}</div>
                    <div className="text-xs text-[#6B746E] dark:text-[#8E9B93] mt-0.5">
                      {[opp.city, opp.country].filter(Boolean).join(', ') || 'Location pending'} · Source: {opp.source_name} · Asking {fmtUsd(opp.asking_price_usd)}
                    </div>
                  </div>
                  {nextStage && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (WORKFLOW_STAGE_META[nextStage].requiresOwnerAuth) {
                          setAuthChecked(false);
                          setAuthModalOpp({ opp, nextStage, promoteToAsset: promotes });
                        } else {
                          void onAdvanceOpportunity(opp, nextStage, false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-[#C5A059]/60 text-[#0F291E] dark:text-[#DFC48C] hover:bg-[#C5A059]/12 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{WORKFLOW_STAGE_META[nextStage].requiresOwnerAuth ? 'Authorize & Advance' : 'Advance'} to {nextStage}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {authModalOpp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-lg rounded-xl bg-[#F7F4EE] dark:bg-[#0D1713] border border-[#C5A059]/50 p-5 space-y-4">
              <h3 className="text-base font-semibold">Explicit Owner Authorization Required</h3>
              <p className="text-xs text-[#4F5852] dark:text-[#C9D1CC] leading-relaxed">
                Advancing <strong>{authModalOpp.opp.title}</strong> to <strong>{authModalOpp.nextStage}</strong> requires explicit authorization from <strong>{PORTFOLIO_OWNER_LEGAL_NAME}</strong>.
                {authModalOpp.promoteToAsset && ' This will also mint the next permanent non-reusable Asset Number in the Master Register.'}
              </p>
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-xs cursor-pointer">
                <input type="checkbox" checked={authChecked} onChange={(e) => setAuthChecked(e.target.checked)} className="mt-0.5" />
                <span>
                  I confirm seller identity, independent legal/title clearance, pricing, and risk review are verified and authorize this stage transition.
                </span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAuthModalOpp(null)}
                  className="px-3.5 py-2 text-xs rounded-lg border border-[#141916]/15 dark:border-white/15 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!authChecked || busy}
                  onClick={async () => {
                    const { opp, nextStage, promoteToAsset } = authModalOpp;
                    setAuthModalOpp(null);
                    if (promoteToAsset) {
                      await onRegisterAsset(
                        {
                          asset_name: opp.title,
                          asset_category: opp.asset_category,
                          workflow_stage: nextStage,
                          is_acquired: true,
                          is_free_acquisition: (opp.asking_price_usd || 0) === 0,
                          is_income_generating: (opp.revenue_potential_monthly_usd || 0) > 0,
                          is_disposed: false,
                          country: opp.country,
                          city: opp.city,
                          exact_location: opp.exact_location,
                          coord_verified: false,
                          purchase_price: opp.asking_price_usd || 0,
                          currency: 'USD',
                          exchange_rate_to_usd: 1,
                          acquisition_date: new Date().toISOString().slice(0, 10),
                          legal_owner: PORTFOLIO_OWNER_LEGAL_NAME,
                          ownership_pct: 100,
                          ethiopia_right_class: isEthiopiaCountry(opp.country) ? 'leasehold_land_use_only' : 'not_ethiopia',
                          current_market_value_usd: opp.asking_price_usd || 0,
                          estimated_net_equity_usd: opp.asking_price_usd || 0,
                          monthly_income_usd: opp.expected_profit_monthly_usd || 0,
                          title_status: 'Owner authorized — title registration pending',
                          owner_authorized: true,
                          owner_authorized_at: new Date().toISOString(),
                        },
                        opp.opp_uid,
                      );
                    } else {
                      await onAdvanceOpportunity(opp, nextStage, true);
                    }
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] disabled:opacity-45 cursor-pointer"
                >
                  Confirm Authorization
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. Global Real Estate Scout
  if (activeSection === 'global_scout') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B746E]" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search opportunities, city, source..."
                className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-white dark:bg-[#111B16] border border-[#141916]/15 dark:border-white/15"
              />
            </div>
            <select
              value={costFilter}
              onChange={(e) => setCostFilter(e.target.value as 'all' | WealthCostTier)}
              className="h-9 px-2.5 text-xs rounded-lg bg-white dark:bg-[#111B16] border border-[#141916]/15 dark:border-white/15"
            >
              <option value="all">All Cost Tiers</option>
              <option value="free">Free / Grants / Rights</option>
              <option value="low_cost">Low-Cost Opportunities</option>
              <option value="premium">Premium Assets</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowAddOpp((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Verified Opportunity</span>
          </button>
        </div>

        <div className="text-xs text-[#6B746E] dark:text-[#8E9B93]">
          Daily discovery target: <strong className="font-mono text-[#141916] dark:text-[#F2EEE6]">{totals.discoveredToday} / 1</strong> qualified opportunities logged today · Original source &amp; discovery date required (zero fabricated listings).
        </div>

        {showAddOpp && (
          <form onSubmit={submitOpp} className="rounded-xl border border-[#C5A059]/45 bg-white dark:bg-[#111B16] p-5 space-y-4">
            <h3 className="text-sm font-semibold">Log Opportunity + 9-Dimension Cashflow Analysis</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <input required placeholder="Opportunity Title *" value={oppForm.title} onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <select value={oppForm.asset_category} onChange={(e) => setOppForm({ ...oppForm, asset_category: e.target.value as WealthAssetCategory })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
                {Object.entries(ASSET_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <select value={oppForm.cost_tier} onChange={(e) => setOppForm({ ...oppForm, cost_tier: e.target.value as WealthCostTier })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
                <option value="free">Free / Grant / Partnership</option>
                <option value="low_cost">Low-Cost</option>
                <option value="premium">Premium</option>
              </select>
              <input required placeholder="Original Source Name *" value={oppForm.source_name} onChange={(e) => setOppForm({ ...oppForm, source_name: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="Source URL (https://...)" value={oppForm.source_url} onChange={(e) => setOppForm({ ...oppForm, source_url: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="Country" value={oppForm.country} onChange={(e) => setOppForm({ ...oppForm, country: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="City" value={oppForm.city} onChange={(e) => setOppForm({ ...oppForm, city: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input type="number" min={0} placeholder="1. Initial Capital (USD)" value={oppForm.initial_capital_usd} onChange={(e) => setOppForm({ ...oppForm, initial_capital_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input type="number" min={0} placeholder="2. Monthly OpEx (USD)" value={oppForm.operating_expenses_monthly_usd} onChange={(e) => setOppForm({ ...oppForm, operating_expenses_monthly_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input type="number" min={0} placeholder="3. Monthly Revenue Potential (USD)" value={oppForm.revenue_potential_monthly_usd} onChange={(e) => setOppForm({ ...oppForm, revenue_potential_monthly_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="5. Time to First Revenue" value={oppForm.time_to_first_revenue} onChange={(e) => setOppForm({ ...oppForm, time_to_first_revenue: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="6. Key Risks" value={oppForm.risks_summary} onChange={(e) => setOppForm({ ...oppForm, risks_summary: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="7. Legal Requirements" value={oppForm.legal_requirements} onChange={(e) => setOppForm({ ...oppForm, legal_requirements: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
              <input placeholder="9. Reinvestment Potential" value={oppForm.reinvestment_potential} onChange={(e) => setOppForm({ ...oppForm, reinvestment_potential: e.target.value })} className="h-9 px-2.5 rounded-lg sm:col-span-2 bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddOpp(false)} className="px-3.5 py-2 text-xs rounded-lg border border-[#141916]/15 dark:border-white/15 cursor-pointer">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
                Save to Discovery Pipeline
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOpps.length === 0 ? (
            <div className="md:col-span-2 rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-10 text-center text-xs text-[#6B746E] dark:text-[#8E9B93]">
              No real opportunities logged yet matching this filter. Zero fabricated prices, sellers, or locations are generated.
            </div>
          ) : (
            filteredOpps.map((o) => (
              <div key={o.opp_uid} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#A48136] dark:text-[#DFC48C]">
                      {o.cost_tier} · {o.workflow_stage} · Discovered {o.discovered_date}
                    </div>
                    <h4 className="text-sm font-semibold mt-0.5">{o.title}</h4>
                    <div className="text-xs text-[#6B746E] dark:text-[#8E9B93]">
                      {ASSET_CATEGORY_LABELS[o.asset_category].label} · {[o.city, o.country].filter(Boolean).join(', ') || 'Global'}
                    </div>
                  </div>
                  {o.source_url && (
                    <a
                      href={o.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F291E] dark:text-[#DFC48C] hover:underline shrink-0"
                    >
                      <span>Source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#141916]/10 dark:border-white/10 text-[11px]">
                  <div><span className="block text-[#6B746E] dark:text-[#8E9B93]">Init Capital</span><span className="font-mono tabular-nums font-semibold">{fmtUsd(o.initial_capital_usd)}</span></div>
                  <div><span className="block text-[#6B746E] dark:text-[#8E9B93]">Est. Profit/Mo</span><span className="font-mono tabular-nums font-semibold">{fmtUsd(o.expected_profit_monthly_usd)}</span></div>
                  <div><span className="block text-[#6B746E] dark:text-[#8E9B93]">Payback</span><span className="font-mono tabular-nums font-semibold">{o.capital_recovery_months ? `${o.capital_recovery_months} mo` : '—'}</span></div>
                </div>

                <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] space-y-0.5">
                  <div>Source: {o.source_name} · 1st Revenue: {o.time_to_first_revenue || 'TBD'}</div>
                  {o.risks_summary && <div>Risks: {o.risks_summary}</div>}
                  {o.ethiopia_right_note && <div className="text-[#A48136] dark:text-[#DFC48C]">{o.ethiopia_right_note}</div>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // 4–11. Asset Class Filtered Views
  if (activeMeta.categoryFilter) {
    const classAssets = assets.filter((a) => a.asset_category === activeMeta.categoryFilter);
    const classOpps = opportunities.filter((o) => o.asset_category === activeMeta.categoryFilter);
    return (
      <div className="space-y-5">
        {activeSection === 'land_development' && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#C5A059]/12 border border-[#C5A059]/40 text-xs">
            <ShieldAlert className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C] shrink-0 mt-0.5" />
            <span>
              <strong>Ethiopian Land Legal Rule:</strong> Land is never recorded as privately purchased freehold property. All Ethiopian land records distinguish <strong>land-use / leasehold rights</strong> from private building ownership.
            </span>
          </div>
        )}
        {activeSection === 'businesses_ownership' && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#0F291E]/6 dark:bg-white/[0.04] border border-[#141916]/12 dark:border-white/12 text-xs">
            <ShieldCheck className="w-4 h-4 text-[#0F291E] dark:text-[#6FB5AC] shrink-0 mt-0.5" />
            <span>
              <strong>Corporate vs Beneficial Ownership:</strong> Every business asset explicitly distinguishes what the <em>company</em> legally owns from <strong>{PORTFOLIO_OWNER_LEGAL_NAME}</strong>’s personal shareholding / beneficial interest.
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-mono text-[#6B746E] dark:text-[#8E9B93]">
            {classAssets.length} Registered Assets · {classOpps.length} Pipeline Opportunities
          </div>
          <button
            type="button"
            onClick={() => {
              setAssetForm((p) => ({ ...p, asset_category: activeMeta.categoryFilter! }));
              setShowAddAsset((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add {activeMeta.shortLabel}</span>
          </button>
        </div>

        {renderAddAssetForm()}
        {renderAssetTable(classAssets, `No legally acquired ${activeMeta.label.toLowerCase()} records yet.`)}
      </div>
    );
  }

  // 12. Rental Income & Money-Generating Account
  if (activeSection === 'rental_income') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#0F291E]/25 dark:border-[#6FB5AC]/30 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Actual Cash Received</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1 text-[#0F291E] dark:text-[#6FB5AC]">{fmtUsd(totals.realizedReceived)}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Evidence-backed only</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Operating Expenses</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.expenses)}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Net cash: {fmtUsd(totals.netRealizedCash)}</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">Confirmed Unpaid</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.confirmedUnpaid)}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Contracted, awaiting receipt</div>
          </div>
          <div className="rounded-xl border border-dashed border-[#C5A059]/60 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#A48136] dark:text-[#DFC48C]">Projected Estimate</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1 text-[#A48136] dark:text-[#DFC48C]">{fmtUsd(totals.projectedOnly)}</div>
            <div className="text-[11px] text-[#6B746E] dark:text-[#8E9B93] mt-1">Isolated from real cash</div>
          </div>
        </div>

        <form onSubmit={submitIncome} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3">
          <div className="text-xs font-semibold">Record Separate Income / Expense Ledger Entry</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <select value={incomeForm.entry_type} onChange={(e) => setIncomeForm({ ...incomeForm, entry_type: e.target.value as WealthIncomeEntryType })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
              <option value="realized_received">Realized Received</option>
              <option value="confirmed_unpaid">Confirmed Unpaid</option>
              <option value="projected_estimate">Projected Estimate</option>
              <option value="operating_expense">Operating Expense</option>
              <option value="invested_capital">Invested Capital</option>
            </select>
            <input required placeholder="Label *" value={incomeForm.label} onChange={(e) => setIncomeForm({ ...incomeForm, label: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input required type="number" min={0} step="0.01" placeholder="Amount USD *" value={incomeForm.amount_usd} onChange={(e) => setIncomeForm({ ...incomeForm, amount_usd: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono tabular-nums bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Asset # (e.g. 001)" value={incomeForm.asset_number} onChange={(e) => setIncomeForm({ ...incomeForm, asset_number: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <input placeholder="Receipt / Evidence Ref" value={incomeForm.evidence_ref} onChange={(e) => setIncomeForm({ ...incomeForm, evidence_ref: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
            <button type="submit" disabled={busy} className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
              Add Entry
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px] text-xs">
            <thead>
              <tr className="border-b border-[#141916]/10 dark:border-white/10 text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-3">Bucket</th>
                <th className="py-3 px-3">Label</th>
                <th className="py-3 px-3">Asset</th>
                <th className="py-3 px-3">Evidence</th>
                <th className="py-3 px-4 text-right">Amount (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141916]/8 dark:divide-white/8">
              {incomeEntries.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-[#6B746E] dark:text-[#8E9B93]">No ledger entries recorded yet.</td></tr>
              ) : (
                incomeEntries.map((entry) => (
                  <tr key={entry.entry_uid}>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{entry.entry_date}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{entry.entry_type}</td>
                    <td className="py-2.5 px-3 font-medium">{entry.label}</td>
                    <td className="py-2.5 px-3 font-mono">{entry.asset_number ? `#${entry.asset_number}` : '—'}</td>
                    <td className="py-2.5 px-3 text-[#6B746E] dark:text-[#8E9B93]">{entry.evidence_ref || 'Pending'}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{fmtUsd(entry.amount_usd)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 13. Asset Valuation
  if (activeSection === 'asset_valuation') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase text-[#6B746E] dark:text-[#8E9B93]">Total Conservative Market Value</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.totalMarketVal)}</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase text-[#6B746E] dark:text-[#8E9B93]">Total Liabilities</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.totalLiabilities)}</div>
          </div>
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4">
            <div className="text-[10px] font-mono uppercase text-[#6B746E] dark:text-[#8E9B93]">Estimated Net Equity</div>
            <div className="text-2xl font-mono tabular-nums font-semibold mt-1 text-[#0F291E] dark:text-[#DFC48C]">{fmtUsd(totals.totalNetEquity)}</div>
          </div>
        </div>
        {renderAssetTable(assets, 'No assets registered for valuation yet.')}
      </div>
    );
  }

  // 14. Ownership Documentation — PROPERTY & ASSETS/ Folder Browser
  if (activeSection === 'ownership_docs') {
    const visibleDocs = documents.filter((d) => {
      if (d.root_folder !== selectedRootFolder) return false;
      if (selectedSubfolder !== 'ALL' && d.subfolder_name !== selectedSubfolder) return false;
      return true;
    });
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-3 space-y-1">
            <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-[0.12em] text-[#A48136] dark:text-[#DFC48C]">
              PROPERTY &amp; ASSETS /
            </div>
            {PROPERTY_ROOT_FOLDERS.map((folder) => {
              const count = documents.filter((d) => d.root_folder === folder).length;
              return (
                <button
                  key={folder}
                  type="button"
                  onClick={() => {
                    setSelectedRootFolder(folder);
                    setDocForm((p) => ({ ...p, root_folder: folder }));
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                    selectedRootFolder === folder
                      ? 'bg-[#0F291E] text-[#DFC48C] font-semibold'
                      : 'hover:bg-[#F7F4EE] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-mono text-[11px]">{folder}</span>
                  </span>
                  <span className="font-mono text-[10px] tabular-nums shrink-0">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-4">
            <form onSubmit={submitDoc} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-3">
              <div className="text-xs font-semibold">
                File Document Metadata in <span className="font-mono text-[#A48136] dark:text-[#DFC48C]">PROPERTY &amp; ASSETS/{docForm.root_folder}/</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                <select value={docForm.subfolder_name} onChange={(e) => setDocForm({ ...docForm, subfolder_name: e.target.value })} className="h-9 px-2 rounded-lg font-mono text-[11px] bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
                  {THIRTEEN_ASSET_SUBFOLDERS.map((sf) => <option key={sf} value={sf}>{sf}</option>)}
                </select>
                <input required placeholder="Filename (e.g. deed_001.pdf) *" value={docForm.filename} onChange={(e) => setDocForm({ ...docForm, filename: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
                <input placeholder="Asset # (e.g. 001)" value={docForm.asset_number} onChange={(e) => setDocForm({ ...docForm, asset_number: e.target.value })} className="h-9 px-2.5 rounded-lg font-mono bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
                <select value={docForm.verification_status} onChange={(e) => setDocForm({ ...docForm, verification_status: e.target.value as WealthDocVerificationStatus })} className="h-9 px-2 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15">
                  <option value="pending_verification">Pending Verification</option>
                  <option value="verified_original">Verified Original</option>
                  <option value="lawyer_reviewed">Lawyer Reviewed</option>
                  <option value="rejected">Rejected</option>
                </select>
                <input placeholder="Issuing Authority / Source" value={docForm.source} onChange={(e) => setDocForm({ ...docForm, source: e.target.value })} className="h-9 px-2.5 rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15" />
                <button type="submit" disabled={busy} className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] cursor-pointer">
                  Register w/ SHA-256
                </button>
              </div>
            </form>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] text-[#6B746E] dark:text-[#8E9B93]">
                {selectedRootFolder} / {selectedSubfolder === 'ALL' ? 'All 13 subfolders' : selectedSubfolder}
              </span>
              <select value={selectedSubfolder} onChange={(e) => setSelectedSubfolder(e.target.value)} className="h-8 px-2 text-[11px] font-mono rounded-lg bg-white dark:bg-[#111B16] border border-[#141916]/15 dark:border-white/15">
                <option value="ALL">All 13 Subfolders</option>
                {THIRTEEN_ASSET_SUBFOLDERS.map((sf) => <option key={sf} value={sf}>{sf}</option>)}
              </select>
            </div>

            <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] divide-y divide-[#141916]/8 dark:divide-white/8">
              {visibleDocs.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6B746E] dark:text-[#8E9B93]">
                  No document metadata filed inside {selectedRootFolder} yet.
                </div>
              ) : (
                visibleDocs.map((d) => (
                  <div key={d.doc_uid} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#A48136] dark:text-[#DFC48C] shrink-0" />
                        <span className="truncate">{d.filename}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[#6B746E] dark:text-[#8E9B93] mt-0.5 truncate">
                        {d.subfolder_name} {d.asset_number ? `· Asset #${d.asset_number}` : ''} · {d.doc_date || d.created_at.slice(0, 10)}
                      </div>
                      <div className="text-[10px] font-mono text-[#6B746E] dark:text-[#8E9B93] mt-0.5 truncate">
                        SHA-256: {(d.sha256_hash || '').slice(0, 28)}...
                      </div>
                    </div>
                    <span className="font-mono text-[10px] uppercase shrink-0 text-[#0F291E] dark:text-[#DFC48C]">
                      {d.verification_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 15. Legal and Compliance Verification
  if (activeSection === 'legal_compliance') {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#C5A059]/45 bg-white dark:bg-[#111B16] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#A48136] dark:text-[#DFC48C]">Portfolio Legal Owner Identity Gate</div>
              <h3 className="text-base font-semibold mt-0.5">{PORTFOLIO_OWNER_LEGAL_NAME}</h3>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void onUpdateOwnerMeta({
                  owner_id_verified: !meta.owner_id_verified,
                  owner_id_verification_note: idNote,
                  owner_id_verified_at: !meta.owner_id_verified ? new Date().toISOString() : undefined,
                })
              }
              className={`h-9 px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                meta.owner_id_verified
                  ? 'border border-[#0F291E]/30 dark:border-[#6FB5AC]/40 text-[#0F291E] dark:text-[#6FB5AC]'
                  : 'bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D]'
              }`}
            >
              {meta.owner_id_verified ? 'Verified — Click to Reset' : 'Mark Legal ID Verified'}
            </button>
          </div>
          <input
            value={idNote}
            onChange={(e) => setIdNote(e.target.value)}
            placeholder="Record independent ID verification reference (never upload raw national ID numbers publicly)..."
            className="w-full h-9 px-3 text-xs rounded-lg bg-[#F7F4EE] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
          />
          <p className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">
            Status: <strong>{meta.owner_id_verified ? `Verified (${(meta.owner_id_verified_at || '').slice(0, 10)})` : 'Pending independent legal verification before any ownership deed is prepared'}</strong>
          </p>
        </div>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-5 space-y-2.5">
          <h3 className="text-sm font-semibold">Mandatory Legal &amp; Compliance Pre-Acquisition Checklist</h3>
          {COMPLIANCE_CHECKLIST_ITEMS.map((item, i) => (
            <label key={item} className="flex items-start gap-2.5 py-2 border-b last:border-b-0 border-[#141916]/8 dark:border-white/8 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(checklist[i])}
                onChange={(e) => setChecklist((c) => ({ ...c, [i]: e.target.checked }))}
                className="mt-0.5"
              />
              <span>{item}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }

  // 16. Asset Protection
  if (activeSection === 'asset_protection') {
    const uninsured = assets.filter((a) => !a.insurance_info || a.insurance_info.toLowerCase().includes('uninsured'));
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold">AI Asset Guardian Emergency Control</div>
            <p className="text-xs text-[#6B746E] dark:text-[#8E9B93] mt-0.5">
              Guardian status: <strong>{meta.guardian_paused ? 'PAUSED BY OWNER' : 'Active (Advisory Only — Zero Spending Authority)'}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onUpdateOwnerMeta({ guardian_paused: !meta.guardian_paused })}
            className={`h-9 px-4 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              meta.guardian_paused
                ? 'bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D]'
                : 'border border-amber-600/50 text-amber-700 dark:text-amber-300'
            }`}
          >
            {meta.guardian_paused ? 'Resume Operations' : 'Emergency Pause'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C]" />
              <span>Insurance Coverage Watch ({uninsured.length})</span>
            </div>
            {uninsured.length === 0 ? (
              <p className="text-xs text-[#6B746E] dark:text-[#8E9B93]">No uninsured registered assets flagged.</p>
            ) : (
              uninsured.map((a) => (
                <button
                  key={a.asset_uid}
                  type="button"
                  onClick={() => onOpenAsset(a)}
                  className="w-full text-left py-2 border-b last:border-b-0 border-[#141916]/8 dark:border-white/8 text-xs hover:text-[#A48136] cursor-pointer"
                >
                  <span className="font-mono font-semibold">#{a.asset_number}</span> {a.asset_name} — Insurance pending
                </button>
              ))
            )}
          </div>

          <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#0F291E] dark:text-[#6FB5AC]" />
              <span>Non-Negotiable Protection Rules</span>
            </div>
            <ul className="text-xs text-[#4F5852] dark:text-[#C9D1CC] space-y-1.5 leading-relaxed">
              <li>· Zero autonomous payments, binding offers, loans, or asset sales.</li>
              <li>· No disputed, stolen, encumbered, or illegally held property permitted.</li>
              <li>· Sequential permanent IDs cannot be deleted or reused.</li>
              <li>· Audit logs are append-only in Cloud Firestore.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  // 17. Wealth Growth Analytics
  if (activeSection === 'wealth_analytics') {
    const byClass = Object.entries(ASSET_CATEGORY_LABELS).map(([k, info]) => {
      const value = assets
        .filter((a) => a.asset_category === k && a.is_acquired && !a.is_disposed)
        .reduce((s, a) => s + (a.current_market_value_usd || 0), 0);
      return { key: k, label: info.label, value };
    });
    const maxVal = Math.max(1, ...byClass.map((b) => b.value));
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-5 space-y-3">
          <div className="text-xs font-semibold">Portfolio Allocation by Asset Class (Conservative Market Value)</div>
          <div className="space-y-2.5">
            {byClass.map((row) => (
              <div key={row.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span>{row.label}</span>
                  <span className="font-mono tabular-nums">{fmtUsd(row.value)}</span>
                </div>
                <div className="h-2 rounded-full bg-[#141916]/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#0F291E] dark:bg-[#C5A059] rounded-full transition-all"
                    style={{ width: `${row.value > 0 ? Math.max(4, Math.round((row.value / maxVal) * 100)) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div><div className="text-[#6B746E] dark:text-[#8E9B93]">Net Equity</div><div className="text-xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.totalNetEquity)}</div></div>
          <div><div className="text-[#6B746E] dark:text-[#8E9B93]">Invested Capital</div><div className="text-xl font-mono tabular-nums font-semibold mt-1">{fmtUsd(totals.investedCapital)}</div></div>
          <div><div className="text-[#6B746E] dark:text-[#8E9B93]">Realized Cash In</div><div className="text-xl font-mono tabular-nums font-semibold mt-1 text-[#0F291E] dark:text-[#6FB5AC]">{fmtUsd(totals.realizedReceived)}</div></div>
          <div><div className="text-[#6B746E] dark:text-[#8E9B93]">Projected (Excluded)</div><div className="text-xl font-mono tabular-nums font-semibold mt-1 text-[#A48136] dark:text-[#DFC48C]">{fmtUsd(totals.projectedOnly)}</div></div>
        </div>
      </div>
    );
  }

  // 18. Acquisition History
  if (activeSection === 'acquisition_history') {
    return (
      <div className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] divide-y divide-[#141916]/8 dark:divide-white/8">
        {auditLogs.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6B746E] dark:text-[#8E9B93]">
            Immutable audit history will populate as you register opportunities, verify identity, authorize transitions, and assign permanent asset IDs.
          </div>
        ) : (
          auditLogs.map((log) => (
            <div key={log.log_uid} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A48136] dark:text-[#DFC48C]">
                  {log.action_type} {log.target_ref ? `· ${log.target_ref}` : ''}
                </div>
                <div className="mt-0.5 leading-relaxed">{log.summary}</div>
              </div>
              <div className="text-[11px] font-mono text-[#6B746E] dark:text-[#8E9B93] shrink-0">
                {log.created_at.slice(0, 16).replace('T', ' ')}
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  // 19. AI Asset Guardian — 10 Specialized Descendants + Daily Owner Report A–J
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#C5A059]/40 bg-[#0B1F17] text-[#F7F4EE] p-5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#DFC48C]">
          <span className="inline-flex items-center gap-1.5"><Bot className="w-4 h-4" />DAILY OWNER REPORT A–J</span>
          <span>{new Date().toISOString().slice(0, 10)}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 text-xs">
          <div><div className="text-[#9AB5A8]">A. Acquired Assets</div><div className="font-mono tabular-nums font-semibold mt-0.5">{totals.acquiredCount}</div></div>
          <div><div className="text-[#9AB5A8]">B. Scouted Today</div><div className="font-mono tabular-nums font-semibold mt-0.5">{totals.discoveredToday} / 1 target</div></div>
          <div><div className="text-[#9AB5A8]">C. Net Equity (Est.)</div><div className="font-mono tabular-nums font-semibold mt-0.5">{fmtUsd(totals.totalNetEquity)}</div></div>
          <div><div className="text-[#9AB5A8]">D. Realized Cash</div><div className="font-mono tabular-nums font-semibold mt-0.5">{fmtUsd(totals.realizedReceived)}</div></div>
          <div><div className="text-[#9AB5A8]">E. Vault Records</div><div className="font-mono tabular-nums font-semibold mt-0.5">{documents.length} files</div></div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {GUARDIAN_TEN_ROLES.map((role) => (
          <div key={role.code} className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F291E] dark:text-[#6FB5AC]" />
                {role.name}
              </span>
              <span className="font-mono text-[10px] text-[#A48136] dark:text-[#DFC48C]">{role.code}</span>
            </div>
            <p className="text-xs text-[#4F5852] dark:text-[#C9D1CC] leading-relaxed">{role.mandate}</p>
            <p className="text-[11px] text-[#6B746E] dark:text-[#8E9B93]">Guardrail: {role.constraint}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
