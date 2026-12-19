import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  CheckCircle2,
  Eye,
  Filter,
  Gauge,
  MapPin,
  Motorbike,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface MotorExchangePortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  user: MarketplaceUser | null;
  token: string | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onNotify?: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
  rates?: { USD?: number; EUR?: number };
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
}

interface OverviewStats {
  totalActive: number;
  electricCount: number;
  verifiedCount: number;
  newCount: number;
  usedCount: number;
  citiesCount: number;
  minPriceEtb: number;
  maxPriceEtb: number;
  avgPriceEtb: number;
}

interface OverviewFacets {
  brands: string[];
  cities: Array<{ city: string; count: number }>;
  years: number[];
}

const HERO_IMAGE = '/src/assets/images/motor_hero_2070_1797686033016.jpg';

const GROUP_TABS: Array<{ key: string; labelEn: string; labelAm: string }> = [
  { key: 'all', labelEn: 'All 15 Categories', labelAm: 'ሁሉም 15 ምድቦች' },
  { key: 'machines', labelEn: 'Motorcycles', labelAm: 'ሞተርሳይክሎች' },
  { key: 'mobility', labelEn: 'Electric & Fleet', labelAm: 'ኤሌክትሪክ እና ባጃጅ' },
  { key: 'condition', labelEn: 'New & Used', labelAm: 'አዲስ እና ያገለገለ' },
  { key: 'parts_services', labelEn: 'Parts, Gear & Service', labelAm: 'መለዋወጫ፣ ሄልሜት እና ጥገና' },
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

export function MotorExchangePortal({
  language,
  currency,
  user,
  token,
  onBack,
  onOpenAuth,
  onNotify,
  rates,
}: MotorExchangePortalProps) {
  const isAm = language === 'am';

  const [categories, setCategories] = useState<MotorCategory[]>([]);
  const [stats, setStats] = useState<OverviewStats>({
    totalActive: 0,
    electricCount: 0,
    verifiedCount: 0,
    newCount: 0,
    usedCount: 0,
    citiesCount: 0,
    minPriceEtb: 0,
    maxPriceEtb: 0,
    avgPriceEtb: 0,
  });
  const [facets, setFacets] = useState<OverviewFacets>({ brands: [], cities: [], years: [] });
  const [listings, setListings] = useState<MotorListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Category visual strip filter
  const [groupFilter, setGroupFilter] = useState<string>('all');

  // Active search & multi-facet filters
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [powertrainFilter, setPowertrainFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minYear, setMinYear] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('featured');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Detail modal
  const [activeListing, setActiveListing] = useState<MotorListing | null>(null);
  const [relatedListings, setRelatedListings] = useState<MotorListing[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Inquiry form inside detail modal
  const [inquiryType, setInquiryType] = useState<'call_back' | 'test_ride' | 'price_offer' | 'service_booking' | 'inspection'>('call_back');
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
    price_etb: '',
    city: 'Addis Ababa',
    district: '',
    seller_type: 'dealer' as 'dealer' | 'individual' | 'verified_workshop' | 'importer',
    seller_name: user?.name || '',
    seller_phone: '',
    image_url: '',
    description: '',
  });

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  // Fetch metadata (15 categories + live overview stats & facets)
  const fetchMeta = useCallback(async () => {
    try {
      const [catRes, ovRes] = await Promise.all([
        fetch('/api/motor-exchange/categories'),
        fetch('/api/motor-exchange/overview'),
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
    } catch {
      // Non-fatal; listing fetch surfaces connectivity errors
    }
  }, []);

  // Fetch filtered listings
  const fetchListings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.set('category', selectedCategory);
      if (conditionFilter !== 'all') params.set('condition', conditionFilter);
      if (powertrainFilter !== 'all') params.set('powertrain', powertrainFilter);
      if (cityFilter !== 'all') params.set('city', cityFilter);
      if (brandFilter !== 'all') params.set('brand', brandFilter);
      if (verifiedOnly) params.set('verified', 'true');
      if (minPrice.trim()) params.set('minPrice', minPrice.trim());
      if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
      if (minYear.trim()) params.set('minYear', minYear.trim());
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      params.set('sort', sortBy);

      const res = await fetch(`/api/motor-exchange/listings?${params.toString()}`);
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const data = await res.json();
      setListings(Array.isArray(data.listings) ? data.listings : []);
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
    conditionFilter,
    powertrainFilter,
    cityFilter,
    brandFilter,
    verifiedOnly,
    minPrice,
    maxPrice,
    minYear,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    if (user?.name) {
      setInquiryName((prev) => prev || user.name);
      setPostForm((prev) => ({ ...prev, seller_name: prev.seller_name || user.name }));
    }
  }, [user]);

  // Escape key closes active modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeListing) setActiveListing(null);
        if (showPostModal) setShowPostModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeListing, showPostModal]);

  const openDetail = useCallback(async (item: MotorListing) => {
    setActiveListing(item);
    setRelatedListings([]);
    setInquiryDone(null);
    setInquiryError(null);
    setInquiryType(item.condition === 'service' ? 'service_booking' : 'call_back');
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/motor-exchange/listings/${item.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.listing) setActiveListing(data.listing);
        if (Array.isArray(data.related)) setRelatedListings(data.related);
      }
    } catch {
      // Keep optimistic card data
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const resetAllFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedCategory('all');
    setConditionFilter('all');
    setPowertrainFilter('all');
    setCityFilter('all');
    setBrandFilter('all');
    setMinPrice('');
    setMaxPrice('');
    setMinYear('');
    setVerifiedOnly(false);
    setSortBy('featured');
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    conditionFilter !== 'all' ||
    powertrainFilter !== 'all' ||
    cityFilter !== 'all' ||
    brandFilter !== 'all' ||
    verifiedOnly ||
    Boolean(searchQuery || minPrice || maxPrice || minYear);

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

  const selectCategoryAndScroll = (slug: string) => {
    setSelectedCategory(slug);
    const el = document.getElementById('motor-exchange-inventory');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#07090D] text-[#E6ECF4] selection:bg-[#2F8EFF]/35 selection:text-white">
      {/* Slim Section Return Bar */}
      <div className="border-b border-white/8 bg-[#0A0E14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A6B2C2] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F8EFF] rounded px-1.5 py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>
            <span className="text-white/20" aria-hidden="true">/</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52A4FF] truncate">
              <Motorbike className="w-3.5 h-3.5 shrink-0" />
              <span>Motor Exchange</span>
            </span>
          </div>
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

      {/* HERO SHOWCASE — Full-bleed Studio Photography + Focused Search & Primary CTA */}
      <section className="relative overflow-hidden border-b border-white/8">
        <div className="absolute inset-0">
          <MotorImage
            src={HERO_IMAGE}
            alt="Obsidian black and brushed silver electric sport motorcycle in dark studio lighting"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07090D]/95 via-[#07090D]/72 to-[#07090D]/28" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07090D] via-transparent to-[#07090D]/40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#52A4FF] mb-3">
              {isAm ? 'ኢትዮጵያ · አውቶሞቲቭ ኤክስቼንጅ' : 'Automotive Mobility · Ethiopia'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              {isAm ? 'ፋይንድኢት ሞተር ኤክስቼንጅ 2070' : 'Findit Motor Exchange 2070'}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#C4CCD8] leading-relaxed max-w-xl">
              {isAm
                ? 'ስፖርት፣ ኤሌክትሪክ፣ ባጃጅ፣ መለዋወጫ፣ ሄልሜት እና የተረጋገጠ የጥገና አገልግሎት በግልጽ ዋጋ።'
                : 'Sport, street, adventure, electric motorcycles, three-wheelers, OEM spare parts, riding gear, and certified service workshops with transparent ETB pricing.'}
            </p>

            {/* Quick Hero Search Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput);
                const el = document.getElementById('motor-exchange-inventory');
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8B97A8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={isAm ? 'ብራንድ፣ ሞዴል ወይም ከተማ ፈልግ...' : 'Search Bajaj, Kawasaki, KTM, Electric, Helmet...'}
                  aria-label="Search motorcycles, parts, and services"
                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#0E131B]/95 border border-white/15 text-sm text-white placeholder:text-[#7D8A9C] focus:outline-none focus:border-[#2F8EFF] focus:ring-1 focus:ring-[#2F8EFF]"
                />
              </div>
              <button
                type="submit"
                className="h-12 px-6 rounded-xl bg-[#2F8EFF] hover:bg-[#499DFF] text-[#05080D] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#82BDFF]"
              >
                {isAm ? 'ፈልግ' : 'Search Inventory'}
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-[#A6B2C2]">
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('motor-exchange-categories');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="text-white hover:text-[#52A4FF] underline underline-offset-4 decoration-white/30 hover:decoration-[#52A4FF] transition-colors cursor-pointer"
              >
                {isAm ? 'ሁሉንም 15 ምድቦች ይመልከቱ' : 'Explore all 15 categories'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => selectCategoryAndScroll('electric')}
                className="text-[#C4CCD8] hover:text-[#52A4FF] transition-colors cursor-pointer"
              >
                {isAm ? 'ኤሌክትሪክ ሞተሮች' : 'Electric motorcycles'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => selectCategoryAndScroll('three-wheel')}
                className="text-[#C4CCD8] hover:text-[#52A4FF] transition-colors cursor-pointer"
              >
                {isAm ? 'ባለ 3 እግር ባጃጅ' : 'Three-wheel Bajaj'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FULL-WIDTH 4-COLUMN LIVE METRICS STRIP (Database-Derived, Tabular Numerals) */}
      <section className="border-b border-white/8 bg-[#0B0F16]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-white/8">
          <div className="py-5 pr-4 lg:pr-6">
            <p className="text-xs text-[#8B97A8]">{isAm ? 'ንቁ ማስታወቂያዎች' : 'Active Listings'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-white font-mono tabular-nums">
              {stats.totalActive}
            </p>
          </div>
          <div className="py-5 pl-4 lg:px-6">
            <p className="text-xs text-[#8B97A8]">{isAm ? 'ኤሌክትሪክ ሞዴሎች' : 'Electric Models'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-[#52A4FF] font-mono tabular-nums">
              {stats.electricCount}
            </p>
          </div>
          <div className="py-5 pr-4 lg:px-6">
            <p className="text-xs text-[#8B97A8]">{isAm ? 'የተረጋገጡ ሻጮች' : 'Verified Listings'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-white font-mono tabular-nums">
              {stats.verifiedCount}
            </p>
          </div>
          <div className="py-5 pl-4 lg:pl-6">
            <p className="text-xs text-[#8B97A8]">{isAm ? 'የተሸፈኑ ከተሞች' : 'Ethiopian Cities'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-semibold text-white font-mono tabular-nums">
              {stats.citiesCount}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 2: 15 DATABASE-DRIVEN MOTORCYCLE CATEGORIES */}
      <section id="motor-exchange-categories" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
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

      {/* SECTION 3: MULTI-FACET FILTER BAR + 3-COLUMN AUTOMOTIVE LISTINGS GRID */}
      <section id="motor-exchange-inventory" className="border-t border-white/8 bg-[#090C12] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium text-[#52A4FF] mb-1">
                {selectedCategory === 'all'
                  ? isAm
                    ? 'ሁሉም የተመዘገቡ እቃዎች'
                    : 'Live Inventory'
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
                <span>{isAm ? 'ተጨማሪ ማጣሪያ' : 'More Filters'}</span>
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort motorcycle listings"
                className="h-10 px-3 rounded-lg border border-white/15 bg-[#0E131B] text-xs font-medium text-[#E6ECF4] focus:outline-none focus:border-[#2F8EFF]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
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
              <option value="accessory">Parts & Gear</option>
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

          {/* Expandable Advanced Filters */}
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
              <div className="flex items-end">
                <label className="inline-flex items-center gap-2.5 h-10 px-3 w-full rounded-lg bg-[#090C12] border border-white/12 text-xs text-[#C4CCD8] cursor-pointer hover:border-[#2F8EFF]/50 transition-colors">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => setVerifiedOnly(e.target.checked)}
                    className="accent-[#2F8EFF] w-4 h-4 rounded"
                  />
                  <span>Verified sellers only</span>
                </label>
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
                Adjust your price range, city, or category filter—or list the first motorcycle in this segment.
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
              {listings.map((item) => (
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
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1219]/75 via-transparent to-transparent" />
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    {/* Unboxed Quiet Metadata (Zero-Pill Rule) */}
                    <div className="flex items-center gap-2 text-xs text-[#8B97A8] truncate">
                      <span className="text-[#C4CCD8]">{item.category_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{item.condition}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.city}</span>
                    </div>

                    <h3 className="mt-2 text-base font-semibold text-white group-hover:text-[#52A4FF] transition-colors line-clamp-2 leading-snug">
                      {isAm && item.title_am ? item.title_am : item.title}
                    </h3>

                    <p className="mt-2 text-lg font-semibold text-[#52A4FF] font-mono tabular-nums">
                      {formatPriceValue(item.price_etb, currency, rates)}
                    </p>

                    {/* Key Specs Row */}
                    <div className="mt-3 pt-3 border-t border-white/8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A6B2C2] font-mono tabular-nums">
                      <span>{item.year}</span>
                      {item.powertrain === 'electric' && item.battery_range_km ? (
                        <span className="inline-flex items-center gap-1 text-[#7DBDFF]">
                          <BatteryCharging className="w-3.5 h-3.5" />
                          {item.battery_range_km} km range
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
                    </div>

                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#8B97A8] truncate">
                        {item.verified && <ShieldCheck className="w-3.5 h-3.5 text-[#52A4FF] shrink-0" />}
                        <span className="truncate">{item.seller_name}</span>
                      </span>
                      <span className="text-[#E6ECF4] font-medium group-hover:text-[#52A4FF] transition-colors whitespace-nowrap shrink-0">
                        View Details
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* QUIET FOOTER CTA — Sell or List Your Workshop */}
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

      {/* DETAIL MODAL (Contiguous Purchase / Inquiry Module) */}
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
              {/* Left Gallery & Technical Sheet */}
              <div className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-white/10">
                <div className="aspect-[16/10] w-full bg-[#07090D] overflow-hidden">
                  <MotorImage
                    src={activeListing.image_url}
                    alt={activeListing.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6">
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

                  {/* Full Technical Specifications Table */}
                  <div className="mt-6">
                    <h3 className="text-xs font-semibold text-[#8B97A8] mb-3">
                      Technical Specifications
                    </h3>
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 border-t border-white/10 pt-4 text-xs">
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
                          {activeListing.powertrain === 'electric' ? 'Battery Range' : 'Engine Displacement'}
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
                  <p className="text-xs text-[#8B97A8]">Asking Price</p>
                  <p className="mt-1 text-3xl font-semibold text-[#52A4FF] font-mono tabular-nums">
                    {formatPriceValue(activeListing.price_etb, currency, rates)}
                  </p>
                  {activeListing.status !== 'active' && (
                    <p className="mt-1 text-xs font-medium text-amber-300 capitalize">
                      Status: {activeListing.status}
                    </p>
                  )}

                  <div className="mt-5 py-4 border-y border-white/10 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-white font-medium">
                      {activeListing.verified && <ShieldCheck className="w-4 h-4 text-[#52A4FF] shrink-0" />}
                      <span>{activeListing.seller_name}</span>
                      <span className="text-[#7D8A9C]">· {SELLER_TYPE_LABELS[activeListing.seller_type] || activeListing.seller_type}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#A6B2C2]">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {activeListing.city}
                        {activeListing.district ? `, ${activeListing.district}` : ''}
                      </span>
                    </div>
                    <a
                      href={`tel:${activeListing.seller_phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-2 text-[#52A4FF] hover:text-[#82BDFF] font-mono tabular-nums"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{activeListing.seller_phone}</span>
                    </a>
                  </div>

                  {/* Inquiry Form */}
                  {inquiryDone ? (
                    <div className="mt-5 p-4 rounded-xl border border-[#2F8EFF]/35 bg-[#101C2C] text-sm">
                      <div className="flex items-center gap-2 text-[#7DBDFF] font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Request sent to {inquiryDone.sellerName}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#C4CCD8]">
                        You can also call directly at <span className="font-mono">{inquiryDone.sellerPhone}</span>.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitInquiry} className="mt-5 space-y-3">
                      <h3 className="text-sm font-semibold text-white">
                        {activeListing.condition === 'service' ? 'Book Service or Inspection' : 'Contact Seller / Book Test Ride'}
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
                        placeholder="Ask about plate transfer, warranty, delivery, or service slots..."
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

                {/* Owner / Admin Moderation Controls */}
                {user && (user.role === 'admin' || activeListing.owner_user_id === user.id) && (
                  <div className="mt-6 pt-4 border-t border-white/10 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleSold(activeListing)}
                      className="flex-1 h-9 px-3 rounded-lg border border-white/15 text-xs font-medium text-[#E6ECF4] hover:border-[#2F8EFF] cursor-pointer"
                    >
                      {activeListing.status === 'sold' ? 'Reactivate' : 'Mark as Sold'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteListing(activeListing.id)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-red-500/35 text-xs font-medium text-red-300 hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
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
                  <label className="block text-[#8B97A8] mb-1">Seller Type</label>
                  <select
                    value={postForm.seller_type}
                    onChange={(e) => setPostForm({ ...postForm, seller_type: e.target.value as typeof postForm.seller_type })}
                    className="w-full h-10 px-3 rounded-lg bg-[#090C12] border border-white/15 text-white focus:outline-none focus:border-[#2F8EFF]"
                  >
                    <option value="dealer">Authorized Dealer</option>
                    <option value="importer">Direct Importer</option>
                    <option value="verified_workshop">Certified Workshop</option>
                    <option value="individual">Private Seller</option>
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
                  <label className="block text-[#8B97A8] mb-1">Photo URL (optional — category studio photo used if empty)</label>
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
    </div>
  );
}
