import {
  Activity,
  ArrowLeft,
  Building2,
  Cpu,
  FlaskConical,
  Globe,
  Infinity as InfinityIcon,
  Landmark,
  Lock,
  Menu,
  Network,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import {
  auth,
  isFirebaseVerifiedOwner,
  OWNER_ADMIN_EMAIL,
  signInOwnerWithGooglePopup,
} from '../lib/firebase';
import {
  createEcosystemRecord,
  loadEcosystemRecords,
  updateEcosystemRecord,
  type EcosystemRecord,
} from '../services/firestoreEcosystem';
import {
  loadWealthEmpireSnapshot,
  PORTFOLIO_OWNER_LEGAL_NAME,
  type WealthEmpireAsset,
  type WealthEmpireAuditLog,
  type WealthEmpireOpportunity,
} from '../services/firestorePropertyEmpire';
import type { LanguageCode } from '../types/marketplace';
import { PropertyGuardianIcon } from './PropertyGuardianIcon';
import { EcosystemChildPanels, type EcoTabId } from './ecosystem/EcosystemChildPanels';

interface GlobalWealthEcosystemPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  onBackToParent: () => void;
  onOpenPropertyEmpire: () => void;
  onOpenAuth: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const NAV_ITEMS: Array<{
  id: EcoTabId;
  code: string;
  label: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: 'command_center', code: 'CMD', label: "Owner's Command Center", subtitle: '13 real operational indicators, approvals, failed tasks & audit trail.', icon: Activity },
  { id: 'wealth_cycle', code: 'LOOP', label: 'Continuous Wealth Cycle', subtitle: '14-stage loop from Zero-Capital discovery to compounding asset income.', icon: InfinityIcon },
  { id: 'child_08', code: 'C08', label: 'Global Capital & Treasury', subtitle: 'Per-child ledgers, anti double-counting, FX monitor & Child 6 fund link.', icon: Landmark },
  { id: 'child_09', code: 'C09', label: 'Global Commerce & Trade', subtitle: 'Worldwide sourcing commissions & landed cost margin calculator.', icon: Globe },
  { id: 'child_10', code: 'C10', label: 'Infrastructure & Energy', subtitle: 'Solar, energy storage, water systems, materials & sustainable projects.', icon: Building2 },
  { id: 'child_11', code: 'C11', label: 'Intellectual Property Empire', subtitle: 'Software, platforms, subscriptions, research, tools & brand rights.', icon: Sparkles },
  { id: 'child_12', code: 'C12', label: 'Global Distribution Network', subtitle: 'Manufacturers, wholesalers, retailers, logistics & commission agents.', icon: Network },
  { id: 'child_13', code: 'C13', label: 'Research & Technology', subtitle: 'Emerging tech, automation & prototypes (honesty gate enforced).', icon: FlaskConical },
  { id: 'child_14', code: 'C14', label: 'Global Enterprise Builder', subtitle: '10-step launch pipeline creating new income-producing businesses.', icon: Rocket },
  { id: 'child_15', code: 'C15', label: 'Wealth Intelligence & Protection', subtitle: 'Compliance, fraud, counterparties, liabilities, insurance & failures.', icon: ShieldAlert },
  { id: 'child_16_plus', code: 'C16+', label: 'Infinite Specialization Engine', subtitle: 'Dynamic registry proposing distinct, non-duplicate specialized children.', icon: Cpu },
];

