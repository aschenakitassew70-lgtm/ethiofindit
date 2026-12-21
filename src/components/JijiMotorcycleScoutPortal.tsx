import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CloudUpload,
  ExternalLink,
  Heart,
  ImageOff,
  Lock,
  MessageSquare,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  fetchJijiScoutCloudCounts,
  syncJijiScoutBundleToFirestore,
  type JijiScoutCloudCounts,
} from '../services/firestoreJijiScout';
import type { LanguageCode } from '../types/marketplace';

export interface JijiScoutPortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBack: () => void;
  onOpenPartsHub: () => void;
  onOpenMotorExchange: () => void;
  onNotify?: (msg: string) => void;
}

interface ScoutListing {
  listing_uid: string;
  external_listing_id: string;
  source_key: string;
  source_platform: string;
  original_url: string;
  title: string;
  manufacturer: string;
  brand: string;
  model: string;
  year: number | null;
  category_slug: string;
  engine_cc: number | null;
  horsepower: string;
  engine_type: string;
  fuel_type: string;
  powertrain: string;
  battery_capacity: string;
  motor_wattage: string;
  transmission: string;
  cylinders: number | null;
  max_speed: string;
  mileage_km: number | null;
  range_per_charge: string;
  charging_time: string;
  color: string;
  condition: string;
  registration_status: string;
  license_plate_info: string;
  warranty_info: string;
  accessories: string;
  original_description: string;
  asking_price_etb: number;
  negotiable_status: string;
  location_raw: string;
  city: string;
  seller_display_name: string;
  seller_type: string;
  public_contact_link: string;
  whatsapp_authorized: boolean;
  original_posted_at: string;
  last_updated_at: string;
  collected_at: string;
  last_verified_at: string;
  in_30d_window: boolean;
  permission_status: string;
  publication_status: string;
  verification_status: string;
  is_featured: boolean;
  is_external_attributed: boolean;
  repost_of_listing_uid: string;
  price_change_etb: number;
  availability_status: string;
  authorized_images: Array<{
    image_uid: string;
    image_url: string;
    attribution_text: string;
    original_listing_url: string;
    permission_status: string;
  }>;
  pending_images_count: number;
  price_history: Array<{
    asking_price_etb: number;
    previous_price_etb: number | null;
    delta_etb: number;
    recorded_at: string;
  }>;
  suggested_spare_parts: string[];
}

interface ScoutSummary {
  window: { initialStart: string; initialEnd: string; rollingDays: number; intervalMinutes: number };
  kpis: {
    totalDiscovered: number;
    last30Days: number;
    newToday: number;
    verifiedListings: number;
    awaitingApproval: number;
    publishedOnFindit: number;
    authorizedPhotosCount: number;
    duplicatesCount: number;
    removedCount: number;
    permissionRequestsCount: number;
    activeSellersCount: number;
    totalInventoryValueEtb: number;
    avgAskingPriceEtb: number;
    failedImports: number;
  };
  sync: {
    lastSuccessfulSyncAt: string | null;
    lastAttemptAt: string | null;
    lastAttemptStatus: string;
    lastAttemptSummary: string;
    nextScheduledScanAt: string;
    consecutiveJijiBlocks: number;
  };
  dailySeries: Array<{ day: string; count: number }>;
  sources: Array<{
    source_key: string;
    name: string;
    category_url: string;
    access_method: string;
    status: string;
    robots_status: string;
    last_http_status: number;
    last_error: string;
    backoff_until: string;
    discovered_count: number;
    imported_count: number;
    last_checked_at: string;
  }>;
  recentJobs: Array<{
    job_uid: string;
    job_type: string;
    status: string;
    discovered_count: number;
    imported_count: number;
    duplicate_count: number;
    rejected_count: number;
    summary: string;
    finished_at: string;
  }>;
  recentLogs: Array<{
    log_uid: string;
    source_key: string;
    run_type: string;
    status: string;
    http_status: number;
    summary: string;
    created_at: string;
  }>;
}

interface ScoutOpportunity {
  opp_uid: string;
  listing_uid: string;
  opportunity_type: string;
  title: string;
  city: string;
  asking_price_etb: number;
  comparable_median_etb: number | null;
  spread_etb: number | null;
  assumptions_note: string;
  brand: string;
  model: string;
  original_url: string;
  source_platform: string;
  detected_at: string;
}

const FAV_KEY = 'ethiofindit_jiji_scout_favs_v1';

const BRAND_OPTIONS = [
  'All', 'Bajaj', 'TVS', 'Honda', 'Yamaha', 'Suzuki', 'BMW', 'Kawasaki', 'Aprilia',
  'Lifan', 'Dayun', 'Apsonic', 'Piaggio', 'Yadea', 'KTM', 'Royal Enfield',
];

const CITY_OPTIONS = [
  'All', 'Addis Ababa', 'Arba Minch', 'Hawassa', 'Bishoftu', 'Adama',
  'Bahir Dar', 'Dire Dawa', 'Mekelle', 'Gondar', 'Jimma', 'Wolaita Sodo', 'Jinka', 'Dilla',
];

const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  [
    {
      external_listing_id: 'REPLACE_WITH_REAL_JIJI_AD_ID',
      source_key: 'jiji_seller_direct_import',
      source_platform: 'Jiji Ethiopia',
      original_url: 'https://jiji.com.et/REPLACE_WITH_REAL_LISTING_URL',
      title: 'Bajaj Boxer 150 UG — Seller Authorized Example',
      brand: 'Bajaj',
      model: 'Boxer 150 UG',
      year: 2024,
      engine_cc: 150,
      powertrain: 'petrol',
      condition: 'used',
      asking_price_etb: 410000,
      negotiable_status: 'Negotiable',
      city: 'Arba Minch',
      seller_display_name: 'Seller Name Here',
      seller_type: 'dealer',
      original_posted_at: '2026-12-15T10:00:00.000Z',
      registration_status: 'Cleared',
      permission_granted: false,
      images: [],
    },
  ],
  null,
  2,
);

