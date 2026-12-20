import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cog,
  Filter,
  MapPin,
  Motorbike,
  PackageCheck,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';
import { ChatGptInventoryDashboard } from './ChatGptInventoryDashboard';
import {
  IMG_MOTOR_3D_ICON,
  IMG_SPARE_PARTS_SUPERMARKET,
  MotorcyclesPartsGlowingIcon,
} from './MotorcyclesSupermarketIcons';

interface PartCategoryItem {
  slug: string;
  name_en: string;
  name_am: string;
  group_name: string;
  safety_critical: number;
  sort_order: number;
  description: string;
  image_url: string;
  catalog_count: number;
  in_stock_count: number;
}

interface BikeModelItem {
  id: number;
  model_uid: string;
  make_slug: string;
  make_name: string;
  model_name: string;
  engine_cc: number;
  year_from: number;
  year_to: number;
  generation: string;
  segment: string;
  powertrain: string;
}

interface ManufacturerItem {
  slug: string;
  name: string;
  country: string;
  specialty: string;
  popular_in_ethiopia: number;
  models: BikeModelItem[];
}

interface SupplierOfferItem {
  id: number;
  offer_uid: string;
  catalog_uid: string;
  supplier_name: string;
  supplier_phone: string;
  city: string;
  is_verified_supplier: number;
  offer_type: 'retail' | 'wholesale' | 'used_part';
  is_genuine: number;
  unit_price_etb: number;
  wholesale_price_etb: number | null;
  moq: number;
  confirmed_stock: number;
  approval_status: string;
  safety_flagged: number;
}

interface CatalogSpecItem {
  id: number;
  catalog_uid: string;
  slug: string;
  title: string;
  title_am: string;
  part_category_slug: string;
  part_category_name: string;
  make_slug: string;
  make_name: string;
  model_name: string;
  year_from: number;
  year_to: number;
  generation: string;
  engine_cc: number;
  oem_part_number: string;
  aftermarket_refs: string[];
  compatible_models: string[];
  is_genuine_oem: number;
  safety_critical: number;
  reference_price_etb: number;
  source_evidence: string;
  image_url: string;
  description: string;
  supplier_offer_count: number;
  confirmed_stock_total: number;
  lowest_confirmed_price_etb: number | null;
  verified_offer_count: number;
  offers: SupplierOfferItem[];
}

interface MotorcyclesSupermarketPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates?: { USD?: number; EUR?: number };
  user: MarketplaceUser | null;
  token: string | null;
  initialView?: 'supermarket' | 'inventory-manager';
  initialCategorySlug?: string | null;
  initialProductSlug?: string | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenMotorExchange: () => void;
  onAddToCart: (product: Product, qty?: number) => void;
  onBuyNow: (product: Product, qty?: number) => void;
  onNotify: (msg: string, tone?: 'ok' | 'err' | 'info') => void;
}

const ETHIOPIAN_HUBS = [
  'All',
  'Addis Ababa',
  'Adama',
  'Hawassa',
  'Bahir Dar',
  'Arba Minch',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
];

function formatMoneyDisplay(etb: number, currency: CurrencyCode, rates?: { USD?: number; EUR?: number }) {
  if (currency === 'USD') {
    const usdRate = rates?.USD || 0.0079;
    return `$${(etb * usdRate).toFixed(2)}`;
  }
  if (currency === 'EUR') {
    const eurRate = rates?.EUR || 0.0073;
    return `€${(etb * eurRate).toFixed(2)}`;
  }
  return `${Math.round(etb).toLocaleString('en-US')} ETB`;
}