export function GlobalWealthEcosystemPortal({
  isAdmin,
  onBackToParent,
  onOpenPropertyEmpire,
  onOpenAuth,
  onNotify,
}: GlobalWealthEcosystemPortalProps) {
  const [activeTab, setActiveTab] = useState<EcoTabId>('command_center');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [ecoRecords, setEcoRecords] = useState<EcosystemRecord[]>([]);
  const [assets, setAssets] = useState<WealthEmpireAsset[]>([]);
  const [opportunities, setOpportunities] = useState<WealthEmpireOpportunity[]>([]);
  const [auditLogs, setAuditLogs] = useState<WealthEmpireAuditLog[]>([]);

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

  const current = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const refresh = useCallback(async () => {
    if (!isAdmin || !hasVerifiedCloudOwner) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [eco, wealth] = await Promise.all([
        loadEcosystemRecords(),
        loadWealthEmpireSnapshot(),
      ]);
      setEcoRecords(eco);
      setAssets(wealth.assets);
      setOpportunities(wealth.opportunities);
      setAuditLogs(wealth.auditLogs);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load Cloud Firestore ecosystem records.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, hasVerifiedCloudOwner]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleConnectGoogleCloud = async () => {
    setGoogleSigningIn(true);
    setLoadError(null);
    try {
      const signedIn = await signInOwnerWithGooglePopup();
      if (isFirebaseVerifiedOwner(signedIn)) {
        onNotify('Google Cloud Ecosystem connected.', 'success');
      } else {
        onNotify(`Signed in as ${signedIn.email || 'user'}. Use ${OWNER_ADMIN_EMAIL} to unlock private ecosystem records.`, 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in canceled or blocked.';
      onNotify(msg, 'error');
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleCreate = async (input: Omit<EcosystemRecord, 'record_uid' | 'created_at' | 'updated_at'>) => {
    setBusy(true);
    try {
      await createEcosystemRecord(input);
      onNotify('Record saved to Cloud Firestore.', 'success');
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save record.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (
    rec: EcosystemRecord,
    patch: Partial<Omit<EcosystemRecord, 'record_uid' | 'created_at'>>,
  ) => {
    setBusy(true);
    try {
      await updateEcosystemRecord(rec, patch);
      onNotify('Record updated.', 'success');
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update record.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const renderSidebar = (picked?: () => void) => (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5 px-2 pb-3 border-b border-white/10">
        <PropertyGuardianIcon className="w-8 h-8 shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-semibold tracking-[0.05em] text-[#DFC48C] truncate">WEALTH ECOSYSTEM</div>
          <div className="text-[10px] font-mono text-[#9AB5A8] truncate">CHILDREN 6 &amp; 8–∞</div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          picked?.();
          onOpenPropertyEmpire();
        }}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-[#DFC48C] bg-white/[0.05] hover:bg-white/[0.1] border border-[#C5A059]/30 cursor-pointer"
      >
        <span className="truncate font-semibold">Child 6 · Property &amp; Assets</span>
        <span className="font-mono text-[9px]">06</span>
      </button>

      <div className="pt-1 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                picked?.();
              }}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#163829] text-[#DFC48C] font-semibold'
                  : 'text-[#CFD8D3] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
              <span className="truncate flex-1">{item.label}</span>
              <span className="font-mono text-[9px] opacity-60 shrink-0">{item.code}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (!isAdmin) {
    return (
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6 text-[#141916] dark:text-[#F2EEE6]">
        <button type="button" onClick={onBackToParent} className="inline-flex items-center gap-1.5 text-xs text-[#4F5852] dark:text-[#A9B2AC] cursor-pointer">
          <ArrowLeft className="w-3.5 h-3.5" />Back to FINDIT Marketplace
        </button>
        <div className="rounded-2xl bg-[#0B1F17] text-[#F7F4EE] border border-[#C5A059]/35 p-6 sm:p-10 space-y-4">
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#DFC48C]">
            FINDIT Global Wealth Ecosystem · Owner: {PORTFOLIO_OWNER_LEGAL_NAME}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            Owner’s Command Center &amp; Children 8 to Infinity
          </h1>
          <p className="text-sm text-[#CFD8D3] max-w-2xl leading-relaxed">
            Strictly owner-isolated global capital, trade, infrastructure, IP, distribution, R&amp;D, enterprise builder, risk protection, and infinite child specialization suite.
          </p>
          <button type="button" onClick={onOpenAuth} className="inline-flex items-center gap-2 h-10 px-5 text-xs font-semibold rounded-lg bg-[#C5A059] text-[#0B100D] cursor-pointer">
            <Lock className="w-3.5 h-3.5" />Owner Sign In
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1400px] mx-auto px-3 sm:px-6 py-4 sm:py-6 text-[#141916] dark:text-[#F2EEE6]">
      <div className="flex flex-col lg:flex-row gap-5 min-h-[72vh]">
        <aside className="hidden lg:block w-64 shrink-0 rounded-2xl bg-[#0B1F17] border border-[#C5A059]/25 p-3.5 h-fit sticky top-20">
          {renderSidebar()}
        </aside>

        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-72 max-w-[85vw] bg-[#0B1F17] h-full overflow-y-auto p-4 border-r border-[#C5A059]/30">
              <div className="flex justify-end mb-2">
                <button type="button" onClick={() => setMobileNavOpen(false)} aria-label="Close ecosystem menu" className="p-1.5 rounded-lg text-[#CFD8D3] cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderSidebar(() => setMobileNavOpen(false))}
            </div>
            <button type="button" aria-label="Dismiss backdrop" className="flex-1 bg-black/60 cursor-pointer" onClick={() => setMobileNavOpen(false)} />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-5">
          <header className="rounded-2xl border border-[#141916]/10 dark:border-white/10 bg-white dark:bg-[#111B16] px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <button type="button" onClick={() => setMobileNavOpen(true)} aria-label="Open ecosystem menu" className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#141916]/15 dark:border-white/15 shrink-0 cursor-pointer">
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A48136] dark:text-[#DFC48C]">
                  FINDIT / WEALTH ECOSYSTEM / {current.code}
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-semibold mt-0.5 truncate">{current.label}</h1>
                <p className="text-xs text-[#6B746E] dark:text-[#8E9B93] mt-0.5">{current.subtitle}</p>
              </div>
            </div>
            <button type="button" disabled={loading} onClick={() => void refresh()} className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh
            </button>
          </header>

          {isAdmin && fbAuthReady && !hasVerifiedCloudOwner && (
            <div className="rounded-xl border border-[#C5A059]/45 bg-[#0B1F17] text-[#F7F4EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs leading-relaxed">
                <div className="font-semibold text-[#DFC48C] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Connect Verified Google Account for Cloud Sync</span>
                </div>
                <p className="text-[#CFD8D3] mt-0.5">
                  Private ecosystem and wealth records require a verified Firebase session ({OWNER_ADMIN_EMAIL}).
                </p>
              </div>
              <button
                type="button"
                disabled={googleSigningIn}
                onClick={() => void handleConnectGoogleCloud()}
                className="inline-flex items-center justify-center gap-2 h-9 px-4 text-xs font-semibold rounded-lg bg-[#C5A059] text-[#0B100D] hover:bg-[#D4B06A] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{googleSigningIn ? 'Connecting...' : 'Sign In with Google'}</span>
              </button>
            </div>
          )}

          {loadError && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
              <strong>Cloud Sync Notice:</strong> {loadError}
            </div>
          )}

          <EcosystemChildPanels
            activeTab={activeTab}
            ecoRecords={ecoRecords}
            assets={assets}
            opportunities={opportunities}
            auditLogs={auditLogs}
            busy={busy || loading}
            onCreate={handleCreate}
            onUpdate={handleUpdate}
            onOpenPropertyEmpire={onOpenPropertyEmpire}
          />
        </div>
      </div>
    </section>
  );
}
