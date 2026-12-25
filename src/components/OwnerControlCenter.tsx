import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Cpu,
  Globe,
  Layers,
  LayoutDashboard,
  RefreshCw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth } from '../lib/firebase';
import type { CurrencyCode, GatewayStatus, MarketplaceUser } from '../types/marketplace';
import { AiControlCenter } from './AiControlCenter';
import { AutonomousOperationsPortal } from './AutonomousOperationsPortal';
import { ContinuousWorkforceControl } from './ContinuousWorkforceControl';
import { DomainControlCenter } from './DomainControlCenter';
import { LiveDiscoveryControl } from './LiveDiscoveryControl';
import { SeoPerformanceDashboard } from './SeoPerformanceDashboard';
import { VisualPortalsDirectory } from './VisualPortalsDirectory';
import type { ActiveTab } from './TopBar';

type OwnerSection =
  | 'overview'
  | 'portals'
  | 'workforce'
  | 'discovery'
  | 'sellers'
  | 'matching'
  | 'marketing_seo'
  | 'revenue'
  | 'opportunities'
  | 'activity_log'
  | 'failed_tasks'
  | 'approvals'
  | 'ai_providers'
  | 'health';

interface OwnerControlCenterProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  gatewayStatus: GatewayStatus;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenAiOpportunity?: () => void;
  onOpenLiveEarning?: () => void;
  onOpenFindit2070?: () => void;
  onOpenSmartBargain?: () => void;
  onOpenChat?: () => void;
  onOpenGlobalIntelligence?: () => void;
  onOpenOpportunityFoundry?: () => void;
  onCatalogChanged: () => void;
  onNotify: (msg: string) => void;
}

interface LiveStats {
  approvedProducts: number;
  pendingDiscovery: number;
  completedJobs: number;
  pendingJobs: number;
  failedJobs: number;
  activeWorkers: number;
  domainStatus: string;
  sslStatus: string;
  sslExpiry: string | null;
  liveApiStatus: number | null;
  healthOk: boolean;
  lastCheckedAt: string;
}

const NAV_ITEMS: Array<{ id: OwnerSection; label: string; icon: typeof LayoutDashboard; group: string }> = [
  { id: 'overview', label: 'Executive Overview', icon: LayoutDashboard, group: 'Core' },
  { id: 'portals', label: 'Visual Displays & Portals', icon: Layers, group: 'Core' },
  { id: 'workforce', label: 'AI Workforce', icon: Bot, group: 'Operations' },
  { id: 'discovery', label: 'Product Discovery', icon: SearchCheck, group: 'Operations' },
  { id: 'approvals', label: 'Product Approval Queue', icon: CheckCircle2, group: 'Operations' },
  { id: 'sellers', label: 'Seller Acquisition', icon: Store, group: 'Growth' },
  { id: 'matching', label: 'Customer Matching', icon: Users, group: 'Growth' },
  { id: 'opportunities', label: 'Opportunity Engine', icon: Sparkles, group: 'Growth' },
  { id: 'marketing_seo', label: 'Marketing & SEO Studio', icon: TrendingUp, group: 'Growth' },
  { id: 'revenue', label: 'Revenue & Commissions', icon: Wallet, group: 'Finance' },
  { id: 'activity_log', label: 'Automation Activity Log', icon: Activity, group: 'Reliability' },
  { id: 'failed_tasks', label: 'Failed Task Recovery', icon: AlertTriangle, group: 'Reliability' },
  { id: 'ai_providers', label: 'AI Providers & Usage', icon: Cpu, group: 'System' },
  { id: 'health', label: 'Website Health & Domain', icon: Globe, group: 'System' },
];

