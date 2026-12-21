import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  ImageOff,
  Lock,
  MessageSquare,
  PackageSearch,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';
import mpuHeroAsset from '../assets/images/parts_universe_hero_1797842852975.jpg';
import mpuEngineAsset from '../assets/images/parts_dept_engine_1797842854377.jpg';
import mpuBrakeDriveAsset from '../assets/images/parts_dept_brake_drive_1797842854881.jpg';
import mpuEvAsset from '../assets/images/parts_dept_ev_electric_1797842853945.jpg';

const DEPT_IMAGE_MAP: Record<string, string> = {
  'engine-internal': mpuEngineAsset,
  'transmission-drive': mpuBrakeDriveAsset,
  'braking-system': mpuBrakeDriveAsset,
  'suspension-steering': mpuHeroAsset,
  'electrical-electronics': mpuEvAsset,
  'fuel-air-system': mpuEngineAsset,
  'wheels-tyres': mpuBrakeDriveAsset,
  'body-exterior': mpuHeroAsset,
  'lubricants-consumables': mpuEngineAsset,
  'rider-equipment': mpuHeroAsset,
  'three-wheeler-commercial': mpuBrakeDriveAsset,
  'electric-motorcycle-parts': mpuEvAsset,
};

export interface MotorPartsUniversePortalProps {
  language: LanguageCode;
  isAdmin: boolean;
  authToken?: string | null;
  onBack: () => void;
  onOpenArbaMinchParts: () => void;
  onOpenJijiScout: () => void;
  onOpenMotorExchange: () => void;
  onNotify?: (msg: string) => void;
}

type UniverseTab = 'departments' | 'inventory' | 'compatibility' | 'suppliers' | 'submit' | 'automation';

interface DepartmentItem {
  code: string;
  slug: string;
  name_en: string;
  name_am: string;
  description: string;
  image_url: string;
  parts: string[];
  partCount: number;
  liveItemCount: number;
}

interface BrandCatalogItem {
  brand: string;
  origin: string;
  tier: string;
  models: Array<{ model: string; year_range: string; engine_cc: string; segment: string }>;
}

interface SourceRow {
  source_key: string;
  website_name: string;
  website_url: string;
  supplier_name: string;
  product_category: string;
  contact_info: string;
  city: string;
  collection_method: string;
  permission_status: string;
  reliability_tier: string;
  robots_note: string;
  last_http_status: number | null;
  last_check_status: string;
  last_successful_check: string | null;
  last_checked_at: string | null;
  consecutive_failures: number;
}

interface InventoryItem {
  item_uid: string;
  sku_code: string;
  product_name: string;
  department_slug: string;
  part_subcategory: string;
  brand: string;
  compatible_models: string;
  oem_part_number: string;
  alt_part_numbers: string;
  condition: string;
  listed_price: number | null;
  currency: string;
  supplier_name: string;
  city: string;
  contact_method: string;
  source_key: string;
  source_url: string;
  public_image_url: string;
  image_permission_status: string;
  inventory_bucket: string;
  availability_status: string;
  delivery_options: string;
  findit_listing_status: string;
  compatibility_verified: boolean;
  fitment_notes: string;
  notes: string;
  last_verified_at: string | null;
  created_at: string;
}

interface SupplierRow {
  supplier_uid: string;
  business_name: string;
  supplier_type: string;
  city: string;
  region_or_area: string;
  specialty_departments: string;
  brands_carried: string;
  website_url: string;
  public_contact_label: string;
  verification_status: string;
  source_key: string;
}

interface CompatRow {
  compat_uid: string;
  brand: string;
  model: string;
  model_year: string;
  engine_cc: string;
  department_slug: string;
  part_category: string;
  oem_part_number: string;
  alt_part_numbers: string;
  fitment_notes: string;
  verification_status: string;
}

interface SummaryPayload {
  target: { skuCapacity: number; initialSourcingGoal: number; actualGenuineListings: number; fabricatedCount: number };
  buckets: Record<string, number>;
  kpis: {
    departmentsCount: number;
    subcategoriesCount: number;
    brandsCount: number;
    sourcesRegistered: number;
    sourcesReachable: number;
    sourcesBlocked: number;
    sourcesUnreachable: number;
    suppliersDirectory: number;
    compatibilityRecords: number;
    compatibilityPendingReview: number;
    openInquiries: number;
    duplicatesCaught: number;
    newToday: number;
    sourcingRequestsToday: number;
  };
  departments: DepartmentItem[];
  brands: BrandCatalogItem[];
  cities: string[];
  sources: SourceRow[];
  worker: Record<string, string>;
  dailyMetrics: Array<Record<string, unknown>>;
  recentJobs: Array<Record<string, unknown>>;
  recentLogs: Array<Record<string, unknown>>;
  heroImage: string;
}

const BUCKET_LABELS: Record<string, string> = {
  verified_available: 'Verified Available',
  supplier_confirmed: 'Supplier Confirmed',
  unverified_public_ad: 'Unverified Public Ad',
  sourcing_request: 'Sourcing Request',
  out_of_stock: 'Out of Stock',
  archived: 'Archived',
};

