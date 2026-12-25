import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Bookmark,
  Check,
  Clock,
  FileText,
  GitCompare,
  Globe,
  Heart,
  MapPin,
  Menu,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  FINDIT_DEPARTMENTS,
  FINDIT_SOURCE_TYPES,
  formatSourceTypeLabel,
  normalizeCityOrigin,
  parseAttributesObject,
  resolveDepartmentFromCategorySlug,
} from '../lib/catalogSchema';
import { COPY, formatMoney, formatPriceOrCall, CANONICAL_SITE_URL } from '../lib/i18n';
import { resolveProductFallbackImage } from '../lib/listingImageFallback';
import type { Category, CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';
import { BusinessNewsFeedSection } from './BusinessNewsFeedSection';
import { FeaturedWulingEvBanner } from './FeaturedWulingEvBanner';
import { InstantRfqModal } from './InstantRfqModal';
import { type LockDealTarget } from './LockDealModal';
import { MarketAvailableItemsSection } from './MarketAvailableItemsSection';
import { PromoterEarningsHub } from './PromoterEarningsHub';
import { type PassportLotId, ProvenanceCorridorSection } from './ProvenanceCorridorSection';
import { SpotDemandStrip } from './SpotDemandStrip';
import { TopAutoNewsBanner } from './TopAutoNewsBanner';
import {
  HighTrustHeroSection,
  WhyTrustEthioFindItBar,
  VisualOneTapCategoryGrid,
  HowItWorksGuide,
} from './EthioTrustSections';
import { PinterestEditorialShowcase } from './PinterestEditorialShowcase';
import { TodaysFindsSection } from './TodaysFindsSection';
import type { DiscoveryItem } from '../types/discovery';
import { ZeroResultRescueBox } from './ZeroResultRescueBox';
import { DynamicShoppingShelves } from './ShoppingShelves';
import { BudgetShopStudio } from './BudgetShopStudio';
import { MotorcyclesHomepagePromoCard } from './MotorcyclesSupermarketIcons';
import { ArbaMinchPartsPromoCard } from './ArbaMinchPartsIcons';
import { MoneyEngine2070PromoCard } from './MoneyEngine2070Icons';
import { PaidTasksPromoCard } from './PaidTasksIcons';
import { ListingContactActions, VerifiedSellerBadge } from './ListingContactActions';
import {
  ETHIOPIAN_DISCOVERY_CITIES,
  formatLibreStatusLabel,
  getMarketplaceDict,
  isMotorCategorySlug,
} from '../lib/marketplaceI18n';
import { isStaticApiOffline, safeFetchJson } from '../lib/safeFetch';
import {
  PredictiveSearchEnhancer,
  RecentlyViewedBar,
  RecommendationCarousels,
  SmartFiltersPanel,
} from './SmartDiscoveryEnhancements';
import {
  BuyerRequestsBoard,
  FairDealPriceRadar,
  LiveProofOfLifeBadge,
  VoiceSearchButton,
} from './NextGenMarketplaceFeatures';
import {
  AutonomousDealFinderBar,
  MarketDemandRadarTicker,
} from './AutonomousCommerceModules';
import { SmartSolutionsWidget } from './desire/SmartSolutionsWidget';
import { PropertyGuardianIcon } from './PropertyGuardianIcon';

interface CatalogSectionProps {
  products: Product[];
  categories: Category[];
  recommendedProducts: Product[];
  recommendationReason: string;
  loading: boolean;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user?: MarketplaceUser | null;
  authToken?: string | null;
  onNotify?: (msg: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryChange: (slug: string) => void;
  originFilter: 'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved';
  onOriginFilterChange: (f: 'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved') => void;
  maxUsdTier: number | null;
  onMaxUsdTierChange: (tier: number | null) => void;
  cityFilter: string;
  onCityFilterChange: (city: string) => void;
  countryFilter?: string;
  onChangeCountry?: (country: string) => void;
  conditionFilter: string;
  onConditionFilterChange: (cond: string) => void;
  minPriceEtb?: string;
  onMinPriceChange?: (val: string) => void;
  maxPriceEtb?: string;
  onMaxPriceChange?: (val: string) => void;
  verifiedOnly?: boolean;
  onVerifiedOnlyChange?: (val: boolean) => void;
  sortBy: string;
  onSortByChange: (sort: string) => void;
  wishlistIds: number[];
  onToggleWishlist: (id: number) => void;
  compareIds: number[];
  onToggleCompare: (id: number) => void;
  recentlyViewed: Product[];
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product, qty?: number) => void;
  onLockDeal?: (target: LockDealTarget) => void;
  onOpenSmartBargain?: (product: Product, initialQty?: number) => void;
  onOpenRegister?: () => void;
  onOpenAiAssistant: (initialQuery?: string) => void;
  onOpenWholesaleTab: () => void;
  onOpenSellTab: () => void;
  onOpenArbaMinchHub?: () => void;
  onExploreGlobalHub?: () => void;
  onOpenSideMenu?: () => void;
  onSelectDiscovery?: (item: DiscoveryItem) => void;
  onOpenAiAutopilot?: () => void;
  onOpenRequestAnything?: () => void;
  onOpenEarnWithFindit?: () => void;
  onOpenOpportunityEngine?: () => void;
  onOpenMoneyBridge?: () => void;
  onOpenFirstMoney?: () => void;
  onOpenMotorcyclesSupermarket?: () => void;
  onOpenInventoryManager?: () => void;
  onOpenMotorExchange?: () => void;
  onOpenPartsUniverse?: () => void;
  onOpenJijiScout?: () => void;
  onOpenArbaMinchParts?: (initialTab?: 'catalog' | 'compatibility' | 'delivery' | 'wholesale' | 'admin') => void;
  onOpenMoneyEngine?: (initialTab?: 'mission' | 'revenue') => void;
  onOpenPaidTasks?: (initialTab?: 'platforms' | 'tasks' | 'upload' | 'admin') => void;
  onOpenSmartSolutions?: () => void;
  onOpenProperty?: () => void;
  onOpenWealthEcosystem?: () => void;
  catalogVersion?: number;
}

const INTERACTIVE_CATEGORY_TABS: Array<{ label: string; slug: string }> = [
  { label: 'All', slug: 'All' },
  { label: 'Coffee, Honey & Wine', slug: 'coffee-spices,agriculture-farming' },
  { label: 'Vehicles', slug: 'vehicles,automotive-motorcycle' },
  { label: 'Industrial', slug: 'industrial-equipment' },
  { label: 'Real Estate', slug: 'real-estate' },
  {
    label: 'Electronics',
    slug: 'electronics-gadgets,smartphones-accessories,computers-technology,unique-gadgets',
  },
  { label: 'Handmade Crafts', slug: 'art-handmade' },
  { label: 'Fashion', slug: 'fashion-clothing,shoes-accessories' },
  { label: 'Local Services', slug: 'local-services' },
];

export function CatalogSection({
  products,
  categories,
  recommendedProducts,
  recommendationReason,
  loading,
  language,
  currency,
  rates,
  user = null,
  authToken = null,
  onNotify,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  originFilter,
  onOriginFilterChange,
  maxUsdTier,
  onMaxUsdTierChange,
  cityFilter,
  onCityFilterChange,
  countryFilter,
  onChangeCountry,
  conditionFilter,
  onConditionFilterChange,
  minPriceEtb = '',
  onMinPriceChange,
  maxPriceEtb = '',
  onMaxPriceChange,
  verifiedOnly = false,
  onVerifiedOnlyChange,
  sortBy,
  onSortByChange,
  wishlistIds,
  onToggleWishlist,
  compareIds,
  onToggleCompare,
  recentlyViewed,
  onSelectProduct,
  onAddToCart,
  onLockDeal,
  onOpenSmartBargain,
  onOpenRegister,
  onOpenAiAssistant,
  onOpenWholesaleTab,
  onOpenSellTab,
  onOpenArbaMinchHub,
  onExploreGlobalHub,
  onOpenSideMenu,
  onSelectDiscovery,
  onOpenAiAutopilot,
  onOpenRequestAnything,
  onOpenEarnWithFindit,
  onOpenOpportunityEngine,
  onOpenMoneyBridge,
  onOpenFirstMoney,
  onOpenMotorcyclesSupermarket,
  onOpenInventoryManager,
  onOpenMotorExchange,
  onOpenPartsUniverse,
  onOpenJijiScout,
  onOpenArbaMinchParts,
  onOpenMoneyEngine,
  onOpenPaidTasks,
  onOpenSmartSolutions,
  onOpenProperty,
  onOpenWealthEcosystem,
  catalogVersion = 0,
}: CatalogSectionProps) {
  const t = COPY[language];
  const isAm = language === 'am';
  const [showFilters, setShowFilters] = useState(false);
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [subdepartmentFilter, setSubdepartmentFilter] = useState<string>('All');
  const [currencyFilter, setCurrencyFilter] = useState<string>('All');
  const [sourceTypeFilter, setSourceTypeFilter] = useState<string>('All');
  const [craftImgFailed, setCraftImgFailed] = useState(false);
  const [showcaseTab, setShowcaseTab] = useState<'verified' | 'newest'>('verified');
  const [spotlightTab, setSpotlightTab] = useState<'mobility' | 'market' | 'provenance' | 'feed'>('mobility');
  const [selectedPassportLot, setSelectedPassportLot] = useState<PassportLotId>('ET-804');
  const [rfqTarget, setRfqTarget] = useState<{
    product: Product;
    qty?: number;
    unitPriceEtb?: number;
  } | null>(null);

  interface SavedSearchEntry {
    id: number | string;
    query_text: string;
    category_slug: string;
    city: string;
    max_price_etb: number | null;
    verified_only: number;
    isLocal?: boolean;
  }
  const [savedSearches, setSavedSearches] = useState<SavedSearchEntry[]>([]);
  const [savingSearch, setSavingSearch] = useState(false);

  useEffect(() => {
    const loadLocal = () => {
      try {
        const local = JSON.parse(localStorage.getItem('findit_saved_searches_v1') || '[]');
        if (Array.isArray(local)) setSavedSearches(local);
      } catch {
        // ignore
      }
    };
    if (authToken && !isStaticApiOffline()) {
      safeFetchJson<{ savedSearches?: SavedSearchEntry[] }>('/api/saved-searches', {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((res) => {
          if (res.ok && res.data && Array.isArray(res.data.savedSearches)) {
            setSavedSearches(res.data.savedSearches);
          } else {
            loadLocal();
          }
        })
        .catch(() => loadLocal());
    } else {
      loadLocal();
    }
  }, [authToken]);

  async function handleSaveCurrentSearch() {
    const parsedMax = maxPriceEtb.trim() ? Number(maxPriceEtb) : null;
    const hasCriteria =
      searchQuery.trim() ||
      selectedCategory !== 'All' ||
      cityFilter !== 'All' ||
      (parsedMax !== null && parsedMax > 0) ||
      verifiedOnly;
    if (!hasCriteria) {
      onNotify?.(isAm ? 'ለማስቀመጥ ቢያንስ አንድ ማጣሪያ ወይም የፍለጋ ቃል ያስገቡ።' : 'Enter a search keyword, category, city, or filter to save.');
      return;
    }
    setSavingSearch(true);
    try {
      if (authToken && !isStaticApiOffline()) {
        const res = await safeFetchJson<{ savedSearch?: SavedSearchEntry; error?: string }>(
          '/api/saved-searches',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              queryText: searchQuery.trim(),
              categorySlug: selectedCategory,
              city: cityFilter,
              maxPriceEtb: parsedMax,
              verifiedOnly,
            }),
          }
        );
        if (res.ok && res.data?.savedSearch) {
          setSavedSearches((prev) => [res.data!.savedSearch!, ...prev]);
          onNotify?.('Search & price alert saved! You will receive alerts for matching drops.');
          return;
        }
      }
      const entry: SavedSearchEntry = {
        id: `local-${Date.now()}`,
        query_text: searchQuery.trim(),
        category_slug: selectedCategory,
        city: cityFilter,
        max_price_etb: parsedMax,
        verified_only: verifiedOnly ? 1 : 0,
        isLocal: true,
      };
      setSavedSearches((prev) => {
        const next = [entry, ...prev].slice(0, 12);
        try {
          localStorage.setItem('findit_saved_searches_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      onNotify?.('Search saved locally. Sign in anytime to enable drop alerts.');
    } finally {
      setSavingSearch(false);
    }
  }

  async function handleDeleteSavedSearch(item: SavedSearchEntry) {
    if (authToken && typeof item.id === 'number' && !isStaticApiOffline()) {
      await safeFetchJson(`/api/saved-searches/${item.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setSavedSearches((prev) => {
      const next = prev.filter((x) => x.id !== item.id);
      try {
        localStorage.setItem('findit_saved_searches_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleApplySavedSearch(item: SavedSearchEntry) {
    onSearchChange(item.query_text || '');
    onCategoryChange(item.category_slug || 'All');
    onCityFilterChange(item.city || 'All');
    if (onMaxPriceChange) {
      onMaxPriceChange(item.max_price_etb ? String(item.max_price_etb) : '');
    }
    if (onVerifiedOnlyChange) {
      onVerifiedOnlyChange(Boolean(item.verified_only));
    }
    scrollToLiveCatalog();
  }

  const verifiedShowcaseProducts = useMemo(() => {
    const verified = products.filter((p) => Boolean(p.seller_verified));
    return verified.slice(0, 6);
  }, [products]);

  const newestShowcaseProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime() || b.id - a.id)
      .slice(0, 6);
  }, [products]);

  const activeShowcaseList = showcaseTab === 'verified' ? verifiedShowcaseProducts : newestShowcaseProducts;

  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const availableSubdepartments = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      const dept = p.department || resolveDepartmentFromCategorySlug(p.category_slug);
      if (departmentFilter !== 'All' && dept !== departmentFilter) continue;
      const sub = (p.subdepartment || p.subcategory || '').trim();
      if (sub) set.add(sub);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products, departmentFilter]);

  const liveFilterCounts = useMemo(() => {
    const deptCounts: Record<string, number> = {};
    const cityCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};
    for (const p of products) {
      const dept = p.department || resolveDepartmentFromCategorySlug(p.category_slug);
      deptCounts[dept] = (deptCounts[dept] || 0) + 1;
      const city = normalizeCityOrigin(p.city_origin || p.city);
      cityCounts[city] = (cityCounts[city] || 0) + 1;
      const src = (p.source_type || 'seller_direct').trim();
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    }
    return { deptCounts, cityCounts, sourceCounts };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const maxEtb = maxUsdTier ? maxUsdTier * (rates.USD || 125) : null;
    return products.filter((p) => {
      if (originFilter === 'saved' && !wishlistIds.includes(p.id)) return false;
      if (originFilter === 'local' && p.origin_type !== 'local') return false;
      if (originFilter === 'global' && p.origin_type !== 'global') return false;
      if (originFilter === 'wholesale' && !p.wholesale_price_etb && p.moq <= 1) return false;
      if (originFilter === 'digital' && !p.is_digital) return false;
      if (maxEtb !== null && p.price_etb > maxEtb) return false;
      const dept = p.department || resolveDepartmentFromCategorySlug(p.category_slug);
      if (departmentFilter !== 'All' && dept !== departmentFilter) return false;
      const sub = (p.subdepartment || p.subcategory || 'General').trim();
      if (subdepartmentFilter !== 'All' && sub !== subdepartmentFilter) return false;
      const cur = (p.currency || p.price_currency || 'ETB').toUpperCase();
      if (currencyFilter !== 'All' && cur !== currencyFilter.toUpperCase()) return false;
      const src = (p.source_type || 'seller_direct').trim();
      if (sourceTypeFilter !== 'All' && src !== sourceTypeFilter) return false;
      return true;
    });
  }, [
    products,
    originFilter,
    wishlistIds,
    maxUsdTier,
    rates.USD,
    departmentFilter,
    subdepartmentFilter,
    currencyFilter,
    sourceTypeFilter,
  ]);

  const activeCategoryLabel = useMemo(() => {
    if (selectedCategory === 'All') return '';
    const tab = INTERACTIVE_CATEGORY_TABS.find((p) => p.slug === selectedCategory);
    if (tab) return tab.label;
    return categories.find((c) => c.slug === selectedCategory)?.name_en || selectedCategory;
  }, [selectedCategory, categories]);

  const discoverEthiopiaCategories = useMemo(() => {
    const prioritySlugs = [
      'coffee-spices',
      'art-handmade',
      'fashion-clothing',
      'beauty-personal-care',
      'agriculture-farming',
      'local-services',
    ];
    return prioritySlugs
      .map((slug) => categories.find((c) => c.slug === slug))
      .filter((c): c is Category => Boolean(c));
  }, [categories]);

  const discoverEthiopiaProducts = useMemo(() => {
    const localItems = products.filter((p) => p.origin_type === 'local');
    return [...localItems]
      .sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0))
      .slice(0, 4);
  }, [products]);

  function scrollToLiveCatalog() {
    const el = document.getElementById('live-catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function scrollToMarketItems() {
    setSpotlightTab('market');
    setTimeout(() => {
      const el = document.getElementById('trade-spotlight');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  }

  function handleInspectPassport(lotId: PassportLotId) {
    setSelectedPassportLot(lotId);
    setSpotlightTab('provenance');
    setTimeout(() => {
      const el = document.getElementById('provenance-passport') || document.getElementById('trade-spotlight');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  }

  return (
    <div className="space-y-8 pb-20">
      {/* 1. QUIET ARCHITECTURAL AUTONOMOUS COMMERCE STRIP */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 rounded-xl bg-[#0B100D] dark:bg-[#0E1612] border border-[#1E3328] dark:border-[#C5A059]/20 text-[11px] text-[#D8D4CB]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6FB5AC] shrink-0" aria-hidden="true" />
            <span className="text-[#DFC48C] font-medium tracking-[0.06em] uppercase shrink-0">
              {isAm ? '24/7 AI ንግድ አውቶፓይለት' : 'FINDIT 24/7 Autonomous Commerce'}
            </span>
            <span className="text-white/20 shrink-0 hidden sm:inline" aria-hidden="true">|</span>
            <span className="text-[#A8B2AC] truncate">
              {isAm
                ? '12 ልዩ AI ወኪሎች በአዲስ አበባ፣ ሀዋሳ፣ አርባ ምንጭ እና አዳማ ንቁ ናቸው'
                : '12 Specialized AI Agents · Live Search Grounded · Addis Ababa · Hawassa · Arba Minch · Adama'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline-block font-mono tabular-nums text-[#8C948E]">
              {isAm
                ? `ንቁ ዝርዝሮች · ${products.length.toLocaleString('en-US')}`
                : `Active Listings · ${products.length.toLocaleString('en-US')}`}
            </span>
            {onOpenSmartSolutions && (
              <button
                type="button"
                onClick={onOpenSmartSolutions}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#C5A059] text-[#0B100D] text-[11px] font-semibold hover:bg-[#D5B26B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 stroke-[1.75]" />
                <span>{isAm ? 'Smart Solutions ክፈት' : 'Open Smart Solutions'}</span>
              </button>
            )}
            {(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com') &&
              onOpenProperty && (
                <button
                  type="button"
                  onClick={onOpenProperty}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#C5A059] text-[#0B100D] text-[11px] font-semibold hover:bg-[#D4B06A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PropertyGuardianIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>PROPERTY</span>
                </button>
              )}
            {(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com') &&
              onOpenWealthEcosystem && (
                <button
                  type="button"
                  onClick={onOpenWealthEcosystem}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#C5A059]/60 text-[11px] font-medium text-[#DFC48C] hover:bg-[#C5A059]/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>WEALTH 8–∞</span>
                </button>
              )}
            {onOpenAiAutopilot && (
              <button
                type="button"
                onClick={onOpenAiAutopilot}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#C5A059]/45 text-[11px] font-medium text-[#DFC48C] hover:bg-[#C5A059] hover:text-[#0B100D] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 stroke-[1.5]" />
                <span>{isAm ? 'አውቶፓይለት ክፈት' : 'Open Autopilot'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 1.5 FINDIT SMART SOLUTIONS — Immediately visible above the fold */}
      <SmartSolutionsWidget
        products={products}
        language={language}
        currency={currency}
        rates={{ ETB: 1, USD: rates.USD, EUR: rates.EUR }}
        user={user}
        onSelectProduct={onSelectProduct}
        onAddToCart={(product) => onAddToCart(product, 1)}
        onOpenPortal={onOpenSmartSolutions}
        onNotify={(msg) => onNotify?.(msg)}
      />

      {/* 2. ARCHITECTURAL SPLIT HERO SECTION */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-1">
        <HighTrustHeroSection
          language={language}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          cityFilter={cityFilter}
          onCityFilterChange={onCityFilterChange}
          countryFilter={countryFilter}
          onChangeCountry={onChangeCountry}
          onSelectCategory={(slug) => onCategoryChange(slug)}
          onExecuteSearch={scrollToLiveCatalog}
          onExploreGlobalHub={onExploreGlobalHub}
          totalProductsCount={products.length}
        />
      </div>

      {/* 2A. LIVE INTERACTIVE BUDGET & CITY MATCHER ("What Can I Buy Right Now?") */}
      <BudgetShopStudio
        products={products}
        language={language}
        currency={currency}
        rates={rates}
        onSelectProduct={onSelectProduct}
        onAddToCart={(product) => {
          onAddToCart(product, 1);
          if (onLockDeal) {
            onLockDeal({ product, quantity: 1, unitPriceEtb: product.price_etb, intent: 'order' });
          }
        }}
        onNotify={onNotify}
      />

      {/* 2B. PRODUCT-FIRST DYNAMIC SHOPPING SHELVES (Live Inventory — 13 Real Categories) */}
      {!searchQuery.trim() && selectedCategory === 'All' && originFilter === 'all' && cityFilter === 'All' && !maxUsdTier && (
        <DynamicShoppingShelves
          products={products}
          language={language}
          currency={currency}
          rates={rates}
          wishlistIds={wishlistIds}
          onToggleWishlist={onToggleWishlist}
          onSelectProduct={onSelectProduct}
          onAddToCart={(product) => {
            onAddToCart(product, 1);
            if (onLockDeal) {
              onLockDeal({ product, quantity: 1, unitPriceEtb: product.price_etb, intent: 'order' });
            }
          }}
          onFilterCategory={(slug) => onCategoryChange(slug)}
          onFilterOrigin={(origin) => onOriginFilterChange(origin)}
          onFilterSort={(sort) => onSortByChange(sort)}
          onFilterMaxPrice={(val) => onMaxPriceChange?.(val)}
          onScrollToCatalog={scrollToLiveCatalog}
        />
      )}

      {/* 3. "WHY TRUST ETHIO FIND IT?" TRUST BAR */}
      <WhyTrustEthioFindItBar language={language} />

      {/* 3B. PERMANENT DEPARTMENT PROMO: MOTORCYCLES & SPARE PARTS SUPERMARKET */}
      {onOpenMotorcyclesSupermarket && onOpenInventoryManager && onOpenMotorExchange && (
        <MotorcyclesHomepagePromoCard
          language={language}
          onOpenSupermarket={onOpenMotorcyclesSupermarket}
          onOpenInventoryManager={onOpenInventoryManager}
          onOpenMotorExchange={onOpenMotorExchange}
          onOpenPartsUniverse={onOpenPartsUniverse}
          onOpenJijiScout={onOpenJijiScout}
        />
      )}

      {/* 3C. PERMANENT DEPARTMENT PROMO: ARBA MINCH MOTOR PARTS DISTRIBUTION */}
      {onOpenArbaMinchParts && (
        <ArbaMinchPartsPromoCard
          language={language}
          onOpenPortal={onOpenArbaMinchParts}
        />
      )}

      {/* 3D. FINDIT MONEY ENGINE 2070 */}
      {onOpenMoneyEngine && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <MoneyEngine2070PromoCard
            language={language}
            onOpenPortal={onOpenMoneyEngine}
          />
        </div>
      )}

      {/* 3E. PAID TASKS & JOBS HUB */}
      {onOpenPaidTasks && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <PaidTasksPromoCard
            onOpenHub={() => onOpenPaidTasks('platforms')}
            onOpenUpload={() => onOpenPaidTasks('upload')}
          />
        </div>
      )}

      {/* 4. VISUAL ONE-TAP CATEGORY GRID */}
      <VisualOneTapCategoryGrid
        language={language}
        categories={categories}
        products={products}
        selectedCategory={selectedCategory}
        onSelectCategory={onCategoryChange}
        onScrollToCatalog={scrollToLiveCatalog}
      />

      {/* 4B. FINDIT REQUEST ANYTHING — AI BUYER DEMAND ENGINE BANNER */}
      {onOpenRequestAnything && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#0F291E] via-[#15392A] to-[#0B1D15] border border-[#C59B38]/45 p-5 sm:p-6 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[#FAF8F3]">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAm ? 'FINDIT REQUEST ANYTHING · ነጻ AI ፍለጋ' : 'FINDIT REQUEST ANYTHING · FREE · NO PURCHASE NEEDED'}</span>
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight">
                {isAm ? 'የሚፈልጉትን ማግኘት አልቻሉም? AI እንዲፈልግልዎት ያድርጉ!' : "CAN'T FIND WHAT YOU NEED? LET AI FIND IT."}
              </h2>
              <p className="text-xs sm:text-sm text-[#D4DED8]">
                {isAm
                  ? 'የሚፈልጉትን ይንገሩን። FINDIT በአውታረ መረቡ ውስጥ ይፈልግና የተረጋገጡ አቅራቢዎችን እና የዋጋ ጥቅሶችን ያገኝልዎታል።'
                  : 'Tell us what you need. FINDIT will search its network and find potential suppliers.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onOpenMoneyBridge && (
                <button
                  type="button"
                  onClick={onOpenMoneyBridge}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#38BDF8] via-[#E2BC5B] to-[#34D399] hover:brightness-105 text-[#08120D] text-xs sm:text-sm font-extrabold shadow-lg transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isAm ? 'ማንኛውንም ይጠይቁ — ይፈልግልዎ።' : 'REQUEST ANYTHING — FIND IT FOR ME'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {onOpenFirstMoney && (
                <button
                  type="button"
                  onClick={onOpenFirstMoney}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-extrabold border border-[#C59B38]/60 shadow-sm cursor-pointer"
                >
                  <span>{isAm ? 'የመጀመሪያ እውነተኛ ክፍያ' : 'FIRST MONEY · HUNTER'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRequestAnything}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0B110E] text-xs sm:text-sm font-extrabold shadow-lg transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isAm ? 'አሁኑኑ AI ፍለጋ ይጀምሩ' : "CAN'T FIND WHAT YOU NEED? LET AI FIND IT."}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {onOpenEarnWithFindit && (
                <button
                  type="button"
                  onClick={onOpenEarnWithFindit}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold border border-emerald-300/40 shadow-sm cursor-pointer"
                >
                  <span>EARN WITH FINDIT (80/20)</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 5. FEATURED & VERIFIED LISTINGS SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9E7823] dark:text-[#E2BC5B]">
              {isAm ? 'የተመረጡ እና የተረጋገጡ እቃዎች' : 'Verified Ethiopian Listings'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3] mt-0.5">
              {isAm ? 'ተለይተው የቀረቡ እና የተረጋገጡ ዝርዝሮች' : 'Featured & Verified Listings'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setShowcaseTab('verified')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap min-h-[38px] ${
                showcaseTab === 'verified'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] shadow-xs'
                  : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
              }`}
            >
              <BadgeCheck className="w-3.5 h-3.5 text-blue-400" />
              <span>{isAm ? 'የተረጋገጡ ቅናሾች' : 'Verified Deals'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowcaseTab('newest')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap min-h-[38px] ${
                showcaseTab === 'newest'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] shadow-xs'
                  : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{isAm ? 'አሁን የተለጠፉ' : 'Just Posted'}</span>
            </button>
          </div>
        </div>

        {loading && activeShowcaseList.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1B2621]" />
                <div className="p-4 space-y-3">
                  <div className="h-3 bg-[#EFEAE0] dark:bg-[#1B2621] rounded w-1/2" />
                  <div className="h-4 bg-[#EFEAE0] dark:bg-[#1B2621] rounded w-4/5" />
                  <div className="h-4 bg-[#EFEAE0] dark:bg-[#1B2621] rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeShowcaseList.map((product) => (
              <ProductCard
                key={`showcase-${showcaseTab}-${product.id}`}
                product={product}
                allProducts={products}
                language={language}
                currency={currency}
                rates={rates}
                isSaved={wishlistIds.includes(product.id)}
                isCompared={compareIds.includes(product.id)}
                onToggleWishlist={() => onToggleWishlist(product.id)}
                onToggleCompare={() => onToggleCompare(product.id)}
                onSelect={() => onSelectProduct(product)}
                onAddToCart={(qty = 1) => {
                  onAddToCart(product, qty);
                  if (onLockDeal) {
                    onLockDeal({ product, quantity: qty, unitPriceEtb: product.price_etb, intent: 'order' });
                  }
                }}
                onInstantRfq={(qty, unitPriceEtb) => {
                  if (onLockDeal) {
                    onLockDeal({ product, quantity: qty, unitPriceEtb, intent: 'rfq' });
                  } else {
                    setRfqTarget({ product, qty, unitPriceEtb });
                  }
                }}
                onInspectPassport={(lotId) => handleInspectPassport(lotId)}
                onSmartBargain={() => onOpenSmartBargain?.(product, 1)}
              />
            ))}
          </div>
        )}

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={scrollToLiveCatalog}
            className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#0F291E] dark:text-[#E2BC5B] rounded-xl hover:border-[#C59B38] shadow-xs transition-colors min-h-[44px]"
          >
            <span>{isAm ? 'ሁሉንም የገበያ እቃዎች ይመልከቱ' : 'Browse All Active Marketplace Listings'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 6. "HOW IT WORKS" 3-STEP GUIDE */}
      <HowItWorksGuide language={language} />

      {/* Editorial Pinterest-Style Visual Lookbook & Shop-The-Look Masonry Gallery */}
      <div id="pinterest-showcase">
        <PinterestEditorialShowcase
          language={language}
          currency={currency}
          rates={rates}
          products={products}
          onSelectProduct={onSelectProduct}
          onExploreLook={(searchKeyword, categorySlug) => {
            onCategoryChange(categorySlug);
            onSearchChange(searchKeyword);
            scrollToLiveCatalog();
          }}
          onNotify={onNotify}
        />
      </div>

      {/* 7. Trade, Mobility & Export Spotlight (Clean Tabbed Architecture) */}
      <section id="trade-spotlight" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#202E27] pb-4">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8B6A1E] dark:text-[#E2BC5B]">
              {isAm ? 'ንግድ፣ ኤክስፖርት እና ተሽከርካሪዎች' : 'Trade, Mobility & Export Corridor'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
              {isAm ? 'ልዩ የገበያ ትኩረቶች' : 'Spotlight Briefings'}
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg overflow-x-auto self-start md:self-auto">
            {(
              [
                ['mobility', isAm ? 'EV መኪና እና ዜና' : 'Electric Mobility'],
                ['market', isAm ? 'ዝግጁ ምርቶች' : 'Ethiopia Market'],
                ['provenance', isAm ? 'የኤክስፖርት ፓስፖርት' : 'Origin Passport'],
                ['feed', isAm ? 'የንግድ ዜና' : 'Trade Digest'],
              ] as const
            ).map(([tabKey, tabLabel]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setSpotlightTab(tabKey)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  spotlightTab === tabKey
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
                    : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
                }`}
              >
                {tabLabel}
              </button>
            ))}
          </div>
        </div>

        {spotlightTab === 'mobility' && (
          <div className="space-y-6">
            <TopAutoNewsBanner
              language={language}
              onJumpToMarketItems={scrollToMarketItems}
              onOpenArbaMinchHub={onOpenArbaMinchHub}
              onOpenWholesaleTab={onOpenWholesaleTab}
              onOpenAiAssistant={onOpenAiAssistant}
            />
            <FeaturedWulingEvBanner
              products={products}
              language={language}
              currency={currency}
              rates={rates}
              onLockDeal={(product, intent) => {
                if (onLockDeal) {
                  onLockDeal({
                    product,
                    quantity: 1,
                    unitPriceEtb: product.price_etb,
                    intent: intent || 'order',
                  });
                } else {
                  setRfqTarget({ product, qty: 1, unitPriceEtb: product.price_etb });
                }
              }}
              onOpenPromoterHub={() => {
                document.getElementById('promoter-earnings-hub')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
          </div>
        )}

        {spotlightTab === 'market' && (
          <MarketAvailableItemsSection
            products={products}
            language={language}
            currency={currency}
            rates={rates}
            onSelectProduct={onSelectProduct}
            onAddToCart={(product, qty = 1) => {
              onAddToCart(product, qty);
              if (onLockDeal) {
                onLockDeal({ product, quantity: qty, unitPriceEtb: product.price_etb, intent: 'order' });
              }
            }}
            onInstantRfq={(product, qty, unitPriceEtb) => {
              if (onLockDeal) {
                onLockDeal({ product, quantity: qty, unitPriceEtb, intent: 'rfq' });
              } else {
                setRfqTarget({ product, qty, unitPriceEtb });
              }
            }}
            onInspectPassport={handleInspectPassport}
            onViewAllLocal={() => {
              onCategoryChange('All');
              onOriginFilterChange('local');
              onSearchChange('');
              scrollToLiveCatalog();
            }}
          />
        )}

        {spotlightTab === 'provenance' && (
          <div className="space-y-6">
            <SpotDemandStrip language={language} onOpenAiAssistant={onOpenAiAssistant} />
            <ProvenanceCorridorSection
              language={language}
              products={products}
              selectedLotId={selectedPassportLot}
              onSelectLotId={setSelectedPassportLot}
              onSelectProduct={onSelectProduct}
              onOpenAiAssistant={onOpenAiAssistant}
            />
          </div>
        )}

        {spotlightTab === 'feed' && (
          <BusinessNewsFeedSection
            products={products}
            language={language}
            currency={currency}
            rates={rates}
            onSelectProduct={onSelectProduct}
            onAddToCart={onAddToCart}
            onOpenAiAssistant={onOpenAiAssistant}
            onOpenWholesaleTab={onOpenWholesaleTab}
            onOpenArbaMinchHub={onOpenArbaMinchHub}
            onOriginFilterChange={onOriginFilterChange}
          />
        )}

        {/* Clean Interactive Category Navigation Strip */}
        <div className="flex items-center gap-1.5 p-1.5 bg-[#F3EFE6] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl overflow-x-auto">
          {onOpenSideMenu && (
            <button
              type="button"
              onClick={onOpenSideMenu}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#1E2E26] text-[#FAF8F3] hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <Menu className="w-3.5 h-3.5 text-[#E2BC5B]" />
              <span>{language === 'am' ? 'ሁሉም ክፍሎች' : 'Browse All'}</span>
            </button>
          )}
          {INTERACTIVE_CATEGORY_TABS.map((tab) => {
            const isActive = selectedCategory === tab.slug;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  onCategoryChange(tab.slug);
                  scrollToLiveCatalog();
                }}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
                    : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-[#FAF8F3]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. DISCOVER ETHIOPIA — FIND IT ON FINDIT ETHIO Showcase Section */}
      <section
        id="discover-ethiopia"
        aria-labelledby="discover-ethiopia-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6"
      >
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl p-6 sm:p-8 lg:p-10 space-y-7 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center border-b border-[#ECE6DA] dark:border-[#24342C] pb-7">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#9E7823] dark:text-[#E2BC5B]">
                {language === 'am' ? 'የኢትዮጵያ ምርቶች እና አገልግሎቶች' : 'Ethiopian Craftsmanship & Origin'}
              </p>
              <h2
                id="discover-ethiopia-heading"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]"
                style={{ textWrap: 'balance' }}
              >
                DISCOVER ETHIOPIA — FIND IT ON FINDIT ETHIO
              </h2>
              <p className="text-sm text-[#4D5550] dark:text-[#B3BEB7] max-w-2xl leading-relaxed">
                {language === 'am'
                  ? 'ትክክለኛ የኢትዮጵያ ቡና፣ ቅመማ ቅመም፣ የእጅ ጥበብ ሥራዎች፣ አልባሳት እና የአገር ውስጥ አገልግሎቶችን በቀጥታ ከታመኑ ሻጮች ያግኙ።'
                  : 'Explore authentic Ethiopian-origin coffee, spices, handwoven textiles, artisan ceramics, real estate, and verified local services sourced directly from local merchants.'}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onCategoryChange('All');
                    onOriginFilterChange('local');
                    onSearchChange('');
                    scrollToLiveCatalog();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] transition-colors whitespace-nowrap"
                >
                  <span>{language === 'am' ? 'ሁሉንም የኢትዮጵያ ምርቶች ይመልከቱ' : 'Explore All Ethiopian Made'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 aspect-[4/3] rounded-2xl overflow-hidden bg-[#0F291E] border border-[#C59B38]/35 relative group">
              {!craftImgFailed ? (
                <img
                  src="/src/assets/images/findit_ethio_futuristic_logo_card_1795805102480.jpg"
                  alt="FINDIT ETHIO AI Product Discovery and Verified Ethiopian Commerce Showcase"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setCraftImgFailed(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-[#E2BC5B]">
                  Ethiopian Craftsmanship &amp; Direct Exports
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#091C14]/80 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-[#FAF8F3] pointer-events-none">
                <span className="text-[#E2BC5B]">Direct Origin Verification</span>
                <span>Addis · Arba Minch</span>
              </div>
            </div>
          </div>

          {discoverEthiopiaCategories.length > 0 && (
            <nav aria-label="Discover Ethiopia Categories" className="flex flex-wrap items-center gap-2">
              {discoverEthiopiaCategories.map((cat) => {
                const isSelected = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => {
                      onOriginFilterChange('all');
                      onCategoryChange(cat.slug);
                      scrollToLiveCatalog();
                    }}
                    className={`px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border-[#0F291E] dark:border-[#C59B38] font-semibold'
                        : 'bg-[#FAF8F3] dark:bg-[#19231E] text-[#161A18] dark:text-[#EFECE4] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E] dark:hover:border-[#C59B38]'
                    }`}
                  >
                    <span>{language === 'am' ? cat.name_am : cat.name_en}</span>
                    <span className="ml-1.5 font-mono text-[11px] opacity-70 tabular-nums">
                      ({cat.product_count ?? 0})
                    </span>
                  </button>
                );
              })}
            </nav>
          )}

          {loading && discoverEthiopiaProducts.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1E2B24]" />
                  <div className="p-4 space-y-2.5">
                    <div className="h-3 bg-[#EFEAE0] dark:bg-[#1E2B24] rounded w-2/3" />
                    <div className="h-4 bg-[#EFEAE0] dark:bg-[#1E2B24] rounded w-full" />
                    <div className="h-4 bg-[#EFEAE0] dark:bg-[#1E2B24] rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : discoverEthiopiaProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {discoverEthiopiaProducts.map((item) => (
                <DiscoverEthiopiaCard
                  key={`eth-${item.id}`}
                  product={item}
                  currency={currency}
                  rates={rates}
                  language={language}
                  onSelect={() => onSelectProduct(item)}
                  onAddToCart={() => onAddToCart(item, 1)}
                />
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                No Ethiopian-origin listings match your active search filter. Reset filters to view live Ethiopian products.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onCategoryChange('All');
                  onOriginFilterChange('local');
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl whitespace-nowrap shrink-0"
              >
                Show Ethiopian Products
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Promoter & Affiliate Earnings Hub · 2% Commission Program */}
      <PromoterEarningsHub
        user={user}
        language={language}
        currency={currency}
        rates={rates}
        onOpenRegister={onOpenRegister}
        onNotify={onNotify}
      />

      {/* 3. Live Marketplace Catalog & Discovery Controls */}
      <section id="live-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9E7823] dark:text-[#E2BC5B]">
              {recommendedProducts.length > 0 && recommendationReason ? recommendationReason : 'Curated Marketplace'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F291E] dark:text-[#FAF8F3] mt-1">
              {t.featuredTitle}
            </h2>
            <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD] mt-1 tabular-nums">
              {filteredProducts.length} active {filteredProducts.length === 1 ? 'listing' : 'listings'}
              {activeCategoryLabel && ` · ${activeCategoryLabel}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
            >
              <option value="All">All {categories.length || 24} Categories</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {language === 'am' ? cat.name_am : cat.name_en} ({cat.product_count ?? 0})
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value)}
              aria-label="Sort listings"
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="newest">New Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="popular">Best Sellers</option>
            </select>

            <button
              type="button"
              onClick={() => onVerifiedOnlyChange?.(!verifiedOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                verifiedOnly
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822]'
              }`}
            >
              <BadgeCheck className="w-3.5 h-3.5" />
              <span>{isAm ? 'የተረጋገጡ ብቻ' : 'Verified Only'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveCurrentSearch}
              disabled={savingSearch}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FAF8F3] dark:bg-[#19231E] border border-[#C59B38]/60 text-[#0F291E] dark:text-[#E2BC5B] rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{savingSearch ? 'Saving...' : isAm ? 'ፍለጋ አስቀምጥ' : 'Save Search'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] rounded-lg hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822] transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {/* Saved Searches Quick Bar */}
        {savedSearches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl text-xs">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E7823] dark:text-[#E2BC5B] px-1">
              <Bell className="w-3.5 h-3.5" />
              <span>{isAm ? 'የተቀመጡ ፍለጋዎች፡' : 'Saved Alerts:'}</span>
            </span>
            {savedSearches.slice(0, 6).map((sv) => {
              const labelParts = [
                sv.query_text || null,
                sv.category_slug !== 'All' ? sv.category_slug : null,
                sv.city !== 'All' ? sv.city : null,
                sv.max_price_etb ? `≤${Number(sv.max_price_etb).toLocaleString()} ETB` : null,
                sv.verified_only ? 'Verified' : null,
              ].filter(Boolean);
              return (
                <div
                  key={sv.id}
                  className="inline-flex items-center gap-1 bg-white dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg pl-2.5 pr-1 py-1"
                >
                  <button
                    type="button"
                    onClick={() => handleApplySavedSearch(sv)}
                    className="font-medium text-[#0F291E] dark:text-[#FAF8F3] hover:underline truncate max-w-[180px]"
                  >
                    {labelParts.join(' · ') || 'Saved Search'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedSearch(sv)}
                    aria-label="Remove saved search"
                    className="p-0.5 text-[#78827C] hover:text-rose-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Segmented Discovery Tabs + Price Tiers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl overflow-x-auto">
            {(
              [
                ['all', t.allProducts],
                ['local', t.localMade],
                ['global', t.globalImports],
                ['wholesale', t.wholesaleReady],
                ['digital', t.digitalGoods],
                ['saved', `Saved (${wishlistIds.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onOriginFilterChange(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  originFilter === key
                    ? 'bg-white dark:bg-[#213129] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs font-semibold'
                    : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[10, 25, 50, 100].map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => onMaxUsdTierChange(maxUsdTier === tier ? null : tier)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  maxUsdTier === tier
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border-[#0F291E] dark:border-[#C59B38]'
                    : 'bg-white dark:bg-[#131B17] text-[#4D5550] dark:text-[#A9B4AD] border-[#DDD5C4] dark:border-[#24342C] hover:text-[#0F291E] dark:hover:text-white'
                }`}
              >
                Under ${tier}
              </button>
            ))}
          </div>
        </div>

        {/* Expandable Advanced Filter Row — All 13 Canonical Listing Columns */}
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl shadow-xs">
            <div>
              <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                Department (11 Canonical)
              </label>
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setSubdepartmentFilter('All');
                }}
                aria-label="Filter by department"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
              >
                <option value="All">All Departments ({products.length})</option>
                {FINDIT_DEPARTMENTS.map((d) => (
                  <option key={d.key} value={d.label}>
                    {isAm ? d.labelAm : d.label} ({liveFilterCounts.deptCounts[d.label] ?? 0})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                Subdepartment
              </label>
              <select
                value={subdepartmentFilter}
                onChange={(e) => setSubdepartmentFilter(e.target.value)}
                aria-label="Filter by subdepartment"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
              >
                <option value="All">All Subdepartments</option>
                {availableSubdepartments.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                City Origin
              </label>
              <select
                value={cityFilter}
                onChange={(e) => onCityFilterChange(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
              >
                <option value="All">All Cities ({products.length})</option>
                {ETHIOPIAN_DISCOVERY_CITIES.map((c) => (
                  <option key={c} value={c === 'Other' ? '' : c}>
                    {c}{c !== 'Other' ? ` (${liveFilterCounts.cityCounts[c] ?? 0})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                Condition
              </label>
              <select
                value={conditionFilter}
                onChange={(e) => onConditionFilterChange(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
              >
                <option value="All">All Conditions</option>
                <option value="new">Brand New</option>
                <option value="locally_used">Locally Used</option>
                <option value="foreign_used">Foreign Used</option>
                <option value="Brand New">Brand New (Legacy)</option>
                <option value="Used - Good">Used - Good (Legacy)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                Source Type
              </label>
              <select
                value={sourceTypeFilter}
                onChange={(e) => setSourceTypeFilter(e.target.value)}
                aria-label="Filter by source type"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
              >
                <option value="All">All Sources</option>
                {FINDIT_SOURCE_TYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label} ({liveFilterCounts.sourceCounts[s.value] ?? 0})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                Listing Currency
              </label>
              <select
                value={currencyFilter}
                onChange={(e) => setCurrencyFilter(e.target.value)}
                aria-label="Filter by currency"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
              >
                <option value="All">All Currencies</option>
                <option value="ETB">ETB</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                  Min ETB
                </label>
                <input
                  type="number"
                  min={0}
                  value={minPriceEtb}
                  onChange={(e) => onMinPriceChange?.(e.target.value)}
                  placeholder="500"
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                  Max ETB
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPriceEtb}
                  onChange={(e) => onMaxPriceChange?.(e.target.value)}
                  placeholder="50000"
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#161A18] dark:text-[#FAF8F3] outline-none"
                />
              </div>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onCategoryChange('All');
                  onOriginFilterChange('all');
                  onMaxUsdTierChange(null);
                  onCityFilterChange('All');
                  onConditionFilterChange('All');
                  setDepartmentFilter('All');
                  setSubdepartmentFilter('All');
                  setCurrencyFilter('All');
                  setSourceTypeFilter('All');
                  onMinPriceChange?.('');
                  onMaxPriceChange?.('');
                  onVerifiedOnlyChange?.(false);
                  onSortByChange('featured');
                }}
                className="w-full px-4 py-2 text-xs font-medium bg-[#EFEAE0] dark:bg-[#1B2621] text-[#161A18] dark:text-[#FAF8F3] rounded-lg hover:bg-[#E3DDD0] dark:hover:bg-[#24342C] transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        )}

        {/* Additive Smart Predictive Search + Voice Search + Smart Filters Panel */}
        <div className="space-y-3 mb-5">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <PredictiveSearchEnhancer
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
                products={products}
                categories={categories}
                currency={currency}
                rates={rates}
                language={language}
                cityFilter={cityFilter}
                selectedCategory={selectedCategory}
                onSelectCategory={(slug) => onCategoryChange(slug)}
                onSelectProduct={onSelectProduct}
                onNotify={onNotify || (() => {})}
              />
            </div>
            <VoiceSearchButton
              language={language}
              onTranscript={(spoken) => onSearchChange(spoken)}
              onNotify={onNotify}
            />
          </div>
          <SmartFiltersPanel
            language={language}
            cityFilter={cityFilter}
            onCityChange={onCityFilterChange}
            minPrice={minPriceEtb}
            maxPrice={maxPriceEtb}
            onMinPriceChange={(v) => onMinPriceChange?.(v)}
            onMaxPriceChange={(v) => onMaxPriceChange?.(v)}
            conditionFilter={conditionFilter}
            onConditionChange={onConditionFilterChange}
            verifiedOnly={verifiedOnly}
            onVerifiedOnlyChange={(v) => onVerifiedOnlyChange?.(v)}
            minRating={0}
            onMinRatingChange={() => {}}
            negotiableOnly={false}
            onNegotiableOnlyChange={() => {}}
            onResetAll={() => {
              onSearchChange('');
              onCategoryChange('All');
              onCityFilterChange('All');
              onConditionFilterChange('All');
              onMinPriceChange?.('');
              onMaxPriceChange?.('');
              onVerifiedOnlyChange?.(false);
            }}
          />
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1B2621]" />
                <div className="p-4 space-y-3">
                  <div className="h-3 bg-[#EFEAE0] dark:bg-[#1B2621] rounded w-1/2" />
                  <div className="h-4 bg-[#EFEAE0] dark:bg-[#1B2621] rounded w-4/5" />
                  <div className="h-4 bg-[#EFEAE0] dark:bg-[#1B2621] rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="space-y-4">
            <ZeroResultRescueBox
              searchQuery={searchQuery}
              language={language}
              onOpenOpportunityEngine={onOpenOpportunityEngine}
              onNotify={onNotify}
            />

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 text-center space-y-4">
              <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">{t.emptyCatalog}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onCategoryChange('All');
                    onOriginFilterChange('all');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[#EFEAE0] dark:bg-[#1B2621] text-[#161A18] dark:text-[#FAF8F3] rounded-lg"
                >
                  View All Listings
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAiAssistant(searchQuery)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.aiAssistBtn}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                allProducts={products}
                language={language}
                currency={currency}
                rates={rates}
                isSaved={wishlistIds.includes(product.id)}
                isCompared={compareIds.includes(product.id)}
                onToggleWishlist={() => onToggleWishlist(product.id)}
                onToggleCompare={() => onToggleCompare(product.id)}
                onSelect={() => onSelectProduct(product)}
                onAddToCart={(qty = 1) => {
                  onAddToCart(product, qty);
                  if (onLockDeal) {
                    onLockDeal({ product, quantity: qty, unitPriceEtb: product.price_etb, intent: 'order' });
                  }
                }}
                onInstantRfq={(qty, unitPriceEtb) => {
                  if (onLockDeal) {
                    onLockDeal({ product, quantity: qty, unitPriceEtb, intent: 'rfq' });
                  } else {
                    setRfqTarget({ product, qty, unitPriceEtb });
                  }
                }}
                onInspectPassport={(lotId) => handleInspectPassport(lotId)}
                onSmartBargain={() => onOpenSmartBargain?.(product, 1)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Live Daily Discovery Engine ("TODAY'S FINDS — UPDATED DAILY") inside EVERY category */}
      <TodaysFindsSection
        catalogVersion={catalogVersion}
        selectedCategory={selectedCategory}
        language={language}
        currency={currency}
        rates={rates}
        onSelectDepartment={(categoryCsv) => {
          onCategoryChange(categoryCsv);
        }}
        onSelectDiscovery={(item) => onSelectDiscovery?.(item)}
        onRegisterToSell={() => {
          if (onOpenRegister) onOpenRegister();
          else onOpenSellTab();
        }}
      />

      {/* Product Comparison Matrix (renders when >= 2 products selected) */}
      {compareProducts.length >= 2 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                Product Comparison ({compareProducts.length})
              </h3>
              <button
                type="button"
                onClick={() => compareProducts.forEach((p) => onToggleCompare(p.id))}
                className="text-xs font-medium text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white"
              >
                Clear Comparison
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                    <th className="py-2 pr-4 font-medium">Specification</th>
                    {compareProducts.map((p) => (
                      <th key={p.id} className="py-2 px-4 font-semibold text-[#161A18] dark:text-[#FAF8F3]">
                        {language === 'am' && p.title_am ? p.title_am : p.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECE6DA] dark:divide-[#24342C]">
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4D5550] dark:text-[#A9B4AD]">Retail Price</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-4 font-mono font-semibold tabular-nums">
                        {formatMoney(p.price_etb, currency, rates)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4D5550] dark:text-[#A9B4AD]">Wholesale Price / MOQ</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-4 font-mono tabular-nums">
                        {p.wholesale_price_etb
                          ? `${formatMoney(p.wholesale_price_etb, currency, rates)} (MOQ ${p.moq})`
                          : 'Retail Only'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4D5550] dark:text-[#A9B4AD]">Origin &amp; Location</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-4">
                        {p.origin_type === 'local' ? 'Ethiopian Made' : 'International Shipping'} · {p.city}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-[#4D5550] dark:text-[#A9B4AD]">Seller Verification</td>
                    {compareProducts.map((p) => (
                      <td key={p.id} className="py-2.5 px-4">
                        {p.seller_verified ? 'Verified Seller' : 'Standard Seller'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Recently Viewed Strip */}
      {recentlyViewed.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
            Recently Viewed
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentlyViewed.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p)}
                className="text-left bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-3.5 hover:border-[#0F291E] dark:hover:border-[#C59B38] transition-colors"
              >
                <p className="text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] truncate">
                  {language === 'am' && p.title_am ? p.title_am : p.title}
                </p>
                <p className="text-xs font-mono text-[#0F291E] dark:text-[#E2BC5B] mt-1 tabular-nums">
                  {formatMoney(p.price_etb, currency, rates)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Additive Amazon-Style Smart Recommendations, Autonomous Commerce & Reverse Marketplace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <MarketDemandRadarTicker
          products={products}
          currency={currency}
          rates={rates}
          language={language}
        />
        <AutonomousDealFinderBar
          products={products}
          currency={currency}
          rates={rates}
          language={language}
          onSelectProduct={onSelectProduct}
          onNotify={onNotify || (() => {})}
        />
        <RecentlyViewedBar
          products={products}
          currency={currency}
          rates={rates}
          language={language}
          onSelectProduct={onSelectProduct}
        />
        <RecommendationCarousels
          products={products}
          cityFilter={cityFilter}
          currency={currency}
          rates={rates}
          language={language}
          onSelectProduct={onSelectProduct}
          onNotify={onNotify}
        />
        <BuyerRequestsBoard language={language} onNotify={onNotify || (() => {})} />
      </div>

      {/* 4. Seller Storefront & B2B Trade Editorial Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <div className="bg-[#0F291E] text-[#FAF8F3] border border-[#214534] rounded-3xl p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#D6AE4B]">
                For Sellers &amp; Brands
              </p>
              <h3 className="font-display text-2xl font-semibold tracking-tight">
                Launch your storefront across Ethiopia and worldwide.
              </h3>
              <p className="text-sm text-[#D3DCD6] leading-relaxed">
                List physical gadgets, handmade crafts, vehicles, real estate, or local services with verified settlement checkout and featured placements.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={onOpenSellTab}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] rounded-xl transition-colors"
              >
                <span>Open Seller Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-[#F3EFE6] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] rounded-3xl p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9E7823] dark:text-[#E2BC5B]">
                B2B &amp; Export Sourcing
              </p>
              <h3 className="font-display text-2xl font-semibold tracking-tight">
                Request wholesale bulk quotes directly from suppliers.
              </h3>
              <p className="text-sm text-[#4D5550] dark:text-[#B3BEB7] leading-relaxed">
                Source Ethiopian specialty coffee, textiles, solar inverters, and retail cartons with MOQ pricing and export shipping.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={onOpenWholesaleTab}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#FAF8F3] text-[#FAF8F3] dark:text-[#0F291E] rounded-xl hover:opacity-95 transition-opacity"
              >
                <span>Browse Wholesale RFQs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <InstantRfqModal
        open={Boolean(rfqTarget)}
        product={rfqTarget?.product || null}
        initialQuantity={rfqTarget?.qty}
        initialUnitPriceEtb={rfqTarget?.unitPriceEtb}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        authToken={authToken}
        onClose={() => setRfqTarget(null)}
        onOpenSelamAi={(prompt) => onOpenAiAssistant(prompt)}
        onNotify={(msg) => onNotify?.(msg)}
      />
    </div>
  );
}

type VolumeTierKey = 'retail' | 'tier1' | 'tier2' | 'tier3';

function getExportMetadata(product: Product): {
  isLuxuryExport: boolean;
  licenseCode: string;
  passportLotId: PassportLotId;
} {
  const sku = (product.sku || '').toUpperCase();
  const title = product.title.toLowerCase();
  if (sku === 'FE-MKT-003' || title.includes('yirgacheffe') || title.includes('coffee')) {
    return {
      isLuxuryExport: true,
      licenseCode: 'ECTA Lic #ET-EXP-804',
      passportLotId: 'ET-804',
    };
  }
  if (sku === 'FE-MKT-002' || title.includes('honey')) {
    return {
      isLuxuryExport: true,
      licenseCode: 'Export Lic #ET-EXP-212',
      passportLotId: 'AM-212',
    };
  }
  if (sku === 'FE-MKT-005' || title.includes('wine') || title.includes('rift valley')) {
    return {
      isLuxuryExport: true,
      licenseCode: 'Export Lic #ET-EXP-109',
      passportLotId: 'RV-109',
    };
  }
  return {
    isLuxuryExport: Boolean(product.wholesale_price_etb && product.moq >= 5),
    licenseCode: product.seller_verified ? 'Verified Supplier' : 'Standard Supplier',
    passportLotId: 'ET-804',
  };
}

function getTimeAgo(dateStr: string | undefined, language: LanguageCode): string {
  const isAm = language === 'am';
  if (!dateStr) return isAm ? 'በቅርቡ' : 'Recently';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr.replace(' ', 'T')}Z`);
  if (Number.isNaN(parsed.getTime())) return isAm ? 'ዛሬ' : 'Today';
  const diffMs = Math.max(0, Date.now() - parsed.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 5) return isAm ? 'አሁን' : 'Just now';
  if (mins < 60) return isAm ? `ከ${mins} ደቂቃ በፊት` : `${mins} mins ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return isAm ? `ከ${hours} ሰዓት በፊት` : `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return isAm ? `ከ${days} ቀን በፊት` : `${days} ${days === 1 ? 'day' : 'days'} ago`;
  const months = Math.floor(days / 30);
  return isAm ? `ከ${months} ወር በፊት` : `${months} ${months === 1 ? 'month' : 'months'} ago`;
}

function ProductCard({
  product,
  allProducts,
  language,
  currency,
  rates,
  isSaved,
  isCompared,
  onToggleWishlist,
  onToggleCompare,
  onSelect,
  onAddToCart,
  onInstantRfq,
  onInspectPassport,
  onSmartBargain,
}: {
  product: Product;
  allProducts: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  isSaved: boolean;
  isCompared: boolean;
  onToggleWishlist: () => void;
  onToggleCompare: () => void;
  onSelect: () => void;
  onAddToCart: (qty?: number) => void;
  onInstantRfq: (qty: number, unitPriceEtb: number) => void;
  onInspectPassport: (lotId: PassportLotId) => void;
  onSmartBargain?: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [selectedTier, setSelectedTier] = useState<VolumeTierKey>('retail');
  const resolvedPrimary = resolveProductFallbackImage(product);
  const resolvedBackup = resolveProductFallbackImage({
    title: product.title,
    category_slug: product.category_slug,
    subcategory: product.subcategory,
  });
  const displayImg = imgFailed ? resolvedBackup : resolvedPrimary;
  const displayTitle = language === 'am' && product.title_am ? product.title_am : product.title;
  const isAm = language === 'am';

  const isFeatured =
    Boolean(product.is_featured) ||
    product.promotion_tier === 'top_category' ||
    product.promotion_tier === 'highlight';

  const exportMeta = getExportMetadata(product);
  const hasVolumeTiers =
    Number(product.price_etb) > 0 &&
    (exportMeta.isLuxuryExport || Boolean(product.wholesale_price_etb));

  const baseWholesale =
    product.wholesale_price_etb && product.wholesale_price_etb > 0
      ? product.wholesale_price_etb
      : Math.round(product.price_etb * 0.85);

  const volumeTiers: Array<{
    key: VolumeTierKey;
    label: string;
    qty: number;
    unitEtb: number;
  }> = [
    { key: 'retail', label: '1 Unit', qty: 1, unitEtb: product.price_etb },
    { key: 'tier1', label: '12–49', qty: 12, unitEtb: baseWholesale },
    { key: 'tier2', label: '50–199', qty: 50, unitEtb: Math.round(baseWholesale * 0.92) },
    { key: 'tier3', label: '200+ Ctn', qty: 200, unitEtb: Math.round(baseWholesale * 0.85) },
  ];

  const activeTierObj =
    volumeTiers.find((t) => t.key === selectedTier) || volumeTiers[0];
  const displayUnitEtb = hasVolumeTiers ? activeTierObj.unitEtb : product.price_etb;
  const usdEquivalent =
    Number(displayUnitEtb) > 0
      ? (displayUnitEtb / (rates.USD || 125)).toFixed(2)
      : null;

  const locationLabel =
    product.origin_type === 'global' ? `${product.city} · International Shipping` : product.city;

  return (
    <article
      className={`group rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md border ${
        isFeatured
          ? 'bg-white dark:bg-[#131B17] border-[#C59B38]/65 dark:border-[#C59B38]/55'
          : 'bg-white dark:bg-[#131B17] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/40 dark:hover:border-[#C59B38]/50'
      }`}
    >
      <div
        onClick={onSelect}
        className="relative aspect-[4/3] bg-[#F3EFE6] dark:bg-[#19231E] overflow-hidden cursor-pointer"
      >
        <img
          src={displayImg}
          alt={product.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (!imgFailed) setImgFailed(true);
          }}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const shareUrl = `${CANONICAL_SITE_URL}/product/${encodeURIComponent(
                product.slug || product.sku || String(product.id)
              )}`;
              if (navigator.share) {
                navigator.share({ title: displayTitle, url: shareUrl }).catch(() => {});
              } else {
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
              }
            }}
            title="Share listing link"
            aria-label="Share listing link"
            className="w-9 h-9 rounded-lg flex items-center justify-center border backdrop-blur-xs transition-colors bg-[#FAF8F3]/90 dark:bg-[#131B17]/90 border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC] hover:text-[#0F291E] dark:hover:text-white"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCompare();
            }}
            title="Compare product"
            aria-label="Compare product"
            className={`w-9 h-9 rounded-lg flex items-center justify-center border backdrop-blur-xs transition-colors ${
              isCompared
                ? 'bg-[#C59B38] border-[#0F291E] text-[#0C120F]'
                : 'bg-[#FAF8F3]/90 dark:bg-[#131B17]/90 border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC] hover:text-[#0F291E] dark:hover:text-white'
            }`}
          >
            {isCompared ? <Check className="w-3.5 h-3.5" /> : <GitCompare className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist();
            }}
            title="Save to wishlist"
            aria-label="Save to wishlist"
            className={`w-9 h-9 rounded-lg flex items-center justify-center border backdrop-blur-xs transition-colors ${
              isSaved
                ? 'bg-[#0F291E] dark:bg-[#C59B38] border-[#0F291E] dark:border-[#C59B38] text-[#E2BC5B] dark:text-[#0C120F]'
                : 'bg-[#FAF8F3]/90 dark:bg-[#131B17]/90 border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#C7D2CC] hover:text-[#0F291E] dark:hover:text-white'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5A635D] dark:text-[#A9B4AD]">
          <span className="truncate uppercase tracking-wider text-[10px] font-semibold">
            #{product.id} · {product.department || resolveDepartmentFromCategorySlug(product.category_slug)}
            {(product.subdepartment || product.subcategory) ? ` / ${product.subdepartment || product.subcategory}` : ''}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#5A635D] dark:text-[#A9B4AD] shrink-0">
            <Clock className="w-3 h-3 shrink-0" />
            <span>{getTimeAgo(product.created_at, language)}</span>
          </span>
        </div>

        <h3
          onClick={onSelect}
          className="font-display text-base font-semibold text-[#161A18] dark:text-[#FAF8F3] leading-snug line-clamp-2 cursor-pointer hover:underline underline-offset-2"
        >
          {displayTitle}
        </h3>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
          {product.condition && (
            <span className="px-2 py-0.5 rounded bg-[#F3EFE6] dark:bg-[#1C2822] text-[#2B332E] dark:text-[#C5D0C9]">
              {product.condition}
            </span>
          )}
          <span className="px-2 py-0.5 rounded bg-[#C59B38]/12 text-[#8B6816] dark:text-[#E2BC5B]">
            {formatSourceTypeLabel(product.source_type)}
          </span>
          {product.currency && product.currency !== 'ETB' && (
            <span className="px-1.5 py-0.5 rounded bg-[#0F291E]/10 dark:bg-white/10 font-mono text-[#0F291E] dark:text-[#FAF8F3]">
              {product.currency}
            </span>
          )}
        </div>

        {(() => {
          const parsedAttrs =
            product.attributes && Object.keys(product.attributes).length > 0
              ? product.attributes
              : parseAttributesObject(product.attributes_json);
          const dict = getMarketplaceDict(language);
          const isMotor = isMotorCategorySlug(product.category_slug);
          const motorEntries: Array<[string, string]> = isMotor
            ? ([
                [dict.attrMake, parsedAttrs.make || product.brand || ''],
                [dict.attrModel, parsedAttrs.model || product.model || ''],
                [dict.attrYear, parsedAttrs.year || ''],
                [dict.attrMileage, parsedAttrs.mileage_km ? `${Number(parsedAttrs.mileage_km).toLocaleString()} km` : ''],
                [dict.attrTransmission, parsedAttrs.transmission || ''],
                [dict.attrFuelType, parsedAttrs.fuel_type || ''],
                [dict.attrPlateCode, parsedAttrs.plate_code || ''],
                [dict.attrLibreStatus, parsedAttrs.libre_status ? formatLibreStatusLabel(parsedAttrs.libre_status, language) : ''],
              ] as Array<[string, string]>).filter(([, v]) => Boolean(v && v.trim()))
            : [];
          const attrEntries =
            motorEntries.length > 0
              ? motorEntries.slice(0, 4)
              : Object.entries(parsedAttrs)
                  .filter(([k]) => !['telegram_handle', 'live_proof_stamped_at'].includes(k))
                  .slice(0, 3);
          if (attrEntries.length === 0) return null;
          return (
            <div className="flex flex-wrap gap-1 text-[10px] text-[#4D5550] dark:text-[#A9B4AD]">
              {attrEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="px-1.5 py-0.5 rounded border border-[#E6E1D6] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410] truncate max-w-[165px]"
                >
                  <span className="font-semibold text-[#161A18] dark:text-[#FAF8F3]">{k}:</span> {String(v)}
                </span>
              ))}
            </div>
          );
        })()}

        <div className="flex items-center justify-between gap-2 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
          <span className="inline-flex items-center gap-1.5 truncate">
            {product.origin_type === 'global' ? (
              <Globe className="w-3.5 h-3.5 shrink-0 text-[#23533D] dark:text-[#E2BC5B]" />
            ) : (
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#9E7823] dark:text-[#E2BC5B]" />
            )}
            <span className="truncate">{product.city_origin || locationLabel}</span>
          </span>
          {product.seller_verified ? (
            <span
              title="ID-Verified Seller / Licensed Exporter"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0"
            >
              <BadgeCheck className="w-3.5 h-3.5" />
              <span className="truncate max-w-[115px]">
                {exportMeta.isLuxuryExport ? exportMeta.licenseCode : isAm ? 'የተረጋገጠ' : 'Verified'}
              </span>
            </span>
          ) : (
            <span
              title="Pending Seller Verification — Inquire via FINDIT Escrow Desk"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAm ? 'በማረጋገጥ ላይ' : 'Pending Verification'}</span>
            </span>
          )}
        </div>

        {(product.seller_name || product.seller_phone) && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
            <span className="truncate font-medium">
              {product.seller_name || 'Seller'}
            </span>
            {product.seller_phone && (
              <span className="font-mono text-[10px] shrink-0">{product.seller_phone}</span>
            )}
          </div>
        )}

        {/* Tiered Wholesale Volume Pricing Calculator */}
        {hasVolumeTiers && (
          <div className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#4D5550] dark:text-[#A9B4AD]">
              <span className="font-medium">
                {isAm ? 'የጅምላ መጠን ዋጋ' : 'Volume Tier Calculator'}
              </span>
              <span className="font-mono tabular-nums text-[#0F291E] dark:text-[#E2BC5B] font-semibold">
                {activeTierObj.qty > 1
                  ? `Lot ${activeTierObj.qty}: ${formatMoney(activeTierObj.unitEtb * activeTierObj.qty, currency, rates)}`
                  : `MOQ ${product.moq}+ Wholesale`}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {volumeTiers.map((tier) => {
                const active = selectedTier === tier.key;
                return (
                  <button
                    key={tier.key}
                    type="button"
                    onClick={() => setSelectedTier(tier.key)}
                    className={`py-1 px-1 text-[10px] font-mono font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border-[#0F291E] dark:border-[#C59B38]'
                        : 'bg-white dark:bg-[#131B17] text-[#4D5550] dark:text-[#C7D2CC] border-[#DDD5C4] dark:border-[#24342C]'
                    }`}
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-auto pt-2 flex items-baseline justify-between gap-2 border-t border-[#F0ECE2] dark:border-[#1E2A24]">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-mono text-base sm:text-[17px] font-extrabold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
              {formatPriceOrCall(displayUnitEtb, currency, rates, language)}
            </span>
            {product.old_price_etb && product.old_price_etb > displayUnitEtb && (
              <span className="font-mono text-xs text-[#7E8680] line-through tabular-nums">
                {formatMoney(product.old_price_etb, currency, rates)}
              </span>
            )}
          </div>
          {usdEquivalent && (
            <span className="text-[11px] font-mono text-[#4D5550] dark:text-[#A9B4AD] tabular-nums shrink-0">
              {currency === 'ETB'
                ? `≈ $${usdEquivalent} USD`
                : `${Math.round(displayUnitEtb).toLocaleString('en-US')} ETB`}
            </span>
          )}
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="grid grid-cols-2 gap-2">
            {Number(product.price_etb) <= 0 ? (
              <button
                type="button"
                onClick={onSelect}
                className="px-3 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] transition-colors whitespace-nowrap"
              >
                Inquire / Call
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAddToCart(activeTierObj.qty)}
                disabled={!product.is_digital && product.stock <= 0}
                className="px-3 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                {!product.is_digital && product.stock <= 0
                  ? 'Out of Stock'
                  : activeTierObj.qty > 1
                    ? `Add ${activeTierObj.qty} to Cart`
                    : COPY[language].addToCart}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onInstantRfq(
                  Math.max(product.moq || 12, activeTierObj.qty),
                  displayUnitEtb > 0 ? Math.round(displayUnitEtb) : 5000
                )
              }
              className="px-3 py-2 text-xs font-semibold bg-[#FAF8F3] dark:bg-[#19231E] text-[#0F291E] dark:text-[#E2BC5B] border border-[#C59B38]/60 rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] transition-colors whitespace-nowrap"
            >
              {isAm ? 'ፈጣን RFQ' : 'Instant RFQ'}
            </button>
          </div>

          {onSmartBargain && (
            <button
              type="button"
              onClick={onSmartBargain}
              className="w-full py-2 px-3 text-xs font-bold rounded-xl bg-gradient-to-r from-[#0F291E] via-[#1A3828] to-[#0F291E] dark:from-[#11241A] dark:to-[#0F291E] text-[#00F0A8] border border-[#00F0A8]/45 hover:brightness-110 shadow-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C59B38]" />
              <span>{isAm ? 'ስማርት ድርድር (Smart Bargain)' : 'Smart Bargain / ድርድር'}</span>
            </button>
          )}

          <ListingContactActions
            phone={product.seller_phone}
            telegramHandle={product.attributes?.telegram_handle}
            listingTitle={product.title}
            priceLabel={formatPriceOrCall(product.price_etb, currency, rates, language)}
            language={language}
            compact
            stopPropagation
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <FairDealPriceRadar product={product} allProducts={allProducts} language={language} />
            <LiveProofOfLifeBadge stampedAt={product.attributes?.live_proof_stamped_at} />
          </div>
          <button
            type="button"
            onClick={() =>
              exportMeta.isLuxuryExport
                ? onInspectPassport(exportMeta.passportLotId)
                : onSelect()
            }
            className="w-full py-1.5 px-2 text-[11px] font-medium bg-[#FAF8F3] dark:bg-[#19231E] text-[#4D5550] dark:text-[#C7D2CC] border border-[#E3DDD0] dark:border-[#24342C] rounded-lg hover:text-[#0F291E] dark:hover:text-[#E2BC5B] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
          >
            <FileText className="w-3 h-3 shrink-0" />
            <span>{isAm ? 'ዝርዝር ይመልከቱ' : 'View Full Details'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function DiscoverEthiopiaCard({
  product,
  currency,
  rates,
  language,
  onSelect,
  onAddToCart,
}: {
  product: Product;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onSelect: () => void;
  onAddToCart: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedPrimary = resolveProductFallbackImage(product);
  const resolvedBackup = resolveProductFallbackImage({
    title: product.title,
    category_slug: product.category_slug,
    subcategory: product.subcategory,
  });
  const displayImg = imgFailed ? resolvedBackup : resolvedPrimary;

  return (
    <article className="group bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/50 dark:hover:border-[#C59B38]/60 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div
        onClick={onSelect}
        className="relative aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1E2B24] overflow-hidden cursor-pointer"
      >
        <img
          src={displayImg}
          alt={product.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (!imgFailed) setImgFailed(true);
          }}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD] truncate">
          <span className="truncate">{product.category_name || product.category_slug}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.city}</span>
        </div>

        <h3
          onClick={onSelect}
          className="font-display text-sm font-semibold text-[#161A18] dark:text-[#FAF8F3] leading-snug line-clamp-2 cursor-pointer hover:underline underline-offset-2"
        >
          {language === 'am' && product.title_am ? product.title_am : product.title}
        </h3>

        <div className="mt-auto pt-2 flex items-baseline gap-2 border-t border-[#E9E3D7] dark:border-[#24342C]">
          <span className="font-mono text-[15px] font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
            {formatPriceOrCall(product.price_etb, currency, rates, language)}
          </span>
          {product.old_price_etb && product.old_price_etb > product.price_etb && (
            <span className="font-mono text-[11px] text-[#7E8680] line-through tabular-nums">
              {formatMoney(product.old_price_etb, currency, rates)}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#5A635D] dark:text-[#A9B4AD] truncate">
            {product.seller_name || 'Verified Seller'}
          </span>
          <VerifiedSellerBadge verified={Boolean(product.seller_verified)} language={language} compact />
        </div>

        <ListingContactActions
          phone={product.seller_phone}
          telegramHandle={product.attributes?.telegram_handle}
          listingTitle={product.title}
          priceLabel={formatPriceOrCall(product.price_etb, currency, rates, language)}
          language={language}
          compact
          stopPropagation
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          {Number(product.price_etb) <= 0 ? (
            <button
              type="button"
              onClick={onSelect}
              className="px-3 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] transition-colors whitespace-nowrap"
            >
              Inquire / Call
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddToCart}
              disabled={!product.is_digital && product.stock <= 0}
              className="px-3 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              {!product.is_digital && product.stock <= 0 ? 'Out of Stock' : COPY[language].addToCart}
            </button>
          )}
          <button
            type="button"
            onClick={onSelect}
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] transition-colors whitespace-nowrap"
          >
            {COPY[language].viewDetails}
          </button>
        </div>
      </div>
    </article>
  );
}

export function CategoriesDirectoryView({
  categories,
  language,
  onSelectCategory,
  onOpenMotorcyclesSupermarket,
  onOpenInventoryManager,
  onOpenMotorExchange,
  onOpenPartsUniverse,
  onOpenJijiScout,
  onOpenArbaMinchParts,
  onOpenMoneyEngine,
  onOpenPaidTasks,
}: {
  categories: Category[];
  language: LanguageCode;
  onSelectCategory: (slug: string) => void;
  onOpenMotorcyclesSupermarket?: () => void;
  onOpenInventoryManager?: () => void;
  onOpenMotorExchange?: () => void;
  onOpenPartsUniverse?: () => void;
  onOpenJijiScout?: () => void;
  onOpenArbaMinchParts?: (initialTab?: 'catalog' | 'compatibility' | 'delivery' | 'wholesale' | 'admin') => void;
  onOpenMoneyEngine?: (initialTab?: 'mission' | 'revenue') => void;
  onOpenPaidTasks?: (initialTab?: 'platforms' | 'tasks' | 'upload' | 'admin') => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const c of categories) {
      const list = map.get(c.group_name) || [];
      list.push(c);
      map.set(c.group_name, list);
    }
    return Array.from(map.entries());
  }, [categories]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="border-b border-[#E3DDD0] dark:border-[#24342C] pb-5">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
          {COPY[language].exploreCategories}
        </h1>
        <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD] mt-1">
          Select any category to inspect verified retail, local Ethiopian craft, vehicles, real estate, services, and B2B wholesale inventory.
        </p>
      </div>

      {onOpenMotorcyclesSupermarket && onOpenInventoryManager && onOpenMotorExchange && (
        <MotorcyclesHomepagePromoCard
          language={language}
          onOpenSupermarket={onOpenMotorcyclesSupermarket}
          onOpenInventoryManager={onOpenInventoryManager}
          onOpenMotorExchange={onOpenMotorExchange}
          onOpenPartsUniverse={onOpenPartsUniverse}
          onOpenJijiScout={onOpenJijiScout}
        />
      )}

      {onOpenArbaMinchParts && (
        <ArbaMinchPartsPromoCard
          language={language}
          onOpenPortal={onOpenArbaMinchParts}
        />
      )}

      {onOpenMoneyEngine && (
        <MoneyEngine2070PromoCard
          language={language}
          onOpenPortal={onOpenMoneyEngine}
        />
      )}

      {onOpenPaidTasks && (
        <PaidTasksPromoCard
          compact
          onOpenHub={() => onOpenPaidTasks('platforms')}
          onOpenUpload={() => onOpenPaidTasks('upload')}
        />
      )}

      <div className="space-y-8">
        {groups.map(([groupName, cats]) => (
          <div key={groupName} className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
              {groupName}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {cats.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => onSelectCategory(cat.slug)}
                  className="text-left bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 hover:border-[#0F291E] dark:hover:border-[#C59B38] transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[#161A18] dark:text-[#FAF8F3]">
                      {language === 'am' ? cat.name_am : cat.name_en}
                    </h3>
                    <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#4D5550] dark:text-[#C7D2CC] pt-2 border-t border-[#F0ECE2] dark:border-[#24342C] tabular-nums">
                    <span>{cat.product_count ?? 0} listings</span>
                    <span>{Math.round(cat.commission_rate * 100)}% fee</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