export function MotorcyclesSupermarketPortal({
  language,
  currency,
  rates,
  user,
  token,
  initialView = 'supermarket',
  initialCategorySlug = null,
  initialProductSlug = null,
  onBack,
  onOpenAuth,
  onOpenMotorExchange,
  onAddToCart,
  onBuyNow,
  onNotify,
}: MotorcyclesSupermarketPortalProps) {
  const isAm = language === 'am';
  const [subTab, setSubTab] = useState<'supermarket' | 'inventory-manager'>(initialView);

  // Catalog Filters & Pagination State
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategorySlug || 'all');
  const [categoryGroup, setCategoryGroup] = useState<string>('All');
  const [selectedMake, setSelectedMake] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [offerType, setOfferType] = useState<'all' | 'in_stock' | 'wholesale' | 'used' | 'new_arrivals'>('all');
  const [genuineFilter, setGenuineFilter] = useState<'all' | 'genuine' | 'aftermarket'>('all');
  const [sortBy, setSortBy] = useState<'stock_first' | 'featured' | 'price_asc' | 'price_desc' | 'newest'>('stock_first');

  // Data State
  const [overview, setOverview] = useState<{
    metrics?: {
      totalCatalogProducts: number;
      supplierOffersApproved: number;
      confirmedAvailableUnits: number;
      confirmedInStockSkus: number;
      historicalExpiredCount: number;
      manufacturersCount: number;
      bikeModelsCount: number;
      categoriesCount: number;
    };
    connection?: { statusLabel: string; chatgptConnected: boolean };
  } | null>(null);
  const [categories, setCategories] = useState<PartCategoryItem[]>([]);
  const [manufacturers, setManufacturers] = useState<ManufacturerItem[]>([]);
  const [items, setItems] = useState<CatalogSpecItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Detail & Quote Modals
  const [detailSpec, setDetailSpec] = useState<CatalogSpecItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [quoteTarget, setQuoteTarget] = useState<CatalogSpecItem | null>(null);
  const [quoteName, setQuoteName] = useState(user?.name || '');
  const [quotePhone, setQuotePhone] = useState(user?.phone || '');
  const [quoteCity, setQuoteCity] = useState('Addis Ababa');
  const [quoteQty, setQuoteQty] = useState('1');
  const [quoteTargetPrice, setQuoteTargetPrice] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [submittingQuote, setSubmittingQuote] = useState(false);

  // Order Tracker Modal
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackOrderNum, setTrackOrderNum] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackResult, setTrackResult] = useState<Record<string, unknown> | null>(null);

  // Sync props when route changes
  useEffect(() => {
    setSubTab(initialView);
  }, [initialView]);

  useEffect(() => {
    if (initialCategorySlug) {
      setSelectedCategory(initialCategorySlug);
      setPage(1);
    }
  }, [initialCategorySlug]);

  // Initial static metadata fetch (categories + 19+ manufacturers)
  useEffect(() => {
    Promise.all([
      fetch('/api/motor-supermarket/overview').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/motor-supermarket/categories').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/motor-supermarket/brands').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([ov, catRes, brandRes]) => {
        if (ov) setOverview(ov);
        if (catRes?.categories) setCategories(catRes.categories);
        if (brandRes?.manufacturers) setManufacturers(brandRes.manufacturers);
      })
      .catch(() => {});
  }, []);

  // Load initial slug if deep-linked to /motorcycles-spare-parts/:slug
  useEffect(() => {
    if (!initialProductSlug) return;
    setDetailLoading(true);
    fetch(`/api/motor-supermarket/products/${encodeURIComponent(initialProductSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.product) {
          setDetailSpec({ ...d.product, offers: d.offers || [] });
        }
      })
      .catch(() => {})
      .finally(() => setDetailLoading(false));
  }, [initialProductSlug]);

  const fetchProductsPage = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', '24');
      if (appliedSearch.trim()) qs.set('q', appliedSearch.trim());
      if (selectedCategory !== 'all') qs.set('category', selectedCategory);
      if (selectedMake !== 'all') qs.set('make', selectedMake);
      if (selectedModel !== 'all') qs.set('model', selectedModel);
      if (selectedYear.trim()) qs.set('year', selectedYear.trim());
      if (selectedCity !== 'All') qs.set('city', selectedCity);
      if (offerType !== 'all') qs.set('offerType', offerType);
      if (genuineFilter !== 'all') qs.set('genuine', genuineFilter);
      qs.set('sort', sortBy);

      const res = await fetch(`/api/motor-supermarket/products?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setItems(json.items || []);
        setTotalItems(Number(json.total || 0));
        setTotalPages(Number(json.totalPages || 1));
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [
    page,
    appliedSearch,
    selectedCategory,
    selectedMake,
    selectedModel,
    selectedYear,
    selectedCity,
    offerType,
    genuineFilter,
    sortBy,
  ]);

  useEffect(() => {
    fetchProductsPage();
  }, [fetchProductsPage]);

  const activeMakeObj = useMemo(
    () => manufacturers.find((m) => m.slug === selectedMake || m.name === selectedMake) || null,
    [manufacturers, selectedMake],
  );

  const visibleCategories = useMemo(() => {
    if (categoryGroup === 'All') return categories;
    return categories.filter((c) => c.group_name === categoryGroup);
  }, [categories, categoryGroup]);

  async function handleAddOfferToCart(offerUid: string, redirectToBuyNow = false) {
    try {
      const res = await fetch(`/api/motor-supermarket/offers/${encodeURIComponent(offerUid)}/prepare-cart`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.product) {
        onNotify(json.error || 'Could not add verified item to cart.', 'err');
        return;
      }
      if (redirectToBuyNow) {
        onBuyNow(json.product, 1);
      } else {
        onAddToCart(json.product, 1);
        onNotify(`Added "${json.product.title}" to your shopping cart.`, 'ok');
      }
    } catch {
      onNotify('Network error adding item to cart.', 'err');
    }
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!quoteTarget) return;
    setSubmittingQuote(true);
    try {
      const res = await fetch('/api/motor-supermarket/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          catalogUid: quoteTarget.catalog_uid,
          productTitle: quoteTarget.title,
          buyerName: quoteName,
          buyerPhone: quotePhone,
          city: quoteCity,
          quantity: Number(quoteQty || 1),
          targetPriceEtb: quoteTargetPrice ? Number(quoteTargetPrice) : undefined,
          notes: quoteNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || 'Could not submit quote request.', 'err');
        return;
      }
      onNotify(`Quote request ${json.quoteUid} submitted! Verified spare-parts suppliers will respond.`, 'ok');
      setQuoteTarget(null);
      setQuoteNotes('');
    } catch {
      onNotify('Network error submitting quote.', 'err');
    } finally {
      setSubmittingQuote(false);
    }
  }

  async function handleTrackOrder(e: React.FormEvent) {
    e.preventDefault();
    setTrackLoading(true);
    setTrackResult(null);
    try {
      const res = await fetch(
        `/api/motor-exchange/orders/track?orderNumber=${encodeURIComponent(trackOrderNum)}&phone=${encodeURIComponent(trackPhone)}`,
      );
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || 'Order not found.', 'err');
      } else {
        setTrackResult(json.order);
      }
    } catch {
      onNotify('Network error checking order status.', 'err');
    } finally {
      setTrackLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#05080D] text-[#E6ECF4] pb-16">
      {/* Top 2070 Automotive Header Bar */}
      <div className="border-b border-[#2F8EFF]/25 bg-[#070B12]/95 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAm ? 'ወደ ዋናው ገበያ' : 'Marketplace'}</span>
            </button>

            <div className="flex items-center gap-2.5">
              <MotorcyclesPartsGlowingIcon className="w-8 h-8 shrink-0" />
              <div>
                <h1 className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white leading-tight">
                  MOTORCYCLES &amp; SPARE PARTS
                </h1>
                <p className="text-[10px] font-mono text-[#52A4FF]">
                  {overview?.metrics
                    ? `${overview.metrics.totalCatalogProducts.toLocaleString('en-US')} Specs · ${overview.metrics.categoriesCount} Categories · ${overview.metrics.manufacturersCount} Brands`
                    : 'Infinity Motorcycle & OEM Spare Parts Supermarket'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('supermarket')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                subTab === 'supermarket'
                  ? 'bg-[#2F8EFF] text-[#05080D]'
                  : 'bg-white/5 text-[#B6C4D8] hover:text-white border border-white/10'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Online Supermarket</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('inventory-manager')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                subTab === 'inventory-manager'
                  ? 'bg-teal-400 text-[#041414]'
                  : 'bg-[#0D2C2B] text-teal-200 border border-teal-400/40 hover:border-teal-300'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>CHATGPT INVENTORY MANAGER</span>
            </button>

            <button
              type="button"
              onClick={onOpenMotorExchange}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#D6E3F4] cursor-pointer"
            >
              <Motorbike className="w-3.5 h-3.5 text-[#52A4FF]" />
              <span>Motor Exchange</span>
            </button>

            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#D6E3F4] cursor-pointer"
            >
              <Truck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Track Order</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {subTab === 'inventory-manager' ? (
          <ChatGptInventoryDashboard
            language={language}
            currency={currency}
            user={user}
            authToken={token}
            onOpenAuth={onOpenAuth}
            onOpenSupermarket={() => setSubTab('supermarket')}
            onNotify={onNotify}
          />
        ) : (
          <>
            {/* Hero Supermarket Graphic + Separated A/B/C/D Architecture Metrics */}
            <div className="rounded-3xl bg-[#070B12] border border-[#2F8EFF]/35 overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="flex items-start gap-4">
                  <img
                    src={IMG_MOTOR_3D_ICON}
                    alt="3D Motorcycle & Precision Gear Emblem"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover border border-[#38BDF8]/50 shrink-0"
                  />
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#52A4FF]">
                      FINDIT ETHIO · INFINITY SPARE PARTS &amp; BIKE COMPATIBILITY ENGINE
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      {isAm
                        ? 'የሞተርሳይክል እና የመለዋወጫ እቃዎች ሱፐርማርኬት'
                        : 'Every Motorcycle Part, OEM Cross-Reference & Verified Ethiopian Supplier'}
                    </h2>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#B7C7DC] leading-relaxed">
                  Browse by make, model, displacement, production year, or OEM number. Catalog specifications are strictly separated from seller-confirmed stock so you never see fabricated availability.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                    <p className="text-[10px] font-mono uppercase text-[#8AA2BC]">A · Catalog Specs</p>
                    <p className="text-lg font-bold font-mono text-white tabular-nums">
                      {(overview?.metrics?.totalCatalogProducts ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                    <p className="text-[10px] font-mono uppercase text-[#8AA2BC]">B · Supplier Offers</p>
                    <p className="text-lg font-bold font-mono text-[#52A4FF] tabular-nums">
                      {(overview?.metrics?.supplierOffersApproved ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-emerald-400/30 p-3">
                    <p className="text-[10px] font-mono uppercase text-emerald-300">C · Confirmed Units</p>
                    <p className="text-lg font-bold font-mono text-emerald-300 tabular-nums">
                      {(overview?.metrics?.confirmedAvailableUnits ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                    <p className="text-[10px] font-mono uppercase text-[#8AA2BC]">D · Historical Archive</p>
                    <p className="text-lg font-bold font-mono text-slate-300 tabular-nums">
                      {(overview?.metrics?.historicalExpiredCount ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 relative min-h-[220px] border-t lg:border-t-0 lg:border-l border-white/10">
                <img
                  src={IMG_SPARE_PARTS_SUPERMARKET}
                  alt="Motorcycle Spare Parts Supermarket Showroom"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/30 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">30 Categories · 19 Manufacturers</span>
                  <span className="font-mono text-[11px] text-teal-300">FTS5 Sub-5ms Index</span>
                </div>
              </div>
            </div>

            {/* 18+ Manufacturer & Bike Model Compatibility Finder */}
            <div className="rounded-2xl bg-[#0B111B] border border-white/10 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cog className="w-4 h-4 text-[#52A4FF]" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-white">
                    Compatibility &amp; Keyword Search (No Login Required)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setSelectedCategory('all');
                    setSelectedMake('all');
                    setSelectedModel('all');
                    setSelectedYear('');
                    setSelectedCity('All');
                    setOfferType('all');
                    setGenuineFilter('all');
                    setPage(1);
                  }}
                  className="text-xs font-mono text-[#52A4FF] hover:underline cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAppliedSearch(searchInput);
                  setPage(1);
                }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5"
              >
                <div className="lg:col-span-4 relative">
                  <Search className="w-4 h-4 text-[#7D93AC] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Part name, OEM # (e.g. DU101220), Boxer BM150..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white placeholder-[#6D829B] outline-none focus:border-[#52A4FF]"
                  />
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedMake}
                    onChange={(e) => {
                      setSelectedMake(e.target.value);
                      setSelectedModel('all');
                      setPage(1);
                    }}
                    aria-label="Filter by manufacturer"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white outline-none focus:border-[#52A4FF]"
                  >
                    <option value="all">All {manufacturers.length || 19} Brands</option>
                    {manufacturers.map((mk) => (
                      <option key={mk.slug} value={mk.slug}>
                        {mk.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedModel}
                    onChange={(e) => {
                      setSelectedModel(e.target.value);
                      setPage(1);
                    }}
                    disabled={!activeMakeObj}
                    aria-label="Filter by bike model"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white outline-none focus:border-[#52A4FF] disabled:opacity-50"
                  >
                    <option value="all">{activeMakeObj ? `All ${activeMakeObj.name} Models` : 'Select Brand First'}</option>
                    {activeMakeObj?.models.map((bm) => (
                      <option key={bm.model_uid} value={bm.model_name}>
                        {bm.model_name} ({bm.engine_cc > 0 ? `${bm.engine_cc}cc` : 'EV'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedCity}
                    onChange={(e) => {
                      setSelectedCity(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by city"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white outline-none focus:border-[#52A4FF]"
                  >
                    {ETHIOPIAN_HUBS.map((c) => (
                      <option key={c} value={c}>
                        {c === 'All' ? 'All Ethiopian Hubs' : c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#2F8EFF] hover:bg-[#52A4FF] text-[#05080D] text-xs font-extrabold cursor-pointer"
                  >
                    Search Parts
                  </button>
                </div>
              </form>

              {/* Secondary Refinement Row */}
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                <select
                  value={offerType}
                  onChange={(e) => {
                    setOfferType(e.target.value as typeof offerType);
                    setPage(1);
                  }}
                  aria-label="Filter by stock and offer type"
                  className="px-3 py-2 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white"
                >
                  <option value="all">All Catalog Specs &amp; Offers</option>
                  <option value="in_stock">Verified In-Stock Ready to Buy</option>
                  <option value="wholesale">Wholesale Lots (MOQ)</option>
                  <option value="used">Used Parts</option>
                  <option value="new_arrivals">New Arrivals (14d)</option>
                </select>

                <select
                  value={genuineFilter}
                  onChange={(e) => {
                    setGenuineFilter(e.target.value as typeof genuineFilter);
                    setPage(1);
                  }}
                  aria-label="Filter genuine OEM vs aftermarket"
                  className="px-3 py-2 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white"
                >
                  <option value="all">Genuine OEM + Aftermarket</option>
                  <option value="genuine">Genuine OEM Only</option>
                  <option value="aftermarket">Aftermarket Alternatives</option>
                </select>

                <input
                  type="number"
                  min={2010}
                  max={2027}
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Year (e.g. 2024)"
                  aria-label="Filter by production year"
                  className="w-32 px-3 py-2 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white"
                />

                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as typeof sortBy);
                    setPage(1);
                  }}
                  aria-label="Sort catalog results"
                  className="px-3 py-2 rounded-xl bg-[#05080D] border border-white/15 text-xs text-white ml-auto"
                >
                  <option value="stock_first">Verified In-Stock First</option>
                  <option value="featured">Genuine &amp; Featured First</option>
                  <option value="price_asc">Price: Low to High (ETB)</option>
                  <option value="price_desc">Price: High to Low (ETB)</option>
                  <option value="newest">Newest Discovered First</option>
                </select>
              </div>
            </div>

            {/* 30 Specialized Categories Shelf */}
            <div className="rounded-2xl bg-[#0B111B] border border-white/10 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#52A4FF]" />
                  <h3 className="font-display text-sm font-bold text-white">
                    30 Motorcycle Spare-Parts Aisles
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {['All', 'Powertrain', 'Chassis & Safety', 'Electrical & Body', 'Gear & Service'].map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setCategoryGroup(grp)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        categoryGroup === grp
                          ? 'bg-[#2F8EFF] text-[#05080D]'
                          : 'bg-white/5 text-[#A5BACB] hover:text-white'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setPage(1);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#2F8EFF] text-[#05080D] border-[#52A4FF]'
                      : 'bg-[#05080D] text-[#D1DEEE] border-white/10 hover:border-[#2F8EFF]/50'
                  }`}
                >
                  All 30 Categories
                </button>
                {visibleCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setPage(1);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer flex items-center gap-1.5 ${
                      selectedCategory === cat.slug
                        ? 'bg-[#2F8EFF] text-[#05080D] border-[#52A4FF] font-bold'
                        : 'bg-[#05080D] text-[#D1DEEE] border-white/10 hover:border-[#2F8EFF]/50'
                    }`}
                  >
                    <span>{isAm && cat.name_am ? cat.name_am : cat.name_en}</span>
                    <span className="font-mono text-[10px] opacity-75 tabular-nums">({cat.catalog_count})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Paginated Results Grid */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BB2C9]">
                <span className="font-mono tabular-nums">
                  Showing {items.length} of {totalItems.toLocaleString('en-US')} matching catalog specifications (Page {page} of {totalPages})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="rounded-2xl bg-[#0B111B] border border-white/10 h-80 animate-pulse" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-2xl bg-[#0B111B] border border-white/10 p-10 text-center space-y-3">
                  <Filter className="w-8 h-8 text-[#52A4FF] mx-auto" />
                  <p className="text-sm font-bold text-white">No catalog specifications match these filters.</p>
                  <p className="text-xs text-[#9BB2C9]">Try clearing one filter or switching to All Brands / All Categories.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {items.map((item) => {
                    const topInStockOffer = item.offers.find((o) => o.confirmed_stock > 0);
                    const displayPrice =
                      item.lowest_confirmed_price_etb && item.lowest_confirmed_price_etb > 0
                        ? item.lowest_confirmed_price_etb
                        : item.reference_price_etb;
                    return (
                      <div
                        key={item.catalog_uid}
                        className="rounded-2xl bg-[#0B111B] border border-white/10 hover:border-[#2F8EFF]/60 overflow-hidden flex flex-col justify-between transition-colors shadow-lg"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setDetailSpec(item)}
                            className="w-full aspect-[16/10] bg-[#070B12] relative overflow-hidden block cursor-pointer"
                          >
                            <img
                              src={item.image_url || IMG_SPARE_PARTS_SUPERMARKET}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                  item.is_genuine_oem
                                    ? 'bg-[#2F8EFF] text-[#05080D]'
                                    : 'bg-slate-800/90 text-slate-200 border border-white/20'
                                }`}
                              >
                                {item.is_genuine_oem ? 'GENUINE OEM' : 'AFTERMARKET'}
                              </span>
                              {item.safety_critical === 1 && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-600/90 text-white">
                                  SAFETY PART
                                </span>
                              )}
                            </div>
                            {item.confirmed_stock_total > 0 && (
                              <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-emerald-600/95 text-white text-[10px] font-mono font-bold">
                                IN STOCK: {item.confirmed_stock_total}
                              </div>
                            )}
                          </button>

                          <div className="p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#7FA0C4]">
                              <span className="truncate">{item.part_category_name}</span>
                              <span className="shrink-0 text-[#52A4FF]">{item.oem_part_number}</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setDetailSpec(item)}
                              className="text-left font-display text-sm font-bold text-white hover:text-[#52A4FF] line-clamp-2 cursor-pointer"
                            >
                              {isAm && item.title_am ? item.title_am : item.title}
                            </button>

                            <p className="text-[11px] text-[#9BB2C9]">
                              Fits: <span className="text-white font-medium">{item.make_name} {item.model_name}</span> ({item.year_from}–{item.year_to})
                            </p>

                            <div className="pt-1 flex items-baseline justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-mono text-[#7FA0C4]">
                                  {item.lowest_confirmed_price_etb ? 'Confirmed Seller Price' : 'Reference Market Est.'}
                                </p>
                                <p className="text-base font-bold font-mono text-white tabular-nums">
                                  {formatMoneyDisplay(displayPrice, currency, rates)}
                                </p>
                              </div>
                              <span className="text-[10px] font-mono text-[#9BB2C9]">
                                {item.supplier_offer_count} offer{item.supplier_offer_count === 1 ? '' : 's'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-3 pt-0 flex flex-col gap-1.5">
                          {topInStockOffer ? (
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleAddOfferToCart(topInStockOffer.offer_uid, false)}
                                className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-[#2F8EFF] hover:bg-[#52A4FF] text-[#05080D] text-[11px] font-extrabold cursor-pointer"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>Add to Cart</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddOfferToCart(topInStockOffer.offer_uid, true)}
                                className="inline-flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#041414] text-[11px] font-extrabold cursor-pointer"
                              >
                                <span>Buy Now</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setQuoteTarget(item)}
                              className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Request Supplier Quote
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDetailSpec(item)}
                            className="w-full py-1.5 px-3 rounded-lg bg-[#05080D] hover:bg-white/5 text-[#9BB2C9] hover:text-white text-[11px] font-semibold cursor-pointer"
                          >
                            OEM Cross-Refs &amp; Seller Details
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 rounded-xl bg-[#0B111B] border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="px-3 py-2 text-xs font-mono text-[#9BB2C9] tabular-nums">
                    Page {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-4 py-2 rounded-xl bg-[#0B111B] border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Product Specification, Compatibility & Live Seller Offers Modal */}
      {detailSpec && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs overflow-y-auto p-4 flex items-center justify-center">
          <div className="max-w-3xl w-full rounded-3xl bg-[#0B111B] border border-[#2F8EFF]/40 p-6 shadow-2xl space-y-5 text-[#E6ECF4]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#52A4FF]">
                  {detailSpec.part_category_name} · OEM #{detailSpec.oem_part_number}
                </p>
                <h2 className="font-display text-xl font-extrabold text-white">{detailSpec.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailSpec(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <p className="text-xs text-[#9BB2C9]">Loading specification...</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <img
                    src={detailSpec.image_url || IMG_SPARE_PARTS_SUPERMARKET}
                    alt={detailSpec.title}
                    referrerPolicy="no-referrer"
                    className="sm:col-span-5 aspect-[4/3] w-full object-cover rounded-2xl border border-white/10"
                  />
                  <div className="sm:col-span-7 space-y-2.5 text-xs">
                    <p className="text-[#CBD6E6] leading-relaxed">{detailSpec.description}</p>
                    <div className="rounded-xl bg-[#05080D] border border-white/10 p-3 space-y-1.5">
                      <p className="font-mono text-[10px] uppercase text-[#52A4FF]">Compatible Bikes</p>
                      <p className="text-white font-medium">
                        {detailSpec.compatible_models.length > 0
                          ? detailSpec.compatible_models.join(' · ')
                          : `${detailSpec.make_name} ${detailSpec.model_name} (${detailSpec.year_from}-${detailSpec.year_to})`}
                      </p>
                      {detailSpec.aftermarket_refs.length > 0 && (
                        <p className="text-[11px] text-[#9BB2C9]">
                          Aftermarket Cross-Refs: <span className="font-mono text-slate-200">{detailSpec.aftermarket_refs.join(', ')}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Verified Seller Offers */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-white">
                      Verified Ethiopian Supplier Offers ({detailSpec.offers?.length || 0})
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setQuoteTarget(detailSpec);
                        setDetailSpec(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#2F8EFF]/20 border border-[#2F8EFF]/45 text-xs font-bold text-[#8EC5FF] cursor-pointer"
                    >
                      Request Bulk / Custom Quote
                    </button>
                  </div>

                  {!detailSpec.offers || detailSpec.offers.length === 0 ? (
                    <div className="rounded-xl bg-[#05080D] border border-white/10 p-4 text-xs text-[#9BB2C9] flex items-center justify-between gap-3">
                      <span>No live supplier stock confirmed for this exact SKU yet. Request a quote to source directly from Addis Merkato / Gojam Berenda distributors.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteTarget(detailSpec);
                          setDetailSpec(null);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#2F8EFF] text-[#05080D] font-extrabold shrink-0 cursor-pointer"
                      >
                        Request Quote
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {detailSpec.offers.map((off) => (
                        <div
                          key={off.offer_uid}
                          className="rounded-xl bg-[#05080D] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-white">
                              <span>{off.supplier_name}</span>
                              {off.is_verified_supplier === 1 && <BadgeCheck className="w-3.5 h-3.5 text-[#52A4FF]" />}
                            </div>
                            <p className="text-[11px] text-[#9BB2C9]">
                              <MapPin className="w-3 h-3 inline mr-1" />
                              {off.city} · Confirmed Stock: {off.confirmed_stock} units
                              {off.supplier_phone ? ` · Tel: ${off.supplier_phone}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-bold text-white text-sm">
                              {formatMoneyDisplay(off.unit_price_etb, currency, rates)}
                            </span>
                            {off.supplier_phone && (
                              <a
                                href={`tel:${off.supplier_phone}`}
                                className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                                aria-label="Call seller"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {off.confirmed_stock > 0 && (
                              <button
                                type="button"
                                onClick={() => handleAddOfferToCart(off.offer_uid, true)}
                                className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#041414] font-extrabold cursor-pointer"
                              >
                                Buy Now
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Request Quote Modal */}
      {quoteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs p-4 flex items-center justify-center">
          <form
            onSubmit={handleSubmitQuote}
            className="max-w-md w-full rounded-3xl bg-[#0B111B] border border-[#2F8EFF]/40 p-6 shadow-2xl space-y-3 text-xs text-white"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Request Supplier Quote</h3>
              <button type="button" onClick={() => setQuoteTarget(null)} className="p-1.5 rounded-lg bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#9BB2C9]">{quoteTarget.title} ({quoteTarget.oem_part_number})</p>
            <input
              required
              value={quoteName}
              onChange={(e) => setQuoteName(e.target.value)}
              placeholder="Your Name / Workshop Name"
              className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
            />
            <input
              required
              value={quotePhone}
              onChange={(e) => setQuotePhone(e.target.value)}
              placeholder="Phone Number (e.g. +251 9...)"
              className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={quoteCity}
                onChange={(e) => setQuoteCity(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
              >
                {ETHIOPIAN_HUBS.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={quoteQty}
                onChange={(e) => setQuoteQty(e.target.value)}
                placeholder="Quantity"
                className="px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
              />
            </div>
            <input
              type="number"
              value={quoteTargetPrice}
              onChange={(e) => setQuoteTargetPrice(e.target.value)}
              placeholder="Target Unit Price ETB (optional)"
              className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
            />
            <textarea
              rows={2}
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              placeholder="Genuine OEM or aftermarket preference, delivery notes..."
              className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
            />
            <button
              type="submit"
              disabled={submittingQuote}
              className="w-full py-2.5 rounded-xl bg-[#2F8EFF] hover:bg-[#52A4FF] text-[#05080D] font-extrabold cursor-pointer"
            >
              {submittingQuote ? 'Submitting...' : 'Submit Quote Request'}
            </button>
          </form>
        </div>
      )}

      {/* Order Tracking Modal */}
      {trackOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs p-4 flex items-center justify-center">
          <div className="max-w-md w-full rounded-3xl bg-[#0B111B] border border-emerald-400/40 p-6 shadow-2xl space-y-4 text-xs text-white">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-emerald-400" />
                <span>Track Motorcycle / Parts Order</span>
              </h3>
              <button type="button" onClick={() => setTrackOpen(false)} className="p-1.5 rounded-lg bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleTrackOrder} className="space-y-2.5">
              <input
                required
                value={trackOrderNum}
                onChange={(e) => setTrackOrderNum(e.target.value)}
                placeholder="Order Number (e.g. ORD-...)"
                className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
              />
              <input
                required
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="Last 6+ digits of Buyer Phone"
                className="w-full px-3 py-2.5 rounded-xl bg-[#05080D] border border-white/15 text-white"
              />
              <button
                type="submit"
                disabled={trackLoading}
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-[#041414] font-extrabold cursor-pointer"
              >
                {trackLoading ? 'Checking...' : 'Check Order Status'}
              </button>
            </form>
            {trackResult && (
              <div className="rounded-xl bg-[#05080D] border border-emerald-400/30 p-3 space-y-1">
                <p className="font-mono font-bold text-emerald-300">{String(trackResult.order_number)}</p>
                <p>Status: {String(trackResult.order_status)} · Payment: {String(trackResult.payment_status)}</p>
                <p>Total: {Math.round(Number(trackResult.total_etb || 0)).toLocaleString('en-US')} ETB · City: {String(trackResult.delivery_city)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