function fmtPrice(price: number | null, currency: string): string {
  if (price === null || !Number.isFinite(price)) return 'Price on inquiry';
  return `${Math.round(price).toLocaleString('en-US')} ${currency}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'Not yet checked';
  return iso.slice(0, 16).replace('T', ' ') + ' UTC';
}

export function MotorPartsUniversePortal({
  language,
  isAdmin,
  authToken,
  onBack,
  onOpenArbaMinchParts,
  onOpenJijiScout,
  onOpenMotorExchange,
  onNotify,
}: MotorPartsUniversePortalProps) {
  const isAm = language === 'am';
  const [tab, setTab] = useState<UniverseTab>('departments');
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Expanded department cards
  const [expandedDept, setExpandedDept] = useState<string | null>('engine-internal');

  // Inventory filters
  const [invItems, setInvItems] = useState<InventoryItem[]>([]);
  const [invTotal, setInvTotal] = useState(0);
  const [invLoading, setInvLoading] = useState(false);
  const [invSearch, setInvSearch] = useState('');
  const [invDept, setInvDept] = useState('all');
  const [invBrand, setInvBrand] = useState('all');
  const [invCity, setInvCity] = useState('all');
  const [invBucket, setInvBucket] = useState('all');
  const [invCondition, setInvCondition] = useState('all');
  const [invSort, setInvSort] = useState('verified_first');

  // Compatibility state
  const [compatBrand, setCompatBrand] = useState('all');
  const [compatModelQuery, setCompatModelQuery] = useState('');
  const [compatRows, setCompatRows] = useState<CompatRow[]>([]);

  // Suppliers state
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [supCity, setSupCity] = useState('all');
  const [supForm, setSupForm] = useState({
    business_name: '',
    supplier_type: 'retailer',
    city: 'Addis Ababa',
    region_or_area: '',
    brands_carried: '',
    website_url: '',
    public_contact_label: '',
  });
  const [supBusy, setSupBusy] = useState(false);

  // Submission & sourcing request forms
  const [submitForm, setSubmitForm] = useState({
    product_name: '',
    sku_code: '',
    department_slug: 'engine-internal',
    part_subcategory: 'Pistons',
    brand: 'Bajaj',
    compatible_models: '',
    oem_part_number: '',
    condition: 'new',
    listed_price: '',
    currency: 'ETB',
    supplier_name: '',
    city: 'Addis Ababa',
    contact_method: '',
    source_url: '',
    image_url: '',
    owns_photo_permission: false,
    delivery_options: 'Pickup / Nationwide bus cargo',
    fitment_notes: '',
  });
  const [submitBusy, setSubmitBusy] = useState(false);

  const [reqForm, setReqForm] = useState({
    requester_name: '',
    requester_role: 'mechanic',
    city: 'Arba Minch',
    department_slug: 'engine-internal',
    brand: 'Bajaj',
    vehicle_model: '',
    part_requested: '',
    quantity: '1',
    message: '',
  });
  const [reqBusy, setReqBusy] = useState(false);

  // Inquiry modal
  const [inquiryTarget, setInquiryTarget] = useState<InventoryItem | null>(null);
  const [inqForm, setInqForm] = useState({
    requester_name: '',
    requester_city: 'Addis Ababa',
    quantity: '1',
    message: '',
  });

  // Admin state
  const [adminQueue, setAdminQueue] = useState<{
    pendingItems: InventoryItem[];
    inquiries: Array<Record<string, unknown>>;
    pendingSuppliers: SupplierRow[];
    duplicates: Array<Record<string, unknown>>;
  } | null>(null);
  const [importJson, setImportJson] = useState('');
  const [importPreview, setImportPreview] = useState<{
    dryRun: boolean;
    accepted: number;
    skipped: number;
    duplicates: number;
    preview: Array<{ product_name: string; status: string; reason?: string }>;
  } | null>(null);
  const [probeBusy, setProbeBusy] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const toast = useCallback(
    (msg: string) => {
      onNotify?.(msg);
    },
    [onNotify],
  );

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError(null);
    try {
      const r = await fetch('/api/parts-universe/summary');
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Could not load Motor Parts Universe.');
      setSummary(d as SummaryPayload);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Unable to reach inventory engine.');
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadInventory = useCallback(async () => {
    setInvLoading(true);
    try {
      const qs = new URLSearchParams();
      if (invSearch.trim()) qs.set('q', invSearch.trim());
      if (invDept !== 'all') qs.set('department', invDept);
      if (invBrand !== 'all') qs.set('brand', invBrand);
      if (invCity !== 'all') qs.set('city', invCity);
      if (invBucket !== 'all') qs.set('bucket', invBucket);
      if (invCondition !== 'all') qs.set('condition', invCondition);
      qs.set('sort', invSort);
      const r = await fetch(`/api/parts-universe/inventory?${qs.toString()}`);
      const d = await r.json();
      if (r.ok && d?.ok) {
        setInvItems(d.items || []);
        setInvTotal(Number(d.total || 0));
      }
    } finally {
      setInvLoading(false);
    }
  }, [invSearch, invDept, invBrand, invCity, invBucket, invCondition, invSort]);

  const loadCompat = useCallback(async () => {
    const qs = new URLSearchParams();
    if (compatBrand !== 'all') qs.set('brand', compatBrand);
    if (compatModelQuery.trim()) qs.set('model', compatModelQuery.trim());
    const r = await fetch(`/api/parts-universe/compatibility?${qs.toString()}`);
    const d = await r.json();
    if (r.ok && d?.ok) setCompatRows(d.records || []);
  }, [compatBrand, compatModelQuery]);

  const loadSuppliers = useCallback(async () => {
    const qs = new URLSearchParams();
    if (supCity !== 'all') qs.set('city', supCity);
    const r = await fetch(`/api/parts-universe/suppliers?${qs.toString()}`);
    const d = await r.json();
    if (r.ok && d?.ok) setSuppliers(d.suppliers || []);
  }, [supCity]);

  const loadAdminQueue = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const r = await fetch('/api/parts-universe/admin/queue', { headers: authHeaders });
      const d = await r.json();
      if (r.ok && d?.ok) setAdminQueue(d);
    } catch {
      // silent if unauthorized
    }
  }, [isAdmin, authHeaders]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (tab === 'inventory') void loadInventory();
    if (tab === 'compatibility') void loadCompat();
    if (tab === 'suppliers') void loadSuppliers();
    if (tab === 'automation' && isAdmin) void loadAdminQueue();
  }, [tab, loadInventory, loadCompat, loadSuppliers, loadAdminQueue, isAdmin]);

  const handleSubmitPart = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitBusy(true);
    try {
      const r = await fetch('/api/parts-universe/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...submitForm,
          listed_price: submitForm.listed_price ? Number(submitForm.listed_price) : null,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Submission failed.');
      toast(d.duplicateFlagged ? 'Submitted (flagged for duplicate check).' : 'Genuine stock submitted for review.');
      setSubmitForm((prev) => ({ ...prev, product_name: '', sku_code: '', oem_part_number: '', listed_price: '' }));
      void loadSummary();
      void loadInventory();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit part.');
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleSubmitSourcingRequest = async (e: FormEvent) => {
    e.preventDefault();
    setReqBusy(true);
    try {
      const r = await fetch('/api/parts-universe/sourcing-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...reqForm,
          quantity: Number(reqForm.quantity) || 1,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Request failed.');
      toast('Sourcing request posted for Ethiopian suppliers.');
      setReqForm((prev) => ({ ...prev, part_requested: '', vehicle_model: '', message: '' }));
      void loadSummary();
      void loadInventory();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setReqBusy(false);
    }
  };

  const handleRegisterSupplier = async (e: FormEvent) => {
    e.preventDefault();
    setSupBusy(true);
    try {
      const r = await fetch('/api/parts-universe/suppliers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supForm),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Registration failed.');
      toast('Supplier submitted to directory review queue.');
      setSupForm({
        business_name: '',
        supplier_type: 'retailer',
        city: 'Addis Ababa',
        region_or_area: '',
        brands_carried: '',
        website_url: '',
        public_contact_label: '',
      });
      void loadSuppliers();
      void loadSummary();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to register supplier.');
    } finally {
      setSupBusy(false);
    }
  };

  const handleSendInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!inquiryTarget) return;
    try {
      const r = await fetch('/api/parts-universe/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_uid: inquiryTarget.item_uid,
          part_requested: inquiryTarget.product_name,
          vehicle_model: inquiryTarget.compatible_models,
          requester_name: inqForm.requester_name,
          requester_city: inqForm.requester_city,
          quantity: Number(inqForm.quantity) || 1,
          message: inqForm.message,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Inquiry failed.');
      toast('Inquiry sent to FINDIT sourcing desk.');
      setInquiryTarget(null);
      setInqForm({ requester_name: '', requester_city: 'Addis Ababa', quantity: '1', message: '' });
      void loadSummary();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to send inquiry.');
    }
  };

  const handleRunProbe = async () => {
    setProbeBusy(true);
    try {
      const r = await fetch('/api/parts-universe/admin/run-probe', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({}),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Probe requires admin access.');
      toast('Safe robots/reachability check completed.');
      void loadSummary();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Probe failed.');
    } finally {
      setProbeBusy(false);
    }
  };

  const handleBatchImport = async (dryRun: boolean) => {
    try {
      const parsed = JSON.parse(importJson);
      const items = Array.isArray(parsed) ? parsed : parsed.items;
      if (!Array.isArray(items)) throw new Error('Paste a JSON array of spare-part records.');
      const r = await fetch('/api/parts-universe/admin/import', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ items, dryRun }),
      });
      const d = await r.json();
      if (!r.ok || !d?.ok) throw new Error(d?.error || 'Import failed.');
      setImportPreview(d);
      if (!dryRun) {
        toast(`Imported ${d.accepted} authorized records.`);
        void loadSummary();
        void loadInventory();
        void loadAdminQueue();
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invalid JSON format.');
    }
  };

  const handleAdminModerate = async (itemUid: string, updates: Record<string, unknown>) => {
    const r = await fetch(`/api/parts-universe/admin/items/${encodeURIComponent(itemUid)}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(updates),
    });
    const d = await r.json();
    if (r.ok && d?.ok) {
      toast('Inventory status updated.');
      void loadAdminQueue();
      void loadSummary();
      void loadInventory();
    } else {
      toast(d?.error || 'Update denied.');
    }
  };

  const deptLabel = (slug: string) =>
    summary?.departments.find((d) => d.slug === slug)?.name_en || slug;

  const jumpToInventoryPart = (deptSlug: string, partName?: string) => {
    setInvDept(deptSlug);
    setInvSearch(partName || '');
    setTab('inventory');
  };

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F7F4EE]">
      {/* Slim Return Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs tracking-wide text-[#9EA8A1] hover:text-[#F7F4EE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isAm ? 'ወደ FINDIT መነሻ ተመለስ' : 'Back to FINDIT Marketplace'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[#9EA8A1]">
          <button
            type="button"
            onClick={onOpenArbaMinchParts}
            className="hover:text-[#DFC48C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Arba Minch Parts Hub
          </button>
          <button
            type="button"
            onClick={onOpenJijiScout}
            className="hover:text-[#6FB5AC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Motorcycle Scout
          </button>
          <button
            type="button"
            onClick={onOpenMotorExchange}
            className="hover:text-[#F7F4EE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Motor Exchange
          </button>
        </div>
      </div>

      {/* Architectural Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-6">
            <p className="text-xs tracking-[0.22em] text-[#C5A059] uppercase">
              {isAm ? 'FINDIT ሞተር እና ተንቀሳቃሽነት' : 'FINDIT Motor & Mobility · Ethiopia'}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#F7F4EE] leading-[1.08] [text-wrap:balance]">
              FINDIT Motor Parts Universe
            </h1>
            <p className="text-sm sm:text-base tracking-wide text-[#DFC48C]">
              Every part. Every brand. Every connection.
            </p>
            <p className="text-sm text-[#A9B4AD] max-w-xl leading-relaxed">
              {isAm
                ? 'በ12 ዋና ዋና ክፍሎች እና 144 የመለዋወጫ ምድቦች የተዘጋጀ የኢትዮጵያ እውነተኛ የሞተርሳይክል መለዋወጫ ገበያ። ያልተረጋገጡ ወይም የውሸት እቃዎች አይታዩም።'
                : 'Ethiopia’s spare-parts discovery, fitment verification, and wholesale trading network across 12 departments and 144 part categories. Built to scale past 10,000 SKUs while refusing fabricated stock — every live listing traces to a real supplier or public source.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTab('departments')}
                className="px-6 py-3 bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold tracking-wide rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore 12 Departments
              </button>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className="px-6 py-3 border border-white/20 hover:border-[#DFC48C]/60 text-[#F7F4EE] text-xs font-medium tracking-wide rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Submit Genuine Stock
              </button>
              <button
                type="button"
                onClick={() => setTab('suppliers')}
                className="px-4 py-3 text-[#6FB5AC] hover:text-[#F7F4EE] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <span>Supplier Registry</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden bg-[#101713] border border-white/10">
            {!heroImgFailed ? (
              <img
                src={mpuHeroAsset}
                alt="Precision motorcycle spare parts on honed dark basalt stone"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#9EA8A1] bg-gradient-to-br from-[#101713] to-[#0B100D]">
                <Wrench className="w-10 h-10 text-[#C5A059]" />
                <span className="text-xs">FINDIT Motor Parts Universe</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D]/80 via-[#0B100D]/15 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4 text-xs text-[#EAE6DE]">
              <div>
                <p className="text-[#DFC48C] font-medium">Zero Fabricated Inventory Policy</p>
                <p className="text-[#B8C0BA] mt-0.5">
                  Catalog target: 1,000+ sourced · 10,000 SKU architecture
                </p>
              </div>
              <span className="font-mono tabular-nums text-[#F7F4EE]">
                {summary ? `${summary.target.actualGenuineListings} live` : 'Loading'}
              </span>
            </div>
          </div>
        </div>

        {/* Full-Width Live KPI Strip (Strict Real DB Numbers) */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-px bg-white/10 border border-white/10 rounded-xl overflow-hidden mt-10">
          {[
            { label: 'Departments', value: summary ? summary.kpis.departmentsCount : 12 },
            { label: 'Part Categories', value: summary ? summary.kpis.subcategoriesCount : 144 },
            { label: 'Supported Brands', value: summary ? summary.kpis.brandsCount : 15 },
            { label: 'Sources Tracked', value: summary ? summary.kpis.sourcesRegistered : '—' },
            { label: 'Directory Suppliers', value: summary ? summary.kpis.suppliersDirectory : '—' },
            {
              label: 'Genuine Live Items',
              value: summary ? summary.target.actualGenuineListings : '—',
              accent: true,
            },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#101713] px-5 py-4">
              <p className="text-[11px] text-[#8C968F]">{stat.label}</p>
              <p
                className={`mt-1 font-mono text-2xl font-medium tabular-nums ${
                  stat.accent ? 'text-[#DFC48C]' : 'text-[#F7F4EE]'
                }`}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Honest Error Banner */}
        {summaryError && (
          <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {summaryError}
            </span>
            <button type="button" onClick={loadSummary} className="underline cursor-pointer">
              Retry
            </button>
          </div>
        )}
      </section>

      {/* Primary Workspace Navigation Tabs */}
      <div className="sticky top-0 z-20 bg-[#0B100D]/95 backdrop-blur-md border-y border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex items-center gap-1 overflow-x-auto py-2">
          {(
            [
              ['departments', '12 Departments'],
              ['inventory', 'Live Inventory'],
              ['compatibility', 'Brands & Fitment'],
              ['suppliers', 'Suppliers & Sources'],
              ['submit', 'Submit & Request'],
              ['automation', 'Automation & Admin'],
            ] as Array<[UniverseTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-[#18251E] text-[#DFC48C] border border-[#C5A059]/40'
                  : 'text-[#9EA8A1] hover:text-[#F7F4EE] border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-10">
        {loadingSummary && !summary && (
          <div className="py-16 text-center text-sm text-[#8C968F]">Loading Motor Parts Universe…</div>
        )}

        {/* 1. 12 COMPREHENSIVE DEPARTMENTS */}
        {tab === 'departments' && summary && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE]">
                  Complete Spare-Parts Taxonomy
                </h2>
                <p className="text-sm text-[#9EA8A1] mt-1">
                  Departments A through L · {summary.kpis.subcategoriesCount} specialized component types across petrol, three-wheeler, and electric motorcycles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('inventory')}
                className="text-xs text-[#DFC48C] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                View all live inventory records →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {summary.departments.map((dept) => {
                const isOpen = expandedDept === dept.slug;
                return (
                  <article
                    key={dept.slug}
                    className="rounded-xl bg-[#101713] border border-white/10 overflow-hidden flex flex-col transition-colors hover:border-[#C5A059]/35"
                  >
                    <div className="relative h-40 bg-[#0D1310] overflow-hidden">
                      <img
                        src={DEPT_IMAGE_MAP[dept.slug] || mpuHeroAsset}
                        alt={dept.name_en}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#101713] via-[#101713]/35 to-transparent" />
                      <div className="absolute bottom-3 left-5 right-5 flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-mono text-[#DFC48C]">Department {dept.code}</span>
                        <span className="font-mono tabular-nums text-[#C9D1CC]">
                          {dept.partCount} parts · {dept.liveItemCount} live
                        </span>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#F7F4EE]">
                          {isAm ? dept.name_am : dept.name_en}
                        </h3>
                        <p className="text-xs text-[#9EA8A1] mt-1 leading-relaxed">{dept.description}</p>
                      </div>

                      <div className="mt-auto pt-3 border-t border-white/8 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedDept(isOpen ? null : dept.slug)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#C9D1CC] hover:text-[#DFC48C] cursor-pointer"
                        >
                          <span>{isOpen ? 'Hide components' : `Inspect ${dept.partCount} components`}</span>
                          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToInventoryPart(dept.slug)}
                          className="text-xs text-[#6FB5AC] hover:underline cursor-pointer"
                        >
                          Browse stock
                        </button>
                      </div>

                      {isOpen && (
                        <ul className="pt-3 border-t border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#B8C0BA]">
                          {dept.parts.map((part) => (
                            <li key={part}>
                              <button
                                type="button"
                                onClick={() => jumpToInventoryPart(dept.slug, part)}
                                className="text-left hover:text-[#DFC48C] transition-colors cursor-pointer"
                              >
                                {part}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. LIVE INVENTORY (6 SEPARATED BUCKETS, ZERO FAKE ITEMS) */}
        {tab === 'inventory' && summary && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE]">
                  Live Spare-Parts Inventory
                </h2>
                <p className="text-xs text-[#9EA8A1] mt-1">
                  Strict separation between verified available stock, supplier-confirmed records, unverified ads, and sourcing requests.
                </p>
              </div>
              <button
                type="button"
                onClick={loadInventory}
                className="inline-flex items-center gap-2 text-xs text-[#9EA8A1] hover:text-[#F7F4EE] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>

            {/* 6-Bucket Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 bg-[#101713] p-1.5 rounded-xl border border-white/10">
              {(
                [
                  ['all', `All Active (${summary.target.actualGenuineListings - (summary.buckets.archived || 0)})`],
                  ['verified_available', `Verified Available (${summary.buckets.verified_available || 0})`],
                  ['supplier_confirmed', `Supplier Confirmed (${summary.buckets.supplier_confirmed || 0})`],
                  ['unverified_public_ad', `Unverified Ads (${summary.buckets.unverified_public_ad || 0})`],
                  ['sourcing_request', `Sourcing Requests (${summary.buckets.sourcing_request || 0})`],
                  ['out_of_stock', `Out of Stock (${summary.buckets.out_of_stock || 0})`],
                  ['archived', `Archived (${summary.buckets.archived || 0})`],
                ] as Array<[string, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInvBucket(key)}
                  className={`px-3 py-1.5 text-xs rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                    invBucket === key
                      ? 'bg-[#C5A059] text-[#0B100D] font-semibold'
                      : 'text-[#9EA8A1] hover:text-[#F7F4EE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Filter Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2 relative">
                <Search className="w-4 h-4 text-[#8C968F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Part name, OEM code, SKU, or bike model…"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE] placeholder-[#6E7872] focus:outline-none focus:border-[#C5A059]/60"
                />
              </div>
              <select
                value={invDept}
                onChange={(e) => setInvDept(e.target.value)}
                aria-label="Department filter"
                className="px-3 py-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
              >
                <option value="all">All Departments</option>
                {summary.departments.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.code}. {d.name_en}
                  </option>
                ))}
              </select>
              <select
                value={invBrand}
                onChange={(e) => setInvBrand(e.target.value)}
                aria-label="Brand filter"
                className="px-3 py-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
              >
                <option value="all">All Brands</option>
                {summary.brands.map((b) => (
                  <option key={b.brand} value={b.brand}>
                    {b.brand}
                  </option>
                ))}
              </select>
              <select
                value={invCity}
                onChange={(e) => setInvCity(e.target.value)}
                aria-label="City filter"
                className="px-3 py-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
              >
                <option value="all">All Cities</option>
                {summary.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  value={invCondition}
                  onChange={(e) => setInvCondition(e.target.value)}
                  aria-label="Condition filter"
                  className="w-1/2 px-2 py-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  <option value="all">Any Cond.</option>
                  <option value="new">New</option>
                  <option value="used">Used</option>
                  <option value="refurbished">Refurb.</option>
                </select>
                <select
                  value={invSort}
                  onChange={(e) => setInvSort(e.target.value)}
                  aria-label="Sort inventory"
                  className="w-1/2 px-2 py-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  <option value="verified_first">Verified</option>
                  <option value="newest">Newest</option>
                  <option value="price_asc">Low–High</option>
                  <option value="price_desc">High–Low</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#8C968F] tabular-nums">
              <span>Showing {invItems.length} of {invTotal} genuine database records</span>
              <span>Target: 1,000+ sourced · 0 fabricated</span>
            </div>

            {invLoading ? (
              <div className="py-12 text-center text-xs text-[#8C968F]">Querying inventory database…</div>
            ) : invItems.length === 0 ? (
              <div className="rounded-xl bg-[#101713] border border-white/10 p-10 text-center space-y-4">
                <PackageSearch className="w-8 h-8 text-[#C5A059] mx-auto" />
                <div className="max-w-lg mx-auto space-y-2">
                  <h3 className="text-base font-semibold text-[#F7F4EE]">
                    No genuine listings match this view yet
                  </h3>
                  <p className="text-xs text-[#9EA8A1] leading-relaxed">
                    FINDIT Motor Parts Universe never fabricates stock counts or copies protected marketplace pages.
                    Jiji Ethiopia currently blocks automated access (HTTP 403 Cloudflare challenge), so new inventory enters through verified supplier uploads, authorized feeds, and mechanic sourcing requests.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab('submit')}
                    className="px-5 py-2.5 bg-[#C5A059] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Submit Genuine Stock / Request Part
                  </button>
                  <button
                    type="button"
                    onClick={onOpenArbaMinchParts}
                    className="px-5 py-2.5 border border-white/15 text-[#EAE6DE] text-xs rounded-lg cursor-pointer"
                  >
                    Open Existing Arba Minch Catalog
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {invItems.map((item) => (
                  <article
                    key={item.item_uid}
                    className="rounded-xl bg-[#101713] border border-white/10 overflow-hidden flex flex-col"
                  >
                    <div className="h-44 bg-[#0D1310] flex items-center justify-center overflow-hidden border-b border-white/8">
                      {item.public_image_url ? (
                        <img
                          src={item.public_image_url}
                          alt={item.product_name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-[#6E7872] px-4 text-center">
                          <ImageOff className="w-6 h-6" />
                          <span className="text-[11px]">
                            {item.image_permission_status === 'pending_permission'
                              ? 'Photo awaiting supplier permission'
                              : 'No authorized photograph yet'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col gap-3">
                      <div className="text-[11px] text-[#9EA8A1] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[#DFC48C]">
                          {BUCKET_LABELS[item.inventory_bucket] || item.inventory_bucket}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.condition}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.city}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#F7F4EE] leading-snug">
                        {item.product_name}
                      </h3>
                      <p className="text-xs text-[#9EA8A1]">
                        {deptLabel(item.department_slug)} / {item.part_subcategory}
                      </p>
                      <div className="text-xs text-[#B8C0BA] space-y-1 pt-1">
                        <div>Brand: <span className="text-[#F7F4EE]">{item.brand}</span></div>
                        <div>Fitment: <span className="text-[#F7F4EE]">{item.compatible_models}</span></div>
                        <div className="font-mono text-[11px] text-[#8C968F]">
                          SKU: {item.sku_code} · OEM: {item.oem_part_number}
                        </div>
                        <div className="text-[11px] text-[#8C968F]">
                          {item.compatibility_verified ? 'Fitment verified' : 'Fitment pending human verification'}
                        </div>
                      </div>
                      <div className="mt-auto pt-4 border-t border-white/8 flex items-center justify-between gap-3">
                        <span className="font-mono text-sm font-medium tabular-nums text-[#F7F4EE]">
                          {fmtPrice(item.listed_price, item.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setInquiryTarget(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#18251E] hover:bg-[#22342A] border border-[#C5A059]/35 text-[#DFC48C] text-xs rounded-lg cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Inquire
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. BRANDS & COMPATIBILITY DATABASE */}
        {tab === 'compatibility' && summary && (
          <div className="space-y-8">
            <div className="border-b border-white/10 pb-5">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE]">
                Brand &amp; Model Compatibility Database
              </h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                We never assume a part fits every motorcycle. Unconfirmed OEM fitments remain explicitly flagged for human verification.
              </p>
            </div>

            {/* Brand Matrix */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {summary.brands.slice(0, 4).map((b) => (
                <div key={b.brand} className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-lg font-semibold text-[#F7F4EE]">{b.brand}</h3>
                    <span className="text-xs text-[#8C968F]">{b.origin} · {b.models.length} model lines</span>
                  </div>
                  <div className="divide-y divide-white/6 text-xs">
                    {b.models.map((m) => (
                      <div key={m.model} className="py-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCompatBrand(b.brand);
                            setCompatModelQuery(m.model.split(' ')[0]);
                          }}
                          className="text-[#EAE6DE] hover:text-[#DFC48C] text-left cursor-pointer"
                        >
                          {m.model}
                        </button>
                        <span className="font-mono text-[11px] text-[#8C968F] tabular-nums">
                          {m.engine_cc} · {m.year_range}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Additional Supported Brands */}
            <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#F7F4EE]">Additional Supported Brands in Ethiopia</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                {summary.brands.slice(4).map((b) => (
                  <button
                    key={b.brand}
                    type="button"
                    onClick={() => {
                      setCompatBrand(b.brand);
                      setCompatModelQuery('');
                    }}
                    className="text-left py-2 border-b border-white/8 hover:border-[#C5A059]/50 cursor-pointer"
                  >
                    <p className="font-medium text-[#F7F4EE]">{b.brand}</p>
                    <p className="text-[11px] text-[#8C968F] mt-0.5">{b.models[0]?.model}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Searchable Fitment Notes Table */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={compatBrand}
                  onChange={(e) => setCompatBrand(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  <option value="all">All Brands</option>
                  {summary.brands.map((b) => (
                    <option key={b.brand} value={b.brand}>{b.brand}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={compatModelQuery}
                  onChange={(e) => setCompatModelQuery(e.target.value)}
                  placeholder="Filter model (e.g. Boxer, Pulsar, Apache, HLX)…"
                  className="px-3 py-2 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE] min-w-[240px]"
                />
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#101713]">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-white/10 text-[#8C968F]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Brand / Model</th>
                      <th className="py-3 px-4 font-medium">Year &amp; CC</th>
                      <th className="py-3 px-4 font-medium">Part Category</th>
                      <th className="py-3 px-4 font-medium">OEM / Alt Number</th>
                      <th className="py-3 px-4 font-medium">Fitment Notes &amp; Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {compatRows.map((c) => (
                      <tr key={c.compat_uid}>
                        <td className="py-3 px-4 text-[#F7F4EE] font-medium">
                          {c.brand} {c.model}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#B8C0BA] tabular-nums">
                          {c.model_year} · {c.engine_cc}
                        </td>
                        <td className="py-3 px-4 text-[#C9D1CC]">{c.part_category}</td>
                        <td className="py-3 px-4 font-mono text-[#9EA8A1]">
                          {c.oem_part_number}
                          <div className="text-[11px] text-[#7D8780]">{c.alt_part_numbers}</div>
                        </td>
                        <td className="py-3 px-4 text-[#B8C0BA]">
                          <div>{c.fitment_notes}</div>
                          <div className="text-[11px] mt-1 text-[#DFC48C]">
                            {c.verification_status === 'verified'
                              ? 'Verified fitment'
                              : 'Unconfirmed — requires human verification'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 4. SUPPLIER DISCOVERY REGISTRY & ETHIOPIAN DISTRIBUTORS */}
        {tab === 'suppliers' && summary && (
          <div className="space-y-10">
            <div className="border-b border-white/10 pb-5">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE]">
                Ethiopian Source Discovery Registry
              </h2>
              <p className="text-xs text-[#9EA8A1] mt-1">
                Every source reflects real live HTTP &amp; robots.txt checks performed by the FINDIT discovery engine. Access blocks are strictly honored.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#101713]">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-white/10 text-[#8C968F]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Source / Website</th>
                    <th className="py-3 px-4 font-medium">HTTP Check</th>
                    <th className="py-3 px-4 font-medium">Method &amp; Permission</th>
                    <th className="py-3 px-4 font-medium">Robots / Audit Note</th>
                    <th className="py-3 px-4 font-medium">Last Checked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {summary.sources.map((s) => (
                    <tr key={s.source_key}>
                      <td className="py-3 px-4">
                        <a
                          href={s.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[#F7F4EE] hover:text-[#DFC48C] inline-flex items-center gap-1"
                        >
                          {s.website_name}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <div className="text-[11px] text-[#8C968F]">{s.supplier_name} · {s.city}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <span
                          className={
                            s.last_check_status === 'ok'
                              ? 'text-[#6FB5AC]'
                              : s.last_check_status === 'blocked'
                                ? 'text-amber-300'
                                : 'text-[#9EA8A1]'
                          }
                        >
                          {s.last_http_status ?? '—'} · {s.last_check_status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#C9D1CC]">
                        <div>{s.collection_method.replace(/_/g, ' ')}</div>
                        <div className="text-[11px] text-[#8C968F]">{s.permission_status.replace(/_/g, ' ')}</div>
                      </td>
                      <td className="py-3 px-4 text-[#A9B4AD] max-w-xs">{s.robots_note}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#8C968F] tabular-nums">
                        {fmtDate(s.last_checked_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Directory-Identified Suppliers + Onboarding Form */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-lg font-semibold text-[#F7F4EE]">Ethiopian Supplier Network</h3>
                  <select
                    value={supCity}
                    onChange={(e) => setSupCity(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-[#F7F4EE]"
                  >
                    <option value="all">All Cities</option>
                    {summary.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[#101713]">
                  {suppliers.map((sup) => (
                    <div key={sup.supplier_uid} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-[#F7F4EE]">{sup.business_name}</h4>
                        <p className="text-xs text-[#9EA8A1]">
                          {sup.city} · {sup.region_or_area} · {sup.brands_carried}
                        </p>
                        <p className="text-[11px] text-[#8C968F]">
                          Depts: {sup.specialty_departments} · {sup.public_contact_label}
                        </p>
                      </div>
                      <span className="text-xs text-[#DFC48C] whitespace-nowrap shrink-0">
                        {sup.verification_status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleRegisterSupplier}
                className="lg:col-span-5 rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#DFC48C]">
                  <Store className="w-4 h-4" />
                  <h3 className="text-sm font-semibold text-[#F7F4EE]">Register Spare-Parts Supplier</h3>
                </div>
                <p className="text-xs text-[#9EA8A1]">
                  Importers, wholesalers, and regional retailers can join the verified directory for direct buyer orders.
                </p>
                <input
                  required
                  type="text"
                  value={supForm.business_name}
                  onChange={(e) => setSupForm({ ...supForm, business_name: e.target.value })}
                  placeholder="Business / Shop Name"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={supForm.supplier_type}
                    onChange={(e) => setSupForm({ ...supForm, supplier_type: e.target.value })}
                    className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                  >
                    <option value="official_distributor">Official Distributor</option>
                    <option value="importer_wholesaler">Importer / Wholesaler</option>
                    <option value="retailer">Spare-Parts Shop</option>
                    <option value="workshop">Mechanic Workshop</option>
                  </select>
                  <select
                    value={supForm.city}
                    onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
                    className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                  >
                    {summary.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <input
                  type="text"
                  value={supForm.region_or_area}
                  onChange={(e) => setSupForm({ ...supForm, region_or_area: e.target.value })}
                  placeholder="Area / Market (e.g. Merkato, Kirkos, Secha)"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  type="text"
                  value={supForm.brands_carried}
                  onChange={(e) => setSupForm({ ...supForm, brands_carried: e.target.value })}
                  placeholder="Brands (e.g. Bajaj, TVS, Lifan, EV)"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  type="url"
                  value={supForm.website_url}
                  onChange={(e) => setSupForm({ ...supForm, website_url: e.target.value })}
                  placeholder="Website URL (optional)"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <button
                  type="submit"
                  disabled={supBusy}
                  className="w-full py-2.5 bg-[#C5A059] hover:bg-[#DFC48C] disabled:opacity-60 text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {supBusy ? 'Submitting…' : 'Submit to Supplier Directory'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 5. SUBMIT GENUINE STOCK & MECHANIC SOURCING REQUEST */}
        {tab === 'submit' && summary && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <form
              onSubmit={handleSubmitPart}
              className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-[#DFC48C]">
                <Upload className="w-4 h-4" />
                <h2 className="text-lg font-semibold text-[#F7F4EE]">Upload Genuine Supplier Stock</h2>
              </div>
              <p className="text-xs text-[#9EA8A1]">
                Submitted items enter the Supplier-Confirmed review queue and never display as Verified Available until approved.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={submitForm.product_name}
                  onChange={(e) => setSubmitForm({ ...submitForm, product_name: e.target.value })}
                  placeholder="Part name (e.g. Bajaj Boxer 150 Cylinder Kit)"
                  className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <select
                  value={submitForm.department_slug}
                  onChange={(e) => {
                    const dept = summary.departments.find((d) => d.slug === e.target.value);
                    setSubmitForm({
                      ...submitForm,
                      department_slug: e.target.value,
                      part_subcategory: dept?.parts[0] || 'General component',
                    });
                  }}
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  {summary.departments.map((d) => (
                    <option key={d.slug} value={d.slug}>{d.code}. {d.name_en}</option>
                  ))}
                </select>
                <input
                  value={submitForm.part_subcategory}
                  onChange={(e) => setSubmitForm({ ...submitForm, part_subcategory: e.target.value })}
                  placeholder="Subcategory"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <select
                  value={submitForm.brand}
                  onChange={(e) => setSubmitForm({ ...submitForm, brand: e.target.value })}
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  {summary.brands.map((b) => <option key={b.brand} value={b.brand}>{b.brand}</option>)}
                </select>
                <input
                  value={submitForm.compatible_models}
                  onChange={(e) => setSubmitForm({ ...submitForm, compatible_models: e.target.value })}
                  placeholder="Compatible models (e.g. Boxer BM150 UG)"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  value={submitForm.oem_part_number}
                  onChange={(e) => setSubmitForm({ ...submitForm, oem_part_number: e.target.value })}
                  placeholder="OEM Part Number (optional)"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  value={submitForm.sku_code}
                  onChange={(e) => setSubmitForm({ ...submitForm, sku_code: e.target.value })}
                  placeholder="SKU Code (optional)"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  type="number"
                  min="1"
                  value={submitForm.listed_price}
                  onChange={(e) => setSubmitForm({ ...submitForm, listed_price: e.target.value })}
                  placeholder="Price"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <div className="flex gap-2">
                  <select
                    value={submitForm.currency}
                    onChange={(e) => setSubmitForm({ ...submitForm, currency: e.target.value })}
                    className="w-1/2 px-2 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                  >
                    <option value="ETB">ETB</option>
                    <option value="USD">USD</option>
                  </select>
                  <select
                    value={submitForm.condition}
                    onChange={(e) => setSubmitForm({ ...submitForm, condition: e.target.value })}
                    className="w-1/2 px-2 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                  >
                    <option value="new">New</option>
                    <option value="used">Used</option>
                    <option value="refurbished">Refurb.</option>
                  </select>
                </div>
                <input
                  required
                  value={submitForm.supplier_name}
                  onChange={(e) => setSubmitForm({ ...submitForm, supplier_name: e.target.value })}
                  placeholder="Supplier / Shop Name"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <select
                  value={submitForm.city}
                  onChange={(e) => setSubmitForm({ ...submitForm, city: e.target.value })}
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  {summary.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input
                  type="url"
                  value={submitForm.source_url}
                  onChange={(e) => setSubmitForm({ ...submitForm, source_url: e.target.value })}
                  placeholder="Source URL (optional)"
                  className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  type="url"
                  value={submitForm.image_url}
                  onChange={(e) => setSubmitForm({ ...submitForm, image_url: e.target.value })}
                  placeholder="Authorized Photo URL (optional)"
                  className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#9EA8A1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={submitForm.owns_photo_permission}
                  onChange={(e) => setSubmitForm({ ...submitForm, owns_photo_permission: e.target.checked })}
                  className="mt-0.5"
                />
                <span>I confirm I own or hold explicit permission to publish the photo URL provided.</span>
              </label>

              <button
                type="submit"
                disabled={submitBusy}
                className="w-full py-3 bg-[#C5A059] hover:bg-[#DFC48C] disabled:opacity-60 text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer"
              >
                {submitBusy ? 'Submitting…' : 'Submit Genuine Inventory Record'}
              </button>
            </form>

            <form
              onSubmit={handleSubmitSourcingRequest}
              className="rounded-xl bg-[#101713] border border-white/10 p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-[#6FB5AC]">
                <Wrench className="w-4 h-4" />
                <h2 className="text-lg font-semibold text-[#F7F4EE]">Mechanic / Buyer Sourcing Request</h2>
              </div>
              <p className="text-xs text-[#9EA8A1]">
                Can’t find a rare part in Ethiopia? Post it here so wholesalers identify missing inventory opportunities and quote directly.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={reqForm.requester_name}
                  onChange={(e) => setReqForm({ ...reqForm, requester_name: e.target.value })}
                  placeholder="Your name or workshop"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <select
                  value={reqForm.city}
                  onChange={(e) => setReqForm({ ...reqForm, city: e.target.value })}
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  {summary.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input
                  required
                  value={reqForm.part_requested}
                  onChange={(e) => setReqForm({ ...reqForm, part_requested: e.target.value })}
                  placeholder="Exact part needed (e.g. Apache RTR 180 stator coil)"
                  className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <select
                  value={reqForm.brand}
                  onChange={(e) => setReqForm({ ...reqForm, brand: e.target.value })}
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  {summary.brands.map((b) => <option key={b.brand} value={b.brand}>{b.brand}</option>)}
                </select>
                <input
                  value={reqForm.vehicle_model}
                  onChange={(e) => setReqForm({ ...reqForm, vehicle_model: e.target.value })}
                  placeholder="Model & Year"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <input
                  type="number"
                  min="1"
                  value={reqForm.quantity}
                  onChange={(e) => setReqForm({ ...reqForm, quantity: e.target.value })}
                  placeholder="Qty"
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
                <select
                  value={reqForm.department_slug}
                  onChange={(e) => setReqForm({ ...reqForm, department_slug: e.target.value })}
                  className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                >
                  {summary.departments.map((d) => <option key={d.slug} value={d.slug}>{d.code}. {d.name_en}</option>)}
                </select>
                <textarea
                  rows={3}
                  value={reqForm.message}
                  onChange={(e) => setReqForm({ ...reqForm, message: e.target.value })}
                  placeholder="Notes, OEM code stamped on old part, or preferred delivery route…"
                  className="sm:col-span-2 px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
                />
              </div>

              <button
                type="submit"
                disabled={reqBusy}
                className="w-full py-3 bg-[#18251E] hover:bg-[#22342A] border border-[#6FB5AC]/45 text-[#6FB5AC] text-xs font-semibold rounded-lg cursor-pointer"
              >
                {reqBusy ? 'Posting…' : 'Post Sourcing Request'}
              </button>
            </form>
          </div>
        )}

        {/* 6. AUTOMATION ENGINE, DAILY METRICS & ADMIN CONTROLS */}
        {tab === 'automation' && summary && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EE]">
                  Persistent Update Engine &amp; Audit Logs
                </h2>
                <p className="text-xs text-[#9EA8A1] mt-1">
                  Runs server-side every {summary.worker.scheduler_interval_minutes || '30'} minutes with exponential backoff — independent of keeping this browser open.
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={probeBusy}
                  onClick={handleRunProbe}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#C5A059] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${probeBusy ? 'animate-spin' : ''}`} />
                  Run Safe Source Check
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl bg-[#101713] border border-white/10 p-4">
                <p className="text-[11px] text-[#8C968F]">Worker State</p>
                <p className="mt-1 font-mono text-sm text-[#6FB5AC]">{summary.worker.worker_status || 'idle_ready'}</p>
              </div>
              <div className="rounded-xl bg-[#101713] border border-white/10 p-4">
                <p className="text-[11px] text-[#8C968F]">Last Check</p>
                <p className="mt-1 font-mono text-xs text-[#EAE6DE] tabular-nums">{fmtDate(summary.worker.last_run_at)}</p>
              </div>
              <div className="rounded-xl bg-[#101713] border border-white/10 p-4">
                <p className="text-[11px] text-[#8C968F]">Next Scheduled Check</p>
                <p className="mt-1 font-mono text-xs text-[#EAE6DE] tabular-nums">{fmtDate(summary.worker.next_run_at)}</p>
              </div>
              <div className="rounded-xl bg-[#101713] border border-white/10 p-4">
                <p className="text-[11px] text-[#8C968F]">Genuine New Today</p>
                <p className="mt-1 font-mono text-lg text-[#DFC48C] tabular-nums">{summary.kpis.newToday}</p>
              </div>
            </div>

            {/* Genuine Daily Metrics Table */}
            <div className="rounded-xl bg-[#101713] border border-white/10 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-white/10 text-[#8C968F]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">New Listings</th>
                    <th className="py-3 px-4 font-medium">Supplier Uploads</th>
                    <th className="py-3 px-4 font-medium">Sourcing Requests</th>
                    <th className="py-3 px-4 font-medium">Checks OK / Failed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 font-mono tabular-nums">
                  {summary.dailyMetrics.map((m) => (
                    <tr key={String(m.metric_date)}>
                      <td className="py-2.5 px-4 text-[#F7F4EE]">{String(m.metric_date)}</td>
                      <td className="py-2.5 px-4 text-[#DFC48C]">{Number(m.new_listings_added || 0)}</td>
                      <td className="py-2.5 px-4 text-[#C9D1CC]">{Number(m.supplier_submissions || 0)}</td>
                      <td className="py-2.5 px-4 text-[#6FB5AC]">{Number(m.sourcing_requests || 0)}</td>
                      <td className="py-2.5 px-4 text-[#9EA8A1]">
                        {Number(m.checks_executed || 0)} / {Number(m.checks_failed || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Audit Log */}
            <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#C5A059]" />
                Recent Source &amp; Engine Logs
              </h3>
              <div className="divide-y divide-white/6 text-xs">
                {summary.recentLogs.map((l) => (
                  <div key={String(l.log_uid)} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <span className="text-[#EAE6DE]">
                      <span className="font-mono text-[#DFC48C]">{String(l.source_key)}</span> · {String(l.message)}
                    </span>
                    <span className="font-mono text-[11px] text-[#8C968F] whitespace-nowrap shrink-0">
                      {fmtDate(String(l.created_at))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Admin-Only Moderation & Batch Import */}
            {!isAdmin ? (
              <div className="rounded-xl bg-[#101713] border border-white/10 p-6 flex items-center gap-3 text-xs text-[#9EA8A1]">
                <Lock className="w-4 h-4 text-[#C5A059] shrink-0" />
                <span>Sign in as an authorized administrator to approve supplier listings, verify fitment, or run dry-run batch imports.</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#F7F4EE]">Authorized JSON Batch Importer</h3>
                  <textarea
                    rows={6}
                    value={importJson}
                    onChange={(e) => setImportJson(e.target.value)}
                    placeholder='[{"product_name":"...","department_slug":"engine-internal","supplier_name":"...","city":"Addis Ababa","listed_price":2500}]'
                    className="w-full p-3 rounded-lg bg-[#0B100D] border border-white/10 font-mono text-[11px] text-[#EAE6DE]"
                  />
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleBatchImport(true)}
                      className="px-4 py-2 border border-white/20 text-xs text-[#F7F4EE] rounded-lg cursor-pointer"
                    >
                      Dry Run Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBatchImport(false)}
                      className="px-4 py-2 bg-[#C5A059] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Import Authorized Records
                    </button>
                  </div>
                  {importPreview && (
                    <div className="text-xs text-[#B8C0BA] pt-2 border-t border-white/8">
                      {importPreview.dryRun ? 'Dry-run result' : 'Committed'}: {importPreview.accepted} accepted · {importPreview.duplicates} duplicates · {importPreview.skipped} skipped.
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-[#101713] border border-white/10 p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#F7F4EE] inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#6FB5AC]" />
                    Moderation Queue ({adminQueue?.pendingItems.length ?? 0})
                  </h3>
                  {!adminQueue || adminQueue.pendingItems.length === 0 ? (
                    <p className="text-xs text-[#8C968F]">No pending parts awaiting approval right now.</p>
                  ) : (
                    <div className="divide-y divide-white/8">
                      {adminQueue.pendingItems.slice(0, 10).map((it) => (
                        <div key={it.item_uid} className="py-3 flex flex-col gap-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#F7F4EE]">{it.product_name}</span>
                            <span className="text-[#8C968F]">{it.supplier_name}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleAdminModerate(it.item_uid, {
                                  inventory_bucket: 'verified_available',
                                  findit_listing_status: 'approved',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#18251E] text-[#6FB5AC] border border-[#6FB5AC]/35 rounded cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Verify Stock
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminModerate(it.item_uid, { compatibility_verified: true })}
                              className="px-2.5 py-1 bg-[#18251E] text-[#DFC48C] border border-[#C5A059]/35 rounded cursor-pointer"
                            >
                              Verify Fitment
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Inquiry Modal */}
      {inquiryTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setInquiryTarget(null)}
        >
          <form
            onSubmit={handleSendInquiry}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-[#101713] border border-[#C5A059]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg text-[#F7F4EE]">Inquire About Part</h3>
              <button type="button" onClick={() => setInquiryTarget(null)} className="text-[#8C968F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#DFC48C]">{inquiryTarget.product_name}</p>
            <input
              required
              value={inqForm.requester_name}
              onChange={(e) => setInqForm({ ...inqForm, requester_name: e.target.value })}
              placeholder="Your name"
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={inqForm.requester_city}
                onChange={(e) => setInqForm({ ...inqForm, requester_city: e.target.value })}
                placeholder="City"
                className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
              />
              <input
                type="number"
                min="1"
                value={inqForm.quantity}
                onChange={(e) => setInqForm({ ...inqForm, quantity: e.target.value })}
                placeholder="Quantity"
                className="px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
              />
            </div>
            <textarea
              required
              rows={3}
              value={inqForm.message}
              onChange={(e) => setInqForm({ ...inqForm, message: e.target.value })}
              placeholder="Confirm stock availability, bike model fitment, and shipping options…"
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-[#F7F4EE]"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#C5A059] text-[#0B100D] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Send Inquiry
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
