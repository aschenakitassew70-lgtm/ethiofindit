import {
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Heart,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import { ETHIOPIAN_DISCOVERY_CITIES } from '../lib/marketplaceI18n';
import {
  SMART_STORE_EVENTS,
  clearRecentlyViewed,
  dismissExitIntent,
  getFrequentlyBoughtTogether,
  getPredictiveSuggestions,
  getRecentlyViewed,
  getSimilarItems,
  getTrendingNearYou,
  getWishlistEntries,
  isProductWishlisted,
  saveDigestSignup,
  saveSearchAlert,
  toggleWishlistProduct,
  wasExitIntentDismissed,
  type RecentlyViewedEntry,
} from '../lib/smartMarketplaceStore';
import type { Category, CurrencyCode, LanguageCode, Product } from '../types/marketplace';

/* ---------------- Wishlist Heart Button ---------------- */

export function WishlistHeartButton({
  product,
  language,
  onNotify,
  size = 'sm',
  showLabel = false,
}: {
  product: Product;
  language: LanguageCode;
  onNotify?: (msg: string) => void;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}) {
  const [saved, setSaved] = useState(() => isProductWishlisted(product.id));

  useEffect(() => {
    const sync = () => setSaved(isProductWishlisted(product.id));
    sync();
    window.addEventListener(SMART_STORE_EVENTS.wishlist, sync);
    return () => window.removeEventListener(SMART_STORE_EVENTS.wishlist, sync);
  }, [product.id]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = toggleWishlistProduct(product);
    setSaved(res.saved);
    if (onNotify) {
      onNotify(
        res.saved
          ? language === 'am'
            ? 'በተወዳጆችና የዋጋ ቅናሽ ክትትል ተቀምጧል።'
            : 'Saved to Wishlist & Price-Drop Watchlist.'
          : language === 'am'
            ? 'ከተወዳጆች ተወግዷል።'
            : 'Removed from Wishlist.'
      );
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      title={saved ? 'Saved in Wishlist' : 'Save Item / Price-Drop Watchlist'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border transition-all cursor-pointer ${
        size === 'md' ? 'px-3 py-1.5 text-xs font-semibold' : 'w-8 h-8'
      } ${
        saved
          ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
          : 'bg-[#FAF8F3]/95 dark:bg-[#0D1310]/90 text-[#0F291E] dark:text-[#FAF8F3] border-[#DDD5C4] dark:border-[#24342C] hover:border-rose-400 hover:text-rose-600'
      }`}
    >
      <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
      {showLabel && (
        <span>
          {saved
            ? language === 'am'
              ? 'ተቀምጧል'
              : 'Saved'
            : language === 'am'
              ? 'አስቀምጥ'
              : 'Save'}
        </span>
      )}
    </button>
  );
}

/* ---------------- Instant Predictive Search Bar (Additive) ---------------- */

export function PredictiveSearchEnhancer({
  searchQuery,
  onSearchChange,
  products,
  categories,
  currency,
  rates,
  language,
  cityFilter,
  selectedCategory,
  onSelectCategory,
  onSelectProduct,
  onNotify,
}: {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  products: Product[];
  categories: Category[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  cityFilter: string;
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (p: Product) => void;
  onNotify: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(() => getWishlistEntries().length);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setWishlistCount(getWishlistEntries().length);
    window.addEventListener(SMART_STORE_EVENTS.wishlist, sync);
    return () => window.removeEventListener(SMART_STORE_EVENTS.wishlist, sync);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const suggestions = useMemo(
    () => getPredictiveSuggestions(searchQuery, products, categories, 8),
    [searchQuery, products, categories]
  );

  const isAm = language === 'am';

  const handleSaveSearch = () => {
    const q = searchQuery.trim();
    if (!q && selectedCategory === 'All' && cityFilter === 'All') {
      onNotify(isAm ? 'መጀመሪያ የፍለጋ ቃል፣ ከተማ ወይም ምድብ ይምረጡ።' : 'Enter a search term, city, or category first.');
      return;
    }
    saveSearchAlert({
      query: q || selectedCategory,
      city: cityFilter,
      category: selectedCategory,
    });
    onNotify(isAm ? 'ፍለጋው ተቀምጧል! አዲስ እቃ ሲገባ እናሳውቅዎታለን።' : 'Search saved! New matching listings will be tracked.');
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5A635D] dark:text-[#A9B4AD] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setOpen(true);
            }}
            placeholder={
              isAm
                ? 'ፈልግ (ምሳሌ፡ Bajaj፣ iPhone፣ ቤት፣ ሶላር — የፊደል ስህተት ይታገሳል)...'
                : 'Smart search products, brands, or categories (typo-tolerant)...'
            }
            aria-label="Predictive marketplace search"
            className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] placeholder:text-[#78827B] focus:outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6A736D] hover:text-[#161A18] dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveSearch}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#131B17] text-[#0F291E] dark:text-[#E2BC5B] hover:border-[#C59B38] whitespace-nowrap cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{isAm ? 'ፍለጋ አስቀምጥ' : 'Save Search'}</span>
          </button>
          {wishlistCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-2.5 text-xs font-semibold rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-200 whitespace-nowrap tabular-nums">
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>{wishlistCount}</span>
            </span>
          )}
        </div>
      </div>

      {/* Predictive Auto-Complete Dropdown */}
      {open && suggestions.length > 0 && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] shadow-2xl overflow-hidden max-h-[380px] overflow-y-auto"
        >
          <div className="px-3 py-1.5 bg-[#F4EFE6] dark:bg-[#0D1310] border-b border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD]">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#C59B38]" />
              {searchQuery.trim()
                ? isAm
                  ? 'ፈጣን ጥቆማዎች'
                  : 'Instant Predictive Matches'
                : isAm
                  ? 'ታዋቂ ምድቦች'
                  : 'Popular Categories'}
            </span>
            <button type="button" onClick={() => setOpen(false)} className="hover:underline cursor-pointer">
              {isAm ? 'ዝጋ' : 'Close'}
            </button>
          </div>
          {suggestions.map((sg, idx) => (
            <button
              key={`${sg.type}-${sg.label}-${idx}`}
              type="button"
              onClick={() => {
                if (sg.type === 'product' && sg.product) {
                  onSelectProduct(sg.product);
                } else if (sg.type === 'category' && sg.categorySlug) {
                  onSelectCategory(sg.categorySlug);
                } else if (sg.queryText) {
                  onSearchChange(sg.queryText);
                }
                setOpen(false);
              }}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F7F4EC] dark:hover:bg-[#19231E] border-b border-[#F0ECE2] dark:border-[#1E2A23] last:border-b-0 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {sg.type === 'product' && sg.imageUrl && getSafeImageUrl(sg.imageUrl) ? (
                  <img
                    src={getSafeImageUrl(sg.imageUrl)!}
                    alt={sg.label}
                    className="w-9 h-9 rounded-lg object-cover border border-[#E3DDD0] dark:border-[#24342C] shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-[#EFF1EA] dark:bg-[#1E2B24] flex items-center justify-center shrink-0">
                    {sg.type === 'category' ? (
                      <Tag className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                    ) : (
                      <Search className="w-4 h-4 text-[#C59B38]" />
                    )}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] truncate">
                    {sg.type === 'correction' ? sg.subLabel : sg.label}
                  </p>
                  {sg.subLabel && sg.type !== 'correction' && (
                    <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD] truncate">
                      {sg.type === 'category' ? `Category · ${sg.subLabel}` : sg.subLabel}
                    </p>
                  )}
                </div>
              </div>
              {sg.type === 'product' && typeof sg.priceEtb === 'number' && sg.priceEtb > 0 && (
                <span className="text-xs font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B] shrink-0 tabular-nums">
                  {formatMoney(sg.priceEtb, currency, rates)}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Expandable Smart Filters + One-Tap Chips ---------------- */

export interface SmartFilterState {
  minRating: number;
  verifiedOnly: boolean;
  negotiableOnly: boolean;
  underFiveK: boolean;
  condition: string;
}

export function SmartFiltersPanel({
  language,
  cityFilter,
  onCityChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  conditionFilter,
  onConditionChange,
  verifiedOnly,
  onVerifiedOnlyChange,
  minRating,
  onMinRatingChange,
  negotiableOnly,
  onNegotiableOnlyChange,
  onResetAll,
}: {
  language: LanguageCode;
  cityFilter: string;
  onCityChange: (city: string) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (v: string) => void;
  onMaxPriceChange: (v: string) => void;
  conditionFilter: string;
  onConditionChange: (v: string) => void;
  verifiedOnly: boolean;
  onVerifiedOnlyChange: (v: boolean) => void;
  minRating: number;
  onMinRatingChange: (v: number) => void;
  negotiableOnly: boolean;
  onNegotiableOnlyChange: (v: boolean) => void;
  onResetAll: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isAm = language === 'am';

  const activeCount =
    (cityFilter !== 'All' ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (conditionFilter !== 'all' ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (negotiableOnly ? 1 : 0);

  return (
    <div className="space-y-2.5">
      {/* One-Tap Conversion Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{isAm ? 'ስማርት ማጣሪያዎች' : 'Smart Filters'}</span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 dark:bg-black/20 text-[10px] tabular-nums">
              {activeCount}
            </span>
          )}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => onMaxPriceChange(maxPrice === '5000' ? '' : '5000')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            maxPrice === '5000'
              ? 'bg-[#C59B38]/20 border-[#C59B38] text-[#0F291E] dark:text-[#E2BC5B]'
              : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC] hover:border-[#0F291E]'
          }`}
        >
          {isAm ? 'ከ 5,000 ብር በታች' : 'Under 5,000 ETB'}
        </button>

        <button
          type="button"
          onClick={() => onVerifiedOnlyChange(!verifiedOnly)}
          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            verifiedOnly
              ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200'
              : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC] hover:border-emerald-500'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isAm ? 'የተረጋገጡ ብቻ' : 'Verified Only'}</span>
        </button>

        <button
          type="button"
          onClick={() => onNegotiableOnlyChange(!negotiableOnly)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            negotiableOnly
              ? 'bg-[#C59B38]/20 border-[#C59B38] text-[#0F291E] dark:text-[#E2BC5B]'
              : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC] hover:border-[#C59B38]'
          }`}
        >
          {isAm ? 'ድርድር ያለው' : 'Negotiable'}
        </button>

        <button
          type="button"
          onClick={() => onConditionChange(conditionFilter === 'new' ? 'all' : 'new')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            conditionFilter === 'new'
              ? 'bg-[#0F291E]/10 dark:bg-[#C59B38]/20 border-[#0F291E] dark:border-[#C59B38] text-[#0F291E] dark:text-[#E2BC5B]'
              : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC]'
          }`}
        >
          {isAm ? 'አዲስ' : 'Brand New'}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onResetAll}
            className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            {isAm ? 'ሁሉንም አጥራ' : 'Reset'}
          </button>
        )}
      </div>

      {/* Expandable Panel */}
      {expanded && (
        <div className="p-4 rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#4D5550] dark:text-[#A9B4AD] block">
              {isAm ? 'ከተማ / አካባቢ' : 'Location / City'}
            </span>
            <select
              value={cityFilter}
              onChange={(e) => onCityChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              <option value="All">{isAm ? 'ሁሉም ከተሞች' : 'All Cities'}</option>
              {ETHIOPIAN_DISCOVERY_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#4D5550] dark:text-[#A9B4AD] block">
              {isAm ? 'ዝቅተኛ ዋጋ (ETB)' : 'Min Price (ETB)'}
            </span>
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => onMinPriceChange(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#4D5550] dark:text-[#A9B4AD] block">
              {isAm ? 'ከፍተኛ ዋጋ (ETB)' : 'Max Price (ETB)'}
            </span>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              placeholder="Any"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#4D5550] dark:text-[#A9B4AD] block">
              {isAm ? 'ሁኔታ' : 'Condition'}
            </span>
            <select
              value={conditionFilter}
              onChange={(e) => onConditionChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              <option value="all">{isAm ? 'ሁሉም ሁኔታ' : 'All Conditions'}</option>
              <option value="new">{isAm ? 'አዲስ' : 'Brand New'}</option>
              <option value="locally_used">{isAm ? 'በሀገር ውስጥ ያገለገለ' : 'Locally Used'}</option>
              <option value="foreign_used">{isAm ? 'ከውጭ የመጣ' : 'Foreign Used'}</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold text-[#4D5550] dark:text-[#A9B4AD] block">
              {isAm ? 'ዝቅተኛ የሻጭ ደረጃ' : 'Min Seller Rating'}
            </span>
            <select
              value={String(minRating)}
              onChange={(e) => onMinRatingChange(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              <option value="0">{isAm ? 'ማንኛውም ደረጃ' : 'Any Rating'}</option>
              <option value="4">4.0★ &amp; up</option>
              <option value="4.5">4.5★ &amp; up</option>
              <option value="3">3.0★ &amp; up</option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

/* ---------------- Dynamic Recommendation Carousels ---------------- */

export function RecommendationCarousels({
  products,
  cityFilter,
  currency,
  rates,
  language,
  onSelectProduct,
  onNotify,
}: {
  products: Product[];
  cityFilter: string;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onSelectProduct: (p: Product) => void;
  onNotify?: (msg: string) => void;
}) {
  const isAm = language === 'am';
  const [recentIds, setRecentIds] = useState<number[]>(() => getRecentlyViewed().map((r) => r.id));

  useEffect(() => {
    const sync = () => setRecentIds(getRecentlyViewed().map((r) => r.id));
    window.addEventListener(SMART_STORE_EVENTS.recent, sync);
    return () => window.removeEventListener(SMART_STORE_EVENTS.recent, sync);
  }, []);

  const anchor = useMemo(() => {
    if (recentIds.length > 0) {
      return products.find((p) => p.id === recentIds[0]) || products[0];
    }
    return products[0];
  }, [products, recentIds]);

  const trending = useMemo(() => getTrendingNearYou(products, cityFilter, 8), [products, cityFilter]);
  const bundlePairs = useMemo(() => getFrequentlyBoughtTogether(products, anchor, 6), [products, anchor]);
  const similar = useMemo(() => (anchor ? getSimilarItems(anchor, products, 8) : []), [products, anchor]);

  if (products.length < 2) return null;

  const renderShelf = (title: string, subtitle: string, icon: React.ReactNode, items: Product[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
              {icon}
              <span>{title}</span>
            </h3>
            <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD]">{subtitle}</p>
          </div>
          <span className="text-[11px] font-mono text-[#5A635D] dark:text-[#A9B4AD] tabular-nums">
            {items.length} {isAm ? 'እቃዎች' : 'items'}
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
          {items.map((item) => {
            const img = getSafeImageUrl(item.image_url);
            const savePct =
              item.old_price_etb && item.old_price_etb > item.price_etb && item.price_etb > 0
                ? Math.round(((item.old_price_etb - item.price_etb) / item.old_price_etb) * 100)
                : 0;
            return (
              <div
                key={item.id}
                onClick={() => onSelectProduct(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSelectProduct(item);
                }}
                className="min-w-[205px] max-w-[205px] snap-start rounded-2xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E] dark:hover:border-[#C59B38] overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 shrink-0"
              >
                <div className="relative aspect-[4/3] bg-[#EFEAE0] dark:bg-[#0D1310]">
                  {img ? (
                    <img
                      src={img}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#6A736D] p-3 text-center">
                      {item.brand || item.category_slug}
                    </div>
                  )}
                  <div className="absolute top-2 right-2">
                    <WishlistHeartButton product={item} language={language} onNotify={onNotify} />
                  </div>
                  {savePct >= 5 && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                      -{savePct}%
                    </span>
                  )}
                </div>
                <div className="p-3 space-y-1">
                  <p className="text-[10px] text-[#5A635D] dark:text-[#A9B4AD] inline-flex items-center gap-1 truncate max-w-full">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.city}</span>
                  </p>
                  <p className="text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-2 min-h-[32px]">
                    {isAm && item.title_am ? item.title_am : item.title}
                  </p>
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <span className="text-xs font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                      {formatMoney(item.price_etb, currency, rates)}
                    </span>
                    {item.avg_rating > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#525D55] dark:text-[#C2CCC5]">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {Number(item.avg_rating).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-8 pt-8 border-t border-[#E3DDD0] dark:border-[#24342C]">
      {renderShelf(
        isAm
          ? cityFilter !== 'All'
            ? `በ${cityFilter} አካባቢ ተወዳጅ`
            : 'በአካባቢዎ ተወዳጅ እቃዎች'
          : cityFilter !== 'All'
            ? `Trending Near ${cityFilter}`
            : 'Trending Near You',
        isAm ? 'በእውነተኛ እይታዎች፣ ማረጋገጫዎች እና የአካባቢ ፍላጎት የተመረጡ' : 'Ranked by real engagement, verification, and city proximity',
        <Flame className="w-4 h-4 text-[#C59B38]" />,
        trending
      )}
      {renderShelf(
        isAm ? 'ብዙ ጊዜ አብረው የሚገዙ' : 'Frequently Bought Together',
        isAm ? 'ተጓዳኝ ምርቶች እና ፈጣን ማጣመሪያዎች' : 'Complementary items paired from active marketplace listings',
        <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        bundlePairs
      )}
      {renderShelf(
        isAm ? 'ተመሳሳይ እቃዎች' : 'Similar Items',
        anchor
          ? isAm
            ? `ከ"${anchor.title.slice(0, 28)}" ጋር ተመሳሳይ`
            : `Matched closely to "${anchor.title.slice(0, 32)}"`
          : '',
        <Tag className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />,
        similar
      )}
    </section>
  );
}

/* ---------------- Persistent Recently Viewed Bar ---------------- */

export function RecentlyViewedBar({
  products,
  currency,
  rates,
  language,
  onSelectProduct,
}: {
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onSelectProduct: (p: Product) => void;
}) {
  const [items, setItems] = useState<RecentlyViewedEntry[]>(() => getRecentlyViewed());
  const isAm = language === 'am';

  useEffect(() => {
    const sync = () => setItems(getRecentlyViewed());
    window.addEventListener(SMART_STORE_EVENTS.recent, sync);
    return () => window.removeEventListener(SMART_STORE_EVENTS.recent, sync);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
          <Clock className="w-3.5 h-3.5 text-[#C59B38]" />
          {isAm ? 'በቅርቡ ያዩዋቸው (ከቆሙበት ይቀጥሉ)' : 'Recently Viewed — Continue Where You Left Off'}
        </span>
        <button
          type="button"
          onClick={() => clearRecentlyViewed()}
          className="inline-flex items-center gap-1 text-[11px] text-[#6A736D] hover:text-rose-600 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span>{isAm ? 'አጽዳ' : 'Clear'}</span>
        </button>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {items.slice(0, 10).map((entry) => {
          const liveProduct = products.find((p) => p.id === entry.id || p.slug === entry.slug);
          const img = getSafeImageUrl(entry.imageUrl);
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                if (liveProduct) onSelectProduct(liveProduct);
              }}
              disabled={!liveProduct}
              className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38] text-left shrink-0 max-w-[210px] cursor-pointer disabled:opacity-60"
            >
              {img ? (
                <img src={img} alt={entry.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#EFF1EA] dark:bg-[#19231E] shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#161A18] dark:text-[#FAF8F3] truncate">
                  {entry.title}
                </p>
                <p className="text-[10px] font-mono text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                  {formatMoney(entry.priceEtb, currency, rates)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Exit-Intent Deals & Search Alert Popup ---------------- */

export function ExitIntentDealsPrompt({
  language,
  currentQuery,
  currentCity,
  onNotify,
}: {
  language: LanguageCode;
  currentQuery: string;
  currentCity: string;
  onNotify: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState('');
  const isAm = language === 'am';

  useEffect(() => {
    const onMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 4 && !wasExitIntentDismissed()) {
        setOpen(true);
      }
    };
    document.addEventListener('mouseleave', onMouseLeave);
    return () => document.removeEventListener('mouseleave', onMouseLeave);
  }, []);

  if (!open) return null;

  const handleClose = () => {
    dismissExitIntent();
    setOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) return;
    saveDigestSignup(contact);
    saveSearchAlert({
      query: currentQuery || 'Top Ethiopia Deals',
      city: currentCity || 'All',
      category: 'All',
      contact: contact.trim(),
    });
    dismissExitIntent();
    setOpen(false);
    onNotify(isAm ? 'የቅናሽ ማሳወቂያዎ ተመዝግቧል።' : 'Deal alerts saved for your Telegram / Email!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#C59B38]/60 shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              {isAm ? 'ቆይ! ምርጥ ቅናሾችን አያምልጥዎ' : 'Wait! Don’t Miss Top Price Drops'}
            </h3>
            <p className="text-xs text-[#525D55] dark:text-[#A9B4AD] mt-1">
              {isAm
                ? 'ፍለጋዎን ያስቀምጡ ወይም በቴሌግራም/ኢሜይል ሳምንታዊ ቅናሾችን ያግኙ።'
                : 'Save your search or join our weekly digest for verified Ethiopian deals.'}
            </p>
          </div>
          <button type="button" onClick={handleClose} aria-label="Close" className="p-1 text-[#6A736D] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={isAm ? 'ኢሜይል ወይም @telegram' : 'Email address or @telegram handle'}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold cursor-pointer"
          >
            {isAm ? 'ማሳወቂያ አግኝ' : 'Save Search & Get Weekly Deals'}
          </button>
        </form>

        <div className="flex items-center justify-between text-[11px] pt-1">
          <a
            href="https://t.me/EthioFindItSupport"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#229ED9] hover:underline"
          >
            {isAm ? 'በቴሌግራም ቦት ተቀላቀል →' : 'Subscribe via Telegram →'}
          </a>
          <button type="button" onClick={handleClose} className="text-[#6A736D] hover:underline cursor-pointer">
            {isAm ? 'አሁን አይደለም' : 'No thanks'}
          </button>
        </div>
      </div>
    </div>
  );
}
