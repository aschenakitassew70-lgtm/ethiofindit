import { CheckCircle2, ExternalLink, MapPin, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import {
  formatEthiopiaRightLabel,
  isEthiopiaCountry,
  PORTFOLIO_OWNER_LEGAL_NAME,
  WEALTH_WORKFLOW_STAGES,
  type EthiopiaRightClass,
  type WealthEmpireAsset,
  type WealthWorkflowStage,
} from '../../services/firestorePropertyEmpire';
import { ASSET_CATEGORY_LABELS, WORKFLOW_STAGE_META } from './wealthEmpireConfig';

interface AssetRecordModalProps {
  asset: WealthEmpireAsset;
  onClose: () => void;
  onUpdate: (
    asset: WealthEmpireAsset,
    patch: Partial<Omit<WealthEmpireAsset, 'asset_uid' | 'seq_num' | 'asset_number'>>,
  ) => Promise<void>;
}

export function AssetRecordModal({ asset, onClose, onUpdate }: AssetRecordModalProps) {
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [authConfirmed, setAuthConfirmed] = useState(false);
  const [pendingStage, setPendingStage] = useState<WealthWorkflowStage>(asset.workflow_stage);

  const [draft, setDraft] = useState({
    legal_owner: asset.legal_owner || PORTFOLIO_OWNER_LEGAL_NAME,
    ownership_pct: String(asset.ownership_pct ?? 100),
    ownership_type: asset.ownership_type || '',
    ethiopia_right_class: (asset.ethiopia_right_class || (isEthiopiaCountry(asset.country) ? 'leasehold_land_use_only' : 'not_ethiopia')) as EthiopiaRightClass,
    company_vs_beneficial_note: asset.company_vs_beneficial_note || '',
    registration_ref: asset.registration_ref || '',
    title_status: asset.title_status || 'Pending verification',
    seller_identity: asset.seller_identity || '',
    previous_ownership: asset.previous_ownership || '',
    land_area: asset.land_area || '',
    building_area: asset.building_area || '',
    current_market_value_usd: String(asset.current_market_value_usd ?? 0),
    outstanding_liabilities_usd: String(asset.outstanding_liabilities_usd ?? 0),
    monthly_income_usd: String(asset.monthly_income_usd ?? 0),
    insurance_info: asset.insurance_info || '',
    legal_restrictions: asset.legal_restrictions || '',
    maintenance_obligations: asset.maintenance_obligations || '',
    next_action: asset.next_action || '',
    inspection_report_note: asset.inspection_report_note || '',
  });

  const ethiopia = isEthiopiaCountry(asset.country);
  const hasVerifiedMap = Boolean(
    asset.coord_verified &&
      typeof asset.latitude === 'number' &&
      typeof asset.longitude === 'number' &&
      Math.abs(asset.latitude) <= 90 &&
      Math.abs(asset.longitude) <= 180,
  );

  const catMeta = ASSET_CATEGORY_LABELS[asset.asset_category];
  const stageMeta = WORKFLOW_STAGE_META[pendingStage];
  const purchaseUsd =
    asset.purchase_price && asset.exchange_rate_to_usd
      ? asset.purchase_price * asset.exchange_rate_to_usd
      : asset.purchase_price || 0;
  const marketUsd = asset.current_market_value_usd ?? 0;
  const liabUsd = asset.outstanding_liabilities_usd ?? 0;
  const netEquity = asset.estimated_net_equity_usd ?? marketUsd - liabUsd;

  const handleSave = async () => {
    setSaving(true);
    try {
      const mVal = Number(draft.current_market_value_usd) || 0;
      const lVal = Number(draft.outstanding_liabilities_usd) || 0;
      const needsAuth = stageMeta.requiresOwnerAuth && pendingStage !== asset.workflow_stage;
      await onUpdate(asset, {
        legal_owner: draft.legal_owner.trim() || PORTFOLIO_OWNER_LEGAL_NAME,
        ownership_pct: Math.max(0, Math.min(100, Number(draft.ownership_pct) || 0)),
        ownership_type: draft.ownership_type.trim(),
        ethiopia_right_class: ethiopia && draft.ethiopia_right_class === 'not_ethiopia' ? 'leasehold_land_use_only' : draft.ethiopia_right_class,
        company_vs_beneficial_note: draft.company_vs_beneficial_note.trim(),
        registration_ref: draft.registration_ref.trim(),
        title_status: draft.title_status.trim(),
        seller_identity: draft.seller_identity.trim(),
        previous_ownership: draft.previous_ownership.trim(),
        land_area: draft.land_area.trim(),
        building_area: draft.building_area.trim(),
        current_market_value_usd: mVal,
        outstanding_liabilities_usd: lVal,
        estimated_net_equity_usd: mVal - lVal,
        monthly_income_usd: Number(draft.monthly_income_usd) || 0,
        insurance_info: draft.insurance_info.trim(),
        legal_restrictions: draft.legal_restrictions.trim(),
        maintenance_obligations: draft.maintenance_obligations.trim(),
        next_action: draft.next_action.trim(),
        inspection_report_note: draft.inspection_report_note.trim(),
        workflow_stage: pendingStage,
        is_acquired: ['PURCHASED', 'REGISTERED', 'DOCUMENTED', 'MANAGED'].includes(pendingStage) ? true : asset.is_acquired,
        ...(needsAuth && authConfirmed
          ? { owner_authorized: true, owner_authorized_at: new Date().toISOString() }
          : {}),
      });
      setEditMode(false);
    } finally {
      setSaving(false);
    }
  };

  const fields: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: '01 · Permanent Asset ID', value: `#${asset.asset_number}`, mono: true },
    { label: '02 · Name / Category', value: `${asset.asset_name} (${catMeta.label})` },
    { label: '03 · Physical Location', value: asset.exact_location || 'Pending Verification' },
    {
      label: '04 · Country / City / District / Coords',
      value: `${asset.country || '—'} · ${asset.city || '—'} · ${asset.district || '—'} · ${
        hasVerifiedMap ? `${asset.latitude?.toFixed(5)}, ${asset.longitude?.toFixed(5)} (Verified)` : 'Coords Pending Verification'
      }`,
      mono: hasVerifiedMap,
    },
    { label: '05 · Description', value: asset.description || 'Not recorded' },
    { label: '06 · Land & Building Area', value: `Land: ${asset.land_area || '—'} · Building: ${asset.building_area || '—'}` },
    { label: '07 · Purchase Price', value: `${asset.currency || 'USD'} ${(asset.purchase_price || 0).toLocaleString()}`, mono: true },
    { label: '08 · Currency & Exchange Rate', value: `${asset.currency || 'USD'} · FX to USD: ${asset.exchange_rate_to_usd || 1}`, mono: true },
    { label: '09 · Acquisition Date', value: asset.acquisition_date || 'Not yet acquired', mono: true },
    { label: '10 · Seller Identity / Details', value: asset.seller_identity || 'Pending verification' },
    { label: '11 · Previous Ownership', value: asset.previous_ownership || 'Pending chain-of-title check' },
    { label: '12 · New Legal Owner', value: asset.legal_owner },
    { label: '13 · Ownership Percentage', value: `${asset.ownership_pct ?? 0}%`, mono: true },
    {
      label: '14 · Ownership / Right Type',
      value: ethiopia ? formatEthiopiaRightLabel(asset.ethiopia_right_class) : asset.ownership_type || 'Verify local title class',
    },
    { label: '15 · Company vs Beneficial Share Note', value: asset.company_vs_beneficial_note || 'Direct personal holding / confirm share register' },
    { label: '16 · Registration & Title Info', value: `${asset.registration_ref || 'Pending'} · ${asset.title_status || 'Unverified'}` },
    { label: '17 · Supporting Official Docs', value: asset.supporting_docs_summary || 'See Ownership Documentation Vault' },
    { label: '18 · Photos / Videos Summary', value: asset.media_summary || 'No verified media attached' },
    { label: '19 · Inspection Reports', value: asset.inspection_report_note || 'Pending physical inspection' },
    { label: '20 · Independent Valuation (USD)', value: `$${(asset.independent_valuation_usd || 0).toLocaleString()}`, mono: true },
    { label: '21 · Taxes / Fees / Tx Costs (USD)', value: `$${(asset.taxes_fees_costs_usd || 0).toLocaleString()}`, mono: true },
    { label: '22 · Maintenance Obligations', value: asset.maintenance_obligations || 'None logged' },
    { label: '23 · Rental / Operating Income (Mo)', value: `$${(asset.monthly_income_usd || 0).toLocaleString()}`, mono: true },
    { label: '24 · Outstanding Liabilities (USD)', value: `$${liabUsd.toLocaleString()}`, mono: true },
    { label: '25 · Insurance Information', value: asset.insurance_info || 'Uninsured / review required' },
    { label: '26 · Legal Restrictions', value: asset.legal_restrictions || 'None recorded — confirm registry' },
    { label: '27 · Current Market Valuation (USD)', value: `$${marketUsd.toLocaleString()}`, mono: true },
    { label: '28 · Estimated Net Equity (USD)', value: `$${netEquity.toLocaleString()} (Cost basis ~$${Math.round(purchaseUsd).toLocaleString()})`, mono: true },
    { label: '29 · Expected Annual Return', value: `${asset.expected_annual_return_pct ?? 0}% (Estimate only)`, mono: true },
    { label: '30 · Verification History', value: asset.verification_history || `Updated ${asset.updated_at.slice(0, 10)}` },
    { label: '31 · Next Action', value: asset.next_action || 'Complete independent title verification' },
  ];

  const needsAuthGate = stageMeta.requiresOwnerAuth && pendingStage !== asset.workflow_stage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Asset #${asset.asset_number} permanent record`}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#F7F4EE] dark:bg-[#0D1713] border border-[#C5A059]/35 text-[#141916] dark:text-[#F2EEE6] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#141916]/10 dark:border-white/10 bg-[#0B1F17] text-[#F7F4EE]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono text-[#DFC48C]">
              <span>ASSET #{asset.asset_number}</span>
              <span aria-hidden="true">·</span>
              <span>{asset.workflow_stage}</span>
              <span aria-hidden="true">·</span>
              <span>{asset.is_acquired ? 'ACQUIRED' : 'NOT YET ACQUIRED'}</span>
            </div>
            <h2 className="text-lg font-semibold truncate mt-0.5">{asset.asset_name}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C5A059]/60 text-[#DFC48C] hover:bg-[#C5A059]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {editMode ? 'Cancel Edit' : 'Update Record'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close asset record"
              className="p-1.5 rounded-lg text-[#C9D1CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {ethiopia && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[#C5A059]/12 border border-[#C5A059]/40 text-xs leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C] shrink-0 mt-0.5" />
              <p>
                <strong>Ethiopia Land Law Notice:</strong> Land in Ethiopia is never recorded as privately purchased
                freehold. Record land strictly as <strong>land-use / leasehold rights</strong> separate from private
                building ownership.
              </p>
            </div>
          )}

          {editMode ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Workflow Stage (9-Stage Gate)</span>
                  <select
                    value={pendingStage}
                    onChange={(e) => {
                      setPendingStage(e.target.value as WealthWorkflowStage);
                      setAuthConfirmed(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  >
                    {WEALTH_WORKFLOW_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {WORKFLOW_STAGE_META[st].step}. {st} {WORKFLOW_STAGE_META[st].requiresOwnerAuth ? '(Owner Auth)' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Legal Owner</span>
                  <input
                    value={draft.legal_owner}
                    onChange={(e) => setDraft({ ...draft, legal_owner: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Ownership / Right Type</span>
                  <select
                    value={draft.ethiopia_right_class}
                    onChange={(e) => setDraft({ ...draft, ethiopia_right_class: e.target.value as EthiopiaRightClass })}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  >
                    {!ethiopia && <option value="not_ethiopia">Non-Ethiopia Title (Local Jurisdiction)</option>}
                    <option value="leasehold_land_use_only">Ethiopia: Land-use / Leasehold Right Only</option>
                    <option value="private_building_on_leasehold">Ethiopia: Private Building on Leasehold Land</option>
                    <option value="building_and_leasehold_verified">Ethiopia: Verified Building + Leasehold Cert</option>
                    <option value="non_land_asset">Non-Land Movable / Business / Digital Asset</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Ownership %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.ownership_pct}
                    onChange={(e) => setDraft({ ...draft, ownership_pct: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg font-mono tabular-nums bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Registration Reference</span>
                  <input
                    value={draft.registration_ref}
                    onChange={(e) => setDraft({ ...draft, registration_ref: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Title Status</span>
                  <input
                    value={draft.title_status}
                    onChange={(e) => setDraft({ ...draft, title_status: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Current Market Value (USD)</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.current_market_value_usd}
                    onChange={(e) => setDraft({ ...draft, current_market_value_usd: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg font-mono tabular-nums bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Liabilities (USD)</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.outstanding_liabilities_usd}
                    onChange={(e) => setDraft({ ...draft, outstanding_liabilities_usd: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg font-mono tabular-nums bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Company Legal Ownership vs Owner Beneficial Share</span>
                  <input
                    value={draft.company_vs_beneficial_note}
                    onChange={(e) => setDraft({ ...draft, company_vs_beneficial_note: e.target.value })}
                    placeholder="Distinguish corporate title from personal equity shares..."
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Insurance Policy / Coverage</span>
                  <input
                    value={draft.insurance_info}
                    onChange={(e) => setDraft({ ...draft, insurance_info: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#4F5852] dark:text-[#A9B2AC]">Next Required Action</span>
                  <input
                    value={draft.next_action}
                    onChange={(e) => setDraft({ ...draft, next_action: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15"
                  />
                </label>
              </div>

              {needsAuthGate && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={authConfirmed}
                    onChange={(e) => setAuthConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I, <strong>{PORTFOLIO_OWNER_LEGAL_NAME}</strong>, explicitly authorize advancing Asset #{asset.asset_number} to{' '}
                    <strong>{pendingStage}</strong> after independent legal/document verification.
                  </span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-[#141916]/15 dark:border-white/15 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving || (needsAuthGate && !authConfirmed)}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] disabled:opacity-45 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Permanent Record'}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
                {fields.map((f) => (
                  <div key={f.label} className="pb-2.5 border-b border-[#141916]/10 dark:border-white/10">
                    <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B746E] dark:text-[#8E9B93]">
                      {f.label}
                    </div>
                    <div className={`text-xs mt-1 leading-relaxed break-words ${f.mono ? 'font-mono tabular-nums' : ''}`}>
                      {f.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-[#141916]/10 dark:border-white/10 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#A48136] dark:text-[#DFC48C]" />
                    <span>Verified Map Location</span>
                  </span>
                  {hasVerifiedMap && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${asset.latitude}&mlon=${asset.longitude}#map=16/${asset.latitude}/${asset.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#0F291E] dark:text-[#DFC48C] hover:underline"
                    >
                      <span>OpenStreetMap</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {hasVerifiedMap ? (
                  <iframe
                    title={`Verified map for Asset #${asset.asset_number}`}
                    className="w-full h-56 rounded-lg border border-[#141916]/10 dark:border-white/10"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${asset.longitude! - 0.01},${asset.latitude! - 0.01},${asset.longitude! + 0.01},${asset.latitude! + 0.01}&layer=mapnik&marker=${asset.latitude},${asset.longitude}`}
                  />
                ) : (
                  <p className="text-xs text-[#6B746E] dark:text-[#8E9B93]">
                    Coordinates pending survey/deed verification. Unverified pins are intentionally hidden to prevent fabricated locations.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