function fmtEtb(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val)) return 'Not provided';
  return `${Math.round(val).toLocaleString('en-US')} ETB`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'Not provided';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not provided';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not recorded yet';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function JijiMotorcycleScoutPortal({
  language,
  isAdmin,
  authToken,
  onBack,
  onOpenPartsHub,
  onOpenMotorExchange,
  onNotify,
}: JijiScoutPortalProps) {
  const getAuthHeaders = useCallback((): HeadersInit => {
    const token = authToken || '';
    return token
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      : { 'Content-Type': 'application/json' };
  }, [authToken]);
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<'inventory' | 'opportunities' | 'dashboard' | 'submit' | 'queue'>('inventory');

  // Data state
  const [summary, setSummary] = useState<ScoutSummary | null>(null);
  const [listings, setListings] = useState<ScoutListing[]>([]);
  const [opportunities, setOpportunities] = useState<ScoutOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudStatus, setCloudStatus] = useState<JijiScoutCloudCounts | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [probing, setProbing] = useState(false);

  // Admin queue state
  const [queueData, setQueueData] = useState<{
    listings: Array<Record<string, unknown>>;
    duplicates: Array<Record<string, unknown>>;
    permissions: Array<Record<string, unknown>>;
    inquiries: Array<Record<string, unknown>>;
    sellers: Array<Record<string, unknown>>;
    priceHistory: Array<Record<string, unknown>>;
  } | null>(null);

  // Filters (all 10 required filters + 5 sort modes)
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('All');
  const [model, setModel] = useState('');
  const [city, setCity] = useState('All');
  const [condition, setCondition] = useState('All');
  const [powertrain, setPowertrain] = useState('All');
  const [registration, setRegistration] = useState('All');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minCc, setMinCc] = useState('');
  const [minYear, setMinYear] = useState('');
  const [only30d, setOnly30d] = useState(false);
  const [sort, setSort] = useState('recent');
  const [oppTypeFilter, setOppTypeFilter] = useState('All');

  // Interactive modals & selections
  const [selectedListing, setSelectedListing] = useState<ScoutListing | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Buyer inquiry modal state
  const [inquiryTarget, setInquiryTarget] = useState<ScoutListing | null>(null);
  const [inqName, setInqName] = useState('');
  const [inqCity, setInqCity] = useState('');
  const [inqContact, setInqContact] = useState('');
  const [inqMessage, setInqMessage] = useState('');
  const [inqChannel, setInqChannel] = useState<'findit_inquiry' | 'whatsapp_request' | 'dealer_callback'>('findit_inquiry');
  const [inqBusy, setInqBusy] = useState(false);
  const [inqFeedback, setInqFeedback] = useState('');

  // Seller single submission state
  const [subTitle, setSubTitle] = useState('');
  const [subBrand, setSubBrand] = useState('Bajaj');
  const [subModel, setSubModel] = useState('');
  const [subYear, setSubYear] = useState('');
  const [subCc, setSubCc] = useState('');
  const [subPowertrain, setSubPowertrain] = useState('petrol');
  const [subCondition, setSubCondition] = useState('used');
  const [subPrice, setSubPrice] = useState('');
  const [subCity, setSubCity] = useState('Addis Ababa');
  const [subUrl, setSubUrl] = useState('');
  const [subSeller, setSubSeller] = useState('');
  const [subPostedAt, setSubPostedAt] = useState('');
  const [subReg, setSubReg] = useState('');
  const [subMileage, setSubMileage] = useState('');
  const [subImgUrl, setSubImgUrl] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subPerm, setSubPerm] = useState(false);
  const [subBusy, setSubBusy] = useState(false);
  const [subMsg, setSubMsg] = useState('');

  // Batch import state (Admin)
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importPayload, setImportPayload] = useState('');
  const [importAutoApprove, setImportAutoApprove] = useState(false);
  const [importResult, setImportResult] = useState<string>('');
  const [importBusy, setImportBusy] = useState(false);

  // Dealership registration state
  const [dlrName, setDlrName] = useState('');
  const [dlrCity, setDlrCity] = useState('Arba Minch');
  const [dlrPhone, setDlrPhone] = useState('');
  const [dlrEmail, setDlrEmail] = useState('');
  const [dlrMsg, setDlrMsg] = useState('');

  const notify = useCallback(
    (msg: string) => {
      if (onNotify) onNotify(msg);
    },
    [onNotify],
  );

  const loadSummary = useCallback(async () => {
    try {
      const r = await fetch('/api/jiji-scout/summary');
      if (r.ok) {
        const d = await r.json();
        setSummary(d);
      }
    } catch {
      // keep existing state
    }
  }, []);

  const loadListings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (brand !== 'All') params.set('brand', brand);
      if (model.trim()) params.set('model', model.trim());
      if (city !== 'All') params.set('city', city);
      if (condition !== 'All') params.set('condition', condition);
      if (powertrain !== 'All') params.set('powertrain', powertrain);
      if (registration !== 'All') params.set('registration', registration);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (minCc) params.set('minCc', minCc);
      if (minYear) params.set('minYear', minYear);
      if (only30d) params.set('only30d', '1');
      params.set('sort', sort);
      const r = await fetch(`/api/jiji-scout/listings?${params.toString()}`);
      if (r.ok) {
        const d = await r.json();
        setListings(d.listings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, brand, model, city, condition, powertrain, registration, minPrice, maxPrice, minCc, minYear, only30d, sort]);

  const loadOpportunities = useCallback(async () => {
    try {
      const qs = oppTypeFilter !== 'All' ? `?type=${encodeURIComponent(oppTypeFilter)}` : '';
      const r = await fetch(`/api/jiji-scout/opportunities${qs}`);
      if (r.ok) {
        const d = await r.json();
        setOpportunities(d.opportunities || []);
      }
    } catch {
      // ignore
    }
  }, [oppTypeFilter]);

  const loadAdminQueue = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const r = await fetch('/api/jiji-scout/admin/queue', { headers: getAuthHeaders() });
      if (r.ok) {
        const d = await r.json();
        setQueueData(d);
        if (d.stats) setSummary(d.stats);
      }
    } catch {
      // ignore
    }
  }, [isAdmin]);

  useEffect(() => {
    loadSummary();
    loadOpportunities();
    fetchJijiScoutCloudCounts().then(setCloudStatus).catch(() => {});
  }, [loadSummary, loadOpportunities]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  useEffect(() => {
    if (isAdmin && (activeTab === 'queue' || activeTab === 'dashboard')) {
      loadAdminQueue();
    }
  }, [isAdmin, activeTab, loadAdminQueue]);

  const toggleFav = (uid: string) => {
    setFavorites((prev) => {
      const next = prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const toggleCompare = (uid: string) => {
    setCompareIds((prev) => {
      if (prev.includes(uid)) return prev.filter((x) => x !== uid);
      if (prev.length >= 3) {
        notify('Compare up to 3 motorcycles side by side.');
        return prev;
      }
      return [...prev, uid];
    });
  };

  const compareItems = useMemo(
    () => listings.filter((l) => compareIds.includes(l.listing_uid)),
    [listings, compareIds],
  );

  const handleManualProbe = async (force = false) => {
    setProbing(true);
    try {
      const r = await fetch('/api/jiji-scout/admin/probe', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ force }),
      });
      const d = await r.json();
      if (d.stats) setSummary(d.stats);
      await loadAdminQueue();
      const first = d.results?.[0];
      notify(first ? `${first.source_key}: ${first.status} (HTTP ${first.http_status})` : 'Live probe complete.');
    } catch {
      notify('Probe request failed — verify admin session.');
    } finally {
      setProbing(false);
    }
  };

  const handleFirestoreSync = async () => {
    setSyncingCloud(true);
    try {
      const res = await fetch('/api/jiji-scout/admin/firestore-sync-bundle', { headers: getAuthHeaders() });
      if (!res.ok) {
        notify('Sign in as Admin to export Firestore sync bundle.');
        return;
      }
      const data = await res.json();
      const result = await syncJijiScoutBundleToFirestore(data.bundle || {});
      if (result.skippedReason) {
        notify(result.skippedReason);
      } else {
        notify(`Synced ${result.synced} documents across all 11 Firestore collections.`);
      }
      setCloudStatus(await fetchJijiScoutCloudCounts());
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Firestore sync failed.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleSubmitInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!inquiryTarget) return;
    setInqBusy(true);
    setInqFeedback('');
    try {
      const r = await fetch('/api/jiji-scout/inquiries', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          listing_uid: inquiryTarget.listing_uid,
          buyer_name: inqName,
          buyer_city: inqCity,
          contact: inqContact,
          channel: inqChannel,
          message: inqMessage,
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        setInqFeedback(d.error || 'Could not send inquiry.');
      } else {
        setInqFeedback(`Inquiry logged (${d.inquiry_uid}). Our desk will coordinate safely.`);
        setInqName('');
        setInqCity('');
        setInqContact('');
        setInqMessage('');
      }
    } finally {
      setInqBusy(false);
    }
  };

  const handleSellerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubBusy(true);
    setSubMsg('');
    try {
      const r = await fetch('/api/jiji-scout/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_key: 'jiji_seller_direct_import',
          source_platform: subUrl.includes('jiji.com.et') ? 'Jiji Ethiopia' : 'FINDIT Direct Seller',
          original_url: subUrl,
          title: subTitle,
          brand: subBrand,
          model: subModel,
          year: subYear ? Number(subYear) : null,
          engine_cc: subCc ? Number(subCc) : null,
          powertrain: subPowertrain,
          condition: subCondition,
          asking_price_etb: Number(subPrice),
          city: subCity,
          seller_display_name: subSeller,
          original_posted_at: subPostedAt ? new Date(subPostedAt).toISOString() : '',
          registration_status: subReg,
          mileage_km: subMileage ? Number(subMileage) : null,
          image_url: subPerm ? subImgUrl : '',
          original_description: subDesc,
          permission_granted: subPerm,
          permission_scope: subPerm ? 'photos_and_text' : 'preview_link_only',
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        setSubMsg(`Error: ${d.error || 'Submission rejected.'}`);
      } else {
        setSubMsg(`Recorded (${d.action}): ${d.reason} — queued for Admin approval before publishing.`);
        setSubTitle('');
        setSubModel('');
        setSubPrice('');
        setSubUrl('');
        setSubImgUrl('');
        setSubDesc('');
        await loadSummary();
        if (isAdmin) await loadAdminQueue();
      }
    } finally {
      setSubBusy(false);
    }
  };

  const handleBatchImport = async (dryRun: boolean) => {
    setImportBusy(true);
    setImportResult('');
    try {
      const body: Record<string, unknown> = { format: importFormat, dryRun, autoApprove: importAutoApprove };
      if (importFormat === 'csv') {
        body.csvText = importPayload;
      } else {
        const parsed = JSON.parse(importPayload);
        body.items = Array.isArray(parsed) ? parsed : [parsed];
      }
      const r = await fetch('/api/jiji-scout/admin/import', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) {
        setImportResult(`Import error: ${d.error || 'Request denied.'}`);
      } else {
        const t = d.totals || {};
        setImportResult(
          `${dryRun ? 'Dry-run preview' : 'Committed'}: ${t.total} processed — ${t.inserted} new, ${t.reposts} reposts, ${t.priceUpdated} price updates, ${t.duplicates} duplicates, ${t.rejected} rejected.`,
        );
        if (!dryRun) {
          await loadSummary();
          await loadListings();
          await loadAdminQueue();
        }
      }
    } catch (err) {
      setImportResult(`Invalid ${importFormat.toUpperCase()}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setImportBusy(false);
    }
  };

  const handleModerateListing = async (uid: string, patch: Record<string, unknown>) => {
    const r = await fetch(`/api/jiji-scout/admin/listings/${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(patch),
    });
    if (r.ok) {
      notify('Listing status updated.');
      await loadAdminQueue();
      await loadListings();
      await loadOpportunities();
    }
  };

  const handleDealerRegister = async (e: FormEvent) => {
    e.preventDefault();
    setDlrMsg('');
    const r = await fetch('/api/jiji-scout/dealer-register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_name: dlrName, city: dlrCity, phone: dlrPhone, email: dlrEmail }),
    });
    const d = await r.json();
    if (!r.ok) setDlrMsg(d.error || 'Registration failed.');
    else {
      setDlrMsg(`Dealership registered (${d.seller_uid}) — pending verification badge review.`);
      setDlrName('');
      setDlrPhone('');
      setDlrEmail('');
    }
  };

  const jijiSource = summary?.sources?.find((s) => s.source_key === 'jiji_et');
  const maxDailyCount = Math.max(1, ...(summary?.dailySeries || []).map((d) => d.count));

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#EAE6DE] pb-24">
      {/* Slim Breadcrumb Return Bar */}
      <div className="border-b border-white/10 bg-[#0E1411]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A8ABA5] hover:text-[#F7F4EE] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>
            <span className="text-white/20" aria-hidden="true">/</span>
            <span className="text-xs font-medium text-[#DFC48C] truncate">
              Jiji Live Motorcycle Scout
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenMotorExchange}
              className="text-xs text-[#C9C6BE] hover:text-[#DFC48C] transition-colors cursor-pointer hidden sm:inline"
            >
              Motor Exchange 2070
            </button>
            <button
              type="button"
              onClick={onOpenPartsHub}
              className="inline-flex items-center gap-1 text-xs text-[#6FB5AC] hover:text-[#F7F4EE] transition-colors cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>Spare Parts</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editorial Hero Header */}
      <section className="border-b border-[#C5A059]/20 bg-gradient-to-b from-[#0F241B]/75 to-[#0B100D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex items-center gap-3">
                <span className="h-px w-7 bg-[#C5A059]" aria-hidden="true" />
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#DFC48C]">
                  Vehicles &amp; Mobility · Live Discovery Engine
                </p>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-medium tracking-[-0.02em] text-[#F7F4EE] leading-[1.08]">
                {isAm ? 'ጂጂ የሞተርሳይክል ቀጥታ ስካውት' : 'JIJI LIVE MOTORCYCLE SCOUT'}
              </h1>
              <p className="text-sm sm:text-[15px] text-[#C9C6BE] leading-relaxed">
                Authorized discovery, 30-day freshness verification (initial window{' '}
                <span className="font-mono text-[#DFC48C]">Nov 21 – Dec 21, 2026</span>, rolling thereafter),
                5-signal duplicate detection, image permission gating, and live Firestore publishing across all 11 collections.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('submit')}
                className="h-10 px-4 rounded-xl bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold tracking-[0.03em] transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>Submit / Import Listing</span>
              </button>
              <a
                href="https://jiji.com.et/motorcycles-and-scooters"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 rounded-xl border border-white/15 hover:border-[#C5A059]/60 text-xs font-medium text-[#F7F4EE] inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Open Jiji Source</span>
                <ExternalLink className="w-3.5 h-3.5 stroke-[1.5]" />
              </a>
            </div>
          </div>

          {/* Transparent Source Access Status Banner */}
          <div className="rounded-xl border border-[#C5A059]/30 bg-[#0B100D]/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-[#DFC48C] shrink-0 mt-0.5 stroke-[1.5]" />
              <div className="space-y-0.5 text-xs">
                <p className="font-medium text-[#F7F4EE]">
                  Direct Source Status:{' '}
                  <span className="font-mono text-[#DFC48C]">
                    jiji.com.et — HTTP {jijiSource?.last_http_status || 403}{' '}
                    {jijiSource?.status === 'blocked_bot_challenge'
                      ? 'Cloudflare Managed Challenge (Respected — No Bypass)'
                      : jijiSource?.status || 'Protected'}
                  </span>
                </p>
                <p className="text-[#A8ABA5]">
                  Automated crawling is never forced past Cloudflare or CAPTCHAs. Listings enter safely through authorized seller submissions, partner JSON/CSV exports, and direct Ethiopian dealership feeds — zero fabricated dates, specs, or photos.
                </p>
              </div>
            </div>
            {isAdmin && (
              <button
                type="button"
                disabled={probing}
                onClick={() => handleManualProbe(false)}
                className="h-9 px-3.5 rounded-lg border border-[#C5A059]/45 text-[11px] font-medium text-[#DFC48C] hover:bg-[#C5A059] hover:text-[#0B100D] disabled:opacity-50 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 stroke-[1.5] ${probing ? 'animate-spin' : ''}`} />
                <span>{probing ? 'Checking...' : 'Check Source'}</span>
              </button>
            )}
          </div>

          {/* Primary Tab Navigation */}
          <div className="flex items-center gap-6 border-b border-white/10 overflow-x-auto luxury-ribbon-scroll">
            {[
              { id: 'inventory', label: 'Live Inventory', count: summary?.kpis.publishedOnFindit },
              { id: 'opportunities', label: 'Opportunities', count: opportunities.length },
              { id: 'dashboard', label: 'AI Control Dashboard', count: null },
              { id: 'submit', label: 'Submit & Import', count: null },
              { id: 'queue', label: 'Approvals & Logs', count: summary?.kpis.awaitingApproval },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`relative pb-3 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-2 ${
                  activeTab === t.id ? 'text-[#F7F4EE]' : 'text-[#8C948E] hover:text-[#C9C6BE]'
                }`}
              >
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span className="font-mono text-[10px] tabular-nums text-[#DFC48C]">{t.count}</span>
                )}
                {activeTab === t.id && (
                  <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#C5A059]" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* ================= TAB 1: LIVE DISCOVERED INVENTORY ================= */}
        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#C5A059] font-medium">
                  Motorcycle Marketplace — Live Discovered Inventory
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#F7F4EE] mt-1">
                  Approved &amp; Attributed Motorcycles
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs text-[#A8ABA5] inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={only30d}
                    onChange={(e) => setOnly30d(e.target.checked)}
                    className="accent-[#C5A059]"
                  />
                  <span>Last 30 days only</span>
                </label>
                {compareIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCompare(true)}
                    className="h-9 px-3.5 rounded-lg bg-[#6FB5AC] text-[#0B100D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>Compare ({compareIds.length})</span>
                  </button>
                )}
              </div>
            </div>

            {/* 10-Facet Filter & 5-Mode Sort Bar */}
            <div className="rounded-2xl border border-white/10 bg-[#101713] p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-[#8C948E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search title, brand, model, city..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] placeholder:text-[#8C948E] focus:outline-none focus:border-[#C5A059]"
                />
              </div>
              <select value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Filter by brand" className="h-9 px-2.5 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE]">
                {BRAND_OPTIONS.map((b) => <option key={b} value={b}>{b === 'All' ? 'All Brands' : b}</option>)}
              </select>
              <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Model (Boxer, Apache...)" className="h-9 px-3 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] placeholder:text-[#8C948E]" />
              <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter by city" className="h-9 px-2.5 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE]">
                {CITY_OPTIONS.map((c) => <option key={c} value={c}>{c === 'All' ? 'All Locations' : c}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort motorcycles" className="h-9 px-2.5 rounded-lg bg-[#0B100D] border border-[#C5A059]/40 text-xs text-[#DFC48C]">
                <option value="recent">Sort: Recently Posted</option>
                <option value="price_asc">Sort: Lowest Price</option>
                <option value="price_desc">Sort: Highest Price</option>
                <option value="best_value">Sort: Best Value</option>
                <option value="newest_model">Sort: Newest Models</option>
              </select>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} aria-label="Condition" className="h-9 px-2.5 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE]">
                <option value="All">Any Condition</option>
                <option value="new">Brand New</option>
                <option value="foreign_used">Foreign Used</option>
                <option value="used">Local Used</option>
                <option value="refurbished">Refurbished</option>
              </select>
              <select value={powertrain} onChange={(e) => setPowertrain(e.target.value)} aria-label="Fuel or electric" className="h-9 px-2.5 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE]">
                <option value="All">Petrol / Electric</option>
                <option value="petrol">Petrol</option>
                <option value="electric">Electric</option>
                <option value="hybrid">Hybrid</option>
              </select>
              <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} type="number" placeholder="Min ETB" className="h-9 px-3 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] placeholder:text-[#8C948E]" />
              <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} type="number" placeholder="Max ETB" className="h-9 px-3 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] placeholder:text-[#8C948E]" />
              <input value={minCc} onChange={(e) => setMinCc(e.target.value)} type="number" placeholder="Min CC" className="h-9 px-3 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] placeholder:text-[#8C948E]" />
              <input value={minYear} onChange={(e) => setMinYear(e.target.value)} type="number" placeholder="Min Year" className="h-9 px-3 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] placeholder:text-[#8C948E]" />
              <select value={registration} onChange={(e) => setRegistration(e.target.value)} aria-label="Registration status" className="h-9 px-2.5 rounded-lg bg-[#0B100D] border border-white/12 text-xs text-[#F7F4EE] col-span-2 sm:col-span-1">
                <option value="All">Any Registration</option>
                <option value="cleared">Cleared / Plate Ready</option>
                <option value="registered">Registered</option>
                <option value="duty">Duty Free / Pending</option>
              </select>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-white/10 bg-[#101713] p-12 text-center text-xs text-[#8C948E]">
                Loading verified motorcycle inventory...
              </div>
            ) : listings.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#101713] p-10 sm:p-14 text-center space-y-4">
                <div className="mx-auto w-12 h-12 rounded-2xl border border-[#C5A059]/35 bg-[#0B100D] flex items-center justify-center">
                  <ImageOff className="w-5 h-5 text-[#DFC48C] stroke-[1.5]" />
                </div>
                <div className="space-y-1.5 max-w-xl mx-auto">
                  <h3 className="font-display text-xl text-[#F7F4EE]">No authorized motorcycles published yet</h3>
                  <p className="text-xs sm:text-sm text-[#A8ABA5] leading-relaxed">
                    Zero fabricated or unverified listings are displayed here. Because <span className="font-mono text-[#DFC48C]">jiji.com.et</span> currently serves an HTTP 403 Cloudflare Managed Challenge to automated clients, add real inventory via the authorized Seller Submission form or Admin JSON/CSV partner export.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('submit')}
                    className="h-10 px-5 rounded-xl bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold cursor-pointer"
                  >
                    Submit / Import Real Motorcycle
                  </button>
                  <button
                    type="button"
                    onClick={onOpenMotorExchange}
                    className="h-10 px-5 rounded-xl border border-white/15 text-xs font-medium text-[#F7F4EE] hover:border-[#C5A059] cursor-pointer"
                  >
                    Browse Existing Motor Exchange
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {listings.map((item) => {
                  const primaryImg = item.authorized_images?.[0]?.image_url;
                  const isFav = favorites.includes(item.listing_uid);
                  const isCmp = compareIds.includes(item.listing_uid);
                  return (
                    <article
                      key={item.listing_uid}
                      className="rounded-2xl border border-white/10 bg-[#101713] overflow-hidden flex flex-col hover:border-[#C5A059]/45 transition-colors"
                    >
                      <div className="aspect-[16/10] bg-[#0B100D] relative overflow-hidden border-b border-white/8">
                        {primaryImg ? (
                          <img
                            src={primaryImg}
                            alt={`${item.brand} ${item.model !== 'Not provided' ? item.model : ''} — ${item.title}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center gap-2 bg-gradient-to-br from-[#0F241B]/45 to-[#0B100D]">
                            <Lock className="w-5 h-5 text-[#DFC48C]/80 stroke-[1.5]" />
                            <p className="text-[11px] font-medium text-[#EAE6DE]">
                              Photo pending seller permission
                            </p>
                            <p className="text-[10px] text-[#8C948E] max-w-[220px]">
                              No stock or substitute image used. Open original source to view seller photos.
                            </p>
                          </div>
                        )}
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleFav(item.listing_uid)}
                            aria-label="Save to favorites"
                            className={`w-8 h-8 rounded-full border backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors ${
                              isFav ? 'bg-[#C5A059] border-[#C5A059] text-[#0B100D]' : 'bg-[#0B100D]/70 border-white/20 text-[#F7F4EE]'
                            }`}
                          >
                            <Heart className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(item.listing_uid)}
                            aria-label="Compare motorcycle"
                            className={`w-8 h-8 rounded-full border backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors ${
                              isCmp ? 'bg-[#6FB5AC] border-[#6FB5AC] text-[#0B100D]' : 'bg-[#0B100D]/70 border-white/20 text-[#F7F4EE]'
                            }`}
                          >
                            <Scale className="w-3.5 h-3.5 stroke-[1.5]" />
                          </button>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-medium text-[#DFC48C] uppercase tracking-[0.1em]">
                              {item.brand} {item.year ? `· ${item.year}` : ''}
                            </span>
                            <span className="text-[#8C948E] capitalize">
                              {item.condition.replace('_', ' ')}
                            </span>
                          </div>
                          <h3 className="font-display text-base font-medium text-[#F7F4EE] leading-snug line-clamp-2">
                            {item.title}
                          </h3>
                          <p className="font-mono text-lg font-medium text-[#F7F4EE] tabular-nums">
                            {fmtEtb(item.asking_price_etb)}
                            {item.negotiable_status !== 'Not provided' && (
                              <span className="ml-2 text-[10px] font-sans text-[#6FB5AC]">{item.negotiable_status}</span>
                            )}
                          </p>
                          <div className="text-[11px] text-[#A8ABA5] flex flex-wrap gap-x-2.5 gap-y-1">
                            <span>{item.city}</span>
                            <span>·</span>
                            <span>{item.engine_cc ? `${item.engine_cc} cc` : item.powertrain === 'electric' ? 'Electric' : 'CC: Not provided'}</span>
                            <span>·</span>
                            <span>{item.in_30d_window ? '≤30d Verified' : 'Date: ' + fmtDate(item.original_posted_at)}</span>
                          </div>
                          <p className="text-[10px] text-[#8C948E] truncate">
                            Source: {item.source_platform} · Seller: {item.seller_display_name}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/8">
                          <button
                            type="button"
                            onClick={() => setSelectedListing(item)}
                            className="h-9 rounded-lg border border-white/15 hover:border-[#C5A059] text-[11px] font-medium text-[#F7F4EE] cursor-pointer"
                          >
                            Full Specs
                          </button>
                          <button
                            type="button"
                            onClick={() => setInquiryTarget(item)}
                            className="h-9 rounded-lg bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-[11px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>Inquire</span>
                          </button>
                          {item.original_url && (
                            <a
                              href={item.original_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="col-span-2 h-8 rounded-lg border border-white/10 hover:border-white/25 text-[10px] text-[#A8ABA5] hover:text-[#F7F4EE] inline-flex items-center justify-center gap-1"
                            >
                              <span>Original Listing ({item.source_platform})</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: FINDIT MOTORCYCLE OPPORTUNITIES ================= */}
        {activeTab === 'opportunities' && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#C5A059] font-medium">
                  Commercial Intelligence Engine
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#F7F4EE] mt-1">
                  FINDIT MOTORCYCLE OPPORTUNITIES
                </h2>
                <p className="text-xs text-[#A8ABA5] mt-1 max-w-2xl">
                  Transparent signals calculated strictly from real asking prices and documented assumptions. No profits are guaranteed; always inspect documents, engine health, transport, and transfer costs.
                </p>
              </div>
              <select
                value={oppTypeFilter}
                onChange={(e) => setOppTypeFilter(e.target.value)}
                aria-label="Filter opportunity type"
                className="h-9 px-3 rounded-lg bg-[#101713] border border-white/15 text-xs text-[#F7F4EE]"
              >
                <option value="All">All Opportunity Types</option>
                <option value="underpriced">Underpriced vs Median</option>
                <option value="near_arba_minch">Near Arba Minch Hub</option>
                <option value="high_demand_model">High Local Demand</option>
                <option value="spare_parts_cross_sell">Spare-Parts Cross-Sell</option>
                <option value="dealer_partner">Dealer / Wholesale Leads</option>
              </select>
            </div>

            {opportunities.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#101713] p-10 text-center space-y-2">
                <TrendingUp className="w-5 h-5 text-[#C5A059] mx-auto stroke-[1.5]" />
                <p className="text-sm text-[#F7F4EE] font-medium">Opportunities populate automatically from published listings</p>
                <p className="text-xs text-[#8C948E]">Once real motorcycles are approved and published, underpriced comps, Arba Minch matches, and spare-parts cross-sells appear here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {opportunities.map((o) => (
                  <div key={o.opp_uid} className="rounded-2xl border border-white/10 bg-[#101713] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="uppercase tracking-[0.12em] font-medium text-[#6FB5AC]">
                        {o.opportunity_type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[#8C948E]">{o.city}</span>
                    </div>
                    <h3 className="font-display text-base text-[#F7F4EE]">{o.title}</h3>
                    <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums">
                      <span className="text-[#F7F4EE]">Ask: {fmtEtb(o.asking_price_etb)}</span>
                      {o.comparable_median_etb != null && (
                        <span className="text-[#A8ABA5]">Median: {fmtEtb(o.comparable_median_etb)}</span>
                      )}
                      {o.spread_etb != null && o.spread_etb > 0 && (
                        <span className="text-[#DFC48C]">Gap: {fmtEtb(o.spread_etb)}</span>
                      )}
                    </div>
                    <p className="text-xs text-[#A8ABA5] leading-relaxed">{o.assumptions_note}</p>
                    <div className="flex items-center gap-3 pt-1">
                      <button type="button" onClick={onOpenPartsHub} className="text-xs text-[#6FB5AC] hover:underline cursor-pointer">
                        Match Spare Parts →
                      </button>
                      {o.original_url && (
                        <a href={o.original_url} target="_blank" rel="noopener noreferrer" className="text-xs text-[#DFC48C] hover:underline">
                          Source Link →
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Dealership Registration & Referral Partnership Box */}
            <div className="rounded-2xl border border-[#C5A059]/25 bg-[#0F241B]/45 p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-[#DFC48C] text-xs font-medium uppercase tracking-[0.14em]">
                  <Store className="w-4 h-4 stroke-[1.5]" />
                  <span>Dealership &amp; Wholesale Registration</span>
                </div>
                <h3 className="font-display text-2xl text-[#F7F4EE]">
                  List free. Upgrade to featured placements after verification.
                </h3>
                <p className="text-xs sm:text-sm text-[#C9C6BE] leading-relaxed">
                  Verified Ethiopian motorcycle dealers receive free basic listings, optional featured placements, Arba Minch spare-parts cross-selling, buyer lead management, and explicitly agreed referral commission tracking.
                </p>
              </div>
              <form onSubmit={handleDealerRegister} className="space-y-3">
                <input required value={dlrName} onChange={(e) => setDlrName(e.target.value)} placeholder="Dealership / showroom name" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={dlrCity} onChange={(e) => setDlrCity(e.target.value)} aria-label="Dealership city" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]">
                    {CITY_OPTIONS.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input value={dlrPhone} onChange={(e) => setDlrPhone(e.target.value)} placeholder="Phone (+251...)" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                </div>
                <input value={dlrEmail} onChange={(e) => setDlrEmail(e.target.value)} type="email" placeholder="Business email (optional if phone provided)" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <button type="submit" className="h-10 px-5 rounded-xl bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold cursor-pointer">
                  Register Dealership
                </button>
                {dlrMsg && <p className="text-xs text-[#6FB5AC]">{dlrMsg}</p>}
              </form>
            </div>
          </div>
        )}

        {/* ================= TAB 3: LIVE AI CONTROL DASHBOARD ================= */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#C5A059] font-medium">
                  Real-Time Database Telemetry · Zero Hardcoded Counters
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#F7F4EE] mt-1">
                  AI Control Dashboard
                </h2>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={probing}
                    onClick={() => handleManualProbe(true)}
                    className="h-9 px-3.5 rounded-lg border border-white/15 hover:border-[#C5A059] text-xs font-medium text-[#F7F4EE] cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`} />
                    <span>Probe Jiji Now</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncingCloud}
                    onClick={handleFirestoreSync}
                    className="h-9 px-3.5 rounded-lg bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>{syncingCloud ? 'Syncing...' : 'Sync 11 Collections to Firestore'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* All 13 Live KPI Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[
                { label: 'Total Discovered', val: summary?.kpis.totalDiscovered ?? 0 },
                { label: 'Last 30 Days', val: summary?.kpis.last30Days ?? 0 },
                { label: 'New Today', val: summary?.kpis.newToday ?? 0 },
                { label: 'Verified Listings', val: summary?.kpis.verifiedListings ?? 0 },
                { label: 'Awaiting Approval', val: summary?.kpis.awaitingApproval ?? 0 },
                { label: 'Published on FINDIT', val: summary?.kpis.publishedOnFindit ?? 0 },
                { label: 'Authorized Photos', val: summary?.kpis.authorizedPhotosCount ?? 0 },
                { label: 'Duplicates Rejected', val: summary?.kpis.duplicatesCount ?? 0 },
                { label: 'Removed / Unavailable', val: summary?.kpis.removedCount ?? 0 },
                { label: 'Permission Requests', val: summary?.kpis.permissionRequestsCount ?? 0 },
                { label: 'Active Sellers', val: summary?.kpis.activeSellersCount ?? 0 },
                { label: 'Failed Imports', val: summary?.kpis.failedImports ?? 0 },
                { label: 'Total Inventory Value', val: fmtEtb(summary?.kpis.totalInventoryValueEtb ?? 0) },
                { label: 'Avg Asking Price', val: fmtEtb(summary?.kpis.avgAskingPriceEtb ?? 0) },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-white/10 bg-[#101713] p-4">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[#8C948E]">{kpi.label}</p>
                  <p className="mt-1.5 font-mono text-lg sm:text-xl font-medium text-[#F7F4EE] tabular-nums">
                    {kpi.val}
                  </p>
                </div>
              ))}
            </div>

            {/* Sync Schedule & Daily Discovery Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#101713] p-5 space-y-3">
                <h3 className="font-display text-lg text-[#F7F4EE] inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#C5A059] stroke-[1.5]" />
                  <span>Agent Schedule &amp; Health</span>
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2 border-b border-white/8 pb-2">
                    <span className="text-[#8C948E]">Last Successful Sync</span>
                    <span className="font-mono text-[#6FB5AC]">{fmtDateTime(summary?.sync.lastSuccessfulSyncAt)}</span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-white/8 pb-2">
                    <span className="text-[#8C948E]">Last Attempt</span>
                    <span className="font-mono text-[#F7F4EE]">{fmtDateTime(summary?.sync.lastAttemptAt)}</span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-white/8 pb-2">
                    <span className="text-[#8C948E]">Next Scheduled Scan (15m)</span>
                    <span className="font-mono text-[#DFC48C]">{fmtDateTime(summary?.sync.nextScheduledScanAt)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#8C948E]">Jiji Consecutive 403 Backoffs</span>
                    <span className="font-mono text-[#F7F4EE]">{summary?.sync.consecutiveJijiBlocks ?? 0}</span>
                  </div>
                </div>
                <p className="text-[11px] text-[#A8ABA5] pt-1 leading-relaxed">
                  {summary?.sync.lastAttemptSummary}
                </p>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#101713] p-5 space-y-4">
                <h3 className="font-display text-lg text-[#F7F4EE]">Daily Discovery Graph</h3>
                {(summary?.dailySeries || []).length === 0 ? (
                  <p className="text-xs text-[#8C948E] py-8 text-center">
                    No daily discovery records yet. Values will plot automatically as authorized listings are ingested.
                  </p>
                ) : (
                  <div className="flex items-end gap-2 h-36 pt-2">
                    {summary!.dailySeries.map((d) => (
                      <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[10px] text-[#DFC48C]">{d.count}</span>
                        <div
                          className="w-full rounded-t-md bg-[#C5A059]/80 min-h-[6px]"
                          style={{ height: `${Math.max(8, Math.round((d.count / maxDailyCount) * 100))}%` }}
                        />
                        <span className="font-mono text-[9px] text-[#8C948E] truncate w-full text-center">
                          {d.day.slice(5)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Source Registry Health Table */}
            <div className="rounded-2xl border border-white/10 bg-[#101713] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10">
                <h3 className="font-display text-lg text-[#F7F4EE]">Source Health Registry</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[10px] uppercase tracking-[0.12em] text-[#8C948E] bg-[#0B100D]">
                    <tr>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">HTTP</th>
                      <th className="py-3 px-4">Discovered / Published</th>
                      <th className="py-3 px-4">Compliance Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {(summary?.sources || []).map((s) => (
                      <tr key={s.source_key}>
                        <td className="py-3 px-4 font-medium text-[#F7F4EE] whitespace-nowrap">{s.name}</td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          <span className={s.status === 'active' ? 'text-[#6FB5AC]' : 'text-[#DFC48C]'}>
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#A8ABA5]">{s.last_http_status || '—'}</td>
                        <td className="py-3 px-4 font-mono text-[#F7F4EE]">{s.discovered_count} / {s.imported_count}</td>
                        <td className="py-3 px-4 text-[#A8ABA5] max-w-md">{s.last_error || s.robots_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Firestore 11-Collection Status */}
            <div className="rounded-2xl border border-white/10 bg-[#101713] p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg text-[#F7F4EE] inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#6FB5AC] stroke-[1.5]" />
                  <span>Firestore Live Collection Counts (All 11 Required)</span>
                </h3>
                <span className="text-[11px] font-mono text-[#8C948E]">
                  {cloudStatus?.authenticated ? cloudStatus.email : 'Admin Google sign-in required for cloud audit'}
                </span>
              </div>
              {cloudStatus?.error ? (
                <p className="text-xs text-[#DFC48C]">{cloudStatus.error}</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
                  {Object.entries(cloudStatus?.counts || {}).map(([col, cnt]) => (
                    <div key={col} className="rounded-lg bg-[#0B100D] border border-white/8 px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-[#A8ABA5] truncate">{col}</span>
                      <span className="font-mono text-[#6FB5AC] font-medium">{cnt ?? '—'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 4: AUTHORIZED SUBMISSION & PARTNER IMPORT ================= */}
        {activeTab === 'submit' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Free Basic Seller Listing Form */}
            <form onSubmit={handleSellerSubmit} className="rounded-2xl border border-white/10 bg-[#101713] p-6 space-y-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#C5A059] font-medium">Free Basic Seller Submission</p>
                <h3 className="font-display text-xl text-[#F7F4EE] mt-1">Submit Real Motorcycle Listing</h3>
                <p className="text-xs text-[#A8ABA5] mt-1">Missing specs are saved as “Not provided” — never fabricated.</p>
              </div>
              <input required value={subTitle} onChange={(e) => setSubTitle(e.target.value)} placeholder="Listing title *" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
              <div className="grid grid-cols-2 gap-3">
                <select value={subBrand} onChange={(e) => setSubBrand(e.target.value)} aria-label="Brand" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]">
                  {BRAND_OPTIONS.filter((b) => b !== 'All').map((b) => <option key={b} value={b}>{b}</option>)}
                  <option value="Other">Other</option>
                </select>
                <input value={subModel} onChange={(e) => setSubModel(e.target.value)} placeholder="Model (e.g., Boxer 150)" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <input required type="number" value={subPrice} onChange={(e) => setSubPrice(e.target.value)} placeholder="Asking price (ETB) *" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <select value={subCity} onChange={(e) => setSubCity(e.target.value)} aria-label="City" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]">
                  {CITY_OPTIONS.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" value={subYear} onChange={(e) => setSubYear(e.target.value)} placeholder="Model year" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <input type="number" value={subCc} onChange={(e) => setSubCc(e.target.value)} placeholder="Engine CC" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <select value={subPowertrain} onChange={(e) => setSubPowertrain(e.target.value)} aria-label="Powertrain" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]">
                  <option value="petrol">Petrol</option>
                  <option value="electric">Electric</option>
                  <option value="hybrid">Hybrid</option>
                </select>
                <select value={subCondition} onChange={(e) => setSubCondition(e.target.value)} aria-label="Condition" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]">
                  <option value="used">Local Used</option>
                  <option value="foreign_used">Foreign Used</option>
                  <option value="new">Brand New</option>
                  <option value="refurbished">Refurbished</option>
                </select>
                <input value={subReg} onChange={(e) => setSubReg(e.target.value)} placeholder="Registration status" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
                <input type="number" value={subMileage} onChange={(e) => setSubMileage(e.target.value)} placeholder="Mileage (km)" className="h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
              </div>
              <input value={subSeller} onChange={(e) => setSubSeller(e.target.value)} placeholder="Seller display name" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
              <input type="url" value={subUrl} onChange={(e) => setSubUrl(e.target.value)} placeholder="Original Jiji listing URL (https://jiji.com.et/...)" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
              <div className="space-y-1">
                <label className="text-[11px] text-[#8C948E]">Original posting date (leave blank if unknown — never invented)</label>
                <input type="date" value={subPostedAt} onChange={(e) => setSubPostedAt(e.target.value)} className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
              </div>
              <textarea value={subDesc} onChange={(e) => setSubDesc(e.target.value)} rows={3} placeholder="Original factual details / accessories / warranty..." className="w-full p-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
              <label className="flex items-start gap-2.5 text-xs text-[#C9C6BE] cursor-pointer">
                <input type="checkbox" checked={subPerm} onChange={(e) => setSubPerm(e.target.checked)} className="mt-0.5 accent-[#C5A059]" />
                <span>I own or have explicit permission to republish this listing text and photo URL on FINDIT ETHIO.</span>
              </label>
              {subPerm && (
                <input type="url" value={subImgUrl} onChange={(e) => setSubImgUrl(e.target.value)} placeholder="Authorized photograph URL (https://...)" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-[#6FB5AC]/40 text-xs text-[#F7F4EE]" />
              )}
              <button type="submit" disabled={subBusy} className="h-10 px-5 rounded-xl bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold cursor-pointer disabled:opacity-50">
                {subBusy ? 'Submitting...' : 'Submit to Review Queue'}
              </button>
              {subMsg && <p className="text-xs text-[#6FB5AC]">{subMsg}</p>}
            </form>

            {/* Admin Authorized Batch JSON / CSV Import */}
            <div className="rounded-2xl border border-white/10 bg-[#101713] p-6 space-y-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#6FB5AC] font-medium">Admin / Partner Feed</p>
                <h3 className="font-display text-xl text-[#F7F4EE] mt-1">Authorized Jiji Batch Import (JSON / CSV)</h3>
                <p className="text-xs text-[#A8ABA5] mt-1">
                  Run a dry-run first to inspect rolling 30-day date eligibility and 5-signal duplicate/repost detection before saving to the database.
                </p>
              </div>
              {!isAdmin ? (
                <div className="rounded-xl border border-white/10 bg-[#0B100D] p-5 text-xs text-[#A8ABA5]">
                  Sign in with an Admin account to execute batch partner imports. Public sellers can use the free submission form on the left.
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setImportFormat('json')} className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${importFormat === 'json' ? 'bg-[#C5A059] border-[#C5A059] text-[#0B100D]' : 'border-white/15 text-[#A8ABA5]'}`}>
                      JSON Array
                    </button>
                    <button type="button" onClick={() => setImportFormat('csv')} className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${importFormat === 'csv' ? 'bg-[#C5A059] border-[#C5A059] text-[#0B100D]' : 'border-white/15 text-[#A8ABA5]'}`}>
                      CSV
                    </button>
                    <button type="button" onClick={() => { setImportFormat('json'); setImportPayload(SAMPLE_JSON_TEMPLATE); }} className="ml-auto text-[11px] text-[#DFC48C] hover:underline cursor-pointer">
                      Load Template Schema
                    </button>
                  </div>
                  <textarea
                    value={importPayload}
                    onChange={(e) => setImportPayload(e.target.value)}
                    rows={12}
                    placeholder={importFormat === 'csv' ? 'title,brand,model,year,asking_price_etb,city,original_url,original_posted_at,permission_granted' : 'Paste authorized Jiji export JSON array...'}
                    className="w-full p-3 rounded-lg bg-[#0B100D] border border-white/15 font-mono text-[11px] text-[#EAE6DE]"
                  />
                  <label className="flex items-center gap-2 text-xs text-[#C9C6BE] cursor-pointer">
                    <input type="checkbox" checked={importAutoApprove} onChange={(e) => setImportAutoApprove(e.target.checked)} className="accent-[#C5A059]" />
                    <span>Auto-publish valid rows (uses attributed preview when photo permission is false)</span>
                  </label>
                  <div className="flex flex-wrap gap-2.5">
                    <button type="button" disabled={importBusy || !importPayload.trim()} onClick={() => handleBatchImport(true)} className="h-9 px-4 rounded-lg border border-[#C5A059]/45 text-xs font-medium text-[#DFC48C] cursor-pointer disabled:opacity-50">
                      Dry-Run Validate
                    </button>
                    <button type="button" disabled={importBusy || !importPayload.trim()} onClick={() => handleBatchImport(false)} className="h-9 px-4 rounded-lg bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold cursor-pointer disabled:opacity-50">
                      {importBusy ? 'Importing...' : 'Commit Authorized Import'}
                    </button>
                  </div>
                  {importResult && <p className="text-xs text-[#6FB5AC] font-mono">{importResult}</p>}
                </>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 5: APPROVAL QUEUE, DUPLICATES & SYNC LOGS ================= */}
        {activeTab === 'queue' && (
          <div className="space-y-6">
            {!isAdmin ? (
              <div className="rounded-2xl border border-white/10 bg-[#101713] p-10 text-center space-y-2">
                <Lock className="w-5 h-5 text-[#DFC48C] mx-auto stroke-[1.5]" />
                <p className="text-sm text-[#F7F4EE]">Admin authentication required</p>
                <p className="text-xs text-[#8C948E]">Moderation queues, duplicate records, seller permission logs, and buyer inquiries are restricted to verified Admins to protect privacy.</p>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-white/10 bg-[#101713] overflow-hidden">
                  <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                    <h3 className="font-display text-lg text-[#F7F4EE]">Moderation &amp; Publishing Queue</h3>
                    <span className="text-xs font-mono text-[#DFC48C]">{(queueData?.listings || []).length} total</span>
                  </div>
                  {(queueData?.listings || []).length === 0 ? (
                    <p className="p-6 text-xs text-[#8C948E]">Queue is empty. Submitted or imported listings appear here for review.</p>
                  ) : (
                    <div className="divide-y divide-white/8">
                      {(queueData?.listings || []).map((l) => {
                        const uid = String(l.listing_uid);
                        return (
                          <div key={uid} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div className="space-y-0.5 min-w-0">
                              <p className="font-medium text-[#F7F4EE] truncate">{String(l.title)}</p>
                              <p className="text-[#8C948E] font-mono text-[10px]">
                                {String(l.brand)} · {fmtEtb(Number(l.asking_price_etb))} · {String(l.city)} · pub={String(l.publication_status)} · perm={String(l.permission_status)}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5 shrink-0">
                              <button type="button" onClick={() => handleModerateListing(uid, { publication_status: 'published', verification_status: 'verified' })} className="px-2.5 py-1 rounded bg-[#6FB5AC] text-[#0B100D] font-semibold cursor-pointer">
                                Approve
                              </button>
                              <button type="button" onClick={() => handleModerateListing(uid, { publication_status: 'attributed_preview' })} className="px-2.5 py-1 rounded border border-[#C5A059]/45 text-[#DFC48C] cursor-pointer">
                                Preview Only
                              </button>
                              <button type="button" onClick={() => handleModerateListing(uid, { availability_status: 'removed' })} className="px-2.5 py-1 rounded border border-white/15 text-[#A8ABA5] cursor-pointer">
                                Mark Removed
                              </button>
                              <button type="button" onClick={() => handleModerateListing(uid, { publication_status: 'rejected' })} className="px-2.5 py-1 rounded border border-red-400/35 text-red-300 cursor-pointer">
                                Reject
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-white/10 bg-[#101713] overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-white/10">
                      <h3 className="font-display text-base text-[#F7F4EE]">Recent Sync Logs (15-min Scout)</h3>
                    </div>
                    <div className="divide-y divide-white/8 max-h-80 overflow-y-auto">
                      {(summary?.recentLogs || []).map((log) => (
                        <div key={log.log_uid} className="p-3.5 text-xs space-y-1">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className={log.status === 'ok' ? 'text-[#6FB5AC]' : 'text-[#DFC48C]'}>
                              {log.source_key} · {log.status} (HTTP {log.http_status})
                            </span>
                            <span className="text-[#8C948E]">{fmtDateTime(log.created_at)}</span>
                          </div>
                          <p className="text-[#A8ABA5] leading-relaxed">{log.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#101713] overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-white/10">
                      <h3 className="font-display text-base text-[#F7F4EE]">Buyer Inquiries &amp; Dealer Leads</h3>
                    </div>
                    <div className="divide-y divide-white/8 max-h-80 overflow-y-auto">
                      {(queueData?.inquiries || []).length === 0 ? (
                        <p className="p-5 text-xs text-[#8C948E]">No buyer inquiries recorded yet.</p>
                      ) : (
                        (queueData?.inquiries || []).map((inq) => (
                          <div key={String(inq.inquiry_uid)} className="p-3.5 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-[#F7F4EE]">{String(inq.buyer_name)} ({String(inq.channel)})</span>
                              <span className="font-mono text-[10px] text-[#6FB5AC]">{String(inq.status)}</span>
                            </div>
                            <p className="text-[#A8ABA5]">{String(inq.message)}</p>
                            <p className="font-mono text-[10px] text-[#8C948E]">{String(inq.listing_title || inq.listing_uid)}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* FULL SPECS MODAL */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSelectedListing(null)}>
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#101713] border border-[#C5A059]/35 p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#DFC48C] font-medium">
                  {selectedListing.source_platform} · {selectedListing.external_listing_id || selectedListing.listing_uid}
                </p>
                <h3 className="font-display text-2xl text-[#F7F4EE] mt-1">{selectedListing.title}</h3>
                <p className="font-mono text-xl text-[#6FB5AC] mt-1">{fmtEtb(selectedListing.asking_price_etb)}</p>
              </div>
              <button type="button" onClick={() => setSelectedListing(null)} aria-label="Close" className="text-[#8C948E] hover:text-[#F7F4EE] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {[
                ['Manufacturer', selectedListing.manufacturer],
                ['Brand', selectedListing.brand],
                ['Model', selectedListing.model],
                ['Model Year', selectedListing.year ?? 'Not provided'],
                ['Engine CC', selectedListing.engine_cc ? `${selectedListing.engine_cc} cc` : 'Not provided'],
                ['Horsepower', selectedListing.horsepower],
                ['Engine Type', selectedListing.engine_type],
                ['Fuel / Powertrain', selectedListing.fuel_type],
                ['Battery Capacity', selectedListing.battery_capacity],
                ['Motor Wattage', selectedListing.motor_wattage],
                ['Transmission', selectedListing.transmission],
                ['Cylinders', selectedListing.cylinders ?? 'Not provided'],
                ['Max Speed', selectedListing.max_speed],
                ['Mileage', selectedListing.mileage_km != null ? `${selectedListing.mileage_km.toLocaleString('en-US')} km` : 'Not provided'],
                ['Range / Charge', selectedListing.range_per_charge],
                ['Charging Time', selectedListing.charging_time],
                ['Color', selectedListing.color],
                ['Condition', selectedListing.condition],
                ['Registration', selectedListing.registration_status],
                ['License Plate', selectedListing.license_plate_info],
                ['Warranty', selectedListing.warranty_info],
                ['Accessories', selectedListing.accessories],
                ['Posted Date', fmtDate(selectedListing.original_posted_at)],
                ['Location', selectedListing.city],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-lg bg-[#0B100D] border border-white/8 p-2.5">
                  <p className="text-[10px] text-[#8C948E]">{k}</p>
                  <p className="text-[#F7F4EE] font-medium mt-0.5 truncate">{String(v)}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#C9C6BE] leading-relaxed">{selectedListing.original_description}</p>
            {selectedListing.suggested_spare_parts.length > 0 && (
              <div className="rounded-xl border border-[#6FB5AC]/25 bg-[#0B100D] p-3.5 space-y-1.5">
                <p className="text-[11px] font-medium text-[#6FB5AC] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Spare Parts Cross-Sell (Arba Minch Hub)
                </p>
                <p className="text-xs text-[#A8ABA5]">{selectedListing.suggested_spare_parts.join(' · ')}</p>
                <button type="button" onClick={onOpenPartsHub} className="text-xs text-[#DFC48C] hover:underline cursor-pointer">
                  Open Spare Parts Hub →
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={() => { setInquiryTarget(selectedListing); setSelectedListing(null); }} className="h-10 px-5 rounded-xl bg-[#C5A059] text-[#0B100D] text-xs font-semibold cursor-pointer">
                Send FINDIT Inquiry
              </button>
              {selectedListing.original_url && (
                <a href={selectedListing.original_url} target="_blank" rel="noopener noreferrer" className="h-10 px-5 rounded-xl border border-white/15 text-xs font-medium text-[#F7F4EE] inline-flex items-center gap-1.5">
                  <span>View Original Source</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INQUIRY MODAL */}
      {inquiryTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setInquiryTarget(null)}>
          <form onSubmit={handleSubmitInquiry} className="w-full max-w-md rounded-2xl bg-[#101713] border border-[#C5A059]/35 p-6 space-y-3.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#DFC48C]">Buyer Inquiry</p>
                <h3 className="font-display text-lg text-[#F7F4EE]">{inquiryTarget.title}</h3>
              </div>
              <button type="button" onClick={() => setInquiryTarget(null)} aria-label="Close" className="text-[#8C948E] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input required value={inqName} onChange={(e) => setInqName(e.target.value)} placeholder="Your name *" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
            <input value={inqCity} onChange={(e) => setInqCity(e.target.value)} placeholder="Your city" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
            <input value={inqContact} onChange={(e) => setInqContact(e.target.value)} placeholder="Phone or email (kept private)" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
            <select value={inqChannel} onChange={(e) => setInqChannel(e.target.value as typeof inqChannel)} aria-label="Inquiry channel" className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]">
              <option value="findit_inquiry">FINDIT Desk Inquiry</option>
              <option value="whatsapp_request">Request Authorized WhatsApp Intro</option>
              <option value="dealer_callback">Dealer Callback Request</option>
            </select>
            <textarea required rows={3} value={inqMessage} onChange={(e) => setInqMessage(e.target.value)} placeholder="Questions about inspection, price, or delivery..." className="w-full p-3 rounded-lg bg-[#0B100D] border border-white/15 text-xs text-[#F7F4EE]" />
            <button type="submit" disabled={inqBusy} className="w-full h-10 rounded-xl bg-[#C5A059] text-[#0B100D] text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{inqBusy ? 'Sending...' : 'Submit Inquiry'}</span>
            </button>
            {inqFeedback && <p className="text-xs text-[#6FB5AC]">{inqFeedback}</p>}
          </form>
        </div>
      )}

      {/* SIDE-BY-SIDE COMPARE MODAL */}
      {showCompare && compareItems.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowCompare(false)}>
          <div className="w-full max-w-4xl max-h-[85vh] overflow-auto rounded-2xl bg-[#101713] border border-[#6FB5AC]/35 p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-[#F7F4EE]">Compare Motorcycles</h3>
              <button type="button" onClick={() => setShowCompare(false)} className="text-[#8C948E] cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="py-2 pr-4 text-[#8C948E]">Specification</th>
                  {compareItems.map((c) => (
                    <th key={c.listing_uid} className="py-2 px-3 text-[#F7F4EE] font-medium">{c.title}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {[
                  ['Price', (x: ScoutListing) => fmtEtb(x.asking_price_etb)],
                  ['Brand / Model', (x: ScoutListing) => `${x.brand} / ${x.model}`],
                  ['Year', (x: ScoutListing) => String(x.year ?? 'Not provided')],
                  ['Engine CC', (x: ScoutListing) => (x.engine_cc ? `${x.engine_cc} cc` : 'Not provided')],
                  ['Powertrain', (x: ScoutListing) => x.fuel_type],
                  ['Condition', (x: ScoutListing) => x.condition],
                  ['City', (x: ScoutListing) => x.city],
                  ['Registration', (x: ScoutListing) => x.registration_status],
                  ['Permission', (x: ScoutListing) => x.permission_status],
                ].map(([label, fn]) => (
                  <tr key={String(label)}>
                    <td className="py-2 pr-4 text-[#8C948E]">{String(label)}</td>
                    {compareItems.map((c) => (
                      <td key={c.listing_uid} className="py-2 px-3 font-mono text-[#EAE6DE]">{(fn as (x: ScoutListing) => string)(c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
