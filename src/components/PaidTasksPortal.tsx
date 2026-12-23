import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Globe2,
  MapPin,
  MousePointerClick,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type { LanguageCode, MarketplaceUser } from '../types/marketplace';
import { PAID_TASKS_IMAGES, PaidTasksIcon } from './PaidTasksIcons';
import { safeFetchJson } from '../lib/safeFetch';
import { buildPaidTasksCloudFallback } from '../lib/portalFallbacks';

export type PaidTasksTab = 'platforms' | 'tasks' | 'upload' | 'admin';

interface PaidTaskPlatform {
  slug: string;
  name: string;
  url: string;
  region: 'ethiopia' | 'global';
  category: 'micro-tasks' | 'freelance' | 'remote-jobs' | 'local-gigs';
  task_types: string;
  payout_methods: string;
  typical_pay_note: string;
  ethiopia_friendly: string;
  commission_note: string;
  clicks: number;
}

interface PublicPaidTask {
  task_uid: string;
  title: string;
  category: string;
  location: string;
  description: string;
  poster_name: string;
  worker_budget_etb: number;
  commission_pct: number;
  commission_etb: number;
  total_etb: number;
  external_url: string;
  clicks: number;
  applications_count: number;
  created_at: string;
}

interface AdminPaidTask extends PublicPaidTask {
  poster_contact: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  commission_status: 'pending' | 'verified';
  payment_reference: string;
  approved_at: string | null;
  verified_at: string | null;
}

interface PaidTaskApplication {
  app_uid: string;
  task_uid: string;
  task_title?: string;
  applicant_name: string;
  applicant_contact: string;
  pitch: string;
  created_at: string;
}

interface PaidTasksStats {
  totalPlatforms: number;
  ethiopiaPlatforms: number;
  globalPlatforms: number;
  openUploadedTasks: number;
  totalTrafficClicks: number;
  estimatedCommissionEtb: number;
  verifiedCommissionEtb: number;
}

interface PaidTasksSettings {
  defaultCommissionPct: number;
  featuredPostFeeEtb: number;
  paymentPhone: string;
}

interface OverviewPayload {
  platforms: PaidTaskPlatform[];
  tasks: PublicPaidTask[];
  stats: PaidTasksStats;
  settings: PaidTasksSettings;
}

interface AdminPayload extends OverviewPayload {
  allTasks: AdminPaidTask[];
  applications: PaidTaskApplication[];
}

interface PaidTasksPortalProps {
  language: LanguageCode;
  user: MarketplaceUser | null;
  authToken: string | null;
  initialTab?: PaidTasksTab;
  onNotify: (msg: string) => void;
  onBack?: () => void;
}

const PLATFORM_CAT_LABELS: Record<string, string> = {
  all: 'All Types',
  'micro-tasks': 'Micro-Tasks',
  freelance: 'Freelance',
  'remote-jobs': 'Remote Jobs',
  'local-gigs': 'Local Gigs',
};

const TASK_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'micro-tasks', label: 'Micro-Tasks' },
  { value: 'design', label: 'Design & Video' },
  { value: 'translation', label: 'Translation & Writing' },
  { value: 'marketing', label: 'Marketing & Social' },
  { value: 'data-entry', label: 'Data Entry & Research' },
  { value: 'tech', label: 'Tech & Software' },
  { value: 'delivery', label: 'Delivery & Errands' },
  { value: 'other', label: 'Other Paid Task' },
];

