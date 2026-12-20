import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CloudUpload,
  Database,
  Download,
  Eye,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import {
  connectFirebaseGooglePopup,
  fetchMotorExchangeCloudStatus,
  syncMotorExchangeBundleToFirestore,
  type MotorExchangeCloudStatus,
} from '../services/firestoreMotorExchange';
import {
  ChatGptInventoryAgentIcon,
  IMG_CHATGPT_INVENTORY_EMBLEM,
} from './MotorcyclesSupermarketIcons';

interface ChatGptInventoryDashboardProps {
  language: LanguageCode;
  currency: CurrencyCode;
  user: MarketplaceUser | null;
  authToken: string | null;
  onOpenAuth: () => void;
  onOpenSupermarket: () => void;
  onNotify: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

interface AgentOverviewData {
  agent: {
    agent_key: string;
    display_name: string;
    status: string;
    discovery_interval_minutes: number;
    price_monitor_interval_minutes: number;
    last_successful_job_at: string | null;
    last_job_name: string;
    next_scheduled_run_at: string | null;
    total_db_writes: number;
    total_duplicates_rejected: number;
    total_supplier_discoveries: number;
    total_price_changes: number;
    total_expired_archived: number;
    total_failed_imports: number;
    total_api_calls: number;
    total_ai_cost_usd: number;
  };
  connection: {
    openaiConfigured: boolean;
    chatgptConnected: boolean;
    activeProvider: string;
    activeModel: string;
    configuredProviders: string[];
    statusLabel: string;
    statusDetail: string;
  };
  metrics: {
    totalCatalogProducts: number;
    approvedCatalogProducts: number;
    pendingCatalogApprovals: number;
    safetyCriticalCatalogCount: number;
    supplierOffersApproved: number;
    supplierOffersPending: number;
    awaitingApprovalTotal: number;
    confirmedInStockSkus: number;
    confirmedAvailableUnits: number;
    historicalExpiredCount: number;
    addedToday: number;
    addedThisWeek: number;
    manufacturersCount: number;
    bikeModelsCount: number;
    categoriesCount: number;
    customerInquiriesTotal: number;
    verifiedRevenueEtb: number;
    agentApiCalls: number;
    agentAiCostUsd: number;
    architectureTargets: {
      initialTarget: number;
      phase2Target: number;
      phase3Target: number;
      millionReady: boolean;
    };
  };
  recentJobs: Array<{
    job_uid: string;
    job_type: string;
    status: string;
    records_processed: number;
    db_writes: number;
    duplicates_rejected: number;
    provider_used: string;
    completed_at: string | null;
    created_at: string;
  }>;
  recentEvents: Array<{
    event_uid: string;
    event_type: string;
    provider_used: string;
    summary: string;
    affected_count: number;
    created_at: string;
  }>;
  pendingCatalog: Array<{
    catalog_uid: string;
    title: string;
    part_category_name: string;
    make_name: string;
    model_name: string;
    oem_part_number: string;
    reference_price_etb: number;
    safety_critical: number;
    source_evidence: string;
    created_at: string;
  }>;
  pendingOffers: Array<{
    offer_uid: string;
    catalog_uid: string;
    product_title: string;
    oem_part_number: string;
    safety_critical: number;
    supplier_name: string;
    city: string;
    unit_price_etb: number;
    wholesale_price_etb: number | null;
    confirmed_stock: number;
    evidence_note: string;
    created_at: string;
  }>;
}

function fmtTime(val: string | null | undefined): string {
  if (!val) return 'Not scheduled';
  const normalized = val.includes('T') ? val : `${val.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function ChatGptInventoryDashboard({
  language,
  user,
  authToken,
  onOpenAuth,
  onOpenSupermarket,
  onNotify,
}: ChatGptInventoryDashboardProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin' && Boolean(authToken);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [data, setData] = useState<AgentOverviewData | null>(null);
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [stockConfirmByOffer, setStockConfirmByOffer] = useState<Record<string, string>>({});
  const [cloudStatus, setCloudStatus] = useState<MotorExchangeCloudStatus | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = isAdmin ? '/api/admin/inventory-agent/overview' : '/api/inventory-agent/status';
      const res = await fetch(endpoint, {
        headers: isAdmin && authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [authToken, isAdmin]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchMotorExchangeCloudStatus().then(setCloudStatus).catch(() => {});
  }, [isAdmin]);

  async function runCommand(actionKey: string, endpoint: string, body?: Record<string, unknown>) {
    if (!isAdmin || !authToken) {
      onNotify(
        isAm
          ? 'ይህንን ትዕዛዝ ለማስፈጸም የአስተዳዳሪ (Admin) መግባት ያስፈልጋል።'
          : 'Admin sign-in is required to execute Inventory Growth commands.',
        'err',
      );
      onOpenAuth();
      return;
    }
    setBusyAction(actionKey);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || `Command failed (${actionKey})`, 'err');
      } else {
        onNotify(json.summary || `Completed: ${actionKey}`, 'ok');
        await fetchOverview();
      }
    } catch {
      onNotify('Network error executing inventory agent command.', 'err');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleApproveDecision(
    targetType: 'catalog' | 'offer',
    uid: string,
    decision: 'approve' | 'reject',
  ) {
    const confirmedStockVal = targetType === 'offer' ? Number(stockConfirmByOffer[uid] || 5) : undefined;
    await runCommand(`approve-${uid}`, '/api/admin/inventory-agent/approve', {
      targetType,
      uid,
      decision,
      confirmedStock: confirmedStockVal,
    });
  }

  async function handleExportJsonBackup() {
    if (!isAdmin || !authToken) {
      onOpenAuth();
      return;
    }
    setBusyAction('backup');
    try {
      const res = await fetch('/api/admin/inventory-agent/backup', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || 'Backup failed', 'err');
        return;
      }
      const blob = new Blob([JSON.stringify(json.snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `findit-motor-inventory-backup-${json.backupUid}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(`JSON backup saved (${json.backupUid}).`, 'ok');
      fetchOverview();
    } catch {
      onNotify('Failed to generate JSON backup.', 'err');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFirestoreIncrementalSync() {
    if (!isAdmin || !authToken) return;
    setSyncingCloud(true);
    try {
      const status = await fetchMotorExchangeCloudStatus();
      if (!status.authenticated || !status.emailVerified) {
        await connectFirebaseGooglePopup();
      }
      const res = await fetch('/api/motor-exchange/admin/firestore-sync-bundle', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const bundle = await res.json();
      if (!res.ok) {
        onNotify(bundle.error || 'Failed to prepare Firestore sync bundle.', 'err');
        return;
      }
      const syncResult = await syncMotorExchangeBundleToFirestore(bundle);
      setCloudStatus(await fetchMotorExchangeCloudStatus());
      onNotify(
        syncResult.skippedReason
          ? syncResult.skippedReason
          : `Incremental Firestore sync complete (${syncResult.synced} records synced).`,
        syncResult.skippedReason ? 'err' : 'ok',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Firestore sync failed.', 'err');
    } finally {
      setSyncingCloud(false);
    }
  }

  const metrics = data?.metrics;
  const conn = data?.connection;
  const agent = data?.agent;
  const pendingCatalog = data?.pendingCatalog || [];
  const pendingOffers = data?.pendingOffers || [];
  const recentEvents = data?.recentEvents || [];
  const recentJobs = data?.recentJobs || [];

  return (
    <div className="space-y-6 text-[#E8EFF8]">
      {/* Top Executive Identity Header */}
      <div className="rounded-3xl bg-[#070B12] border border-teal-400/35 p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border border-teal-400/50 bg-[#081C1C] shrink-0 shadow-lg">
              <img
                src={IMG_CHATGPT_INVENTORY_EMBLEM}
                alt="CHATGPT — FINDIT INVENTORY MANAGER"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-teal-300">
                  <ChatGptInventoryAgentIcon className="w-4 h-4" />
                  <span>AUTONOMOUS INVENTORY ENGINE · 24/7 PERSISTENT WORKER</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${
                    agent?.status === 'running'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  WORKER: {agent?.status || 'running'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                CHATGPT — FINDIT INVENTORY MANAGER
              </h2>
              <p className="text-xs sm:text-sm text-[#A5BACB] max-w-2xl">
                {isAm
                  ? '30 የሞተር መለዋወጫ ምድቦችን፣ 19+ አምራቾችን፣ ድግግሞሽ ማጣሪያን እና የአቅራቢ ዋጋ/ክምችት ቁጥጥርን በ24/7 የሚመራ ስርዓት።'
                  : 'Expands authentic catalog & OEM compatibility specifications, deduplicates by SHA-256 fingerprint, monitors ETB pricing, flags safety-critical components, and requires Admin approval before publishing offers.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onOpenSupermarket}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F8EFF] hover:bg-[#52A4FF] text-[#05080D] text-xs font-extrabold cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>VIEW ALL INVENTORY</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Truthful Provider Connection Status Box */}
        <div
          className={`mt-5 rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            conn?.chatgptConnected
              ? 'bg-emerald-950/45 border-emerald-400/40'
              : 'bg-amber-950/40 border-amber-400/40'
          }`}
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-bold">
              {conn?.chatgptConnected ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>AI Engine Connection Status: {conn?.statusLabel || 'Checking...'}</span>
            </div>
            <p className="text-xs text-[#C7D4E2]">{conn?.statusDetail}</p>
          </div>
          <div className="text-[11px] font-mono text-[#9CB3C9] shrink-0">
            Last job: {fmtTime(agent?.last_successful_job_at)} · Next: {fmtTime(agent?.next_scheduled_run_at)}
          </div>
        </div>
      </div>

      {/* 16 Truthful Real-Time Inventory & Operations KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Catalog Specs (A)', value: metrics?.totalCatalogProducts ?? 0, accent: 'text-white', sub: 'Deduplicated distinct specs' },
          { label: 'Supplier Offers (B)', value: metrics?.supplierOffersApproved ?? 0, accent: 'text-[#52A4FF]', sub: 'Admin-approved active offers' },
          { label: 'Confirmed Stock Units (C)', value: metrics?.confirmedAvailableUnits ?? 0, accent: 'text-emerald-300', sub: `${metrics?.confirmedInStockSkus ?? 0} verified in-stock SKUs` },
          { label: 'Historical / Expired (D)', value: metrics?.historicalExpiredCount ?? 0, accent: 'text-slate-300', sub: 'Archived non-selling records' },
          { label: 'Products Added Today', value: metrics?.addedToday ?? 0, accent: 'text-teal-300', sub: '24h catalog growth' },
          { label: 'Added This Week', value: metrics?.addedThisWeek ?? 0, accent: 'text-teal-300', sub: '7-day expansion' },
          { label: 'Awaiting Approval', value: metrics?.awaitingApprovalTotal ?? 0, accent: 'text-amber-300', sub: `${metrics?.pendingCatalogApprovals ?? 0} specs · ${metrics?.supplierOffersPending ?? 0} offers` },
          { label: 'Duplicates Rejected', value: agent?.total_duplicates_rejected ?? 0, accent: 'text-rose-300', sub: 'SHA-256 fingerprint guard' },
          { label: 'Supplier Discoveries', value: agent?.total_supplier_discoveries ?? 0, accent: 'text-sky-300', sub: 'Verified source checks' },
          { label: 'Price Changes Detected', value: agent?.total_price_changes ?? 0, accent: 'text-indigo-300', sub: 'ETB reference calibrations' },
          { label: 'Database Writes', value: agent?.total_db_writes ?? 0, accent: 'text-white', sub: 'Cumulative SQLite commits' },
          { label: 'Failed Imports', value: agent?.total_failed_imports ?? 0, accent: 'text-rose-300', sub: 'Durable retry queue tracked' },
          { label: 'API Usage & Cost', value: `${metrics?.agentApiCalls ?? 0} calls`, accent: 'text-emerald-200', sub: `$${Number(metrics?.agentAiCostUsd ?? 0).toFixed(4)} USD recorded` },
          { label: 'Customer Inquiries', value: metrics?.customerInquiriesTotal ?? 0, accent: 'text-[#52A4FF]', sub: 'Real quotes & inquiries' },
          { label: 'Verified Store Revenue', value: `${Math.round(metrics?.verifiedRevenueEtb ?? 0).toLocaleString('en-US')} ETB`, accent: 'text-emerald-300', sub: 'Confirmed paid orders only' },
          { label: 'Scale Readiness', value: '1K → 1M+', accent: 'text-teal-300', sub: 'FTS5 + B-tree + Cursor/Page' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl bg-[#0B111B] border border-white/10 p-4 space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#8AA2BC]">{kpi.label}</p>
            <p className={`text-xl font-bold font-mono tabular-nums ${kpi.accent}`}>
              {typeof kpi.value === 'number' ? kpi.value.toLocaleString('en-US') : kpi.value}
            </p>
            <p className="text-[11px] text-[#7D93AC] truncate">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Inventory Growth Command Center (10 Explicit Action Controls) */}
      <div className="rounded-3xl bg-[#0B111B] border border-[#2F8EFF]/30 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#52A4FF]">
              Section 10 · Inventory Growth Command Center
            </p>
            <h3 className="font-display text-lg font-bold text-white">
              Direct Execution &amp; Worker Controls
            </h3>
          </div>
          {!isAdmin && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-2 rounded-xl bg-amber-500 text-black text-xs font-extrabold cursor-pointer self-start"
            >
              Sign in as Admin to Execute
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('start', '/api/admin/inventory-agent/start')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 shrink-0" />
            <span>START INVENTORY DISCOVERY</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('pause', '/api/admin/inventory-agent/pause')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5 shrink-0" />
            <span>PAUSE INVENTORY AGENT</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('resume', '/api/admin/inventory-agent/resume')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-extrabold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>RESUME INVENTORY AGENT</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('discover', '/api/admin/inventory-agent/discover-products')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#2F8EFF] hover:bg-[#52A4FF] text-[#05080D] text-xs font-extrabold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>DISCOVER NEW PRODUCTS</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('suppliers', '/api/admin/inventory-agent/find-suppliers')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 shrink-0 text-[#52A4FF]" />
            <span>FIND NEW SUPPLIERS</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('duplicates', '/api/admin/inventory-agent/check-duplicates')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-teal-300" />
            <span>CHECK DUPLICATES</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('prices', '/api/admin/inventory-agent/update-prices')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            <span>UPDATE PRICES</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runCommand('stock', '/api/admin/inventory-agent/verify-stock')}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
            <span>VERIFY STOCK</span>
          </button>

          <button
            type="button"
            onClick={() => setShowReviewPanel((v) => !v)}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-extrabold cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>REVIEW NEW PRODUCTS ({metrics?.awaitingApprovalTotal ?? 0})</span>
          </button>

          <button
            type="button"
            onClick={onOpenSupermarket}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/45 text-indigo-100 text-xs font-extrabold cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>VIEW ALL INVENTORY</span>
          </button>
        </div>

        {/* Backup & Incremental Cloud Sync Bar */}
        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#9BB2C9]">
            {cloudStatus ? (
              <span>
                Firestore Sync: {cloudStatus.authenticated && cloudStatus.emailVerified ? 'Firebase Connected' : 'Sign-in ready'} · {cloudStatus.listingsCount ?? 0} cloud records
              </span>
            ) : (
              <span>SQLite Primary Engine Active · Incremental Firebase Sync &amp; JSON Backups Ready</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleExportJsonBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-300" />
              <span>Export JSON Backup</span>
            </button>
            <button
              type="button"
              disabled={syncingCloud || !isAdmin}
              onClick={handleFirestoreIncrementalSync}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2F8EFF]/20 hover:bg-[#2F8EFF]/30 border border-[#2F8EFF]/45 text-xs font-semibold text-[#8EC5FF] cursor-pointer disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{syncingCloud ? 'Syncing Firestore...' : 'Sync Firestore Incremental'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Human Approval & Safety-Critical Gate Queue */}
      {(showReviewPanel || pendingCatalog.length > 0 || pendingOffers.length > 0) && (
        <div className="rounded-3xl bg-[#0B111B] border border-amber-400/35 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-amber-300">
                Section 7 · Human Approval &amp; Safety-Critical Gate
              </p>
              <h3 className="font-display text-lg font-bold text-white">
                Pending Catalog Specs ({pendingCatalog.length}) &amp; Supplier Offers ({pendingOffers.length})
              </h3>
            </div>
          </div>

          {pendingCatalog.length === 0 && pendingOffers.length === 0 ? (
            <p className="text-xs text-[#9BB2C9]">
              No items awaiting approval right now. Trigger DISCOVER NEW PRODUCTS or FIND NEW SUPPLIERS to inspect new discoveries here.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingCatalog.map((item) => (
                <div
                  key={item.catalog_uid}
                  className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-[#52A4FF]">{item.oem_part_number}</span>
                      <span className="text-[11px] text-[#9BB2C9]">{item.part_category_name}</span>
                      {item.safety_critical === 1 && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold">
                          SAFETY-CRITICAL REVIEW
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    <p className="text-xs text-[#9BB2C9]">
                      Ref Price: {Math.round(item.reference_price_etb).toLocaleString('en-US')} ETB · {item.source_evidence}
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproveDecision('catalog', item.catalog_uid, 'approve')}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveDecision('catalog', item.catalog_uid, 'reject')}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {pendingOffers.map((off) => (
                <div
                  key={off.offer_uid}
                  className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-emerald-300">{off.supplier_name}</span>
                      <span className="text-[11px] text-[#9BB2C9]">{off.city} · OEM {off.oem_part_number}</span>
                      {off.safety_critical === 1 && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold">
                          SAFETY-CRITICAL OFFER
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-white">{off.product_title}</p>
                    <p className="text-xs text-[#9BB2C9]">
                      Unit: {Math.round(off.unit_price_etb).toLocaleString('en-US')} ETB
                      {off.wholesale_price_etb ? ` · Wholesale: ${Math.round(off.wholesale_price_etb).toLocaleString('en-US')} ETB` : ''}
                      {' · '}{off.evidence_note}
                    </p>
                  </div>
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        placeholder="Stock"
                        value={stockConfirmByOffer[off.offer_uid] ?? '5'}
                        onChange={(e) =>
                          setStockConfirmByOffer((prev) => ({ ...prev, [off.offer_uid]: e.target.value }))
                        }
                        aria-label="Confirmed seller stock quantity"
                        className="w-20 px-2.5 py-2 rounded-lg bg-[#070B12] border border-white/20 text-xs text-white font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => handleApproveDecision('offer', off.offer_uid, 'approve')}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify &amp; Publish</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApproveDecision('offer', off.offer_uid, 'reject')}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Recorded Live Event Feed & Worker Job Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-[#0B111B] border border-white/10 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-300" />
            <span>Recorded Inventory Agent Event Log</span>
          </h3>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {recentEvents.length === 0 ? (
              <p className="text-xs text-[#7D93AC]">No events recorded yet.</p>
            ) : (
              recentEvents.map((ev) => (
                <div key={ev.event_uid} className="rounded-xl bg-white/[0.03] border border-white/5 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#7D93AC]">
                    <span className="text-teal-300 uppercase">{ev.event_type} · {ev.provider_used}</span>
                    <span>{fmtTime(ev.created_at)}</span>
                  </div>
                  <p className="text-[#E2ECF7] leading-snug">{ev.summary}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-3xl bg-[#0B111B] border border-white/10 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#52A4FF]" />
            <span>Persistent Worker Job Queue History</span>
          </h3>
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {recentJobs.length === 0 ? (
              <p className="text-xs text-[#7D93AC]">Worker queue waiting for first scheduled execution.</p>
            ) : (
              recentJobs.map((j) => (
                <div key={j.job_uid} className="rounded-xl bg-white/[0.03] border border-white/5 p-3 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-white truncate">{j.job_type}</p>
                    <p className="text-[11px] text-[#8AA2BC]">
                      Processed: {j.records_processed} · DB Writes: {j.db_writes} · Dup Rejected: {j.duplicates_rejected}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                        j.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : j.status === 'failed'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {j.status}
                    </span>
                    <p className="text-[10px] font-mono text-[#7D93AC] mt-1">{fmtTime(j.completed_at || j.created_at)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