export function OwnerControlCenter({
  user,
  authToken,
  gatewayStatus,
  currency,
  rates,
  onOpenAuth,
  onNavigateTab,
  onOpenAiOpportunity,
  onOpenLiveEarning,
  onOpenFindit2070,
  onOpenSmartBargain,
  onOpenChat,
  onOpenGlobalIntelligence,
  onOpenOpportunityFoundry,
  onCatalogChanged,
  onNotify,
}: OwnerControlCenterProps) {
  const [section, setSection] = useState<OwnerSection>('overview');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<LiveStats | null>(null);

  const isOwner = Boolean(user && user.role === 'admin' && authToken);

  const loadLiveStats = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [prodRes, healthRes, cwRes, aoRes, domRes] = await Promise.allSettled([
        fetch('/api/products?limit=250'),
        fetch('/api/health'),
        fetch('/api/admin/continuous-workforce/overview', { headers }),
        fetch('/api/admin/autonomous-ops/overview', { headers }),
        fetch('/api/admin/domain-control/overview', { headers }),
      ]);

      let approvedProducts = 0;
      if (prodRes.status === 'fulfilled' && prodRes.value.ok) {
        const pd = await prodRes.value.json();
        approvedProducts = Array.isArray(pd.products) ? pd.products.length : Number(pd.total || 0);
      }

      const healthOk = healthRes.status === 'fulfilled' && healthRes.value.ok;

      let completedJobs = 0;
      let pendingJobs = 0;
      let failedJobs = 0;
      let activeWorkers = 0;
      if (cwRes.status === 'fulfilled' && cwRes.value.ok) {
        const cw = await cwRes.value.json();
        const jobs = cw.jobCounts || cw.stats?.jobs || {};
        completedJobs = Number(jobs.completed || 0);
        pendingJobs = Number(jobs.pending || 0) + Number(jobs.queued || 0);
        failedJobs = Number(jobs.failed || 0);
        activeWorkers = Array.isArray(cw.workers)
          ? cw.workers.filter((w: { enabled?: number | boolean }) => Boolean(w.enabled)).length
          : 0;
      }

      let pendingDiscovery = 0;
      if (aoRes.status === 'fulfilled' && aoRes.value.ok) {
        const ao = await aoRes.value.json();
        pendingDiscovery = Number(
          ao.live_metrics?.pending_review_count ??
          ao.liveMetrics?.pendingReviewCount ??
          ao.summary?.pending_review ??
          0
        );
        if (ao.live_metrics?.approved_products) {
          approvedProducts = Math.max(approvedProducts, Number(ao.live_metrics.approved_products));
        }
      }

      let domainStatus = 'not_checked';
      let sslStatus = 'unknown';
      let sslExpiry: string | null = null;
      let liveApiStatus: number | null = null;
      if (domRes.status === 'fulfilled' && domRes.value.ok) {
        const dom = await domRes.value.json();
        domainStatus = String(dom.latest?.connection_status || 'not_checked');
        sslStatus = String(dom.latest?.ssl_status || 'unknown');
        sslExpiry = dom.latest?.ssl_expires_at || null;
        liveApiStatus = dom.latest?.report?.seo?.live_api_status ?? null;
      }

      setStats({
        approvedProducts,
        pendingDiscovery,
        completedJobs,
        pendingJobs,
        failedJobs,
        activeWorkers,
        domainStatus,
        sslStatus,
        sslExpiry,
        liveApiStatus,
        healthOk,
        lastCheckedAt: new Date().toLocaleTimeString(),
      });
    } catch {
      onNotify('Unable to refresh some live Owner Control Center metrics.');
    } finally {
      setLoading(false);
    }
  }, [authToken, user?.role, onNotify]);

  useEffect(() => {
    if (isOwner) loadLiveStats();
  }, [isOwner, loadLiveStats]);

  if (!isOwner) {
    return (
      <div className="max-w-xl mx-auto my-12 px-4">
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#0F291E] text-[#E2BC5B] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            Owner Control Center
          </h1>
          <p className="text-sm text-[#5A635D] dark:text-[#A3B1A8]">
            {user
              ? 'This workspace is restricted to the verified FINDIT ETHIO owner account. Your customer/seller account remains unaffected.'
              : 'Sign in with your authenticated owner account to access AI Workforce, discovery approvals, SEO, revenue, and live domain health.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!user && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                Sign In as Owner
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('marketplace')}
              className="px-5 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-sm font-medium text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#F3EFE6] dark:hover:bg-[#1B2621] cursor-pointer"
            >
              Back to Marketplace
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-5 sm:p-6 border border-[#C59B38]/30 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-[#E2BC5B] uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Authenticated Owner Workspace · {user?.email}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Owner Control Center
          </h1>
          <p className="text-xs sm:text-sm text-[#C8D4CD]">
            Unified real-time control for marketplace operations, AI workforce, discovery approvals, SEO, revenue, and ethiofindit.com health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadLiveStats}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold border border-white/20 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh Live Data'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('admin')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C59B38] text-[#0B110E] text-xs font-bold hover:brightness-105 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Full Admin Console</span>
          </button>
        </div>
      </div>

      {/* Live Database-Backed Section Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] border-[#0F291E] dark:border-[#C59B38] shadow-sm'
                  : 'bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#E4DED2] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? '' : 'text-[#9E7823] dark:text-[#E2BC5B]'}`} />
              <span className="leading-tight truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Section Panel */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
              <p className="text-[11px] font-semibold text-[#5A635D] dark:text-[#98A69D] uppercase">Live Approved Products</p>
              <p className="font-mono text-2xl font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                {stats ? stats.approvedProducts : '—'}
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#A3B1A8]">From real database catalog</p>
            </div>
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
              <p className="text-[11px] font-semibold text-[#5A635D] dark:text-[#98A69D] uppercase">Pending Approvals</p>
              <p className="font-mono text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                {stats ? stats.pendingDiscovery : '—'}
              </p>
              <button
                type="button"
                onClick={() => setSection('approvals')}
                className="text-[11px] font-semibold text-[#0F291E] dark:text-[#E2BC5B] underline cursor-pointer"
              >
                Open approval queue
              </button>
            </div>
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
              <p className="text-[11px] font-semibold text-[#5A635D] dark:text-[#98A69D] uppercase">AI Workforce Jobs</p>
              <p className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums pt-1">
                {stats ? `${stats.completedJobs} done · ${stats.pendingJobs} pending · ${stats.failedJobs} failed` : '—'}
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#A3B1A8]">
                {stats ? `${stats.activeWorkers} enabled workers` : 'Checking workers...'}
              </p>
            </div>
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-1">
              <p className="text-[11px] font-semibold text-[#5A635D] dark:text-[#98A69D] uppercase">Live Domain &amp; SSL</p>
              <p className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] capitalize pt-1">
                {stats ? stats.sslStatus : '—'} ({stats ? stats.domainStatus.replace(/_/g, ' ') : 'loading'})
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#A3B1A8]">
                {stats?.sslExpiry ? `Expires ${stats.sslExpiry}` : 'Click Website Health for details'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-5 space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">Firebase &amp; Backend Status</h2>
              <ul className="text-xs space-y-1.5 text-[#424B45] dark:text-[#C5D0C9]">
                <li>Project ID: <span className="font-mono font-semibold">{firebaseConfig.projectId}</span></li>
                <li>Firestore DB: <span className="font-mono font-semibold break-all">{firebaseConfig.firestoreDatabaseId}</span></li>
                <li>Firebase Auth Signed In: <span className="font-semibold">{auth.currentUser ? auth.currentUser.email : 'Session Token Active'}</span></li>
                <li>API Health Check: <span className={`font-semibold ${stats?.healthOk ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700'}`}>{stats?.healthOk ? 'OK (200)' : 'Checking...'}</span></li>
                <li>Live Domain API (/api/status): <span className={`font-semibold ${stats?.liveApiStatus === 200 ? 'text-emerald-700' : 'text-amber-700'}`}>{stats?.liveApiStatus ? `HTTP ${stats.liveApiStatus}` : 'Run check in Health tab'}</span></li>
              </ul>
              {stats?.lastCheckedAt && (
                <p className="text-[10px] font-mono text-[#78827C]">Last refreshed at {stats.lastCheckedAt}</p>
              )}
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">Direct Engine Launchers</h2>
                <button
                  type="button"
                  onClick={() => setSection('portals')}
                  className="text-[11px] font-bold text-[#0F291E] dark:text-[#E2BC5B] underline cursor-pointer shrink-0"
                >
                  View All Displays
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {([
                  ['property', 'PROPERTY & ASSETS — Child 6 Vault'],
                  ['wealth-ecosystem', 'WEALTH 8–∞ — Ecosystem Command'],
                  ['ai-command', 'FINDIT AI Command Center'],
                  ['growth-command', 'Seller Acquisition & Growth'],
                  ['money-radar', 'Money Radar (Verified Cash & BI)'],
                  ['deal-connector', 'AI Deal Connector'],
                  ['first-money', 'First Money & Customer Hunter'],
                  ['global-brokers', 'Global AI Brokers'],
                  ['money-bridge', 'Money Bridge 2070'],
                  ['request-anything', 'Request Anything Demand Engine'],
                ] as Array<[ActiveTab, string]>).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => onNavigateTab(tabId)}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium bg-[#FAF8F3] dark:bg-[#1B2621] hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] text-[#0F291E] dark:text-[#FAF8F3] cursor-pointer"
                  >
                    <span>{label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#9E7823]" />
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-5 space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">Honesty &amp; Safety Rules</h2>
              <ul className="text-xs space-y-1.5 text-[#424B45] dark:text-[#C5D0C9] list-disc list-inside">
                <li>Zero fabricated products, fake contacts, or simulated revenue.</li>
                <li>All admin controls require verified owner authentication (`role === &apos;admin&apos;`).</li>
                <li>Sensitive actions, payments, and outbound messages require human approval.</li>
                <li>SQLite databases run in self-contained `DELETE` mode with pre-recovery backups.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {section === 'portals' && (
        <VisualPortalsDirectory
          onNavigateTab={onNavigateTab}
          onOpenAiOpportunity={onOpenAiOpportunity}
          onOpenLiveEarning={onOpenLiveEarning}
          onOpenFindit2070={onOpenFindit2070}
          onOpenSmartBargain={onOpenSmartBargain}
          onOpenChat={onOpenChat}
          onOpenGlobalIntelligence={onOpenGlobalIntelligence}
          onOpenOpportunityFoundry={onOpenOpportunityFoundry}
        />
      )}

      {section === 'workforce' && (
        <ContinuousWorkforceControl
          authToken={authToken}
          onNotify={onNotify}
          onCatalogChanged={() => {
            onCatalogChanged();
            loadLiveStats();
          }}
        />
      )}

      {(section === 'discovery' || section === 'approvals') && (
        <div className="space-y-4">
          <LiveDiscoveryControl authToken={authToken} onNotify={onNotify} />
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#424B45] dark:text-[#C5D0C9]">
              Need direct product/seller moderation? Open the full Products &amp; Sellers tabs inside the Admin Console.
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="px-3.5 py-1.5 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-semibold cursor-pointer"
            >
              Open Product &amp; Seller Moderation
            </button>
          </div>
        </div>
      )}

      {section === 'sellers' && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            Seller Acquisition &amp; Merchant Onboarding
          </h2>
          <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
            Manage verified merchant applications, outreach proposals, sponsorship pipelines, and subscription approvals using the connected live engines below.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('growth-command')}
              className="px-4 py-2 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-semibold cursor-pointer"
            >
              Open Growth &amp; Seller Acquisition Command
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="px-4 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold cursor-pointer"
            >
              Review Seller Applications in Admin Console
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('sponsor')}
              className="px-4 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold cursor-pointer"
            >
              Sponsorship Portal
            </button>
          </div>
        </div>
      )}

      {(section === 'matching' || section === 'opportunities') && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            {section === 'matching' ? 'Customer Matching & Deal Engines' : 'Business Opportunity Engine'}
          </h2>
          <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
            Every engine below reads and writes real database records. Launch any workspace directly in one click.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {([
              ['deal-connector', 'AI Deal Connector', 'Match verified buyers & sellers with commission tracking.'],
              ['first-money', 'First Money & Customer Hunter', 'Real commercial needs, suppliers, and outreach drafts.'],
              ['global-brokers', 'Global AI Brokers', 'Three-broker digital trade & sourcing workspace.'],
              ['money-bridge', 'Money Bridge 2070', 'Convert unfulfilled buyer requests into real opportunities.'],
              ['request-anything', 'Request Anything Engine', 'Customer demand intake and competitive quote routing.'],
              ['ai-command', 'AI Command Center', 'Orchestrated commerce agents with human approvals.'],
            ] as Array<[ActiveTab, string, string]>).map(([tab, title, desc]) => (
              <button
                key={tab}
                type="button"
                onClick={() => onNavigateTab(tab)}
                className="text-left p-4 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38] bg-[#FAF8F3] dark:bg-[#1B2621] space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">{title}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#9E7823] shrink-0" />
                </div>
                <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">{desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {section === 'marketing_seo' && (
        <SeoPerformanceDashboard authToken={authToken} onNotify={onNotify} />
      )}

      {section === 'revenue' && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            Revenue &amp; Commission Ledger (Cash Truth)
          </h2>
          <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
            Projected opportunities are strictly separated from confirmed transactions and actually received cash revenue.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('money-radar')}
              className="px-4 py-2 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-semibold cursor-pointer"
            >
              Open Money Radar (Live BI)
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('earn-with-findit')}
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Referral Revenue (80/20 Program)
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="px-4 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold cursor-pointer"
            >
              Full Payouts, Escrow &amp; Ledger
            </button>
          </div>
        </div>
      )}

      {(section === 'activity_log' || section === 'failed_tasks') && (
        <AutonomousOperationsPortal
          authToken={authToken}
          onNotify={onNotify}
          onCatalogChanged={() => {
            onCatalogChanged();
            loadLiveStats();
          }}
        />
      )}

      {section === 'ai_providers' && (
        <AiControlCenter
          user={user}
          authToken={authToken}
          gatewayStatus={gatewayStatus}
          currency={currency}
          rates={rates}
          onNotify={onNotify}
        />
      )}

      {section === 'health' && (
        <DomainControlCenter authToken={authToken} onNotify={onNotify} />
      )}
    </div>
  );
}