export const PaidTasksPortal: React.FC<PaidTasksPortalProps> = ({
  language,
  user,
  authToken,
  initialTab = 'platforms',
  onNotify,
  onBack,
}) => {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin' && Boolean(authToken);

  const [activeTab, setActiveTab] = useState<PaidTasksTab>(initialTab);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [adminData, setAdminData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminLoading, setAdminLoading] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [cloudPreview, setCloudPreview] = useState(false);

  // Filters
  const [regionFilter, setRegionFilter] = useState<'all' | 'ethiopia' | 'global'>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Upload Task form
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('micro-tasks');
  const [uploadLocation, setUploadLocation] = useState('Remote / Ethiopia');
  const [uploadBudget, setUploadBudget] = useState('1000');
  const [uploadExternalUrl, setUploadExternalUrl] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadPosterName, setUploadPosterName] = useState('');
  const [uploadPosterContact, setUploadPosterContact] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadReceipt, setUploadReceipt] = useState<{
    taskUid: string;
    workerBudgetEtb: number;
    commissionPct: number;
    commissionEtb: number;
    totalEtb: number;
  } | null>(null);

  // Apply modal
  const [applyTarget, setApplyTarget] = useState<PublicPaidTask | null>(null);
  const [applicantName, setApplicantName] = useState('');
  const [applicantContact, setApplicantContact] = useState('');
  const [applicantPitch, setApplicantPitch] = useState('');
  const [applyBusy, setApplyBusy] = useState(false);

  // Admin controls
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});
  const [settingsPct, setSettingsPct] = useState('5');
  const [settingsFeaturedFee, setSettingsFeaturedFee] = useState('100');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await safeFetchJson<OverviewPayload>('/api/paid-tasks/overview');
      if (res.ok && res.data) {
        setCloudPreview(false);
        setOverview(res.data);
        setSettingsPct(String(res.data.settings.defaultCommissionPct));
        setSettingsFeaturedFee(String(res.data.settings.featuredPostFeeEtb));
        return;
      }
      const fallback = buildPaidTasksCloudFallback();
      setCloudPreview(true);
      setOverview(fallback);
      setSettingsPct(String(fallback.settings.defaultCommissionPct));
      setSettingsFeaturedFee(String(fallback.settings.featuredPostFeeEtb));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAdminDashboard = useCallback(async () => {
    if (!isAdmin || !authToken) return;
    setAdminLoading(true);
    try {
      const res = await safeFetchJson<AdminPayload>('/api/paid-tasks/admin/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok || !res.data) {
        if (!res.isMissingEndpoint) {
          onNotify(res.error || 'Unable to load admin commission ledger.');
        }
        return;
      }
      setAdminData(res.data);
      setSettingsPct(String(res.data.settings.defaultCommissionPct));
      setSettingsFeaturedFee(String(res.data.settings.featuredPostFeeEtb));
    } finally {
      setAdminLoading(false);
    }
  }, [isAdmin, authToken, onNotify]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'admin' && isAdmin) {
      void loadAdminDashboard();
    }
  }, [activeTab, isAdmin, loadAdminDashboard]);

  const filteredPlatforms = useMemo(() => {
    const list = overview?.platforms || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((p) => {
      if (regionFilter !== 'all' && p.region !== regionFilter) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.task_types.toLowerCase().includes(q) ||
        p.payout_methods.toLowerCase().includes(q)
      );
    });
  }, [overview, regionFilter, catFilter, searchQuery]);

  const filteredTasks = useMemo(() => {
    const list = overview?.tasks || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q),
    );
  }, [overview, searchQuery]);

  const commissionPct = overview?.settings.defaultCommissionPct ?? 5;
  const parsedBudget = Number(uploadBudget);
  const previewBudget = Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 0;
  const previewCommission = Number(((previewBudget * commissionPct) / 100).toFixed(2));
  const previewTotal = Number((previewBudget + previewCommission).toFixed(2));

  const trackPlatformClick = (slug: string) => {
    if (cloudPreview) return;
    void safeFetchJson<{ clicks?: number }>(`/api/paid-tasks/platforms/${encodeURIComponent(slug)}/click`, {
      method: 'POST',
    }).then((res) => {
      const clicks = res.data?.clicks;
      if (!res.ok || typeof clicks !== 'number') return;
      setOverview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          platforms: prev.platforms.map((p) => (p.slug === slug ? { ...p, clicks } : p)),
          stats: {
            ...prev.stats,
            totalTrafficClicks: prev.stats.totalTrafficClicks + 1,
          },
        };
      });
    });
  };

  const trackTaskClick = (uid: string) => {
    if (cloudPreview) return;
    void safeFetchJson<{ clicks?: number }>(`/api/paid-tasks/tasks/${encodeURIComponent(uid)}/click`, {
      method: 'POST',
    }).then((res) => {
      const clicks = res.data?.clicks;
      if (!res.ok || typeof clicks !== 'number') return;
      setOverview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.task_uid === uid ? { ...t, clicks } : t)),
          stats: {
            ...prev.stats,
            totalTrafficClicks: prev.stats.totalTrafficClicks + 1,
          },
        };
      });
    });
  };

  const handleShareHub = async (customTitle?: string) => {
    const shareUrl = `${window.location.origin}/paid-tasks`;
    const text = customTitle
      ? `${customTitle} — Browse & apply on FINDIT Paid Tasks Hub: ${shareUrl}`
      : `Find real paid tasks & remote gigs in Ethiopia and globally on FINDIT: ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Link copied! Share on Telegram, WhatsApp, or Facebook to drive traffic.');
    } catch {
      onNotify(`Share this link: ${shareUrl}`);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadBusy(true);
    setUploadReceipt(null);
    try {
      const res = await safeFetchJson<{
        taskUid: string;
        workerBudgetEtb: number;
        commissionPct: number;
        commissionEtb: number;
        totalEtb: number;
      }>('/api/paid-tasks/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: uploadTitle,
          category: uploadCategory,
          location: uploadLocation,
          workerBudgetEtb: Number(uploadBudget),
          externalUrl: uploadExternalUrl,
          description: uploadDescription,
          posterName: uploadPosterName,
          posterContact: uploadPosterContact,
        }),
      });
      if (!res.ok || !res.data) {
        throw new Error(
          res.isMissingEndpoint
            ? 'Direct task submissions on static cloud are coming soon. Please contact 0900094852.'
            : res.error || 'Could not submit task.',
        );
      }
      setUploadReceipt({
        taskUid: res.data.taskUid,
        workerBudgetEtb: res.data.workerBudgetEtb,
        commissionPct: res.data.commissionPct,
        commissionEtb: res.data.commissionEtb,
        totalEtb: res.data.totalEtb,
      });
      setUploadTitle('');
      setUploadDescription('');
      setUploadExternalUrl('');
      onNotify('Task submitted for review! It will go live once approved by the owner.');
      if (isAdmin) void loadAdminDashboard();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setApplyBusy(true);
    try {
      const res = await safeFetchJson(`/api/paid-tasks/tasks/${encodeURIComponent(applyTarget.task_uid)}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantName,
          applicantContact,
          pitch: applicantPitch,
        }),
      });
      if (!res.ok) throw new Error(res.error || 'Could not submit application.');
      onNotify('Application sent! The owner will share your contact with the task poster.');
      setApplyTarget(null);
      setApplicantName('');
      setApplicantContact('');
      setApplicantPitch('');
      void loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Application failed.');
    } finally {
      setApplyBusy(false);
    }
  };

  const handleAdminApprove = async (uid: string, action: 'approve' | 'reject') => {
    if (!authToken) return;
    try {
      const res = await safeFetchJson(`/api/paid-tasks/admin/tasks/${encodeURIComponent(uid)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error(res.error || 'Action failed.');
      onNotify(action === 'approve' ? 'Task approved and live for customers.' : 'Task rejected.');
      await Promise.all([loadOverview(), loadAdminDashboard()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval update failed.');
    }
  };

  const handleVerifyCommission = async (uid: string) => {
    if (!authToken) return;
    const paymentReference = (refDrafts[uid] || '').trim();
    if (paymentReference.length < 4) {
      onNotify('Enter a real Telebirr or CBE reference (at least 4 characters) first.');
      return;
    }
    try {
      const res = await safeFetchJson(`/api/paid-tasks/admin/tasks/${encodeURIComponent(uid)}/verify-commission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ paymentReference }),
      });
      if (!res.ok) throw new Error(res.error || 'Could not verify commission.');
      onNotify(`Commission verified with reference ${paymentReference}.`);
      setRefDrafts((prev) => ({ ...prev, [uid]: '' }));
      await Promise.all([loadOverview(), loadAdminDashboard()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSavingSettings(true);
    try {
      const res = await safeFetchJson('/api/paid-tasks/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          defaultCommissionPct: Number(settingsPct),
          featuredPostFeeEtb: Number(settingsFeaturedFee),
        }),
      });
      if (!res.ok) throw new Error(res.error || 'Could not update settings.');
      onNotify('Commission settings saved.');
      await Promise.all([loadOverview(), loadAdminDashboard()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const stats = overview?.stats;

  return (
    <div className="min-h-screen bg-[#070d0a] text-neutral-100">
      {/* Header Banner */}
      <header className="relative overflow-hidden border-b border-emerald-500/25 bg-[#060b09]">
        {!bannerError && (
          <img
            src={PAID_TASKS_IMAGES.banner}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060b09]/80 via-[#07110d]/90 to-[#070d0a]" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <PaidTasksIcon size={56} className="shadow-lg shadow-emerald-950/70" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                  {isAm ? 'FINDIT የክፍያ ስራዎች ማዕከል' : 'FINDIT Paid Tasks & Jobs Hub'}
                </p>
                <h1 className="mt-0.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
                  {isAm ? 'እውነተኛ የመስመር ላይና የሀገር ውስጥ ስራዎች' : 'Real Paid Tasks, Gigs & Local Micro-Jobs'}
                </h1>
                <p className="mt-1 max-w-2xl text-xs sm:text-sm text-neutral-300">
                  Browse legitimate Ethiopian and global platforms, or upload your own paid task with a small{' '}
                  <strong className="text-amber-300">{commissionPct}% finder commission</strong> to bring traffic and real opportunities.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShareHub()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 cursor-pointer"
              >
                <Share2 size={14} /> Share Hub
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-bold text-neutral-950 transition hover:from-amber-300 hover:to-amber-400 cursor-pointer"
              >
                <PlusCircle size={14} /> Post a Task
              </button>
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-700 bg-neutral-900/80 px-3 py-2 text-xs font-medium text-neutral-200 hover:border-neutral-500 cursor-pointer"
                >
                  Back to Market
                </button>
              )}
            </div>
          </div>

          {/* Live Counters Strip (Unboxed inline stats) */}
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-emerald-500/20 pt-5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-neutral-400">Real Platforms</p>
              <p className="mt-0.5 text-2xl font-black text-white tabular-nums">
                {stats ? stats.totalPlatforms : '—'}
              </p>
              <p className="text-[11px] text-emerald-300 tabular-nums">
                {stats ? `${stats.ethiopiaPlatforms} Ethiopia · ${stats.globalPlatforms} Global` : 'Loading...'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-neutral-400">Open Posted Tasks</p>
              <p className="mt-0.5 text-2xl font-black text-white tabular-nums">
                {stats ? stats.openUploadedTasks : '—'}
              </p>
              <p className="text-[11px] text-neutral-400">Reviewed before publishing</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-neutral-400">Traffic Clicks</p>
              <p className="mt-0.5 text-2xl font-black text-amber-300 tabular-nums">
                {stats ? stats.totalTrafficClicks.toLocaleString() : '—'}
              </p>
              <p className="text-[11px] text-neutral-400">Live platform &amp; task visits</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-neutral-400">Small Commission</p>
              <p className="mt-0.5 text-2xl font-black text-emerald-300 tabular-nums">
                {commissionPct}%
              </p>
              <p className="text-[11px] text-neutral-400 tabular-nums">
                {stats ? `${stats.verifiedCommissionEtb.toLocaleString()} ETB verified` : 'On posted tasks'}
              </p>
            </div>
          </div>

          {/* Safety Disclaimer */}
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-300" />
            <p className="leading-relaxed">
              <strong className="text-amber-300">Safety First:</strong> Never pay an upfront registration fee, Telebirr deposit, or VIP unlock charge to receive paid work. External websites listed below are independent platforms — earnings depend on your skills, eligibility, and task availability.
            </p>
          </div>

          {/* Tabs */}
          <nav className="mt-5 flex flex-wrap gap-1.5 border-b border-neutral-800">
            {(
              [
                { id: 'platforms', label: 'Paid Websites & Gigs', icon: Globe2 },
                { id: 'tasks', label: `Local & Posted Tasks (${overview?.tasks.length ?? 0})`, icon: Briefcase },
                { id: 'upload', label: 'Post a Task', icon: PlusCircle },
                ...(isAdmin ? [{ id: 'admin', label: 'Owner Commissions', icon: Sliders }] : []),
              ] as Array<{ id: PaidTasksTab; label: string; icon: React.ComponentType<{ size?: number }> }>
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    active
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-transparent text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  <Icon size={15} />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 pb-24 md:pb-8">
        {cloudPreview && (
          <div className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between gap-2">
            <span>Cloud Directory Mode: All 12 verified Ethiopian &amp; global earning platforms are live. Posted task submissions sync soon.</span>
          </div>
        )}
        {/* TAB 1: REAL PAID WEBSITES & GIGS */}
        {activeTab === 'platforms' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'ethiopia', 'global'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegionFilter(r)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      regionFilter === r
                        ? 'bg-emerald-500 text-neutral-950'
                        : 'border border-neutral-800 bg-neutral-900/70 text-neutral-300 hover:border-emerald-500/40'
                    }`}
                  >
                    {r === 'all' ? 'All Regions' : r === 'ethiopia' ? 'Ethiopia' : 'Global'}
                  </button>
                ))}
                <select
                  aria-label="Filter by task type"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-200 focus:border-emerald-400 focus:outline-none"
                >
                  {Object.entries(PLATFORM_CAT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative w-full md:w-72">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sites, Telebirr, design..."
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-neutral-100 placeholder:text-neutral-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-neutral-400">Loading real paid task platforms...</div>
            ) : filteredPlatforms.length === 0 ? (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-10 text-center text-sm text-neutral-400">
                No platforms match your filters. Try clearing the search box.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredPlatforms.map((p) => (
                  <article
                    key={p.slug}
                    className="flex flex-col justify-between rounded-xl border border-neutral-800/90 bg-[#0b1410] p-5 transition hover:border-emerald-500/45"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold uppercase tracking-wider">
                            <span className={p.region === 'ethiopia' ? 'text-emerald-300' : 'text-sky-300'}>
                              {p.region === 'ethiopia' ? 'Ethiopia' : 'Global'}
                            </span>
                            <span className="text-neutral-600">·</span>
                            <span className="text-amber-300">{PLATFORM_CAT_LABELS[p.category] || p.category}</span>
                          </div>
                          <h2 className="mt-1 text-lg font-bold text-white">{p.name}</h2>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400 tabular-nums">
                          <MousePointerClick size={12} className="text-amber-400" />
                          {p.clicks}
                        </span>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-neutral-300">{p.task_types}</p>

                      <dl className="mt-3.5 space-y-1.5 border-t border-neutral-800/80 pt-3 text-[11px]">
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 text-neutral-500">Payout:</dt>
                          <dd className="text-neutral-200">{p.payout_methods}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 text-neutral-500">Pay Note:</dt>
                          <dd className="text-neutral-300">{p.typical_pay_note}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="shrink-0 text-neutral-500">Access:</dt>
                          <dd className="text-emerald-300/90">{p.ethiopia_friendly}</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-neutral-800/80 pt-3">
                      <p className="text-[10px] leading-snug text-neutral-500">{p.commission_note}</p>
                      <div className="flex items-center gap-2">
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackPlatformClick(p.slug)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-neutral-950 transition hover:bg-emerald-400"
                        >
                          Visit {p.name}
                          <ArrowUpRight size={14} />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleShareHub(`${p.name} — ${p.task_types}`)}
                          title="Copy shareable link"
                          className="inline-flex items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 p-2 text-neutral-300 hover:border-amber-400/50 hover:text-amber-300 cursor-pointer"
                        >
                          <Share2 size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LOCAL & POSTED TASKS */}
        {activeTab === 'tasks' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Approved Paid Tasks Posted via FINDIT</h2>
                <p className="text-xs text-neutral-400">
                  Every listed task is reviewed before going live. Click Apply to send your contact directly to the owner for matching.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search local tasks..."
                    className="rounded-lg border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-neutral-100 placeholder:text-neutral-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-300 cursor-pointer"
                >
                  <PlusCircle size={14} /> Post Task
                </button>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-700 bg-[#0b1410] p-10 text-center">
                <Briefcase size={30} className="mx-auto text-emerald-400/70" />
                <h3 className="mt-3 text-base font-bold text-white">No local posted tasks yet</h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-neutral-400">
                  Meanwhile, explore all 12 real Ethiopian &amp; global earning sites in the first tab — or post the first paid task here with a small {commissionPct}% finder fee.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('platforms')}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    Browse 12 Real Websites
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('upload')}
                    className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                  >
                    Post a Paid Task
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredTasks.map((t) => (
                  <article
                    key={t.task_uid}
                    className="flex flex-col justify-between rounded-xl border border-neutral-800 bg-[#0b1410] p-5 hover:border-emerald-500/45"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
                        <span className="text-emerald-300">
                          {t.category} <span className="text-neutral-600">·</span>{' '}
                          <span className="inline-flex items-center gap-0.5 text-neutral-300">
                            <MapPin size={11} /> {t.location}
                          </span>
                        </span>
                        <span className="text-amber-300 tabular-nums">
                          {t.clicks} views · {t.applications_count} applied
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-white">{t.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-neutral-300 whitespace-pre-line">
                        {t.description}
                      </p>
                      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-neutral-800/80 pt-3 text-xs">
                        <div>
                          <span className="text-neutral-500">Worker Pay: </span>
                          <strong className="text-emerald-300 tabular-nums">
                            {Number(t.worker_budget_etb).toLocaleString()} ETB
                          </strong>
                        </div>
                        <div>
                          <span className="text-neutral-500">Posted by: </span>
                          <span className="text-neutral-200">{t.poster_name}</span>
                        </div>
                        <div className="text-[11px] text-neutral-400 tabular-nums">
                          Finder fee: {t.commission_pct}% ({Number(t.commission_etb).toLocaleString()} ETB)
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-800/80 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          trackTaskClick(t.task_uid);
                          setApplyTarget(t);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-neutral-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        <Send size={13} /> Apply Now
                      </button>
                      {t.external_url && (
                        <a
                          href={t.external_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackTaskClick(t.task_uid)}
                          className="inline-flex items-center gap-1 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs font-medium text-neutral-200 hover:border-emerald-400/50"
                        >
                          Link <ExternalLink size={12} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleShareHub(`${t.title} — Pays ${t.worker_budget_etb} ETB`)}
                        className="inline-flex items-center justify-center rounded-lg border border-neutral-700 bg-neutral-900 p-2 text-neutral-300 hover:border-amber-400/50 hover:text-amber-300 cursor-pointer"
                        title="Share task to bring traffic"
                      >
                        <Share2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: POST A TASK (UPLOAD WITH SMALL COMMISSION) */}
        {activeTab === 'upload' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <form
              onSubmit={(e) => void handleUploadSubmit(e)}
              className="space-y-4 rounded-xl border border-neutral-800 bg-[#0b1410] p-5 sm:p-6 lg:col-span-2"
            >
              <div>
                <h2 className="text-lg font-bold text-white">Upload a Paid Task or Website Opportunity</h2>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Your task is reviewed by the FINDIT owner before going live. A small transparent{' '}
                  <strong className="text-amber-300">{commissionPct}% finder commission</strong> applies only to posted tasks.
                </p>
              </div>

              {uploadReceipt && (
                <div className="rounded-lg border border-emerald-500/45 bg-emerald-500/10 p-4 text-xs text-emerald-100">
                  <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <CheckCircle2 size={15} /> Task Submitted for Owner Review
                  </p>
                  <p className="mt-1 tabular-nums">
                    ID: <span className="font-mono text-white">{uploadReceipt.taskUid}</span> · Worker Pay:{' '}
                    <strong>{uploadReceipt.workerBudgetEtb.toLocaleString()} ETB</strong> · Small Commission ({uploadReceipt.commissionPct}%):{' '}
                    <strong>{uploadReceipt.commissionEtb.toLocaleString()} ETB</strong> · Total:{' '}
                    <strong>{uploadReceipt.totalEtb.toLocaleString()} ETB</strong>
                  </p>
                  <p className="mt-1 text-neutral-300">
                    For faster approval, contact Telebirr / phone{' '}
                    <strong className="text-amber-300">{overview?.settings.paymentPhone || '0900094852'}</strong> once your task is approved.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-300">Task Title *</label>
                  <input
                    required
                    minLength={4}
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Translate 2-page product PDF to Amharic"
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300">Category</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  >
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300">Location</label>
                  <input
                    value={uploadLocation}
                    onChange={(e) => setUploadLocation(e.target.value)}
                    placeholder="Remote / Addis Ababa / Arba Minch"
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300">Worker Pay Budget (ETB, min 50) *</label>
                  <input
                    required
                    type="number"
                    min={50}
                    step="10"
                    value={uploadBudget}
                    onChange={(e) => setUploadBudget(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white tabular-nums focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300">Optional Task / Website Link</label>
                  <input
                    type="url"
                    value={uploadExternalUrl}
                    onChange={(e) => setUploadExternalUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-300">Task Instructions &amp; Payout Terms *</label>
                  <textarea
                    required
                    minLength={10}
                    rows={4}
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                    placeholder="Describe the deliverables, deadline, and how you will pay the worker (Telebirr, CBE, bank transfer)..."
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300">Your Name / Business *</label>
                  <input
                    required
                    minLength={2}
                    value={uploadPosterName}
                    onChange={(e) => setUploadPosterName(e.target.value)}
                    placeholder="Full name or shop name"
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300">Private Phone / Telegram / Email *</label>
                  <input
                    required
                    minLength={5}
                    value={uploadPosterContact}
                    onChange={(e) => setUploadPosterContact(e.target.value)}
                    placeholder="Hidden from public; owner only"
                    className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={uploadBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-400 px-5 py-3 text-sm font-bold text-neutral-950 transition hover:from-emerald-400 hover:to-emerald-300 disabled:opacity-60 cursor-pointer"
              >
                <PlusCircle size={16} />
                {uploadBusy ? 'Submitting Task...' : 'Submit Task for Review'}
              </button>
            </form>

            {/* Live Commission Calculator */}
            <aside className="space-y-4 rounded-xl border border-amber-400/35 bg-[#0e120d] p-5 h-fit">
              <div className="flex items-center gap-2 text-amber-300">
                <Wallet size={18} />
                <h3 className="text-sm font-bold uppercase tracking-wider">Transparent Commission</h3>
              </div>
              <p className="text-xs leading-relaxed text-neutral-300">
                FINDIT charges a small finder fee so we can verify listings and drive Ethiopian traffic straight to your task.
              </p>

              <dl className="space-y-2.5 border-y border-neutral-800 py-4 text-xs tabular-nums">
                <div className="flex items-center justify-between">
                  <dt className="text-neutral-400">Worker receives</dt>
                  <dd className="font-semibold text-white">{previewBudget.toLocaleString()} ETB</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-neutral-400">FINDIT commission ({commissionPct}%)</dt>
                  <dd className="font-semibold text-amber-300">{previewCommission.toLocaleString()} ETB</dd>
                </div>
                <div className="flex items-center justify-between border-t border-neutral-800 pt-2.5 text-sm">
                  <dt className="font-bold text-white">Estimated total</dt>
                  <dd className="font-black text-emerald-300">{previewTotal.toLocaleString()} ETB</dd>
                </div>
              </dl>

              <ul className="space-y-2 text-[11px] text-neutral-300">
                <li className="flex items-start gap-1.5">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-400" />
                  <span>Private contact details are never shown publicly.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-400" />
                  <span>Optional featured boost: {overview?.settings.featuredPostFeeEtb ?? 100} ETB.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-400" />
                  <span>Commission is marked paid only after real Telebirr/CBE reference verification.</span>
                </li>
              </ul>
            </aside>
          </div>
        )}

        {/* TAB 4: OWNER COMMISSIONS (ADMIN ONLY) */}
        {activeTab === 'admin' && isAdmin && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">Owner Commissions, Approvals &amp; Traffic Ledger</h2>
                <p className="text-xs text-neutral-400">
                  Estimated commissions stay separate from verified revenue until you enter a real Telebirr/CBE reference.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadAdminDashboard()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs font-semibold text-neutral-200 hover:border-emerald-400 cursor-pointer"
              >
                <RefreshCw size={13} className={adminLoading ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>

            {/* Settings Card */}
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-800 bg-[#0b1410] p-4 sm:grid-cols-4 sm:items-end"
            >
              <div>
                <label className="block text-[11px] font-medium text-neutral-400">Default Commission % (1–15)</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  step="0.5"
                  value={settingsPct}
                  onChange={(e) => setSettingsPct(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-400">Featured Post Fee (ETB)</label>
                <input
                  type="number"
                  min={0}
                  step="10"
                  value={settingsFeaturedFee}
                  onChange={(e) => setSettingsFeaturedFee(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white tabular-nums"
                />
              </div>
              <div className="text-[11px] text-neutral-400 tabular-nums">
                Est: <strong className="text-amber-300">{adminData?.stats.estimatedCommissionEtb.toLocaleString() ?? 0} ETB</strong>
                <br />
                Verified: <strong className="text-emerald-300">{adminData?.stats.verifiedCommissionEtb.toLocaleString() ?? 0} ETB</strong>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-neutral-950 hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Rates'}
              </button>
            </form>

            {/* Uploaded Tasks Queue */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                Uploaded Tasks ({adminData?.allTasks.length ?? 0})
              </h3>
              {(adminData?.allTasks || []).length === 0 ? (
                <p className="rounded-lg border border-neutral-800 bg-[#0b1410] p-6 text-xs text-neutral-400">
                  No uploaded tasks yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {(adminData?.allTasks || []).map((t) => (
                    <div
                      key={t.task_uid}
                      className="rounded-xl border border-neutral-800 bg-[#0b1410] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold uppercase">
                            <span
                              className={
                                t.approval_status === 'approved'
                                  ? 'text-emerald-300'
                                  : t.approval_status === 'rejected'
                                    ? 'text-red-400'
                                    : 'text-amber-300'
                              }
                            >
                              {t.approval_status}
                            </span>
                            <span className="text-neutral-600">·</span>
                            <span className="text-neutral-400 font-mono">{t.task_uid}</span>
                            <span className="text-neutral-600">·</span>
                            <span className="text-neutral-300 tabular-nums">
                              {t.clicks} clicks · {t.applications_count} apps
                            </span>
                          </div>
                          <h4 className="mt-0.5 text-base font-bold text-white">{t.title}</h4>
                          <p className="text-xs text-neutral-400">
                            Poster: <strong className="text-neutral-200">{t.poster_name}</strong> ({t.poster_contact})
                          </p>
                        </div>
                        <div className="text-right text-xs tabular-nums">
                          <p className="text-neutral-300">Pay: {Number(t.worker_budget_etb).toLocaleString()} ETB</p>
                          <p className="font-bold text-amber-300">
                            Fee ({t.commission_pct}%): {Number(t.commission_etb).toLocaleString()} ETB
                          </p>
                          <p className="text-[11px] text-emerald-300">
                            {t.commission_status === 'verified' ? `Paid Ref: ${t.payment_reference}` : 'Commission unpaid'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-neutral-800 pt-2.5">
                        {t.approval_status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => void handleAdminApprove(t.task_uid, 'approve')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-neutral-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            <ClipboardCheck size={13} /> Approve
                          </button>
                        )}
                        {t.approval_status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => void handleAdminApprove(t.task_uid, 'reject')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
                          >
                            <XCircle size={13} /> Reject
                          </button>
                        )}
                        {t.commission_status !== 'verified' && (
                          <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
                            <input
                              type="text"
                              value={refDrafts[t.task_uid] || ''}
                              onChange={(e) => setRefDrafts((prev) => ({ ...prev, [t.task_uid]: e.target.value }))}
                              placeholder="Telebirr/CBE ref..."
                              className="w-44 rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => void handleVerifyCommission(t.task_uid)}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-neutral-950 hover:bg-amber-300 cursor-pointer"
                            >
                              <CheckCircle2 size={13} /> Verify Paid
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Worker Applications */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300">
                Worker Applications ({adminData?.applications.length ?? 0})
              </h3>
              {(adminData?.applications || []).length === 0 ? (
                <p className="rounded-lg border border-neutral-800 bg-[#0b1410] p-6 text-xs text-neutral-400">
                  No applications received yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-neutral-800 bg-[#0b1410]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-800 text-[11px] uppercase text-neutral-400">
                      <tr>
                        <th className="px-4 py-2.5">Applicant</th>
                        <th className="px-4 py-2.5">Contact</th>
                        <th className="px-4 py-2.5">Task</th>
                        <th className="px-4 py-2.5">Pitch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/70">
                      {(adminData?.applications || []).map((a) => (
                        <tr key={a.app_uid}>
                          <td className="px-4 py-2.5 font-semibold text-white">{a.applicant_name}</td>
                          <td className="px-4 py-2.5 text-emerald-300">{a.applicant_contact}</td>
                          <td className="px-4 py-2.5 text-neutral-300">{a.task_title || a.task_uid}</td>
                          <td className="px-4 py-2.5 text-neutral-400">{a.pitch || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Apply Modal */}
      {applyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Apply for task"
        >
          <div className="w-full max-w-md rounded-xl border border-emerald-500/40 bg-[#0b1410] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">Apply for Paid Task</p>
                <h3 className="mt-0.5 text-base font-bold text-white">{applyTarget.title}</h3>
                <p className="text-xs text-amber-300 tabular-nums">
                  Pay: {Number(applyTarget.worker_budget_etb).toLocaleString()} ETB
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => void handleApplySubmit(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-neutral-300">Your Name *</label>
                <input
                  required
                  minLength={2}
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300">Phone / Telegram / Email *</label>
                <input
                  required
                  minLength={5}
                  value={applicantContact}
                  onChange={(e) => setApplicantContact(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300">Why you can do it (optional)</label>
                <textarea
                  rows={3}
                  value={applicantPitch}
                  onChange={(e) => setApplicantPitch(e.target.value)}
                  placeholder="Share brief experience or sample links..."
                  className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={applyBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-neutral-950 hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
              >
                <Send size={14} /> {applyBusy ? 'Sending...' : 'Send Application'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
