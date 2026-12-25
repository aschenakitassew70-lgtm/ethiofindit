import {
  ArrowLeft,
  Download,
  Lock,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  auth,
  isFirebaseVerifiedOwner,
  OWNER_ADMIN_EMAIL,
  signInOwnerWithGooglePopup,
} from '../lib/firebase';
import {
  computeAcquisitionFundSummary,
  createEcosystemRecord,
  loadEcosystemRecords,
  updateEcosystemRecord,
  type EcosystemRecord,
} from '../services/firestoreEcosystem';
import {
  addWealthDocumentMeta,
  addWealthIncomeEntry,
  advanceWealthOpportunityStage,
  checkDuplicateOpportunity,
  createWealthOpportunity,
  loadWealthEmpireSnapshot,
  PORTFOLIO_OWNER_LEGAL_NAME,
  registerPermanentAsset,
  updateWealthAssetFields,
  updateWealthOwnerMeta,
  type WealthEmpireAsset,
  type WealthEmpireAuditLog,
  type WealthEmpireDocument,
  type WealthEmpireIncomeEntry,
  type WealthEmpireMeta,
  type WealthEmpireOpportunity,
  type WealthWorkflowStage,
} from '../services/firestorePropertyEmpire';
import type { LanguageCode } from '../types/marketplace';
import { PropertyGuardianIcon } from './PropertyGuardianIcon';
import { AssetRecordModal } from './property/AssetRecordModal';
import {
  ASSET_CATEGORY_LABELS,
  WEALTH_GROUPS,
  WEALTH_SECTIONS,
  type WealthSectionId,
} from './property/wealthEmpireConfig';
import { Child6ExpansionPanels } from './property/Child6ExpansionPanels';
import { PropertyActivationWorkbench } from './property/PropertyActivationWorkbench';
import { WealthEmpireSections } from './property/WealthEmpireSections';

interface FinditPropertyGuardianPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBackToParent: () => void;
  onOpenAuth: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_META: WealthEmpireMeta = {
  meta_id: 'owner_profile',
  next_seq_num: 1,
  owner_legal_name: PORTFOLIO_OWNER_LEGAL_NAME,
  owner_id_verified: false,
  owner_id_verification_note: 'Pending independent legal ID verification before any ownership deed is prepared.',
  operating_scope: 'GLOBAL',
  guardian_paused: false,
  updated_at: new Date().toISOString(),
};

