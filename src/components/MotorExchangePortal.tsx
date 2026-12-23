import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BatteryCharging,
  CheckCircle2,
  CloudUpload,
  Database,
  Eye,
  Filter,
  Flag,
  Gauge,
  GitCompare,
  Heart,
  History,
  MapPin,
  Motorbike,
  PackageCheck,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';
import { getAnalyticsSessionId, trackFirstPartyAndGa4Event } from '../lib/analytics';
import {
  connectFirebaseGooglePopup,
  fetchMotorExchangeCloudStatus,
  syncMotorExchangeBundleToFirestore,
  type MotorExchangeCloudStatus,
} from '../services/firestoreMotorExchange';

interface MotorExchangePortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  user: MarketplaceUser | null;
  token: string | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onNotify?: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
  rates?: { USD?: number; EUR?: number };
  initialCategory?: string;
  initialSlug?: string | null;
  wishlistIds?: number[];
  onToggleWishlist?: (productId: number) => void;
  onAddToCart?: (product: Product, qty?: number) => void;
  onBuyNow?: (product: Product, qty?: number) => void;
}

interface MotorCategory {
  slug: string;
  name_en: string;
  name_am: string;
  group_key: 'machines' | 'mobility' | 'condition' | 'parts_services';
  description: string;
  image_url: string;
  sort_order: number;
  count: number;
}

interface MotorListing {
  id: number;
  slug: string;
  title: string;
  title_am: string;
  category_slug: string;
  category_name: string;
  condition: 'new' | 'used' | 'refurbished' | 'service';
  brand: string;
  model: string;
  year: number;
  engine_cc: number;
  powertrain: 'petrol' | 'electric' | 'hybrid' | 'accessory' | 'service';
  battery_range_km: number | null;
  mileage_km: number;
  transmission: string;
  color: string;
  price_etb: number;
  previous_price_etb: number | null;
  currency: string;
  city: string;
  district: string;
  seller_type: string;
  seller_name: string;
  seller_phone: string;
  owner_user_id: number | null;
  verified: boolean;
  featured: boolean;
  status: string;
  image_url: string;
  description: string;
  specs: Record<string, string>;
  views_count: number;
  created_at: string;
  source_key: string;
  source_name: string;
  source_url: string;
  original_listing_url: string;
  original_posted_at: string;
  last_updated_at: string;
  discovered_at: string;
  expires_at: string;
  image_permission: string;
  publication_status: string;
  authorization_status: string;
  verification_level: number;
  verification_notes: string;
  risk_flags: string[];
  reliability_score: number;
  registration_status: string;
  warranty_info: string;
  engine_type: string;
  estimated_market_price_etb: number;
  comparable_count: number;
  max_recommended_buy_etb: number;
  est_repair_cost_etb: number;
  est_transport_cost_etb: number;
  est_docs_cost_etb: number;
  expected_resale_etb: number;
  est_net_profit_etb: number;
  est_roi_pct: number;
  opportunity_score: number;
  is_external_attributed: boolean;
  linked_product_id?: number | null;
  stock?: number;
  oem_part_number?: string;
  part_category?: string;
  compatible_models?: string[];
}

interface OverviewStats {
  totalActive: number;
  electricCount: number;
  verifiedCount: number;
  externalCount?: number;
  newCount: number;
  usedCount: number;
  citiesCount: number;
  minPriceEtb: number;
  maxPriceEtb: number;
  avgPriceEtb: number;
  targetInventory?: number;
  missingFromTarget?: number;
}

interface OverviewFacets {
  brands: string[];
  models: string[];
  cities: Array<{ city: string; count: number }>;
  years: number[];
  registrations: string[];
}

interface SectionsPayload {
  targetProgress: {
    totalActive: number;
    target: number;
    missingGap: number;
    verifiedCount: number;
    externalPreviewCount: number;
    latestPostedAt: string;
  };
  nearYouCity: string;
  sections: {
    latest7d: MotorListing[];
    bestDeals: MotorListing[];
    verifiedDealer: MotorListing[];
    affordable: MotorListing[];
    sport: MotorListing[];
    electric: MotorListing[];
    bestResale: MotorListing[];
    nearYou: MotorListing[];
    reducedPrices: MotorListing[];
  };
}

interface AdminReportData {
  report: {
    generatedAt: string;
    targetInventory: number;
    activeQualified: number;
    missingFromTarget: number;
    metrics: {
      discoveredToday: number;
      postedLast24h: number;
      postedLast3d: number;
      postedLast7d: number;
      verifiedListings: number;
      pendingSellerConfirmations: number;
      rejectedListings: number;
      soldOrUnavailable: number;
      avgAskingPriceEtb: number;
    };
    distribution: Array<{ key: string; label: string; target: number; actual: number; missing: number }>;
    byBrand: Array<{ brand: string; count: number; avg_price_etb: number }>;
    byCity: Array<{ city: string; count: number; avg_price_etb: number }>;
    topFiveOpportunities: Array<Record<string, unknown>>;
    sources: Array<Record<string, unknown>>;
    lastSuccessfulJob: Record<string, unknown> | null;
    failedJobs: Array<Record<string, unknown>>;
    recentJobs: Array<Record<string, unknown>>;
    recentLogs: Array<Record<string, unknown>>;
  };
  reviewQueue: Array<Record<string, unknown>>;
}

const HERO_IMAGE = '/src/assets/images/motor_atelier_hero_luxury_1797841336834.jpg';

const GROUP_TABS: Array<{ key: string; labelEn: string; labelAm: string }> = [
  { key: 'all', labelEn: 'All 15 Categories', labelAm: 'ሁሉም 15 ምድቦች' },
  { key: 'machines', labelEn: 'Motorcycles', labelAm: 'ሞተርሳይክሎች' },
  { key: 'mobility', labelEn: 'Electric & Fleet', labelAm: 'ኤሌክትሪክ እና ባጃጅ' },
  { key: 'condition', labelEn: 'New & Used', labelAm: 'አዲስ እና ያገለገለ' },
  { key: 'parts_services', labelEn: 'Parts, Gear & Service', labelAm: 'መለዋወጫ፣ ሄልሜት እና ጥገና' },
];

const SHOWCASE_SECTIONS: Array<{
  key: keyof SectionsPayload['sections'];
  filterKey: string;
  labelEn: string;
  subtitleEn: string;
}> = [
  { key: 'latest7d', filterKey: 'latest_7d', labelEn: '1. Latest (<=7d)', subtitleEn: 'Fresh seller & dealer listings verified within the last 7 days' },
  { key: 'bestDeals', filterKey: 'best_deals', labelEn: '2. Best Deals', subtitleEn: 'Ranked highest by 7-factor Ethiopian demand, spare parts & price value' },
  { key: 'verifiedDealer', filterKey: 'verified_dealer', labelEn: '3. Verified Dealers', subtitleEn: 'Authorized Ethiopian dealerships & direct showroom importers' },
  { key: 'affordable', filterKey: 'affordable', labelEn: '4. Affordable', subtitleEn: 'High-utility commuter bikes and scooters at ETB 360k or below' },
  { key: 'sport', filterKey: 'sport', labelEn: '5. Sport & Street', subtitleEn: 'Apache, Pulsar NS, MT-09, and Ninja performance lineups' },
  { key: 'electric', filterKey: 'electric', labelEn: '6. Electric', subtitleEn: 'Zero-fuel lithium EV motorcycles, scooters & electric three-wheelers' },
  { key: 'bestResale', filterKey: 'best_resale', labelEn: '7. Best Resale ROI', subtitleEn: 'Positive modeled resale spread after repair, transport & transfer costs' },
  { key: 'nearYou', filterKey: 'near_you', labelEn: '8. Near You', subtitleEn: 'Listings matched closest to your selected Ethiopian city' },
  { key: 'reducedPrices', filterKey: 'price_reduced', labelEn: '9. Reduced Prices', subtitleEn: 'Below estimated Ethiopian benchmark or recently dropped asking price' },
];

const SELLER_TYPE_LABELS: Record<string, string> = {
  dealer: 'Authorized Dealer',
  importer: 'Direct Importer',
  verified_workshop: 'Certified Workshop',
  individual: 'Private Seller',
};

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Gondar',
  'Jimma',
  'Dessie',
];

function MotorImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0F1722] via-[#151F2E] to-[#0B1018] text-[#8B97A8] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Motorbike className="w-10 h-10 text-[#3B95FF]/70 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#C4CCD8] px-4 text-center line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

function formatPriceValue(
  priceEtb: number,
  currency: CurrencyCode,
  rates?: { USD?: number; EUR?: number },
): string {
  const usdRate = rates?.USD && rates.USD > 0 ? rates.USD : 125;
  const eurRate = rates?.EUR && rates.EUR > 0 ? rates.EUR : 135;
  if (currency === 'USD') {
    return `$${Math.round(priceEtb / usdRate).toLocaleString('en-US')}`;
  }
  if (currency === 'EUR') {
    return `€${Math.round(priceEtb / eurRate).toLocaleString('en-US')}`;
  }
  return `ETB ${Math.round(priceEtb).toLocaleString('en-US')}`;
}

function formatFreshnessAge(isoDate: string): string {
  if (!isoDate) return 'Fresh';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'Recent';
  const diffHours = Math.max(0, Math.round((Date.now() - ts) / (1000 * 60 * 60)));
  if (diffHours < 24) return diffHours <= 1 ? 'Just posted' : `${diffHours}h ago`;
  const days = Math.floor(diffHours / 24);
  return `${days}d ago`;
}

function verificationLabel(level: number, isExternal: boolean): string {
  if (level >= 5) return 'Lvl 5/5 Physically Inspected';
  if (level === 4) return 'Lvl 4/5 Docs Inspected';
  if (level === 3) return 'Lvl 3/5 Stock Confirmed';
  if (level === 2) return 'Lvl 2/5 Seller Checked';
  if (isExternal) return 'Lvl 1/5 Source Preview';
  return 'Lvl 1/5 Source Verified';
}

export function MotorExchangePortal({
  language,
  currency,
  user,
  token,
  onBack,
  onOpenAuth,
  onNotify,
  rates,
  initialCategory = 'all',
  initialSlug = null,
  wishlistIds = [],
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
}: MotorExchangePortalProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin';

  const [portalTab, setPortalTab] = useState<'marketplace' | 'admin'>('marketplace');
  const [categories, setCategories] = useState<MotorCategory[]>([]);
  const [stats, setStats] = useState<OverviewStats>({
    totalActive: 0,
    electricCount: 0,
    verifiedCount: 0,
    externalCount: 0,
    newCount: 0,
    usedCount: 0,
    citiesCount: 0,
    minPriceEtb: 0,
    maxPriceEtb: 0,
    avgPriceEtb: 0,
    targetInventory: 100,
    missingFromTarget: 100,
  });
  const [facets, setFacets] = useState<OverviewFacets>({
    brands: [],
    models: [],
    cities: [],
    years: [],
    registrations: [],
  });
  const [sectionsData, setSectionsData] = useState<SectionsPayload | null>(null);
  const [activeShowcaseTab, setActiveShowcaseTab] = useState<keyof SectionsPayload['sections']>('latest7d');
  const [showcaseLimit, setShowcaseLimit] = useState<3 | 6>(3);

  const [listings, setListings] = useState<MotorListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Category visual strip filter
  const [groupFilter, setGroupFilter] = useState<string>('all');

  // Active search & multi-facet filters
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [powertrainFilter, setPowertrainFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [modelFilter, setModelFilter] = useState('all');
  const [sellerTypeFilter, setSellerTypeFilter] = useState('all');
  const [registrationFilter, setRegistrationFilter] = useState('all');
  const [oemFilter, setOemFilter] = useState('');
  const [compatModelFilter, setCompatModelFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minCc, setMinCc] = useState('');
  const [maxCc, setMaxCc] = useState('');
  const [minYear, setMinYear] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('featured');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Customer Experience Modals (Compare Suppliers / OEM Finder, Missing Part Request, Track Order)
  const [showCompatModal, setShowCompatModal] = useState(false);
  const [compatQueryModel, setCompatQueryModel] = useState('');
  const [compatQueryOem, setCompatQueryOem] = useState('');
  const [compatResults, setCompatResults] = useState<{
    products: Array<Record<string, unknown>>;
    listings: Array<Record<string, unknown>>;
  }>({ products: [], listings: [] });
  const [compatBusy, setCompatBusy] = useState(false);

  const [showMissingModal, setShowMissingModal] = useState(false);
  const [missingForm, setMissingForm] = useState({
    part_name: '',
    oem_number: '',
    bike_brand: 'Bajaj',
    bike_model: '',
    bike_year: '2025',
    city: 'Addis Ababa',
    buyer_name: user?.name || '',
    buyer_phone: user?.phone || '',
    max_budget_etb: '',
    notes: '',
  });
  const [missingBusy, setMissingBusy] = useState(false);

  const [showTrackModal, setShowTrackModal] = useState(false);
  const [trackOrderNo, setTrackOrderNo] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackResult, setTrackResult] = useState<Record<string, unknown> | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  // Detail modal quick edit, RFQ & report
  const [quickPrice, setQuickPrice] = useState('');
  const [quickStock, setQuickStock] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const [showRfqBox, setShowRfqBox] = useState(false);
  const [rfqQty, setRfqQty] = useState('5');
  const [rfqNotes, setRfqNotes] = useState('');
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportReason, setReportReason] = useState('');

  // Section 10: Compare Motorcycles (up to 3 side-by-side)
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Detail modal
  const [activeListing, setActiveListing] = useState<MotorListing | null>(null);
  const [relatedListings, setRelatedListings] = useState<MotorListing[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Inquiry form inside detail modal
  const [inquiryType, setInquiryType] = useState<
    'call_back' | 'test_ride' | 'price_offer' | 'service_booking' | 'inspection'
  >('call_back');
  const [inquiryName, setInquiryName] = useState(user?.name || '');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryOffer, setInquiryOffer] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [inquiryDone, setInquiryDone] = useState<{ sellerName: string; sellerPhone: string } | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  // Post listing modal
  const [showPostModal, setShowPostModal] = useState(false);
  const [postBusy, setPostBusy] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [postForm, setPostForm] = useState({
    title: '',
    category_slug: 'electric',
    condition: 'new' as 'new' | 'used' | 'refurbished' | 'service',
    brand: '',
    model: '',
    year: '2026',
    engine_cc: '',
    powertrain: 'electric' as 'petrol' | 'electric' | 'hybrid' | 'accessory' | 'service',
    battery_range_km: '',
    mileage_km: '0',
    transmission: '',
    color: '',
    registration_status: 'Cleared / Plate Ready',
    price_etb: '',
    city: 'Addis Ababa',
    district: '',
    seller_type: 'dealer' as 'dealer' | 'individual' | 'verified_workshop' | 'importer',
    seller_name: user?.name || '',
    seller_phone: '',
    image_url: '',
    description: '',
  });

  // Admin Discovery & Intelligence Console state
  const [adminReport, setAdminReport] = useState<AdminReportData | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);
  const [batchJsonText, setBatchJsonText] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<MotorExchangeCloudStatus | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  // Fetch metadata (15 categories + live overview stats + curated 10 sections)
  const fetchMeta = useCallback(async () => {
    try {
      const cityParam = cityFilter !== 'all' ? `?city=${encodeURIComponent(cityFilter)}` : '';
      const [catRes, ovRes, secRes] = await Promise.all([
        fetch('/api/motor-exchange/categories'),
        fetch('/api/motor-exchange/overview'),
        fetch(`/api/motor-exchange/sections${cityParam}`),
      ]);
      if (catRes.ok) {
        const catData = await catRes.json();
        setCategories(Array.isArray(catData.categories) ? catData.categories : []);
      }
      if (ovRes.ok) {
        const ovData = await ovRes.json();
        if (ovData.stats) setStats(ovData.stats);
        if (ovData.facets) setFacets(ovData.facets);
      }
      if (secRes.ok) {
        const secJson = await secRes.json();
        setSectionsData(secJson);
      }
    } catch {
      // Non-fatal; listing fetch surfaces connectivity errors
    }
  }, [cityFilter]);

  // Fetch filtered listings
  const fetchListings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (sectionFilter !== 'all') params.set('section', sectionFilter);
      if (conditionFilter !== 'all') params.set('condition', conditionFilter);
      if (powertrainFilter !== 'all') params.set('powertrain', powertrainFilter);
      if (cityFilter !== 'all') params.set('city', cityFilter);
      if (brandFilter !== 'all') params.set('brand', brandFilter);
      if (modelFilter !== 'all') params.set('model', modelFilter);
      if (sellerTypeFilter !== 'all') params.set('seller_type', sellerTypeFilter);
      if (registrationFilter !== 'all') params.set('registration', registrationFilter);
      if (oemFilter.trim()) params.set('oem', oemFilter.trim());
      if (compatModelFilter.trim()) params.set('compatibleModel', compatModelFilter.trim());
      if (verifiedOnly) params.set('verified', 'true');
      if (minPrice.trim()) params.set('minPrice', minPrice.trim());
      if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
      if (minCc.trim()) params.set('minCc', minCc.trim());
      if (maxCc.trim()) params.set('maxCc', maxCc.trim());
      if (minYear.trim()) params.set('minYear', minYear.trim());
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      params.set('sort', sortBy);

      const res = await fetch(`/api/motor-exchange/listings?${params.toString()}`);
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const data = await res.json();
      const rows = Array.isArray(data.listings) ? data.listings : [];
      setListings(rows);
      if (searchQuery.trim().length >= 2) {
        trackFirstPartyAndGa4Event({
          sessionId: getAnalyticsSessionId(),
          authToken: token,
          eventType: 'search',
          queryText: searchQuery.trim(),
          categorySlug: selectedCategory !== 'all' ? selectedCategory : 'motor-exchange',
          searchResultsCount: rows.length,
        });
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load Motor Exchange listings right now.',
      );
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [
    selectedCategory,
    sectionFilter,
    conditionFilter,
    powertrainFilter,
    cityFilter,
    brandFilter,
    modelFilter,
    sellerTypeFilter,
    registrationFilter,
    oemFilter,
    compatModelFilter,
    verifiedOnly,
    minPrice,
    maxPrice,
    minCc,
    maxCc,
    minYear,
    searchQuery,
    sortBy,
    token,
  ]);

  const fetchAdminReport = useCallback(async () => {
    if (!isAdmin || !token) return;
    setAdminBusy(true);
    try {
      const res = await fetch('/api/admin/motor-exchange/report', { headers: authHeaders });
      if (!res.ok) throw new Error(`Admin report failed (HTTP ${res.status})`);
      const data = (await res.json()) as AdminReportData;
      setAdminReport(data);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load admin report.', 'err');
    } finally {
      setAdminBusy(false);
    }
  }, [isAdmin, token, authHeaders, onNotify]);

  const refreshCloudStatus = useCallback(async () => {
    setCloudBusy(true);
    try {
      const status = await fetchMotorExchangeCloudStatus();
      setCloudStatus(status);
    } finally {
      setCloudBusy(false);
    }
  }, []);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    if (portalTab === 'admin' && isAdmin) {
      fetchAdminReport();
      refreshCloudStatus();
    }
  }, [portalTab, isAdmin, fetchAdminReport, refreshCloudStatus]);

  useEffect(() => {
    if (user?.name) {
      setInquiryName((prev) => prev || user.name);
      setPostForm((prev) => ({ ...prev, seller_name: prev.seller_name || user.name }));
    }
  }, [user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeListing) setActiveListing(null);
        if (showPostModal) setShowPostModal(false);
        if (showCompareModal) setShowCompareModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeListing, showPostModal, showCompareModal]);

  const openDetail = useCallback(async (item: MotorListing) => {
    setActiveListing(item);
    setQuickPrice(String(item.price_etb || ''));
    setQuickStock(String(item.stock ?? 1));
    setShowRfqBox(false);
    setShowReportBox(false);
    setRelatedListings([]);
    setInquiryDone(null);
    setInquiryError(null);
    setInquiryType(item.condition === 'service' ? 'service_booking' : 'call_back');
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/motor-exchange/listings/${item.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.listing) {
          setActiveListing(data.listing);
          setQuickPrice(String(data.listing.price_etb || ''));
          setQuickStock(String(data.listing.stock ?? 1));
        }
        if (Array.isArray(data.related)) setRelatedListings(data.related);
      }
      trackFirstPartyAndGa4Event({
        sessionId: getAnalyticsSessionId(),
        authToken: token,
        eventType: 'view_item',
        productId: item.linked_product_id || item.id,
        productTitle: item.title,
        categorySlug: item.category_slug,
        priceEtb: item.price_etb,
      });
    } catch {
      // Keep optimistic card data
    } finally {
      setDetailLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (initialCategory && initialCategory !== 'all') {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (!initialSlug) return;
    fetch(`/api/motor-exchange/listings/${encodeURIComponent(initialSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.listing) {
          openDetail(d.listing);
        }
      })
      .catch(() => {});
  }, [initialSlug, openDetail]);

  const toMarketplaceProduct = (item: MotorListing): Product => ({
    id: item.linked_product_id || 0,
    slug: item.slug,
    title: item.title,
    title_am: item.title_am,
    brand: item.brand,
    model: item.model,
    sku: item.oem_part_number || `MX-${item.id}`,
    category_slug: 'automotive-motorcycle',
    subcategory: item.part_category || item.category_name,
    price_etb: item.price_etb,
    old_price_etb: item.previous_price_etb || null,
    wholesale_price_etb: null,
    moq: 1,
    stock: Number(item.stock ?? 1),
    condition: item.condition,
    city: item.city,
    country: 'Ethiopia',
    origin_type: 'local',
    image_url: item.image_url,
    emoji: '🏍️',
    tag: item.category_name,
    description: item.description,
    is_featured: item.featured,
    is_sponsored: false,
    is_digital: false,
    digital_delivery_note: '',
    affiliate_url: '',
    approval_status: 'approved',
    seller_id: item.owner_user_id,
    seller_name: item.seller_name,
    seller_verified: item.verified,
    seller_phone: item.seller_phone,
    views: item.views_count,
    sales_count: 0,
    avg_rating: 4.8,
    review_count: 0,
    created_at: item.created_at,
  });

  const handleCompatSearch = async (modelArg?: string, oemArg?: string) => {
    const m = (modelArg ?? compatQueryModel).trim();
    const o = (oemArg ?? compatQueryOem).trim();
    setCompatBusy(true);
    try {
      const p = new URLSearchParams();
      if (m) p.set('model', m);
      if (o) p.set('oem', o);
      const res = await fetch(`/api/motor-exchange/compatibility?${p.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setCompatResults({
          products: Array.isArray(d.products) ? d.products : [],
          listings: Array.isArray(d.listings) ? d.listings : [],
        });
      }
    } finally {
      setCompatBusy(false);
    }
  };

  const handleSubmitMissingPart = async (e: React.FormEvent) => {
    e.preventDefault();
    setMissingBusy(true);
    try {
      const res = await fetch('/api/missing-part-requests', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ...missingForm,
          bike_year: missingForm.bike_year ? Number(missingForm.bike_year) : undefined,
          max_budget_etb: missingForm.max_budget_etb ? Number(missingForm.max_budget_etb) : undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify?.(d.error || 'Could not submit part request.', 'err');
        return;
      }
      setShowMissingModal(false);
      setMissingForm((prev) => ({ ...prev, part_name: '', oem_number: '', bike_model: '', max_budget_etb: '', notes: '' }));
      onNotify?.('Missing part request saved. Dealers and AI part matching will notify you.', 'ok');
    } finally {
      setMissingBusy(false);
    }
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackBusy(true);
    setTrackError(null);
    setTrackResult(null);
    try {
      const p = new URLSearchParams({
        orderNumber: trackOrderNo.trim(),
        phone: trackPhone.trim(),
      });
      const res = await fetch(`/api/motor-exchange/orders/track?${p.toString()}`);
      const d = await res.json();
      if (!res.ok) {
        setTrackError(d.error || 'Order not found.');
        return;
      }
      setTrackResult(d.order || null);
    } finally {
      setTrackBusy(false);
    }
  };

  const handleQuickEditPriceStock = async (item: MotorListing) => {
    setQuickBusy(true);
    try {
      const res = await fetch(`/api/motor-exchange/listings/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          price_etb: Number(quickPrice) || item.price_etb,
          stock: Math.max(0, Number(quickStock)),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify?.(d.error || 'Could not update stock or price.', 'err');
        return;
      }
      setActiveListing(d.listing);
      onNotify?.('Updated stock & ETB price (synced across marketplace).', 'ok');
      await Promise.all([fetchMeta(), fetchListings()]);
    } finally {
      setQuickBusy(false);
    }
  };

  const handleSubmitRfq = async (item: MotorListing) => {
    if (!item.linked_product_id) {
      onNotify?.('Use the Seller Inquiry form below to request a custom quote on this unit.', 'info');
      return;
    }
    const res = await fetch('/api/rfqs', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        productId: item.linked_product_id,
        buyerCompany: user?.name || inquiryName || 'Motor Buyer',
        buyerPhone: user?.phone || inquiryPhone || '+251',
        quantity: Math.max(1, Number(rfqQty) || 1),
        notes: rfqNotes || `Quotation request for ${item.title}`,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify?.(d.error || 'Could not submit quotation request.', 'err');
      return;
    }
    setShowRfqBox(false);
    setRfqNotes('');
    onNotify?.('Quotation request (RFQ) sent to supplier.', 'ok');
  };

  const handleReportListing = async (item: MotorListing) => {
    if (!user || !token) {
      onOpenAuth();
      onNotify?.('Sign in to report a listing.', 'info');
      return;
    }
    if (!reportReason.trim()) return;
    const res = await fetch('/api/disputes', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        type: 'product',
        targetId: item.linked_product_id || item.id,
        reason: reportReason.trim(),
        details: `Reported from Motor Exchange listing #${item.id} (${item.title})`,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify?.(d.error || 'Could not submit report.', 'err');
      return;
    }
    setShowReportBox(false);
    setReportReason('');
    onNotify?.('Suspicious listing report submitted to admin moderation.', 'ok');
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        onNotify?.('Compare up to 3 motorcycles side by side.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const comparedItems = useMemo(() => {
    const map = new Map<number, MotorListing>();
    for (const l of listings) map.set(l.id, l);
    if (sectionsData?.sections) {
      for (const arr of Object.values(sectionsData.sections)) {
        for (const l of arr) map.set(l.id, l);
      }
    }
    return compareIds.map((id) => map.get(id)).filter((x): x is MotorListing => Boolean(x));
  }, [compareIds, listings, sectionsData]);

  const resetAllFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedCategory('all');
    setSectionFilter('all');
    setConditionFilter('all');
    setPowertrainFilter('all');
    setCityFilter('all');
    setBrandFilter('all');
    setModelFilter('all');
    setSellerTypeFilter('all');
    setRegistrationFilter('all');
    setMinPrice('');
    setMaxPrice('');
    setMinCc('');
    setMaxCc('');
    setMinYear('');
    setOemFilter('');
    setCompatModelFilter('');
    setVerifiedOnly(false);
    setSortBy('featured');
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    sectionFilter !== 'all' ||
    conditionFilter !== 'all' ||
    powertrainFilter !== 'all' ||
    cityFilter !== 'all' ||
    brandFilter !== 'all' ||
    modelFilter !== 'all' ||
    sellerTypeFilter !== 'all' ||
    registrationFilter !== 'all' ||
    verifiedOnly ||
    Boolean(searchQuery || oemFilter || compatModelFilter || minPrice || maxPrice || minCc || maxCc || minYear);

  const visibleCategories = useMemo(() => {
    if (groupFilter === 'all') return categories;
    return categories.filter((c) => c.group_key === groupFilter);
  }, [categories, groupFilter]);

  const handleOpenPost = () => {
    if (!user || !token) {
      onNotify?.(
        isAm ? 'ማስታወቂያ ለመለጠፍ እባክዎ መጀመሪያ ይግቡ።' : 'Please sign in first to list on Motor Exchange.',
        'info',
      );
      onOpenAuth();
      return;
    }
    setPostError(null);
    setShowPostModal(true);
  };

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostError(null);
    setPostBusy(true);
    try {
      const payload = {
        ...postForm,
        year: Number(postForm.year) || 2026,
        engine_cc: postForm.engine_cc ? Number(postForm.engine_cc) : 0,
        battery_range_km: postForm.battery_range_km ? Number(postForm.battery_range_km) : null,
        mileage_km: Number(postForm.mileage_km) || 0,
        price_etb: Number(postForm.price_etb),
      };
      const res = await fetch('/api/motor-exchange/listings', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to publish listing (HTTP ${res.status})`);
      }
      setShowPostModal(false);
      setPostForm((prev) => ({
        ...prev,
        title: '',
        brand: '',
        model: '',
        engine_cc: '',
        battery_range_km: '',
        mileage_km: '0',
        transmission: '',
        color: '',
        price_etb: '',
        district: '',
        image_url: '',
        description: '',
      }));
      onNotify?.('Listing published to Motor Exchange.', 'ok');
      await Promise.all([fetchMeta(), fetchListings()]);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Unable to submit listing.');
    } finally {
      setPostBusy(false);
    }
  };

  const handleDeleteListing = async (id: number) => {
    try {
      const res = await fetch(`/api/motor-exchange/listings/${id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove listing.');
      setActiveListing(null);
      onNotify?.('Listing removed from Motor Exchange.', 'ok');
      await Promise.all([fetchMeta(), fetchListings()]);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Delete failed.', 'err');
    }
  };

  const handleToggleSold = async (item: MotorListing) => {
    try {
      const nextStatus = item.status === 'sold' ? 'active' : 'sold';
      const res = await fetch(`/api/motor-exchange/listings/${item.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status.');
      setActiveListing(data.listing);
      onNotify?.(nextStatus === 'sold' ? 'Marked as sold.' : 'Listing reactivated.', 'ok');
      await Promise.all([fetchMeta(), fetchListings()]);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Update failed.', 'err');
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeListing) return;
    setInquiryBusy(true);
    setInquiryError(null);
    try {
      const res = await fetch('/api/motor-exchange/inquiries', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          listing_id: activeListing.id,
          inquiry_type: inquiryType,
          buyer_name: inquiryName.trim(),
          buyer_phone: inquiryPhone.trim(),
          offer_etb: inquiryOffer ? Number(inquiryOffer) : undefined,
          message: inquiryMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send inquiry.');
      setInquiryDone({
        sellerName: data.seller_name || activeListing.seller_name,
        sellerPhone: data.seller_phone || activeListing.seller_phone,
      });
      setInquiryMessage('');
      setInquiryOffer('');
      onNotify?.('Inquiry sent to seller.', 'ok');
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Inquiry failed.');
    } finally {
      setInquiryBusy(false);
    }
  };

  // Admin Console Actions
  const handleRunDiscovery = async () => {
    setAdminBusy(true);
    setAdminActionMsg(null);
    try {
      const res = await fetch('/api/admin/motor-exchange/discover', {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Discovery run failed.');
      const msg = `Scan complete: discovered ${data.discovered}, imported ${data.imported}, updated ${data.updated}, rejected ${data.rejected}. Qualified total: ${data.qualifiedTotal}/${data.target} (${data.missingGap} missing).`;
      setAdminActionMsg(msg);
      onNotify?.(msg, 'ok');
      await Promise.all([fetchMeta(), fetchListings(), fetchAdminReport()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Discovery run failed.';
      setAdminActionMsg(msg);
      onNotify?.(msg, 'err');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRevalidateAvailability = async () => {
    setAdminBusy(true);
    try {
      const res = await fetch('/api/admin/motor-exchange/revalidate', {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Revalidation failed.');
      const msg = `Availability revalidated: ${data.checked} checked, ${data.stillAvailable} still live, ${data.archived} archived.`;
      setAdminActionMsg(msg);
      onNotify?.(msg, 'ok');
      await Promise.all([fetchMeta(), fetchListings(), fetchAdminReport()]);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Revalidation failed.', 'err');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleExpireStale = async () => {
    setAdminBusy(true);
    try {
      const res = await fetch('/api/admin/motor-exchange/expire-stale', {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Expiry check failed.');
      const msg = `Stale check complete: ${data.expiredCount} listings older than 7 days archived.`;
      setAdminActionMsg(msg);
      onNotify?.(msg, 'info');
      await Promise.all([fetchMeta(), fetchListings(), fetchAdminReport()]);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Expiry check failed.', 'err');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleConnectGoogleFirestore = async () => {
    setCloudBusy(true);
    try {
      const res = await connectFirebaseGooglePopup();
      onNotify?.(
        res.email ? `Linked Firebase session as ${res.email}.` : 'Linked Firebase Google session.',
        'ok',
      );
      await refreshCloudStatus();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Google sign-in canceled or failed.', 'err');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSyncFirestore = async () => {
    setAdminBusy(true);
    try {
      const res = await fetch('/api/admin/motor-exchange/firestore-sync-bundle', {
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not export Firestore bundle.');
      const out = await syncMotorExchangeBundleToFirestore(data.bundle);
      if (out.skippedReason) {
        setAdminActionMsg(out.skippedReason);
        onNotify?.(out.skippedReason, 'info');
      } else {
        const msg = `Synced ${out.synced} records across all 8 Motor Exchange Firestore collections.`;
        setAdminActionMsg(msg);
        onNotify?.(msg, 'ok');
        await refreshCloudStatus();
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Firestore sync failed.', 'err');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleReviewItem = async (
    id: number,
    action: 'approve_publish' | 'request_permission' | 'reject' | 'set_verification_level',
    level?: number,
  ) => {
    setAdminBusy(true);
    try {
      const res = await fetch(`/api/admin/motor-exchange/listings/${id}/review`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action, level }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Review action failed.');
      onNotify?.(`Updated listing #${id}.`, 'ok');
      await Promise.all([fetchMeta(), fetchListings(), fetchAdminReport()]);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Review failed.', 'err');
    } finally {
      setAdminBusy(false);
    }
  };

  const handlePartnerBatchImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchBusy(true);
    try {
      const parsed = JSON.parse(batchJsonText);
      const items = Array.isArray(parsed) ? parsed : parsed.items;
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Provide a non-empty JSON array of partner motorcycle listings.');
      }
      const res = await fetch('/api/admin/motor-exchange/authorized-import', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ items }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Batch import failed.');
      const msg = `Partner import: ${data.imported} imported, ${data.skipped} deduplicated, ${data.rejected?.length || 0} rejected.`;
      setAdminActionMsg(msg);
      onNotify?.(msg, 'ok');
      setBatchJsonText('');
      await Promise.all([fetchMeta(), fetchListings(), fetchAdminReport()]);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Invalid JSON or import failed.', 'err');
    } finally {
      setBatchBusy(false);
    }
  };

  const selectCategoryAndScroll = (slug: string) => {
    setPortalTab('marketplace');
    setSelectedCategory(slug);
    setTimeout(() => {
      const el = document.getElementById('motor-exchange-inventory');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const selectSectionAndFilter = (secFilterKey: string) => {
    setSectionFilter(secFilterKey === 'near_you' ? 'all' : secFilterKey);
    const el = document.getElementById('motor-exchange-inventory');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeShowcaseList = sectionsData?.sections?.[activeShowcaseTab] || [];
  const activeShowcaseMeta =
    SHOWCASE_SECTIONS.find((s) => s.key === activeShowcaseTab) || SHOWCASE_SECTIONS[0];

  const targetCount = stats.targetInventory || sectionsData?.targetProgress?.target || 100;
  const qualifiedTotal = stats.totalActive || sectionsData?.targetProgress?.totalActive || 0;
  const missingGap = Math.max(0, targetCount - qualifiedTotal);

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#EAE6DE] selection:bg-[#C5A059]/30 selection:text-[#F7F4EE]">
      {/* Slim Section Return Bar + Buyer / Admin Tab Switch */}
      <div className="border-b border-white/10 bg-[#0E1411]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A8ABA5] hover:text-[#F7F4EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded px-1.5 py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>
            <span className="text-white/20" aria-hidden="true">/</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DFC48C] truncate">
              <Motorbike className="w-3.5 h-3.5 shrink-0 stroke-[1.5]" />
              <span>Motor Exchange</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCompatModal(true);
                handleCompatSearch();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#0E131B] text-[#C4CCD8] hover:text-white text-xs font-medium cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5 text-[#52A4FF]" />
              <span>{isAm ? 'መለዋወጫ እና አቅራቢ' : 'OEM & Suppliers'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMissingModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#0E131B] text-[#C4CCD8] hover:text-white text-xs font-medium cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-[#52A4FF]" />
              <span>{isAm ? 'የጠፋ መለዋወጫ' : 'Request Part'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTrackModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#0E131B] text-[#C4CCD8] hover:text-white text-xs font-medium cursor-pointer"
            >
              <PackageCheck className="w-3.5 h-3.5 text-[#52A4FF]" />
              <span>{isAm ? 'ትዕዛዝ ይከታተሉ' : 'Track Order'}</span>
            </button>

            {isAdmin && (
              <div className="inline-flex rounded-lg bg-[#0E131B] border border-white/12 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPortalTab('marketplace')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    portalTab === 'marketplace' ? 'bg-[#2F8EFF] text-[#05080D]' : 'text-[#A6B2C2] hover:text-white'
                  }`}
                >
                  Exchange
                </button>
                <button
                  type="button"
                  onClick={() => setPortalTab('admin')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    portalTab === 'admin' ? 'bg-[#2F8EFF] text-[#05080D]' : 'text-[#A6B2C2] hover:text-white'
                  }`}
                >
                  Discovery & Intelligence
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenPost}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#82BDFF]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>{isAm ? 'ሞተር ለጥፍ' : 'Post Listing'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ADMIN DISCOVERY, SOURCES, REVIEW & DAILY REPORT CONSOLE */}
      {isAdmin && portalTab === 'admin' ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-medium text-[#52A4FF]">Admin Motor Discovery & Verification Pipeline</p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-white">
                100-Listing Fresh Motorcycle Import Engine
              </h1>
              <p className="mt-1 text-xs text-[#8B97A8]">
                Enforces 7-day freshness, source robots/terms compliance, zero fabricated data, and 5-level verification tracking.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={adminBusy}
                onClick={handleRunDiscovery}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] disabled:opacity-60 text-[#05080D] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${adminBusy ? 'animate-spin' : ''}`} />
                <span>Run Live Discovery</span>
              </button>
              <button
                type="button"
                disabled={adminBusy}
                onClick={handleRevalidateAvailability}
                className="h-10 px-3.5 rounded-lg border border-white/15 bg-[#0E131B] text-xs font-medium text-white hover:border-[#2F8EFF] cursor-pointer"
              >
                Revalidate Stock
              </button>
              <button
                type="button"
                disabled={adminBusy}
                onClick={handleExpireStale}
                className="h-10 px-3.5 rounded-lg border border-white/15 bg-[#0E131B] text-xs font-medium text-white hover:border-[#2F8EFF] cursor-pointer"
              >
                Expire &gt;7d
              </button>
              <button
                type="button"
                disabled={adminBusy}
                onClick={handleSyncFirestore}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border border-[#2F8EFF]/50 bg-[#101C2C] text-xs font-medium text-[#7DBDFF] hover:bg-[#16273E] cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Sync 8 Firestore Collections</span>
              </button>
            </div>
          </div>

          {adminActionMsg && (
            <div className="p-3.5 rounded-xl border border-[#2F8EFF]/35 bg-[#101C2C] text-xs text-[#C4CCD8]">
              {adminActionMsg}
            </div>
          )}

          {adminReport && (
            <>
              {/* Honest Target vs Real Count Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                <div className="p-4 rounded-xl border border-white/10 bg-[#0D1219]">
                  <p className="text-[11px] text-[#8B97A8]">Real Qualified / Target</p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
                    {adminReport.report.activeQualified} / {adminReport.report.targetInventory}
                  </p>
                  <p className="mt-1 text-[11px] text-amber-300 font-mono">
                    {adminReport.report.missingFromTarget} missing gap
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-[#0D1219]">
                  <p className="text-[11px] text-[#8B97A8]">Posted Last 24h / 7d</p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#52A4FF]">
                    {adminReport.report.metrics.postedLast24h} / {adminReport.report.metrics.postedLast7d}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8B97A8]">Discovered today: {adminReport.report.metrics.discoveredToday}</p>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-[#0D1219]">
                  <p className="text-[11px] text-[#8B97A8]">Verified (Lvl 2+)</p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
                    {adminReport.report.metrics.verifiedListings}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8B97A8]">
                    Pending permission: {adminReport.report.metrics.pendingSellerConfirmations}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-[#0D1219]">
                  <p className="text-[11px] text-[#8B97A8]">Avg Asking Price</p>
                  <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-white">
                    ETB {adminReport.report.metrics.avgAskingPriceEtb.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8B97A8]">Asking price != sale price</p>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-[#0D1219]">
                  <p className="text-[11px] text-[#8B97A8]">Rejected / Expired</p>
                  <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
                    {adminReport.report.metrics.rejectedListings} / {adminReport.report.metrics.soldOrUnavailable}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8B97A8]">Zero fake records</p>
                </div>
              </div>

              {/* Firestore Cloud Sync & Auth Status */}
              <div className="rounded-xl border border-white/10 bg-[#0D1219] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="flex items-start gap-3">
                  <Database className="w-4 h-4 text-[#52A4FF] mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-white">
                      Firestore Cloud Mirror (`ai-studio-finditethio-ef8c7517-0610-44e7-ab69-69ddec2abfc7`)
                    </p>
                    {cloudStatus?.authenticated && cloudStatus.listingsCount !== null ? (
                      <p className="mt-0.5 text-[#C4CCD8] font-mono tabular-nums">
                        Connected as {cloudStatus.email} · {cloudStatus.listingsCount} cloud listings ·{' '}
                        {cloudStatus.sourcesCount} sources · {cloudStatus.jobsCount} import jobs
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[#8B97A8]">
                        {cloudStatus?.error || 'Checking Firebase Admin Google session...'}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(!cloudStatus?.authenticated || !cloudStatus?.emailVerified) && (
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={handleConnectGoogleFirestore}
                      className="h-9 px-3 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {cloudBusy ? 'Connecting...' : 'Sign In with Google (Firestore)'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={refreshCloudStatus}
                    className="h-9 px-3 rounded-lg border border-white/15 bg-[#090C12] text-[#C4CCD8] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    {cloudBusy ? 'Checking...' : 'Refresh Cloud Counts'}
                  </button>
                </div>
              </div>

              {/* Distribution Targets vs Actual */}
              <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5">
                <h2 className="text-sm font-semibold text-white mb-4">Category Target Distribution vs Real Verified Inventory</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {adminReport.report.distribution.map((d) => (
                    <div key={d.key} className="p-3 rounded-lg bg-[#090C12] border border-white/8 flex items-center justify-between gap-3">
                      <span className="text-[#C4CCD8]">{d.label}</span>
                      <span className="font-mono tabular-nums text-white">
                        {d.actual}/{d.target}{' '}
                        <span className="text-[#8B97A8]">({d.missing > 0 ? `-${d.missing}` : 'On Target'})</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Brand & City Analytics Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5">
                  <h2 className="text-sm font-semibold text-white mb-3">Inventory Breakdown by Brand</h2>
                  <div className="max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[#8B97A8]">
                          <th className="py-2 pr-3 font-medium">Brand</th>
                          <th className="py-2 pr-3 font-medium">Listings</th>
                          <th className="py-2 text-right font-medium">Avg Asking (ETB)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {adminReport.report.byBrand.map((b) => (
                          <tr key={b.brand}>
                            <td className="py-2 pr-3 text-white font-medium">{b.brand}</td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-[#52A4FF]">{b.count}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#C4CCD8]">
                              {Math.round(b.avg_price_etb || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5">
                  <h2 className="text-sm font-semibold text-white mb-3">Inventory Breakdown by Ethiopian City</h2>
                  <div className="max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[#8B97A8]">
                          <th className="py-2 pr-3 font-medium">City</th>
                          <th className="py-2 pr-3 font-medium">Listings</th>
                          <th className="py-2 text-right font-medium">Avg Asking (ETB)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {adminReport.report.byCity.map((c) => (
                          <tr key={c.city}>
                            <td className="py-2 pr-3 text-white font-medium">{c.city}</td>
                            <td className="py-2 pr-3 font-mono tabular-nums text-[#52A4FF]">{c.count}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#C4CCD8]">
                              {Math.round(c.avg_price_etb || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* 14-Source Monitoring Registry */}
              <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5 overflow-x-auto">
                <h2 className="text-sm font-semibold text-white mb-4">14 Configured Discovery Sources (Honest Status &amp; Robots Audit)</h2>
                <table className="w-full text-left text-xs border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8B97A8]">
                      <th className="py-2 pr-3 font-medium">Source</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">HTTP</th>
                      <th className="py-2 pr-3 font-medium">Discovered / Imported</th>
                      <th className="py-2 pr-3 font-medium">Policy &amp; Access Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {adminReport.report.sources.map((s) => (
                      <tr key={String(s.source_key)}>
                        <td className="py-2.5 pr-3 font-medium text-white">{String(s.name)}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#7DBDFF]">{String(s.status)}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-[#C4CCD8]">
                          {Number(s.last_http_status || 0)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-[#C4CCD8]">
                          {Number(s.discovered_count || 0)} / {Number(s.imported_count || 0)}
                        </td>
                        <td className="py-2.5 pr-3 text-[#8B97A8]">
                          {String(s.last_error || s.robots_status || s.terms_note)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Top 5 Buying Opportunities */}
              <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5 overflow-x-auto">
                <h2 className="text-sm font-semibold text-white mb-4">Top 5 Ranked Buying &amp; Resale Opportunities</h2>
                <table className="w-full text-left text-xs border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8B97A8]">
                      <th className="py-2 pr-3 font-medium">Motorcycle</th>
                      <th className="py-2 pr-3 font-medium">City</th>
                      <th className="py-2 pr-3 font-medium">Asking (ETB)</th>
                      <th className="py-2 pr-3 font-medium">Est. Market</th>
                      <th className="py-2 pr-3 font-medium">Net Profit / ROI</th>
                      <th className="py-2 pr-3 font-medium">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {adminReport.report.topFiveOpportunities.map((op) => (
                      <tr key={String(op.id)}>
                        <td className="py-2.5 pr-3 text-white font-medium">{String(op.title)}</td>
                        <td className="py-2.5 pr-3 text-[#A6B2C2]">{String(op.city)}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-[#52A4FF]">
                          {Number(op.price_etb || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-[#C4CCD8]">
                          {Number(op.estimated_market_price_etb || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-emerald-300">
                          +{Number(op.est_net_profit_etb || 0).toLocaleString()} ({Number(op.est_roi_pct || 0)}%)
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-white">{String(op.opportunity_score)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Automated Jobs & Pipeline Audit Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5">
                  <h2 className="text-sm font-semibold text-white mb-3 inline-flex items-center gap-2">
                    <History className="w-4 h-4 text-[#52A4FF]" />
                    <span>Recent Discovery &amp; Sync Jobs</span>
                  </h2>
                  <div className="space-y-2 max-h-64 overflow-y-auto text-xs pr-1">
                    {adminReport.report.recentJobs.map((j) => (
                      <div key={String(j.job_uid)} className="p-2.5 rounded-lg bg-[#090C12] border border-white/8 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-white font-medium truncate">
                            {String(j.job_type)} · {String(j.interval_label || 'manual')}
                          </p>
                          <p className="text-[11px] text-[#8B97A8] font-mono">
                            {String(j.finished_at || j.started_at || '').slice(0, 19).replace('T', ' ')}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-[#7DBDFF] shrink-0">
                          +{Number(j.imported_count || 0)} / gap {Number(j.missing_gap || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5">
                  <h2 className="text-sm font-semibold text-white mb-3">Latest Pipeline Audit Events</h2>
                  <div className="space-y-2 max-h-64 overflow-y-auto text-xs pr-1">
                    {adminReport.report.recentLogs.map((log) => (
                      <div key={String(log.log_uid)} className="p-2.5 rounded-lg bg-[#090C12] border border-white/8">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[#52A4FF]">{String(log.action)}</span>
                          <span className="text-[11px] font-mono text-[#7D8A9C]">
                            {String(log.created_at || '').slice(0, 19).replace('T', ' ')}
                          </span>
                        </div>
                        <p className="mt-1 text-[#C4CCD8]">{String(log.summary)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Review Queue & External Attributed Moderation */}
              <div className="rounded-xl border border-white/10 bg-[#0D1219] p-5">
                <h2 className="text-sm font-semibold text-white mb-4">
                  External Attributed &amp; Verification Queue ({adminReport.reviewQueue.length})
                </h2>
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {adminReport.reviewQueue.map((item) => {
                    const lid = Number(item.id);
                    const lvl = Number(item.verification_level || 1);
                    return (
                      <div
                        key={lid}
                        className="p-3.5 rounded-lg bg-[#090C12] border border-white/8 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate">{String(item.title)}</p>
                          <p className="mt-0.5 text-[#8B97A8] font-mono tabular-nums">
                            ETB {Number(item.price_etb || 0).toLocaleString()} · {String(item.city)} · Lvl {lvl}/5 ·{' '}
                            {String(item.authorization_status)} · Opp {String(item.opportunity_score || 0)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReviewItem(lid, 'approve_publish')}
                            className="px-2.5 py-1.5 rounded bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                          >
                            Approve &amp; Publish
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewItem(lid, 'request_permission')}
                            className="px-2.5 py-1.5 rounded bg-[#2F8EFF]/20 text-[#7DBDFF] hover:bg-[#2F8EFF]/30 cursor-pointer"
                          >
                            Request Permission
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewItem(lid, 'set_verification_level', Math.min(5, lvl + 1))}
                            className="px-2.5 py-1.5 rounded border border-white/15 text-white hover:border-[#2F8EFF] cursor-pointer"
                          >
                            Verify Lvl {Math.min(5, lvl + 1)}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewItem(lid, 'reject')}
                            className="px-2.5 py-1.5 rounded bg-red-500/20 text-red-200 hover:bg-red-500/30 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Authorized Partner Batch Import */}
              <form onSubmit={handlePartnerBatchImport} className="rounded-xl border border-white/10 bg-[#0D1219] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#52A4FF]" />
                    <span>Authorized Dealer / Distributor Batch Import (JSON)</span>
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setBatchJsonText(
                          JSON.stringify(
                            [
                              {
                                title: 'Bajaj Boxer BM150 2026 Showroom Unit',
                                brand: 'Bajaj',
                                model: 'Boxer BM150',
                                year: 2026,
                                engine_cc: 150,
                                powertrain: 'petrol',
                                price_etb: 245000,
                                city: 'Addis Ababa',
                                category_slug: 'commuter',
                                condition: 'new',
                                seller_name: 'Authorized Bajaj Showroom Partner',
                                seller_phone: '+251 911 223 344',
                                registration_status: 'Cleared / Plate Ready',
                                original_posted_at: new Date().toISOString(),
                              },
                            ],
                            null,
                            2,
                          ),
                        )
                      }
                      className="text-[11px] font-medium text-[#52A4FF] hover:text-[#82BDFF] underline underline-offset-2 cursor-pointer"
                    >
                      Load Partner JSON Schema Template
                    </button>
                    <span className="text-[11px] text-[#8B97A8]">Enforces &lt;=7d original date &amp; deduplication</span>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={batchJsonText}
                  onChange={(e) => setBatchJsonText(e.target.value)}
                  placeholder='[{"title":"Bajaj Boxer BM150 2026","brand":"Bajaj","model":"Boxer BM150","year":2026,"engine_cc":150,"price_etb":245000,"city":"Addis Ababa","category_slug":"commuter","condition":"new","seller_name":"Authorized Bajaj Dealer","seller_phone":"+251 911 223 344"}]'
                  className="w-full p-3 rounded-lg bg-[#090C12] border border-white/12 text-xs font-mono text-white placeholder:text-[#5F6B7C] focus:outline-none focus:border-[#2F8EFF]"
                />
                <button
                  type="submit"
                  disabled={batchBusy || !batchJsonText.trim()}
                  className="h-9 px-4 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] disabled:opacity-50 text-[#05080D] text-xs font-semibold cursor-pointer"
                >
                  {batchBusy ? 'Importing...' : 'Validate & Import Partner Listings'}
                </button>
              </form>
            </>
          )}
        </section>
      ) : (
        <>
          {/* HERO SHOWCASE — LUXURY AUTOMOTIVE EDITORIAL */}
          <section className="relative overflow-hidden bg-[#0B100D] border-b border-[#C5A059]/20">
            <div className="absolute inset-0">
              <MotorImage
                src={HERO_IMAGE}
                alt="Matte obsidian black and brushed champagne gold flagship motorcycle in a minimalist concrete gallery under soft skylight"
                className="w-full h-full object-cover object-center scale-[1.01]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B100D]/95 via-[#0B100D]/72 to-[#0B100D]/20" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-transparent to-[#0B100D]/45" />
            </div>

            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
              <div className="max-w-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <span className="h-px w-8 bg-[#C5A059]" aria-hidden="true" />
                  <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#DFC48C]">
                    {isAm ? 'ኢትዮጵያ · አውቶሞቲቭ ኤክስቼንጅ' : 'Verified ≤7d Fresh Inventory · Ethiopia'}
                  </p>
                </div>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-medium tracking-[-0.025em] text-[#F7F4EE] leading-[1.05] [text-wrap:balance]">
                  {isAm ? 'ፋይንድኢት ሞተር ኤክስቼንጅ 2070' : 'FINDIT MOTOR EXCHANGE 2070'}
                </h1>
                <p className="mt-5 text-[15px] sm:text-lg text-[#C9C6BE] leading-relaxed max-w-xl font-normal">
                  {isAm
                    ? 'ስፖርት፣ ኤሌክትሪክ፣ ባጃጅ፣ መለዋወጫ፣ ሄልሜት እና የተረጋገጠ የጥገና አገልግሎት በግልጽ ዋጋ።'
                    : 'Curated motorcycles, electric commuters, three-wheelers, genuine spare parts, and AI-guided resale valuation across Ethiopian markets.'}
                </p>

                {/* Seamlessly Integrated Translucent Glass Search Capsule */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSearchQuery(searchInput);
                    const el = document.getElementById('motor-exchange-inventory');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="mt-9 flex flex-col sm:flex-row items-stretch p-1.5 rounded-2xl bg-[#0B100D]/68 backdrop-blur-md border border-[#F7F4EE]/15 focus-within:border-[#C5A059]/65 transition-colors max-w-xl shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] gap-1.5"
                >
                  <div className="relative flex-1 flex items-center">
                    <Search className="w-4 h-4 text-[#DFC48C]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none stroke-[1.5]" />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder={isAm ? 'ብራንድ፣ ሞዴል ወይም ከተማ ፈልግ...' : 'Search Bajaj, TVS Apache, Yamaha, Electric, Piaggio...'}
                      aria-label="Search motorcycles, parts, and services"
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-transparent text-sm text-[#F7F4EE] placeholder:text-[#8C948E] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-6 rounded-xl bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-semibold tracking-[0.04em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC48C]"
                  >
                    {isAm ? 'ፈልግ' : 'Search Inventory'}
                  </button>
                </form>

                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A8ABA5]">
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('motor-exchange-showcase');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="text-[#F7F4EE] hover:text-[#DFC48C] underline underline-offset-[6px] decoration-[#C5A059]/60 hover:decoration-[#DFC48C] transition-colors cursor-pointer"
                  >
                    {isAm ? 'ምርጥ እድሎችን ይመልከቱ' : 'Explore 10 Exchange Sections'}
                  </button>
                  <span className="text-[#C5A059]/45" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => selectCategoryAndScroll('electric')}
                    className="text-[#C9C6BE] hover:text-[#DFC48C] transition-colors cursor-pointer"
                  >
                    Electric
                  </button>
                  <span className="text-[#C5A059]/45" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => selectCategoryAndScroll('three-wheel')}
                    className="text-[#C9C6BE] hover:text-[#DFC48C] transition-colors cursor-pointer"
                  >
                    Three-wheel Bajaj
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* LIVE METRICS + 100-LISTING FRESHNESS TARGET TRACKER */}
          <section className="border-b border-white/10 bg-[#0E1411]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-white/8">
              <div className="py-5 pr-4 lg:pr-6">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8C948E]">Fresh Qualified (≤7d)</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-medium text-[#F7F4EE] font-mono tabular-nums">
                  {qualifiedTotal} <span className="text-sm font-normal text-[#8C948E]">/ {targetCount}</span>
                </p>
                {missingGap > 0 && (
                  <p className="mt-0.5 text-[11px] text-[#8C948E]">
                    {missingGap} open slots (real-source gated)
                  </p>
                )}
              </div>
              <div className="py-5 pl-4 lg:px-6">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8C948E]">{isAm ? 'ኤሌክትሪክ ሞዴሎች' : 'Electric & EV Models'}</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-medium text-[#6FB5AC] font-mono tabular-nums">
                  {stats.electricCount}
                </p>
              </div>
              <div className="py-5 pr-4 lg:px-6">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8C948E]">{isAm ? 'የተረጋገጡ ሻጮች' : 'Verified / Checked'}</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-medium text-[#DFC48C] font-mono tabular-nums">
                  {stats.verifiedCount}
                </p>
              </div>
              <div className="py-5 pl-4 lg:pl-6">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#8C948E]">{isAm ? 'የተሸፈኑ ከተሞች' : 'Ethiopian Cities'}</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-medium text-[#F7F4EE] font-mono tabular-nums">
                  {stats.citiesCount}
                </p>
              </div>
            </div>
          </section>

          {/* 10 CURATED EXCHANGE SECTIONS SHELF (Sections 1-9 + Section 10 Comparison) */}
          {sectionsData && (
            <section id="motor-exchange-showcase" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] font-medium text-[#C5A059] mb-1.5">AI Price &amp; Opportunity Intelligence</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#F7F4EE] tracking-tight">
                    Market Intelligence Highlights
                  </h2>
                  <p className="mt-1 text-xs text-[#8C948E]">{activeShowcaseMeta.subtitleEn}</p>
                </div>
                <button
                  type="button"
                  onClick={() => selectSectionAndFilter(activeShowcaseMeta.filterKey)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DFC48C] hover:text-[#F7F4EE] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Filter full grid by {activeShowcaseMeta.labelEn.replace(/^\d+\.\s*/, '')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.5]" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-5 luxury-ribbon-scroll">
                {SHOWCASE_SECTIONS.map((sec) => (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => setActiveShowcaseTab(sec.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                      activeShowcaseTab === sec.key
                        ? 'bg-[#C5A059] border-[#C5A059] text-[#0B100D]'
                        : 'bg-[#101713] border-white/10 text-[#A8ABA5] hover:text-[#F7F4EE] hover:border-[#C5A059]/40'
                    }`}
                  >
                    {sec.labelEn}
                  </button>
                ))}
              </div>

              {activeShowcaseList.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {activeShowcaseList.slice(0, showcaseLimit).map((item) => (
                      <article
                        key={`sec_${activeShowcaseTab}_${item.id}`}
                        onClick={() => openDetail(item)}
                        className="group rounded-xl overflow-hidden border border-white/10 bg-[#0D1219] hover:border-[#2F8EFF]/65 transition-all cursor-pointer flex flex-col"
                      >
                        <div className="aspect-[16/10] w-full bg-[#090C12] overflow-hidden relative">
                          <MotorImage
                            src={item.image_url}
                            alt={item.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1219]/80 via-transparent to-transparent" />
                          {item.is_external_attributed && (
                            <span className="absolute bottom-2 left-2.5 text-[11px] font-medium text-[#C4CCD8] bg-[#07090D]/80 px-2 py-0.5 rounded border border-white/10">
                              Source Preview · {item.source_name}
                            </span>
                          )}
                        </div>
                        <div className="p-4 flex-1 flex flex-col">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B97A8]">
                            <span className="truncate">
                              {item.brand} · {item.city}
                            </span>
                            <span className="font-mono text-[#7DBDFF] shrink-0">
                              {formatFreshnessAge(item.original_posted_at)}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-sm font-semibold text-white group-hover:text-[#52A4FF] line-clamp-1">
                            {item.title}
                          </h3>
                          <div className="mt-2 flex items-baseline justify-between gap-2">
                            <span className="text-base font-semibold text-[#52A4FF] font-mono tabular-nums">
                              {formatPriceValue(item.price_etb, currency, rates)}
                            </span>
                            {item.est_net_profit_etb > 0 && item.category_slug !== 'services' && (
                              <span className="text-[11px] font-mono text-emerald-300">
                                Resale +{item.est_roi_pct}% ROI
                              </span>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  {activeShowcaseList.length > 3 && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowcaseLimit((n) => (n === 3 ? 6 : 3))}
                        className="text-xs font-medium text-[#A6B2C2] hover:text-[#52A4FF] underline underline-offset-4 cursor-pointer"
                      >
                        {showcaseLimit === 3
                          ? `Show up to 6 in ${activeShowcaseMeta.labelEn.replace(/^\d+\.\s*/, '')}`
                          : 'Collapse to top 3'}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-6 rounded-xl border border-white/8 bg-[#0D1219] text-xs text-[#8B97A8]">
                  No qualified listings currently fall in this slice. Use the Admin Discovery Console or Post Listing to expand coverage.
                </div>
              )}
            </section>
          )}

          {/* 15 DATABASE-DRIVEN MOTORCYCLE CATEGORIES */}
          <section id="motor-exchange-categories" className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
              <div>
                <p className="text-xs font-medium text-[#52A4FF] mb-1">
                  {isAm ? 'በዳታቤዝ የተደገፉ ምድቦች' : 'Database-Driven Directory'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                  {isAm ? '15 የሞተርሳይክል ምድቦች' : 'Browse by Motorcycle Category'}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0E131B] border border-white/10">
                {GROUP_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setGroupFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      groupFilter === tab.key
                        ? 'bg-[#2F8EFF] text-[#05080D]'
                        : 'text-[#A6B2C2] hover:text-white'
                    }`}
                  >
                    {isAm ? tab.labelAm : tab.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
              {visibleCategories.map((cat) => {
                const isSelected = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => selectCategoryAndScroll(isSelected ? 'all' : cat.slug)}
                    className={`group text-left rounded-xl overflow-hidden border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F8EFF] hover:-translate-y-0.5 ${
                      isSelected
                        ? 'border-[#2F8EFF] bg-[#111A27]'
                        : 'border-white/10 bg-[#0D1219] hover:border-white/25'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#0A0E14] relative">
                      <MotorImage
                        src={cat.image_url}
                        alt={cat.name_en}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D1219] via-[#0D1219]/20 to-transparent" />
                    </div>
                    <div className="p-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white group-hover:text-[#52A4FF] transition-colors truncate">
                          {isAm ? cat.name_am : cat.name_en}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-[#8B97A8] shrink-0">
                          {cat.count}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#8B97A8] line-clamp-2 leading-relaxed">
                        {cat.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* MULTI-FACET FILTER BAR + 3-COLUMN AUTOMOTIVE LISTINGS GRID */}
          <section id="motor-exchange-inventory" className="border-t border-white/8 bg-[#090C12] py-12 sm:py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-xs font-medium text-[#52A4FF] mb-1">
                    {selectedCategory === 'all'
                      ? isAm
                        ? 'ሁሉም የተመዘገቡ እቃዎች'
                        : 'Live 7-Day Verified Inventory'
                      : categories.find((c) => c.slug === selectedCategory)?.[isAm ? 'name_am' : 'name_en'] || selectedCategory}
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                    {loading
                      ? isAm
                        ? 'በመጫን ላይ...'
                        : 'Loading Listings...'
                      : `${listings.length} ${listings.length === 1 ? 'Listing' : 'Listings'} Available`}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((v) => !v)}
                    className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      showAdvancedFilters
                        ? 'border-[#2F8EFF] bg-[#132033] text-[#7DBDFF]'
                        : 'border-white/15 bg-[#0E131B] text-[#C4CCD8] hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{isAm ? 'ተጨማሪ ማጣሪያ' : 'All Filters (CC, Model, Docs)'}</span>
                  </button>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort motorcycle listings"
                    className="h-10 px-3 rounded-lg border border-white/15 bg-[#0E131B] text-xs font-medium text-[#E6ECF4] focus:outline-none focus:border-[#2F8EFF]"
                  >
                    <option value="featured">Sort: Featured &amp; Ranked</option>
                    <option value="newest">Sort: Latest (&lt;=7d)</option>
                    <option value="opportunity_desc">Sort: Best Opportunity Score</option>
                    <option value="resale_desc">Sort: Best Resale ROI %</option>
                    <option value="price_drop">Sort: Biggest Price Drop</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="cc_desc">Engine Size / Range</option>
                    <option value="views_desc">Most Viewed</option>
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg text-xs font-medium text-[#A6B2C2] hover:text-white border border-white/10 hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Primary Filter Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-4">
                <div className="relative col-span-2 sm:col-span-3 lg:col-span-2">
                  <Search className="w-4 h-4 text-[#7D8A9C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setSearchQuery(e.target.value);
                    }}
                    placeholder="Filter by brand, model, or city..."
                    aria-label="Filter listings by keyword"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0E131B] border border-white/12 text-xs text-white placeholder:text-[#7D8A9C] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Filter by category"
                  className="h-10 px-3 rounded-lg bg-[#0E131B] border border-white/12 text-xs text-[#E6ECF4] focus:outline-none focus:border-[#2F8EFF]"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name_en} ({c.count})
                    </option>
                  ))}
                </select>

                <select
                  value={conditionFilter}
                  onChange={(e) => setConditionFilter(e.target.value)}
                  aria-label="Filter by condition"
                  className="h-10 px-3 rounded-lg bg-[#0E131B] border border-white/12 text-xs text-[#E6ECF4] focus:outline-none focus:border-[#2F8EFF]"
                >
                  <option value="all">Any Condition</option>
                  <option value="new">New</option>
                  <option value="used">Used</option>
                  <option value="refurbished">Refurbished</option>
                  <option value="service">Service</option>
                </select>

                <select
                  value={powertrainFilter}
                  onChange={(e) => setPowertrainFilter(e.target.value)}
                  aria-label="Filter by powertrain"
                  className="h-10 px-3 rounded-lg bg-[#0E131B] border border-white/12 text-xs text-[#E6ECF4] focus:outline-none focus:border-[#2F8EFF]"
                >
                  <option value="all">Any Powertrain</option>
                  <option value="electric">Electric</option>
                  <option value="petrol">Petrol</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="accessory">Parts &amp; Gear</option>
                  <option value="service">Service</option>
                </select>

                <select
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  aria-label="Filter by city"
                  className="h-10 px-3 rounded-lg bg-[#0E131B] border border-white/12 text-xs text-[#E6ECF4] focus:outline-none focus:border-[#2F8EFF]"
                >
                  <option value="all">All Cities</option>
                  {facets.cities.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city} ({c.count})
                    </option>
                  ))}
                </select>
              </div>

              {/* Expandable Full Spec Filters (Brand, Model, Engine Size, Price, Year, Registration, Seller Type) */}
              {showAdvancedFilters && (
                <div className="mb-6 p-4 rounded-xl bg-[#0E131B] border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Brand / Make</label>
                    <select
                      value={brandFilter}
                      onChange={(e) => setBrandFilter(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white focus:outline-none focus:border-[#2F8EFF]"
                    >
                      <option value="all">All Brands</option>
                      {facets.brands.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Model</label>
                    <select
                      value={modelFilter}
                      onChange={(e) => setModelFilter(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white focus:outline-none focus:border-[#2F8EFF]"
                    >
                      <option value="all">All Models</option>
                      {facets.models.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Min Price (ETB)</label>
                    <input
                      type="number"
                      min={0}
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="e.g. 100000"
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Max Price (ETB)</label>
                    <input
                      type="number"
                      min={0}
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="e.g. 1500000"
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Min Engine CC</label>
                    <input
                      type="number"
                      min={0}
                      value={minCc}
                      onChange={(e) => setMinCc(e.target.value)}
                      placeholder="e.g. 125"
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Max Engine CC</label>
                    <input
                      type="number"
                      min={0}
                      value={maxCc}
                      onChange={(e) => setMaxCc(e.target.value)}
                      placeholder="e.g. 1000"
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Min Model Year</label>
                    <select
                      value={minYear}
                      onChange={(e) => setMinYear(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white focus:outline-none focus:border-[#2F8EFF]"
                    >
                      <option value="">Any Year</option>
                      {facets.years.map((yr) => (
                        <option key={yr} value={String(yr)}>{yr}+</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Registration / Docs</label>
                    <select
                      value={registrationFilter}
                      onChange={(e) => setRegistrationFilter(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white focus:outline-none focus:border-[#2F8EFF]"
                    >
                      <option value="all">Any Registration</option>
                      {facets.registrations.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Seller Type</label>
                    <select
                      value={sellerTypeFilter}
                      onChange={(e) => setSellerTypeFilter(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white focus:outline-none focus:border-[#2F8EFF]"
                    >
                      <option value="all">All Seller Types</option>
                      <option value="dealer">Authorized Dealer</option>
                      <option value="importer">Direct Importer</option>
                      <option value="verified_workshop">Certified Workshop</option>
                      <option value="individual">Private Seller</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="inline-flex items-center gap-2.5 h-10 px-3 w-full rounded-lg bg-[#090C12] border border-white/12 text-xs text-[#C4CCD8] cursor-pointer hover:border-[#2F8EFF]/50 transition-colors">
                      <input
                        type="checkbox"
                        checked={verifiedOnly}
                        onChange={(e) => setVerifiedOnly(e.target.checked)}
                        className="accent-[#2F8EFF] w-4 h-4 rounded"
                      />
                      <span>Verified Lvl 2+ only</span>
                    </label>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">OEM Part Number</label>
                    <input
                      type="text"
                      value={oemFilter}
                      onChange={(e) => setOemFilter(e.target.value)}
                      placeholder="e.g. DU101040, N911..."
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#8B97A8] mb-1">Compatible Bike Model</label>
                    <input
                      type="text"
                      value={compatModelFilter}
                      onChange={(e) => setCompatModelFilter(e.target.value)}
                      placeholder="e.g. Boxer BM150, HLX 125"
                      className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/12 text-xs text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                    />
                  </div>
                </div>
              )}

              {/* Error State */}
              {loadError && (
                <div role="alert" className="mb-6 p-4 rounded-xl border border-red-500/35 bg-red-950/35 text-sm text-red-200 flex items-center justify-between gap-4">
                  <span>{loadError}</span>
                  <button
                    type="button"
                    onClick={fetchListings}
                    className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-medium text-white cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Loading Skeleton */}
              {loading && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="rounded-xl border border-white/8 bg-[#0D1219] overflow-hidden animate-pulse">
                      <div className="aspect-[4/3] bg-white/5" />
                      <div className="p-5 space-y-3">
                        <div className="h-3 w-28 bg-white/10 rounded" />
                        <div className="h-5 w-3/4 bg-white/10 rounded" />
                        <div className="h-4 w-1/3 bg-white/10 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Empty State */}
              {!loading && !loadError && listings.length === 0 && (
                <div className="py-16 px-6 text-center rounded-2xl border border-white/10 bg-[#0D1219]">
                  <Filter className="w-8 h-8 text-[#52A4FF] mx-auto mb-3" />
                  <h3 className="text-lg font-semibold text-white">No listings match these filters</h3>
                  <p className="mt-1.5 text-sm text-[#8B97A8] max-w-md mx-auto">
                    Adjust your price range, city, CC, or category filter—or list the first motorcycle in this segment.
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="px-4 py-2 rounded-lg border border-white/20 text-xs font-medium text-white hover:border-[#2F8EFF] transition-colors cursor-pointer"
                    >
                      Clear All Filters
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenPost}
                      className="px-4 py-2 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] text-xs font-semibold text-[#05080D] transition-colors cursor-pointer"
                    >
                      Post Listing
                    </button>
                  </div>
                </div>
              )}

              {/* 3-Column Automotive Retail Grid */}
              {!loading && listings.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {listings.map((item) => {
                    const isCompared = compareIds.includes(item.id);
                    return (
                      <article
                        key={item.id}
                        onClick={() => openDetail(item)}
                        className="group flex flex-col rounded-xl overflow-hidden border border-white/10 bg-[#0D1219] hover:border-[#2F8EFF]/65 transition-all duration-150 cursor-pointer hover:-translate-y-0.5"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0E14] relative">
                          <MotorImage
                            src={item.image_url}
                            alt={item.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1219]/80 via-transparent to-transparent" />
                          {item.is_external_attributed && (
                            <span className="absolute bottom-2.5 left-3 text-[11px] font-medium text-[#C4CCD8] bg-[#07090D]/80 px-2 py-0.5 rounded border border-white/10">
                              Source Preview · {item.source_name}
                            </span>
                          )}
                        </div>

                        <div className="p-5 flex-1 flex flex-col">
                          {/* Unboxed Quiet Metadata (Zero-Pill Rule) */}
                          <div className="flex items-center justify-between gap-2 text-xs text-[#8B97A8]">
                            <span className="truncate">
                              <span className="text-[#C4CCD8]">{item.category_name}</span> ·{' '}
                              <span className="capitalize">{item.condition}</span> · {item.city}
                            </span>
                            <span className="font-mono text-[#7DBDFF] shrink-0">
                              {formatFreshnessAge(item.original_posted_at)}
                            </span>
                          </div>

                          <h3 className="mt-2 text-base font-semibold text-white group-hover:text-[#52A4FF] transition-colors line-clamp-2 leading-snug">
                            {isAm && item.title_am ? item.title_am : item.title}
                          </h3>

                          <div className="mt-2 flex items-baseline gap-2.5 flex-wrap">
                            <p className="text-lg font-semibold text-[#52A4FF] font-mono tabular-nums">
                              {formatPriceValue(item.price_etb, currency, rates)}
                            </p>
                            {item.previous_price_etb && item.previous_price_etb > item.price_etb && (
                              <span className="text-xs text-[#7D8A9C] line-through font-mono tabular-nums">
                                {formatPriceValue(item.previous_price_etb, currency, rates)}
                              </span>
                            )}
                            {item.est_roi_pct > 0 && item.category_slug !== 'services' && (
                              <span className="text-xs font-mono text-emerald-300">
                                +{item.est_roi_pct}% est. ROI
                              </span>
                            )}
                          </div>

                          {/* Key Specs Row */}
                          <div className="mt-3 pt-3 border-t border-white/8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A6B2C2] font-mono tabular-nums">
                            <span>{item.year}</span>
                            {item.powertrain === 'electric' && item.battery_range_km ? (
                              <span className="inline-flex items-center gap-1 text-[#7DBDFF]">
                                <BatteryCharging className="w-3.5 h-3.5" />
                                {item.battery_range_km} km
                              </span>
                            ) : item.engine_cc > 0 ? (
                              <span className="inline-flex items-center gap-1">
                                <Gauge className="w-3.5 h-3.5" />
                                {item.engine_cc} cc
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Wrench className="w-3.5 h-3.5" />
                                {item.powertrain === 'service' ? 'Service' : 'OEM Spec'}
                              </span>
                            )}
                            {item.mileage_km > 0 && <span>{item.mileage_km.toLocaleString()} km</span>}
                            {item.risk_flags.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-amber-300">
                                <AlertTriangle className="w-3 h-3" />
                                Review Flag
                              </span>
                            )}
                          </div>

                          {/* Honest Verification Status & Compare / Original Link */}
                          <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-[#8B97A8] truncate">
                              <ShieldCheck
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  item.verification_level >= 2 ? 'text-[#52A4FF]' : 'text-[#7D8A9C]'
                                }`}
                              />
                              <span className="truncate">
                                {verificationLabel(item.verification_level, item.is_external_attributed)}
                              </span>
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.linked_product_id && Number(item.stock ?? 1) > 0 && onAddToCart && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAddToCart(toMarketplaceProduct(item), 1);
                                  }}
                                  className="px-2 py-1 rounded bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <ShoppingCart className="w-3 h-3" />
                                  <span>{isAm ? 'ጋሪ' : 'Cart'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCompare(item.id);
                                }}
                                className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer transition-colors ${
                                  isCompared
                                    ? 'border-[#2F8EFF] bg-[#132033] text-[#7DBDFF]'
                                    : 'border-white/12 text-[#A6B2C2] hover:text-white'
                                }`}
                              >
                                {isCompared ? 'Compared' : '+ Compare'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* SECTION 10: STICKY COMPARE MOTORCYCLES TRAY */}
          {comparedItems.length > 0 && (
            <div className="fixed bottom-[132px] md:bottom-[72px] lg:bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94vw] max-w-3xl rounded-xl border border-[#2F8EFF]/50 bg-[#0A1019]/95 backdrop-blur-md px-4 py-3 shadow-2xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <GitCompare className="w-4 h-4 text-[#52A4FF] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    Compare Motorcycles ({comparedItems.length}/3)
                  </p>
                  <p className="text-[11px] text-[#8B97A8] truncate">
                    {comparedItems.map((i) => i.model || i.brand).join(' vs ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-[#A6B2C2] hover:text-white cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] text-xs font-semibold cursor-pointer"
                >
                  Compare Now
                </button>
              </div>
            </div>
          )}

          {/* QUIET FOOTER CTA */}
          <section className="border-t border-white/8 bg-[#07090D] py-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  Selling a motorcycle, Bajaj fleet, spare parts, or repair service?
                </h2>
                <p className="mt-1 text-sm text-[#8B97A8]">
                  Reach verified buyers across Addis Ababa, Arba Minch, Hawassa, Bahir Dar, Adama, and Dire Dawa.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenPost}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#E6ECF4] hover:bg-white text-[#07090D] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>List on Motor Exchange</span>
              </button>
            </div>
          </section>
        </>
      )}

      {/* DETAIL MODAL (Specs + 5-Level Verification + AI Resale Intelligence + Attribution + Inquiry) */}
      {activeListing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeListing.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setActiveListing(null)}
        >
          <div
            className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0C1017] text-[#E6ECF4] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveListing(null)}
              aria-label="Close listing details"
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Gallery, Technical Sheet, 5-Level Verification & AI Resale Valuation */}
              <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-white/10">
                <div className="aspect-[16/10] w-full bg-[#07090D] overflow-hidden relative">
                  <MotorImage
                    src={activeListing.image_url}
                    alt={activeListing.title}
                    className="w-full h-full object-cover"
                  />
                  {activeListing.is_external_attributed && (
                    <span className="absolute bottom-3 left-3 text-xs text-white bg-black/75 px-3 py-1 rounded border border-white/15">
                      Authorized studio preview · Original listing on {activeListing.source_name}
                    </span>
                  )}
                </div>
                <div className="p-6 space-y-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#8B97A8]">
                      <span className="text-[#52A4FF] font-medium">{activeListing.category_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{activeListing.condition}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeListing.brand} {activeListing.model}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Eye className="w-3.5 h-3.5" />
                        {activeListing.views_count}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-white">
                      {activeListing.title}
                    </h2>

                    <p className="mt-3 text-sm text-[#C4CCD8] leading-relaxed">
                      {activeListing.description}
                    </p>

                    {activeListing.original_listing_url && (
                      <div className="mt-3">
                        <a
                          href={activeListing.original_listing_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52A4FF] hover:text-[#82BDFF] underline underline-offset-4"
                        >
                          <span>View Original Seller Listing on {activeListing.source_name}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Anomaly / Risk Alerts (Transparent Disclosure) */}
                  {activeListing.risk_flags.length > 0 && (
                    <div className="p-3.5 rounded-xl border border-amber-500/35 bg-amber-950/25 text-xs text-amber-200 space-y-1">
                      <p className="font-semibold inline-flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-amber-400" />
                        <span>Automated Anomaly Flags Detected</span>
                      </p>
                      <ul className="list-disc pl-5 space-y-0.5 text-amber-100/90">
                        {activeListing.risk_flags.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* AI Price & Resale Opportunity Intelligence */}
                  {activeListing.estimated_market_price_etb > 0 && (
                    <div className="p-4 rounded-xl border border-[#2F8EFF]/25 bg-[#0A111B]">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h3 className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#52A4FF]" />
                          <span>AI Price &amp; Resale Intelligence</span>
                        </h3>
                        <span className="text-xs font-mono text-[#7DBDFF]">
                          Opportunity Score: {activeListing.opportunity_score}/100
                        </span>
                      </div>
                      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <dt className="text-[#7D8A9C]">Est. Ethiopian Market</dt>
                          <dd className="mt-0.5 font-mono text-white tabular-nums">
                            {formatPriceValue(activeListing.estimated_market_price_etb, currency, rates)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7D8A9C]">Max Recommended Buy</dt>
                          <dd className="mt-0.5 font-mono text-white tabular-nums">
                            {formatPriceValue(activeListing.max_recommended_buy_etb, currency, rates)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7D8A9C]">Expected Resale</dt>
                          <dd className="mt-0.5 font-mono text-[#7DBDFF] tabular-nums">
                            {formatPriceValue(activeListing.expected_resale_etb, currency, rates)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7D8A9C]">Est. Repair / Prep</dt>
                          <dd className="mt-0.5 font-mono text-[#C4CCD8] tabular-nums">
                            {formatPriceValue(activeListing.est_repair_cost_etb, currency, rates)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7D8A9C]">Transport &amp; Docs</dt>
                          <dd className="mt-0.5 font-mono text-[#C4CCD8] tabular-nums">
                            {formatPriceValue(
                              activeListing.est_transport_cost_etb + activeListing.est_docs_cost_etb,
                              currency,
                              rates,
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#7D8A9C]">Est. Net Profit / ROI</dt>
                          <dd
                            className={`mt-0.5 font-mono tabular-nums ${
                              activeListing.est_net_profit_etb >= 0 ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {activeListing.est_net_profit_etb >= 0 ? '+' : ''}
                            {formatPriceValue(activeListing.est_net_profit_etb, currency, rates)} ({activeListing.est_roi_pct}%)
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 text-[11px] text-[#7D8A9C]">
                        Based on {activeListing.comparable_count} comparable listings. Asking prices represent seller listings and modeled estimates — not verified completed sale prices.
                      </p>
                    </div>
                  )}

                  {/* 5-Level Verification Pipeline */}
                  <div className="border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <h3 className="text-xs font-semibold text-[#8B97A8]">5-Level Verification Pipeline</h3>
                      <span className="text-xs font-mono text-[#52A4FF]">
                        {verificationLabel(activeListing.verification_level, activeListing.is_external_attributed)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                      {[
                        { lvl: 1, label: 'Source Verified' },
                        { lvl: 2, label: 'Seller Identity' },
                        { lvl: 3, label: 'Stock Confirmed' },
                        { lvl: 4, label: 'Docs Inspected' },
                        { lvl: 5, label: 'Physical Check' },
                      ].map((step) => {
                        const passed = activeListing.verification_level >= step.lvl;
                        return (
                          <div
                            key={step.lvl}
                            className={`p-2 rounded-lg border ${
                              passed
                                ? 'border-[#2F8EFF]/45 bg-[#101C2C] text-white'
                                : 'border-white/8 bg-[#090C12] text-[#6B7789]'
                            }`}
                          >
                            <span className="font-mono">L{step.lvl}</span> · {step.label}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Full Technical Specifications Table */}
                  <div className="border-t border-white/10 pt-4">
                    <h3 className="text-xs font-semibold text-[#8B97A8] mb-3">
                      Technical Specifications &amp; Provenance
                    </h3>
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
                      <div>
                        <dt className="text-[#7D8A9C]">Year</dt>
                        <dd className="mt-0.5 text-white font-mono tabular-nums">{activeListing.year}</dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8A9C]">Powertrain</dt>
                        <dd className="mt-0.5 text-white capitalize">{activeListing.powertrain}</dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8A9C]">
                          {activeListing.powertrain === 'electric' ? 'Battery Range' : 'Engine Size'}
                        </dt>
                        <dd className="mt-0.5 text-white font-mono tabular-nums">
                          {activeListing.powertrain === 'electric' && activeListing.battery_range_km
                            ? `${activeListing.battery_range_km} km`
                            : activeListing.engine_cc > 0
                              ? `${activeListing.engine_cc} cc`
                              : 'N/A'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8A9C]">Mileage</dt>
                        <dd className="mt-0.5 text-white font-mono tabular-nums">
                          {activeListing.mileage_km.toLocaleString()} km
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8A9C]">Registration</dt>
                        <dd className="mt-0.5 text-white">{activeListing.registration_status || 'On Source'}</dd>
                      </div>
                      <div>
                        <dt className="text-[#7D8A9C]">Posted Date</dt>
                        <dd className="mt-0.5 text-white font-mono">
                          {(activeListing.original_posted_at || activeListing.created_at).slice(0, 10)}
                        </dd>
                      </div>
                      {activeListing.transmission && (
                        <div>
                          <dt className="text-[#7D8A9C]">Transmission</dt>
                          <dd className="mt-0.5 text-white">{activeListing.transmission}</dd>
                        </div>
                      )}
                      {activeListing.color && (
                        <div>
                          <dt className="text-[#7D8A9C]">Finish</dt>
                          <dd className="mt-0.5 text-white">{activeListing.color}</dd>
                        </div>
                      )}
                      {Object.entries(activeListing.specs).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-[#7D8A9C]">{k}</dt>
                          <dd className="mt-0.5 text-white">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </div>

              {/* Right Contiguous Contact & Inquiry Module */}
              <div className="lg:col-span-5 p-6 flex flex-col justify-between bg-[#0A0E14]">
                <div>
                  <p className="text-xs text-[#8B97A8]">Seller Asking Price</p>
                  <div className="mt-1 flex items-baseline gap-2.5 flex-wrap">
                    <p className="text-3xl font-semibold text-[#52A4FF] font-mono tabular-nums">
                      {formatPriceValue(activeListing.price_etb, currency, rates)}
                    </p>
                    {activeListing.previous_price_etb && activeListing.previous_price_etb > activeListing.price_etb && (
                      <span className="text-sm text-[#7D8A9C] line-through font-mono">
                        {formatPriceValue(activeListing.previous_price_etb, currency, rates)}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono px-2 py-0.5 rounded ${
                        Number(activeListing.stock ?? 1) > 0
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {Number(activeListing.stock ?? 1) > 0
                        ? `In Stock (${activeListing.stock ?? 1})`
                        : 'Out of Stock'}
                    </span>
                    {activeListing.oem_part_number && (
                      <span className="font-mono text-[#7DBDFF]">
                        OEM: {activeListing.oem_part_number}
                      </span>
                    )}
                  </div>

                  {/* Direct E-Commerce Actions: Add to Cart, Buy Now, Favorite, RFQ, Compare Suppliers, Report */}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {activeListing.linked_product_id && Number(activeListing.stock ?? 1) > 0 && onAddToCart && (
                      <button
                        type="button"
                        onClick={() => onAddToCart(toMarketplaceProduct(activeListing), 1)}
                        className="h-10 px-3 rounded-xl bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>{isAm ? 'ወደ ጋሪ ጨምር' : 'Add to Cart'}</span>
                      </button>
                    )}
                    {activeListing.linked_product_id && Number(activeListing.stock ?? 1) > 0 && onBuyNow && (
                      <button
                        type="button"
                        onClick={() => {
                          onBuyNow(toMarketplaceProduct(activeListing), 1);
                          setActiveListing(null);
                        }}
                        className="h-10 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05080D] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{isAm ? 'አሁን ግዛ' : 'Buy Now'}</span>
                      </button>
                    )}
                    {activeListing.linked_product_id && onToggleWishlist && (
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(activeListing.linked_product_id!)}
                        className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          wishlistIds.includes(activeListing.linked_product_id)
                            ? 'border-[#2F8EFF] bg-[#132033] text-[#7DBDFF]'
                            : 'border-white/15 text-[#C4CCD8] hover:text-white'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span>
                          {wishlistIds.includes(activeListing.linked_product_id) ? 'Saved' : 'Save Favorite'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowCompatModal(true);
                        setCompatQueryModel(activeListing.model || activeListing.brand);
                        setCompatQueryOem(activeListing.oem_part_number || '');
                        handleCompatSearch(activeListing.model || activeListing.brand, activeListing.oem_part_number || '');
                      }}
                      className="h-9 px-3 rounded-lg border border-white/15 text-xs font-medium text-[#C4CCD8] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <GitCompare className="w-3.5 h-3.5 text-[#52A4FF]" />
                      <span>Compare Suppliers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRfqBox((v) => !v)}
                      className="h-9 px-3 rounded-lg border border-white/15 text-xs font-medium text-[#C4CCD8] hover:text-white cursor-pointer"
                    >
                      Request Quote (RFQ)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReportBox((v) => !v)}
                      className="h-9 px-3 rounded-lg border border-red-500/30 text-xs font-medium text-red-300 hover:bg-red-950/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report Listing</span>
                    </button>
                  </div>

                  {showRfqBox && (
                    <div className="mt-3 p-3 rounded-xl border border-[#2F8EFF]/30 bg-[#0E1622] space-y-2 text-xs">
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          value={rfqQty}
                          onChange={(e) => setRfqQty(e.target.value)}
                          placeholder="Qty"
                          className="w-20 h-8 px-2 rounded bg-[#07090D] border border-white/15 text-white font-mono"
                        />
                        <input
                          type="text"
                          value={rfqNotes}
                          onChange={(e) => setRfqNotes(e.target.value)}
                          placeholder="Bulk discount / delivery notes..."
                          className="flex-1 h-8 px-2 rounded bg-[#07090D] border border-white/15 text-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSubmitRfq(activeListing)}
                        className="w-full h-8 rounded bg-[#2F8EFF] text-[#05080D] font-semibold cursor-pointer"
                      >
                        Send Quotation Request
                      </button>
                    </div>
                  )}

                  {showReportBox && (
                    <div className="mt-3 p-3 rounded-xl border border-red-500/35 bg-red-950/25 space-y-2 text-xs">
                      <input
                        type="text"
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Why is this listing suspicious or inaccurate?"
                        className="w-full h-8 px-2 rounded bg-[#07090D] border border-white/15 text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleReportListing(activeListing)}
                        className="w-full h-8 rounded bg-red-500 text-white font-semibold cursor-pointer"
                      >
                        Submit Report to Admin
                      </button>
                    </div>
                  )}

                  {activeListing.status !== 'active' && (
                    <p className="mt-2 text-xs font-medium text-amber-300 capitalize">
                      Status: {activeListing.status}
                    </p>
                  )}

                  <div className="mt-5 py-4 border-y border-white/10 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-white font-medium">
                      <ShieldCheck
                        className={`w-4 h-4 shrink-0 ${
                          activeListing.verification_level >= 2 ? 'text-[#52A4FF]' : 'text-[#7D8A9C]'
                        }`}
                      />
                      <span>{activeListing.seller_name}</span>
                      <span className="text-[#7D8A9C]">
                        · {SELLER_TYPE_LABELS[activeListing.seller_type] || activeListing.seller_type}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[#A6B2C2]">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {activeListing.city}
                        {activeListing.district ? `, ${activeListing.district}` : ''}
                      </span>
                    </div>
                    {activeListing.seller_phone && (
                      <div className="flex items-center gap-2 text-[#52A4FF] font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{activeListing.seller_phone}</span>
                      </div>
                    )}
                  </div>

                  {/* Inquiry Form */}
                  {inquiryDone ? (
                    <div className="mt-5 p-4 rounded-xl border border-[#2F8EFF]/35 bg-[#101C2C] text-sm">
                      <div className="flex items-center gap-2 text-[#7DBDFF] font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Request sent to {inquiryDone.sellerName}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#C4CCD8]">
                        Contact reference: <span className="font-mono">{inquiryDone.sellerPhone}</span>.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitInquiry} className="mt-5 space-y-3">
                      <h3 className="text-sm font-semibold text-white">
                        {activeListing.condition === 'service'
                          ? 'Book Service or Inspection'
                          : 'Contact Seller / Book Viewing'}
                      </h3>
                      <select
                        value={inquiryType}
                        onChange={(e) => setInquiryType(e.target.value as typeof inquiryType)}
                        className="w-full h-10 px-3 rounded-lg bg-[#0E131B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#2F8EFF]"
                      >
                        <option value="call_back">Request Call Back</option>
                        <option value="test_ride">Schedule Viewing / Test Ride</option>
                        <option value="price_offer">Submit Price Offer</option>
                        <option value="inspection">Pre-Purchase Inspection</option>
                        <option value="service_booking">Book Workshop Service</option>
                      </select>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          required
                          type="text"
                          value={inquiryName}
                          onChange={(e) => setInquiryName(e.target.value)}
                          placeholder="Your name"
                          className="h-10 px-3 rounded-lg bg-[#0E131B] border border-white/15 text-xs text-white placeholder:text-[#7D8A9C] focus:outline-none focus:border-[#2F8EFF]"
                        />
                        <input
                          required
                          type="tel"
                          value={inquiryPhone}
                          onChange={(e) => setInquiryPhone(e.target.value)}
                          placeholder="Phone (+251 9...)"
                          className="h-10 px-3 rounded-lg bg-[#0E131B] border border-white/15 text-xs text-white placeholder:text-[#7D8A9C] focus:outline-none focus:border-[#2F8EFF]"
                        />
                      </div>

                      {inquiryType === 'price_offer' && (
                        <input
                          type="number"
                          min={1}
                          value={inquiryOffer}
                          onChange={(e) => setInquiryOffer(e.target.value)}
                          placeholder="Your offer in ETB"
                          className="w-full h-10 px-3 rounded-lg bg-[#0E131B] border border-white/15 text-xs text-white font-mono placeholder:text-[#7D8A9C] focus:outline-none focus:border-[#2F8EFF]"
                        />
                      )}

                      <textarea
                        rows={3}
                        value={inquiryMessage}
                        onChange={(e) => setInquiryMessage(e.target.value)}
                        placeholder="Ask about plate transfer, warranty, delivery, or inspection..."
                        className="w-full p-3 rounded-lg bg-[#0E131B] border border-white/15 text-xs text-white placeholder:text-[#7D8A9C] focus:outline-none focus:border-[#2F8EFF]"
                      />

                      {inquiryError && <p className="text-xs text-red-400">{inquiryError}</p>}

                      <button
                        type="submit"
                        disabled={inquiryBusy}
                        className="w-full h-11 rounded-xl bg-[#2F8EFF] hover:bg-[#499DFF] disabled:opacity-60 text-[#05080D] text-sm font-semibold transition-colors cursor-pointer"
                      >
                        {inquiryBusy ? 'Sending...' : 'Send Inquiry'}
                      </button>
                    </form>
                  )}
                </div>

                {/* Owner / Admin Moderation & Stock/Price Controls */}
                {user && (isAdmin || activeListing.owner_user_id === user.id) && (
                  <div className="mt-6 pt-4 border-t border-white/10 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        value={quickPrice}
                        onChange={(e) => setQuickPrice(e.target.value)}
                        aria-label="Edit price ETB"
                        className="flex-1 h-8 px-2.5 rounded-lg bg-[#0E131B] border border-white/15 text-xs font-mono text-white"
                        placeholder="Price ETB"
                      />
                      <input
                        type="number"
                        min={0}
                        value={quickStock}
                        onChange={(e) => setQuickStock(e.target.value)}
                        aria-label="Edit stock quantity"
                        className="w-20 h-8 px-2.5 rounded-lg bg-[#0E131B] border border-white/15 text-xs font-mono text-white"
                        placeholder="Stock"
                      />
                      <button
                        type="button"
                        disabled={quickBusy}
                        onClick={() => handleQuickEditPriceStock(activeListing)}
                        className="h-8 px-3 rounded-lg bg-[#2F8EFF] text-[#05080D] text-xs font-semibold cursor-pointer"
                      >
                        {quickBusy ? 'Saving...' : 'Save Stock/Price'}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSold(activeListing)}
                        className="flex-1 h-9 px-3 rounded-lg border border-white/15 text-xs font-medium text-[#E6ECF4] hover:border-[#2F8EFF] cursor-pointer"
                      >
                        {activeListing.status === 'sold' ? 'Reactivate' : 'Mark as Sold'}
                      </button>
                      {isAdmin && activeListing.is_external_attributed && (
                        <button
                          type="button"
                          onClick={() => handleReviewItem(activeListing.id, 'approve_publish')}
                          className="h-9 px-3 rounded-lg bg-emerald-500/20 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                        >
                          Approve Rights
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(activeListing.id)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-red-500/35 text-xs font-medium text-red-300 hover:bg-red-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Related Listings Strip */}
            {!detailLoading && relatedListings.length > 0 && (
              <div className="border-t border-white/10 p-6 bg-[#07090D]">
                <h3 className="text-sm font-semibold text-white mb-4">Similar in {activeListing.category_name}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {relatedListings.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => openDetail(rel)}
                      className="text-left rounded-xl overflow-hidden border border-white/10 bg-[#0D1219] hover:border-[#2F8EFF]/60 transition-colors cursor-pointer"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden">
                        <MotorImage src={rel.image_url} alt={rel.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-3">
                        <p className="text-xs font-medium text-white truncate">{rel.title}</p>
                        <p className="mt-1 text-xs font-mono tabular-nums text-[#52A4FF]">
                          {formatPriceValue(rel.price_etb, currency, rates)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 10: SIDE-BY-SIDE COMPARE MOTORCYCLES MODAL */}
      {showCompareModal && comparedItems.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare Motorcycles"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setShowCompareModal(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[90vh] overflow-auto rounded-2xl border border-white/15 bg-[#0C1017] p-6 text-[#E6ECF4] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10 mb-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#52A4FF]" />
                <h2 className="font-display text-xl font-semibold text-white">
                  Compare Motorcycles Side by Side
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#A6B2C2] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="py-3 pr-4 text-[#8B97A8] font-medium w-44">Specification</th>
                    {comparedItems.map((m) => (
                      <th key={m.id} className="py-3 px-4 font-semibold text-white min-w-[210px]">
                        {m.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Asking Price</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 font-mono text-[#52A4FF] font-semibold">
                        {formatPriceValue(m.price_etb, currency, rates)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Est. Ethiopian Market</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 font-mono text-white">
                        {formatPriceValue(m.estimated_market_price_etb || m.price_etb, currency, rates)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Projected Net Profit / ROI</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 font-mono text-emerald-300">
                        {formatPriceValue(m.est_net_profit_etb, currency, rates)} ({m.est_roi_pct}%)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Opportunity Score</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 font-mono text-white">{m.opportunity_score}/100</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Brand / Model / Year</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 text-[#C4CCD8]">
                        {m.brand} {m.model} ({m.year})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Engine / EV Range</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 font-mono text-[#C4CCD8]">
                        {m.powertrain === 'electric'
                          ? `Electric · ${m.battery_range_km || 120} km`
                          : `${m.engine_cc} cc · ${m.powertrain}`}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">City &amp; Registration</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 text-[#C4CCD8]">
                        {m.city} · {m.registration_status}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-[#8B97A8]">Verification Level</td>
                    {comparedItems.map((m) => (
                      <td key={m.id} className="py-3 px-4 text-[#7DBDFF]">
                        {verificationLabel(m.verification_level, m.is_external_attributed)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* POST LISTING MODAL */}
      {showPostModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Post Motor Exchange Listing"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setShowPostModal(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0C1017] p-6 text-[#E6ECF4] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <Motorbike className="w-5 h-5 text-[#52A4FF]" />
                <h2 className="font-display text-xl font-semibold text-white">Post to Motor Exchange</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                aria-label="Close post listing dialog"
                className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#A6B2C2] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPost} className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[#8B97A8] mb-1">Listing Title *</label>
                  <input
                    required
                    type="text"
                    value={postForm.title}
                    onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                    placeholder="e.g. Bajaj Pulsar NS200 Matte Black 2025"
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Category *</label>
                  <select
                    value={postForm.category_slug}
                    onChange={(e) => setPostForm({ ...postForm, category_slug: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white focus:outline-none focus:border-[#2F8EFF]"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.name_en}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Condition *</label>
                  <select
                    value={postForm.condition}
                    onChange={(e) => setPostForm({ ...postForm, condition: e.target.value as typeof postForm.condition })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white focus:outline-none focus:border-[#2F8EFF]"
                  >
                    <option value="new">New</option>
                    <option value="used">Used</option>
                    <option value="refurbished">Refurbished</option>
                    <option value="service">Service</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Brand / Make *</label>
                  <input
                    required
                    type="text"
                    value={postForm.brand}
                    onChange={(e) => setPostForm({ ...postForm, brand: e.target.value })}
                    placeholder="Bajaj, Yamaha, KTM, TVS..."
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Model</label>
                  <input
                    type="text"
                    value={postForm.model}
                    onChange={(e) => setPostForm({ ...postForm, model: e.target.value })}
                    placeholder="NS200, CRF250L, RE-EV..."
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Price (ETB) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={postForm.price_etb}
                    onChange={(e) => setPostForm({ ...postForm, price_etb: e.target.value })}
                    placeholder="350000"
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Model Year</label>
                  <input
                    type="number"
                    min={1995}
                    max={2028}
                    value={postForm.year}
                    onChange={(e) => setPostForm({ ...postForm, year: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Powertrain</label>
                  <select
                    value={postForm.powertrain}
                    onChange={(e) => setPostForm({ ...postForm, powertrain: e.target.value as typeof postForm.powertrain })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white focus:outline-none focus:border-[#2F8EFF]"
                  >
                    <option value="electric">Electric</option>
                    <option value="petrol">Petrol</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="accessory">Spare Part / Gear</option>
                    <option value="service">Workshop Service</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">
                    {postForm.powertrain === 'electric' ? 'Battery Range (km)' : 'Engine Size (cc)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={postForm.powertrain === 'electric' ? postForm.battery_range_km : postForm.engine_cc}
                    onChange={(e) =>
                      postForm.powertrain === 'electric'
                        ? setPostForm({ ...postForm, battery_range_km: e.target.value })
                        : setPostForm({ ...postForm, engine_cc: e.target.value })
                    }
                    placeholder={postForm.powertrain === 'electric' ? '180' : '200'}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">City *</label>
                  <select
                    value={postForm.city}
                    onChange={(e) => setPostForm({ ...postForm, city: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white focus:outline-none focus:border-[#2F8EFF]"
                  >
                    {ETHIOPIAN_CITIES.map((city) => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">District / Area</label>
                  <input
                    type="text"
                    value={postForm.district}
                    onChange={(e) => setPostForm({ ...postForm, district: e.target.value })}
                    placeholder="Bole, Sikela, Piazza..."
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Registration / Docs</label>
                  <select
                    value={postForm.registration_status}
                    onChange={(e) => setPostForm({ ...postForm, registration_status: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white focus:outline-none focus:border-[#2F8EFF]"
                  >
                    <option value="Cleared / Plate Ready">Cleared / Plate Ready</option>
                    <option value="Customs Cleared — Pending Plate">Customs Cleared — Pending Plate</option>
                    <option value="Blue Book / Libret Transfer Ready">Blue Book / Libret Transfer Ready</option>
                    <option value="Missing Registration Docs">Missing Registration Docs</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#8B97A8] mb-1">Contact Phone *</label>
                  <input
                    required
                    type="tel"
                    value={postForm.seller_phone}
                    onChange={(e) => setPostForm({ ...postForm, seller_phone: e.target.value })}
                    placeholder="+251 911 ..."
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[#8B97A8] mb-1">Photo URL (optional — authorized studio photo used if empty)</label>
                  <input
                    type="url"
                    value={postForm.image_url}
                    onChange={(e) => setPostForm({ ...postForm, image_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[#8B97A8] mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={postForm.description}
                    onChange={(e) => setPostForm({ ...postForm, description: e.target.value })}
                    placeholder="Condition, service history, documentation, battery health, or included accessories..."
                    className="w-full p-3 rounded-lg bg-[#090C12] border border-white/15 text-white placeholder:text-[#6B7789] focus:outline-none focus:border-[#2F8EFF]"
                  />
                </div>
              </div>

              {postError && <p role="alert" className="text-xs text-red-400">{postError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="h-10 px-4 rounded-lg border border-white/15 text-[#C4CCD8] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={postBusy}
                  className="h-10 px-5 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] disabled:opacity-60 text-[#05080D] font-semibold cursor-pointer"
                >
                  {postBusy ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OEM COMPATIBILITY & COMPARE SUPPLIERS MODAL */}
      {showCompatModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setShowCompatModal(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0C1017] p-6 text-[#E6ECF4] shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">
                OEM Part Finder &amp; Supplier Price Comparison
              </h2>
              <button
                type="button"
                onClick={() => setShowCompatModal(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-[#A6B2C2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                value={compatQueryModel}
                onChange={(e) => setCompatQueryModel(e.target.value)}
                placeholder="Bike model (e.g. Boxer BM150, HLX 125)"
                className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
              />
              <input
                value={compatQueryOem}
                onChange={(e) => setCompatQueryOem(e.target.value)}
                placeholder="OEM part number (e.g. DU101040)"
                className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono"
              />
              <button
                type="button"
                disabled={compatBusy}
                onClick={() => handleCompatSearch()}
                className="h-10 px-4 rounded-lg bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] font-semibold cursor-pointer"
              >
                {compatBusy ? 'Searching...' : 'Find Matching Suppliers'}
              </button>
            </div>
            <div className="space-y-2">
              {compatResults.products.length === 0 && compatResults.listings.length === 0 ? (
                <p className="text-[#8B97A8] py-4">
                  Enter a bike model or OEM number to compare prices across verified Ethiopian suppliers.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[#8B97A8]">
                        <th className="py-2 pr-3 font-medium">Part / Listing</th>
                        <th className="py-2 pr-3 font-medium">OEM</th>
                        <th className="py-2 pr-3 font-medium">Supplier</th>
                        <th className="py-2 pr-3 font-medium">City</th>
                        <th className="py-2 pr-3 font-medium text-right">Stock</th>
                        <th className="py-2 text-right font-medium">ETB Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8">
                      {compatResults.products.map((prod) => (
                        <tr key={`cp-${String(prod.id)}`}>
                          <td className="py-2.5 pr-3 font-medium text-white">{String(prod.title)}</td>
                          <td className="py-2.5 pr-3 font-mono text-[#7DBDFF]">{String(prod.sku || 'OEM')}</td>
                          <td className="py-2.5 pr-3 text-[#C4CCD8]">{String(prod.seller_name)}</td>
                          <td className="py-2.5 pr-3 text-[#8B97A8]">{String(prod.city)}</td>
                          <td className="py-2.5 pr-3 text-right font-mono text-emerald-300">
                            {Number(prod.stock || 0)}
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-[#52A4FF]">
                            {formatPriceValue(Number(prod.price_etb || 0), currency, rates)}
                          </td>
                        </tr>
                      ))}
                      {compatResults.listings.map((lst) => (
                        <tr key={`cl-${String(lst.id)}`}>
                          <td className="py-2.5 pr-3 font-medium text-white">{String(lst.title)}</td>
                          <td className="py-2.5 pr-3 font-mono text-[#7DBDFF]">
                            {String(lst.oem_part_number || lst.model || 'Exchange')}
                          </td>
                          <td className="py-2.5 pr-3 text-[#C4CCD8]">{String(lst.seller_name)}</td>
                          <td className="py-2.5 pr-3 text-[#8B97A8]">{String(lst.city)}</td>
                          <td className="py-2.5 pr-3 text-right font-mono text-emerald-300">
                            {Number(lst.stock ?? 1)}
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-[#52A4FF]">
                            {formatPriceValue(Number(lst.price_etb || 0), currency, rates)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REQUEST MISSING PART MODAL */}
      {showMissingModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setShowMissingModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0C1017] p-6 text-[#E6ECF4] shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">Request a Missing Part or Bike</h2>
              <button
                type="button"
                onClick={() => setShowMissingModal(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-[#A6B2C2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitMissingPart} className="space-y-3">
              <input
                required
                value={missingForm.part_name}
                onChange={(e) => setMissingForm({ ...missingForm, part_name: e.target.value })}
                placeholder="Part or bike needed * (e.g. TVS HLX 125 Carburetor)"
                className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={missingForm.oem_number}
                  onChange={(e) => setMissingForm({ ...missingForm, oem_number: e.target.value })}
                  placeholder="OEM # (Optional)"
                  className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono"
                />
                <input
                  value={missingForm.bike_brand}
                  onChange={(e) => setMissingForm({ ...missingForm, bike_brand: e.target.value })}
                  placeholder="Brand (Bajaj, TVS, Lifan)"
                  className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
                />
                <input
                  value={missingForm.bike_model}
                  onChange={(e) => setMissingForm({ ...missingForm, bike_model: e.target.value })}
                  placeholder="Bike Model"
                  className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
                />
                <input
                  value={missingForm.city}
                  onChange={(e) => setMissingForm({ ...missingForm, city: e.target.value })}
                  placeholder="City"
                  className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
                />
                <input
                  required
                  value={missingForm.buyer_name}
                  onChange={(e) => setMissingForm({ ...missingForm, buyer_name: e.target.value })}
                  placeholder="Your Name *"
                  className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
                />
                <input
                  required
                  value={missingForm.buyer_phone}
                  onChange={(e) => setMissingForm({ ...missingForm, buyer_phone: e.target.value })}
                  placeholder="Phone (+251...) *"
                  className="h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono"
                />
              </div>
              <input
                type="number"
                min={0}
                value={missingForm.max_budget_etb}
                onChange={(e) => setMissingForm({ ...missingForm, max_budget_etb: e.target.value })}
                placeholder="Max Budget ETB (Optional)"
                className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono"
              />
              <textarea
                rows={2}
                value={missingForm.notes}
                onChange={(e) => setMissingForm({ ...missingForm, notes: e.target.value })}
                placeholder="Notes, workshop delivery location..."
                className="w-full p-3 rounded-lg bg-[#090C12] border border-white/15 text-white"
              />
              <button
                type="submit"
                disabled={missingBusy}
                className="w-full h-10 rounded-xl bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] font-semibold cursor-pointer"
              >
                {missingBusy ? 'Submitting...' : 'Submit Missing Part Request'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* GUEST / REGISTERED ORDER TRACKING MODAL */}
      {showTrackModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setShowTrackModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0C1017] p-6 text-[#E6ECF4] shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-lg font-semibold text-white">Track Order Status</h2>
              <button
                type="button"
                onClick={() => setShowTrackModal(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-[#A6B2C2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleTrackOrder} className="space-y-3">
              <input
                required
                value={trackOrderNo}
                onChange={(e) => setTrackOrderNo(e.target.value)}
                placeholder="Order Number * (e.g. ETH-123456)"
                className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono"
              />
              <input
                required
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="Buyer Phone * (e.g. +251 9...)"
                className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white font-mono"
              />
              <button
                type="submit"
                disabled={trackBusy}
                className="w-full h-10 rounded-xl bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] font-semibold cursor-pointer"
              >
                {trackBusy ? 'Checking...' : 'Check Order Status'}
              </button>
            </form>
            {trackError && <p className="text-red-400">{trackError}</p>}
            {trackResult && (
              <div className="p-3.5 rounded-xl border border-[#2F8EFF]/35 bg-[#0A111B] space-y-1.5">
                <p className="font-mono font-semibold text-[#52A4FF]">{String(trackResult.order_number)}</p>
                <p>
                  Order Status: <strong className="uppercase">{String(trackResult.order_status)}</strong>
                </p>
                <p>
                  Payment: <strong className="uppercase">{String(trackResult.payment_status)}</strong>
                </p>
                <p>
                  Total: <span className="font-mono">{formatPriceValue(Number(trackResult.total_etb || 0), currency, rates)}</span>
                </p>
                <p className="text-[#8B97A8]">
                  Delivery: {String(trackResult.shipping_method || '')} · {String(trackResult.delivery_city || '')}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