export function FinditPropertyGuardianPortal({
  isAdmin,
  onBackToParent,
  onOpenAuth,
  onNotify,
}: FinditPropertyGuardianPortalProps) {
  const [activeSection, setActiveSection] = useState<WealthSectionId>('my_properties');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [meta, setMeta] = useState<WealthEmpireMeta>(DEFAULT_META);
  const [assets, setAssets] = useState<WealthEmpireAsset[]>([]);
  const [opportunities, setOpportunities] = useState<WealthEmpireOpportunity[]>([]);
  const [incomeEntries, setIncomeEntries] = useState<WealthEmpireIncomeEntry[]>([]);
  const [documents, setDocuments] = useState<WealthEmpireDocument[]>([]);
  const [auditLogs, setAuditLogs] = useState<WealthEmpireAuditLog[]>([]);
  const [ecoRecords, setEcoRecords] = useState<EcosystemRecord[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<WealthEmpireAsset | null>(null);

  const [fbAuthReady, setFbAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setFbAuthReady(true);
    });
    return unsub;
  }, []);

  const hasVerifiedCloudOwner = fbAuthReady && isFirebaseVerifiedOwner(fbUser);

  const activeMeta = useMemo(
    () => WEALTH_SECTIONS.find((s) => s.id === activeSection) || WEALTH_SECTIONS[0],
    [activeSection],
  );

  const refreshCloud = useCallback(async () => {
    if (!isAdmin || !hasVerifiedCloudOwner) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [snap, eco] = await Promise.all([
        loadWealthEmpireSnapshot(),
        loadEcosystemRecords(),
      ]);
      setMeta(snap.meta);
      setAssets(snap.assets);
      setOpportunities(snap.opportunities);
      setIncomeEntries(snap.incomeEntries);
      setDocuments(snap.documents);
      setAuditLogs(snap.auditLogs);
      setEcoRecords(eco);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load Cloud Firestore portfolio.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, hasVerifiedCloudOwner]);

  useEffect(() => {
    void refreshCloud();
  }, [refreshCloud]);

  const handleConnectGoogleCloud = async () => {
    setGoogleSigningIn(true);
    setLoadError(null);
    try {
      const signedIn = await signInOwnerWithGooglePopup();
      if (isFirebaseVerifiedOwner(signedIn)) {
        onNotify('Google Cloud Vault connected.', 'success');
      } else {
        onNotify(`Signed in as ${signedIn.email || 'user'}. Use ${OWNER_ADMIN_EMAIL} to unlock private vault records.`, 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in canceled or blocked.';
      onNotify(msg, 'error');
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Asset ID',
      'Name',
      'Category',
      'Workflow Stage',
      'Acquired',
      'Country',
      'City',
      'Legal Owner',
      'Ownership %',
      'Ethiopia Right Class',
      'Purchase Price',
      'Currency',
      'Market Value USD',
      'Liabilities USD',
      'Net Equity USD',
      'Registration Ref',
      'Title Status',
      'Document Folder',
      'Verification Status',
    ];
    const rows = assets.map((a) => [
      a.asset_number,
      a.asset_name,
      ASSET_CATEGORY_LABELS[a.asset_category].label,
      a.workflow_stage,
      a.is_acquired ? 'YES' : 'NO',
      a.country || '',
      a.city || '',
      a.legal_owner,
      String(a.ownership_pct ?? 0),
      a.ethiopia_right_class || '',
      String(a.purchase_price ?? 0),
      a.currency || 'USD',
      String(a.current_market_value_usd ?? 0),
      String(a.outstanding_liabilities_usd ?? 0),
      String(a.estimated_net_equity_usd ?? 0),
      a.registration_ref || '',
      a.title_status || '',
      a.document_folder || `FINDIT-VAULT/ASSET-${a.asset_number}`,
      a.verification_status || 'pending_verification',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `findit-property-assets-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported permanent asset register CSV.', 'success');
  };

  const handleCreateOpportunity = async (
    input: Omit<WealthEmpireOpportunity, 'opp_uid' | 'updated_at' | 'workflow_stage'>,
  ) => {
    const dup = checkDuplicateOpportunity(opportunities, input.title, input.source_url);
    if (dup) {
      onNotify(`Duplicate opportunity blocked: "${dup.title}" is already in the pipeline.`, 'info');
      return;
    }
    setBusy(true);
    try {
      await createWealthOpportunity(input);
      onNotify('Opportunity logged to Global Discovery Pipeline.', 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log opportunity.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceOpportunity = async (
    opp: WealthEmpireOpportunity,
    nextStage: WealthWorkflowStage,
    authorized: boolean,
  ) => {
    setBusy(true);
    try {
      await advanceWealthOpportunityStage(opp, nextStage, authorized);
      onNotify(`Moved "${opp.title}" to ${nextStage}.`, 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to advance stage.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterAsset = async (
    input: Omit<WealthEmpireAsset, 'asset_uid' | 'seq_num' | 'asset_number' | 'updated_at'>,
    fromOppUid?: string,
  ) => {
    setBusy(true);
    try {
      const fundSummary = computeAcquisitionFundSummary(ecoRecords);
      const created = await registerPermanentAsset(input, {
        fromOppUid,
        availableFundsUsd: fundSummary.availableBalance,
        existingAssets: assets,
      });
      onNotify(`Assigned permanent Asset ID #${created.asset_number}.`, 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to register asset.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateAsset = async (
    asset: WealthEmpireAsset,
    patch: Partial<Omit<WealthEmpireAsset, 'asset_uid' | 'seq_num' | 'asset_number'>>,
  ) => {
    setBusy(true);
    try {
      const updated = await updateWealthAssetFields(asset, patch);
      setSelectedAsset(updated);
      onNotify(`Updated Asset #${updated.asset_number}.`, 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update asset.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddIncome = async (input: Omit<WealthEmpireIncomeEntry, 'entry_uid' | 'created_at'>) => {
    setBusy(true);
    try {
      await addWealthIncomeEntry(input);
      onNotify('Recorded income ledger entry.', 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add ledger entry.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDoc = async (input: Omit<WealthEmpireDocument, 'doc_uid' | 'created_at'>) => {
    setBusy(true);
    try {
      await addWealthDocumentMeta(input);
      onNotify('Document metadata registered with SHA-256 checksum.', 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to register document.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateMeta = async (patch: Partial<Omit<WealthEmpireMeta, 'meta_id' | 'updated_at'>>) => {
    setBusy(true);
    try {
      const next = await updateWealthOwnerMeta(patch);
      setMeta(next);
      onNotify('Owner governance profile updated.', 'success');
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const renderSidebarNav = (onPicked?: () => void) => (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5 px-2 pb-3 border-b border-white/10">
        <PropertyGuardianIcon className="w-8 h-8 shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-semibold tracking-[0.06em] text-[#DFC48C] truncate">PROPERTY &amp; ASSETS</div>
          <div className="text-[10px] font-mono text-[#9AB5A8] truncate">CHILD NO. 06 · GLOBAL</div>
        </div>
      </div>

      {WEALTH_GROUPS.map((group) => (
        <div key={group.id} className="space-y-0.5">
          <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-[#9AB5A8]">
            {group.title}
          </div>
          {WEALTH_SECTIONS.filter((s) => s.group === group.id).map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  setActiveSection(sec.id);
                  onPicked?.();
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#163829] text-[#DFC48C] font-semibold'
                    : 'text-[#CFD8D3] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                <span className="truncate flex-1">{sec.shortLabel}</span>
                <span className="font-mono text-[9px] opacity-60 shrink-0">{sec.num}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  // Public / Signed-Out Safe View (zero private owner records leaked)
  if (!isAdmin) {
    return (
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 text-[#141916] dark:text-[#F2EEE6]">
        <button
          type="button"
          onClick={onBackToParent}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F5852] dark:text-[#A9B2AC] hover:text-[#0F291E] dark:hover:text-[#DFC48C] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to FINDIT Marketplace</span>
        </button>

        <div className="rounded-2xl bg-[#0B1F17] text-[#F7F4EE] border border-[#C5A059]/35 p-6 sm:p-10 space-y-5">
          <div className="flex items-center gap-3">
            <PropertyGuardianIcon className="w-11 h-11 shrink-0" />
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#DFC48C]">
                FINDIT Child No. 06 · Operating Name: Wealth &amp; Asset Guardian
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-0.5">
                FINDIT Personal Wealth &amp; Asset Empire
              </h1>
            </div>
          </div>
          <p className="text-sm text-[#CFD8D3] max-w-2xl leading-relaxed">
            Private, owner-isolated global wealth management system built for{' '}
            <strong className="text-white">{PORTFOLIO_OWNER_LEGAL_NAME}</strong>. All numbered asset registers,
            valuation records, income accounts, and ownership vault files are strictly restricted to the verified owner.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 h-10 px-5 text-xs font-semibold rounded-lg bg-[#C5A059] text-[#0B100D] hover:bg-[#D4B06A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Owner Sign In to Unlock Vault</span>
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#9AB5A8]">
              <ShieldCheck className="w-4 h-4 text-[#6FB5AC]" />
              <span>19 Protected Sections · Ethiopian Leasehold Compliant · Zero Public Exposure</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {WEALTH_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <div
                key={sec.id}
                className="rounded-xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <Icon className="w-4 h-4 text-[#0F291E] dark:text-[#DFC48C]" />
                  <span className="font-mono text-[10px] text-[#6B746E] dark:text-[#8E9B93]">{sec.num}</span>
                </div>
                <div className="text-xs font-semibold">{sec.label}</div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1400px] mx-auto px-3 sm:px-6 py-4 sm:py-6 text-[#141916] dark:text-[#F2EEE6]">
      <div className="flex flex-col lg:flex-row gap-5 min-h-[72vh]">
        {/* Persistent Desktop Sidebar (256px) */}
        <aside className="hidden lg:block w-64 shrink-0 rounded-2xl bg-[#0B1F17] border border-[#C5A059]/25 p-3.5 h-fit sticky top-20">
          {renderSidebarNav()}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-72 max-w-[85vw] bg-[#0B1F17] h-full overflow-y-auto p-4 border-r border-[#C5A059]/30">
              <div className="flex justify-end mb-2">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close sections menu"
                  className="p-1.5 rounded-lg text-[#CFD8D3] hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderSidebarNav(() => setMobileNavOpen(false))}
            </div>
            <button
              type="button"
              aria-label="Dismiss menu backdrop"
              className="flex-1 bg-black/60 cursor-pointer"
              onClick={() => setMobileNavOpen(false)}
            />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 space-y-5">
          {/* Top Breadcrumb & Action Bar */}
          <header className="rounded-2xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open 19 Wealth Sections"
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#141916]/15 dark:border-white/15 shrink-0 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#A48136] dark:text-[#DFC48C]">
                  <button
                    type="button"
                    onClick={onBackToParent}
                    className="hover:underline cursor-pointer"
                  >
                    FINDIT
                  </button>
                  <span aria-hidden="true">/</span>
                  <span>PROPERTY &amp; ASSETS</span>
                  <span aria-hidden="true">/</span>
                  <span>SECTION {activeMeta.num}</span>
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-semibold mt-0.5 truncate">
                  {activeMeta.label}
                </h1>
                <p className="text-xs text-[#6B746E] dark:text-[#8E9B93] mt-0.5 leading-relaxed">
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-[#141916]/15 dark:border-white/15 hover:border-[#C5A059] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void refreshCloud()}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </header>

          {isAdmin && fbAuthReady && !hasVerifiedCloudOwner && (
            <div className="rounded-xl border border-[#C5A059]/45 bg-[#0B1F17] text-[#F7F4EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs leading-relaxed">
                <div className="font-semibold text-[#DFC48C] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Connect Verified Google Account for Cloud Vault Sync</span>
                </div>
                <p className="text-[#CFD8D3] mt-0.5">
                  Private asset and ecosystem records require a verified Firebase session ({OWNER_ADMIN_EMAIL}).
                </p>
              </div>
              <button
                type="button"
                disabled={googleSigningIn}
                onClick={() => void handleConnectGoogleCloud()}
                className="inline-flex items-center justify-center gap-2 h-9 px-4 text-xs font-semibold rounded-lg bg-[#C5A059] text-[#0B100D] hover:bg-[#D4B06A] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{googleSigningIn ? 'Connecting...' : 'Sign In with Google'}</span>
              </button>
            </div>
          )}

          {loadError && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
              <strong>Cloud Sync Notice:</strong> {loadError}
            </div>
          )}

          {activeSection === 'activation_ops' ? (
            <PropertyActivationWorkbench
              meta={meta}
              assets={assets}
              opportunities={opportunities}
              ecoRecords={ecoRecords}
              auditLogs={auditLogs}
              hasVerifiedCloudOwner={hasVerifiedCloudOwner}
              busy={busy || loading}
              onCreateEco={async (input) => {
                setBusy(true);
                try {
                  await createEcosystemRecord(input);
                  onNotify('Saved to Cloud Firestore.', 'success');
                  await refreshCloud();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Save failed.', 'error');
                } finally {
                  setBusy(false);
                }
              }}
              onUpdateEco={async (rec, patch) => {
                setBusy(true);
                try {
                  await updateEcosystemRecord(rec, patch);
                  onNotify('Updated status.', 'success');
                  await refreshCloud();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
                } finally {
                  setBusy(false);
                }
              }}
              onNotify={onNotify}
            />
          ) : activeSection === 'zero_cap_phase1' ||
          activeSection === 'acquisition_fund' ||
          activeSection === 'global_property_map' ? (
            <Child6ExpansionPanels
              mode={activeSection}
              ecoRecords={ecoRecords}
              assets={assets}
              opportunities={opportunities}
              documents={documents}
              busy={busy || loading}
              onCreateEco={async (input) => {
                setBusy(true);
                try {
                  await createEcosystemRecord(input);
                  onNotify('Saved to Cloud Firestore.', 'success');
                  await refreshCloud();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Save failed.', 'error');
                } finally {
                  setBusy(false);
                }
              }}
              onUpdateEco={async (rec, patch) => {
                setBusy(true);
                try {
                  await updateEcosystemRecord(rec, patch);
                  onNotify('Updated status.', 'success');
                  await refreshCloud();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
                } finally {
                  setBusy(false);
                }
              }}
              onOpenAsset={setSelectedAsset}
            />
          ) : (
            <WealthEmpireSections
              activeSection={activeSection}
              meta={meta}
              assets={assets}
              opportunities={opportunities}
              incomeEntries={incomeEntries}
              documents={documents}
              auditLogs={auditLogs}
              busy={busy || loading}
              onSelectSection={setActiveSection}
              onOpenAsset={setSelectedAsset}
              onCreateOpportunity={handleCreateOpportunity}
              onAdvanceOpportunity={handleAdvanceOpportunity}
              onRegisterAsset={handleRegisterAsset}
              onAddIncomeEntry={handleAddIncome}
              onAddDocument={handleAddDoc}
              onUpdateOwnerMeta={handleUpdateMeta}
            />
          )}
        </div>
      </div>

      {selectedAsset && (
        <AssetRecordModal
          asset={selectedAsset}
          onClose={() => setSelectedAsset(null)}
          onUpdate={handleUpdateAsset}
        />
      )}
    </section>
  );
}
