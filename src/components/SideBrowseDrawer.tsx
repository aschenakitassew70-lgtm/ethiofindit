import {
  Bike,
  BookOpen,
  Bot,
  Building,
  Building2,
  Car,
  Laptop,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GitFork,
  Globe,
  Heart,
  Home,
  Languages,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Motorbike,
  Network,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  Upload,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { CURATED_BEST_SELLERS } from '../data/curatedBestSellers';
import {
  FINDIT_DEPARTMENTS,
  resolveDepartmentFromCategorySlug,
  type LiveCatalogCounts,
} from '../lib/catalogSchema';
import { SUPPORT_PHONE } from '../lib/i18n';
import { getMarketplaceDict } from '../lib/marketplaceI18n';
import { safeFetchJson } from '../lib/safeFetch';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchSupabaseCatalogCounts, fetchSupabaseListings } from '../services/supabaseMarketplace';
import type { GlobalDivisionConfig } from '../types/globalPlatform';
import type { Category, CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import type { PolicyTab } from './PolicyModal';
import type { ActiveTab } from './TopBar';
import { EarnWalletIcon } from './EarnWithFinditPortal';
import { GoldWalletRadarSvg } from './MoneyRadarIcon';
import { MoneyBridge2070Orb } from './MoneyBridge2070Icon';
import { ChatGptInventoryAgentIcon, MotorcyclesPartsGlowingIcon } from './MotorcyclesSupermarketIcons';
import { ArbaMinchPartsIcon } from './ArbaMinchPartsIcons';
import { MoneyEngine2070Icon } from './MoneyEngine2070Icons';
import { PaidTasksIcon } from './PaidTasksIcons';
import { VentureFoundryIcon } from './VentureFoundryIcon';
import { PropertyGuardianIcon } from './PropertyGuardianIcon';

interface SideBrowseDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  divisions?: GlobalDivisionConfig[];
  categories: Category[];
  language: LanguageCode;
  onToggleLanguage: () => void;
  currency: CurrencyCode;
  onChangeCurrency: (c: CurrencyCode) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: MarketplaceUser | null;
  cartCount: number;
  wishlistCount: number;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onOpenChat: () => void;
  onOpenPostListing: () => void;
  onOpenAiAssistant: () => void;
  onOpenPolicy: (tab: PolicyTab) => void;
  onSelectDepartment: (categorySlug: string) => void;
  onSelectOrigin: (origin: 'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved') => void;
  onSelectCity: (city: string) => void;
  countryFilter?: string;
  onSelectCountry?: (country: string) => void;
  onSelectMarketItems?: () => void;
  onOpenClientOutreach?: () => void;
  onOpenSmartBargain?: () => void;
  onOpenSponsor?: () => void;
  onOpenFindit2070?: () => void;
  onOpenOpportunityFoundry?: () => void;
  onOpenGlobalIntelligence?: () => void;
  onOpenLiveEarning?: () => void;
  onOpenCustomize?: () => void;
  onOpenSubmitImport?: (initialTab?: 'manual' | 'batch' | 'jiji' | 'health') => void;
  catalogVersion?: number;
  onResetHome: () => void;
}

type DrawerView = 'main' | 'departments' | 'cities';

const TOP_DEPARTMENTS: Array<{ label: string; labelAm: string; slug: string }> = FINDIT_DEPARTMENTS.map((d) => ({
  label: d.label,
  labelAm: d.labelAm,
  slug: d.categorySlugsCsv,
}));

const ETHIOPIAN_CITIES = [
  'All',
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
  'Gondar',
];

export function SideBrowseDrawer({
  open,
  onClose,
  activeTab,
  onTabChange,
  divisions = [],
  categories,
  language,
  onToggleLanguage,
  currency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  user,
  cartCount,
  wishlistCount,
  onOpenAuth,
  onOpenCart,
  onOpenChat,
  onOpenPostListing,
  onOpenAiAssistant,
  onOpenPolicy,
  onSelectDepartment,
  onSelectOrigin,
  onSelectCity,
  countryFilter = 'All',
  onSelectCountry,
  onSelectMarketItems,
  onOpenClientOutreach,
  onOpenSmartBargain,
  onOpenSponsor,
  onOpenFindit2070,
  onOpenOpportunityFoundry,
  onOpenGlobalIntelligence,
  onOpenLiveEarning,
  onOpenCustomize,
  onOpenSubmitImport,
  catalogVersion = 0,
  onResetHome,
}: SideBrowseDrawerProps) {
  const [subView, setSubView] = useState<DrawerView>('main');
  const [liveCounts, setLiveCounts] = useState<LiveCatalogCounts | null>(null);
  const [countsLoading, setCountsLoading] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<'hubs' | 'departments' | 'cities' | 'labs' | 'settings', boolean>>({
    hubs: false,
    departments: true,
    cities: false,
    labs: false,
    settings: false,
  });
  const toggleGroup = (key: keyof typeof openGroups) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  const isAm = language === 'am';
  const dict = getMarketplaceDict(language);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCountsLoading(true);

    const loadCounts = async () => {
      try {
        const res = await safeFetchJson<LiveCatalogCounts>('/api/catalog/live-counts', {
          cache: 'no-store',
        });
        if (!cancelled && res.ok && res.data && typeof res.data.totalApproved === 'number') {
          setLiveCounts(res.data);
          return;
        }

        // Compute dynamic live counts from Supabase (or curated baseline when unconfigured)
        const [sbCounts, sbListings] = isSupabaseConfigured
          ? await Promise.all([
              fetchSupabaseCatalogCounts(),
              fetchSupabaseListings({ limit: 500 }),
            ])
          : [null, []];

        const sourceRows = sbListings.length > 0 ? sbListings : CURATED_BEST_SELLERS;
        const totalApproved = sbCounts?.totalActiveListings ?? sourceRows.length;
        const byDepartment: Record<string, number> = {};
        const byCity: Record<string, number> = {};
        const departmentBreakdowns: LiveCatalogCounts['departmentBreakdowns'] = {};

        for (const item of sourceRows) {
          const deptLabel = item.department || resolveDepartmentFromCategorySlug(item.category_slug);
          byDepartment[deptLabel] = (byDepartment[deptLabel] || 0) + 1;
          const cityName = item.city_origin || item.city || 'Addis Ababa';
          byCity[cityName] = (byCity[cityName] || 0) + 1;

          if (!departmentBreakdowns[deptLabel]) {
            departmentBreakdowns[deptLabel] = {
              total: 0,
              available: 0,
              newlyAdded7d: 0,
              byCity: {},
              byCondition: {},
            };
          }
          const bd = departmentBreakdowns[deptLabel]!;
          bd.total += 1;
          if ((item.stock ?? 1) > 0) bd.available += 1;
          bd.byCity[cityName] = (bd.byCity[cityName] || 0) + 1;
          const cond = item.condition || 'Brand New';
          bd.byCondition[cond] = (bd.byCondition[cond] || 0) + 1;
        }

        if (!cancelled) {
          setLiveCounts({
            totalApproved,
            totalDiscoveryApproved: 0,
            byDepartment,
            byDepartmentSlug: sbCounts?.categoryCounts || {},
            byDepartmentCsv: {},
            departmentBreakdowns,
            byCity,
            bySourceType: {},
            byCondition: {},
            bySubdepartment: {},
            byCurrency: { ETB: totalApproved },
            updatedAt: new Date().toISOString(),
          });
        }
      } finally {
        if (!cancelled) setCountsLoading(false);
      }
    };

    void loadCounts();
    return () => {
      cancelled = true;
    };
  }, [open, catalogVersion]);

  const getCityLiveCount = (cityName: string): number | null => {
    if (!liveCounts) return null;
    if (cityName === 'All') return liveCounts.totalApproved;
    const direct = liveCounts.byCity?.[cityName];
    if (typeof direct === 'number') return direct;
    const lower = cityName.toLowerCase();
    for (const [k, v] of Object.entries(liveCounts.byCity || {})) {
      if (k.toLowerCase() === lower) return v;
    }
    return 0;
  };

  const getDeptBreakdown = (deptName: string) => {
    if (!liveCounts) return null;
    return liveCounts.departmentBreakdowns?.[deptName] ?? {
      total: liveCounts.byDepartment?.[deptName] ?? 0,
      available: 0,
      newlyAdded7d: 0,
      byCity: {},
      byCondition: {},
    };
  };

  const renderCountPill = (count: number | null) => {
    if (countsLoading && count === null) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#78827C] shrink-0">
          <RefreshCw className="w-3 h-3 animate-spin" />
        </span>
      );
    }
    const safeVal = count ?? 0;
    return (
      <span
        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
          safeVal > 0
            ? 'bg-[#C59B38]/15 text-[#8B6816] dark:text-[#E2BC5B]'
            : 'bg-[#EFEAE0] dark:bg-[#1E2A24] text-[#6B736E] dark:text-[#98A69D]'
        }`}
      >
        {safeVal}
      </span>
    );
  };

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => setSubView('main'), 220);
      return () => clearTimeout(timer);
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const act = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Browse FINDIT ETHIO">
          {/* Dark Scrim Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
          />

          {/* Left Slide-Out Drawer (Amazon Browse Pattern) */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-[84vw] max-w-[360px] h-full bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#F4EFE6] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Top Dark Header Band matching Amazon Browse Header */}
            <div className="bg-[#0F291E] dark:bg-[#08120D] text-[#FAF8F3] px-5 pt-4 pb-5 shrink-0 border-b border-[#C59B38]/25">
              <div className="flex items-center justify-end mb-2">
                <button
                  type="button"
                  onClick={() => act(onOpenAuth)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-2 -mr-2 text-sm font-medium text-[#FAF8F3] hover:text-[#E2BC5B] transition-colors"
                >
                  <span className="truncate max-w-[180px]">
                    {user ? `${isAm ? 'ሰላም' : 'Hello'}, ${user.name.split(' ')[0]}` : isAm ? 'ይግቡ' : 'Sign in'}
                  </span>
                  <UserIcon className="w-5 h-5 shrink-0" />
                </button>
              </div>
              <div>
                <p className="text-xs font-medium tracking-wide text-[#D6AE4B]">
                  {isAm ? 'ያስሱ' : 'Browse'}
                </p>
                <p className="font-display text-2xl font-bold tracking-tight text-[#FAF8F3] leading-tight">
                  FINDIT ETHIO
                </p>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#E6E1D6] dark:divide-[#223028]">
              {subView !== 'main' ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setSubView('main')}
                    className="w-full px-5 min-h-[48px] flex items-center gap-2.5 text-sm font-bold bg-[#F3EFE6] dark:bg-[#19241E] text-[#0F291E] dark:text-[#E2BC5B] border-b border-[#E3DDD0] dark:border-[#24342C]"
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" />
                    <span>{isAm ? 'ዋና ማውጫ' : 'Main Menu'}</span>
                  </button>

                  {subView === 'departments' && (
                    <div className="py-2">
                      <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">
                        {isAm ? 'ሁሉም የንግድ ምድቦች' : `All Departments (${categories.length})`}
                      </div>
                      <button
                        type="button"
                        onClick={() => act(() => onSelectDepartment('All'))}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm font-semibold hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span>{isAm ? 'ሁሉም ምድቦች' : 'All Listings'}</span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                      {categories.map((cat) => (
                        <button
                          key={cat.slug}
                          type="button"
                          onClick={() => act(() => onSelectDepartment(cat.slug))}
                          className="w-full px-5 min-h-[44px] py-2 flex items-center justify-between gap-3 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="truncate">
                            {isAm && cat.name_am ? cat.name_am : cat.name_en}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-[#6B736E] dark:text-[#98A69D] shrink-0">
                            {cat.product_count ?? ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {subView === 'cities' && (
                    <div className="py-2">
                      <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">
                        {isAm ? 'የኢትዮጵያ ከተሞች እና ዓለም አቀፍ' : 'Ethiopian Cities & Trade Hubs'}
                      </div>
                      {ETHIOPIAN_CITIES.map((city) => {
                        const cCount = getCityLiveCount(city);
                        return (
                          <button
                            key={city}
                            type="button"
                            onClick={() => act(() => onSelectCity(city))}
                            className="w-full px-5 min-h-[46px] flex items-center justify-between gap-2 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <MapPin className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0" />
                              <span className="truncate">{city === 'All' ? (isAm ? 'ሁሉም ከተሞች' : 'All Cities & Global') : city}</span>
                            </span>
                            <span className="flex items-center gap-2 shrink-0">
                              {renderCountPill(cCount)}
                              <ChevronRight className="w-4 h-4 text-[#78827C]" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* 1. CORE MARKETPLACE NAVIGATION */}
                  <div className="py-1.5">
                    <div className="px-5 py-2 text-[10px] font-mono font-bold uppercase tracking-[0.15em] text-[#8A6D2D] dark:text-[#DFC48C]">
                      {isAm ? 'ዋና ገበያ' : 'Core Marketplace'}
                    </div>
                    <button
                      type="button"
                      onClick={() => act(onResetHome)}
                      className={`w-full px-5 min-h-[46px] flex items-center justify-between text-[15px] font-bold hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'marketplace' ? 'text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Home className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0" />
                        <span>{dict.drawerHomeMatcher}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C] shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('motor-exchange'))}
                      className={`w-full px-5 min-h-[46px] flex items-center justify-between text-sm bg-[#0F291E] hover:bg-[#173D2D] text-[#FAF8F3] transition-colors text-left border-y border-[#C5A059]/30 ${
                        activeTab === 'motor-exchange' ? 'ring-1 ring-[#DFC48C] font-bold' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 font-bold">
                        <Motorbike className="w-4 h-4 text-[#DFC48C]" />
                        <span>{dict.drawerMotorExchange}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A059] text-[#0B100D] font-bold">
                        EMERALD
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('electronics'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'electronics' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Laptop className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{dict.drawerElectronics}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectDepartment('home-appliances,furniture-interior,kitchen-household'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Store className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{dict.drawerHomeLiving}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectDepartment('coffee-spices,agriculture-farming'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{dict.drawerCoffeeGoods}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(onOpenPostListing)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Plus className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                        <span className="font-semibold">{dict.drawerPostAd}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectOrigin('saved'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Heart className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{dict.drawerSaved}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#6B736E] dark:text-[#98A69D]">
                        {wishlistCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => (user ? onTabChange('account') : onOpenAuth()))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'account' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <UserIcon className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{dict.navAccount}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(onOpenCart)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShoppingBag className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'የግዢ ቅርጫት' : 'Shopping Cart'}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                        {cartCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('sell'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'sell' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Store className="w-4 h-4 text-[#78827C]" />
                        <span>{isAm ? 'የሻጭ መደብር' : 'Seller Storefront'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(onOpenAiAssistant)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'ሰላም AI የንግድ አማካሪ' : 'Selam AI Concierge'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    {onSelectCountry && (
                      <div className="px-5 py-2 flex items-center justify-between gap-2 bg-[#F8F5EE] dark:bg-[#17211C] border-t border-[#E6E1D6] dark:border-[#223028]">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                          <Globe className="w-3.5 h-3.5" />
                          <span>{isAm ? 'ገበያ / ሀገር' : 'Market'}</span>
                        </span>
                        <select
                          value={countryFilter || 'All'}
                          onChange={(e) => {
                            onSelectCountry(e.target.value);
                            onClose();
                          }}
                          aria-label="Filter marketplace by country"
                          className="text-xs font-medium bg-white dark:bg-[#0D1410] border border-[#DDD4C4] dark:border-[#2B3D33] rounded-lg px-2 py-1.5 outline-none"
                        >
                          {['All', 'Ethiopia', 'Kenya', 'UAE', 'China', 'Germany', 'United Kingdom', 'United States'].map((c) => (
                            <option key={c} value={c}>
                              {c === 'All' ? (isAm ? 'ሁሉም ገበያዎች' : 'All Markets') : c}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* 2. CATEGORY HUBS & VERTICALS */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleGroup('hubs')}
                      aria-expanded={openGroups.hubs}
                      className="w-full px-5 min-h-[46px] flex items-center justify-between text-[14px] font-bold text-[#121A15] dark:text-[#FAF8F3] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'የገበያ ማዕከሎች' : 'Specialty Hubs & Verticals'}</span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-[#78827C] transition-transform ${openGroups.hubs ? 'rotate-180' : ''}`} />
                    </button>
                    {openGroups.hubs && (
                      <div className="pb-2">
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('arba-minch-parts'))}
                          className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#0F291E] hover:bg-[#173D2D] text-[#FAF8F3] transition-colors text-left border-b border-[#C59B38]/30 ${
                            activeTab === 'arba-minch-parts' ? 'ring-1 ring-[#C59B38] font-bold' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <ArbaMinchPartsIcon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-extrabold text-white">MOTOR PARTS &amp; ACCESSORIES</span>
                              <span className="block text-[10px] text-[#E2BC5B] truncate">
                                {isAm ? 'አርባ ምንጭ · 50 ምድቦች · ጅምላና ችርቻሮ' : 'Arba Minch Hub · 50 Categories · Wholesale & Retail'}
                              </span>
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('motors'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'motors' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Bike className="w-4 h-4 text-[#C59B38]" />
                            <span>{isAm ? 'ሞተሮች እና ፕልሳር' : 'Motors & Pulsar Hub'}</span>
                          </span>
                          {renderCountPill(getDeptBreakdown('Vehicles & Mobility')?.total ?? null)}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('cars'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'cars' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Car className="w-4 h-4 text-[#C59B38]" />
                            <span>{isAm ? 'መኪኖች እና መለዋወጫ' : 'Cars & Spares Hub'}</span>
                          </span>
                          {renderCountPill(getDeptBreakdown('Vehicles & Mobility')?.total ?? null)}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('real-estate'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'real-estate' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Building className="w-4 h-4 text-[#C59B38]" />
                            <span>{isAm ? 'ሪል እስቴት' : 'Real Estate Hub'}</span>
                          </span>
                          {renderCountPill(getDeptBreakdown('Real Estate')?.total ?? null)}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('electronics'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'electronics' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Laptop className="w-4 h-4 text-[#C59B38]" />
                            <span>{isAm ? 'ኤሌክትሮኒክስ እና ኮምፒውተር' : 'Electronics & PC'}</span>
                          </span>
                          {renderCountPill(getDeptBreakdown('Electronics & PC')?.total ?? null)}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('solar'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'solar' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <Zap className="w-4 h-4 text-[#C59B38]" />
                            <span>{isAm ? 'ሶላር እና ፓወር' : 'Solar & Power Hub'}</span>
                          </span>
                          {renderCountPill(getDeptBreakdown('Industrial & Solar')?.total ?? null)}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('wholesale'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'wholesale' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span>{isAm ? 'የጅምላ እና B2B ንግድ' : 'Wholesale & Bulk B2B'}</span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        {onSelectMarketItems && (
                          <button
                            type="button"
                            onClick={() => act(onSelectMarketItems)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span>{isAm ? 'በገበያ የሚገኙ ምርቶች' : 'Market Available Items'}</span>
                            <span className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">Featured</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 3. TOP DEPARTMENTS */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleGroup('departments')}
                      aria-expanded={openGroups.departments}
                      className="w-full px-5 min-h-[46px] flex items-center justify-between text-[14px] font-bold text-[#121A15] dark:text-[#FAF8F3] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ዋና የንግድ ክፍሎች' : 'Departments'}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-semibold text-[#9E7823] dark:text-[#E2BC5B] tabular-nums">
                          {countsLoading && !liveCounts ? 'Syncing...' : `${liveCounts?.totalApproved ?? 0} Live`}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-[#78827C] transition-transform ${openGroups.departments ? 'rotate-180' : ''}`} />
                      </span>
                    </button>
                    {openGroups.departments && (
                      <div className="pb-2">
                        {TOP_DEPARTMENTS.map((dept) => {
                          const bd = getDeptBreakdown(dept.label);
                          const topCond = bd
                            ? Object.entries(bd.byCondition || {}).sort((a, b) => b[1] - a[1])[0]
                            : undefined;
                          const amCount = bd?.byCity?.['Arba Minch'] ?? 0;
                          const aaCount = bd?.byCity?.['Addis Ababa'] ?? 0;
                          return (
                            <button
                              key={dept.slug}
                              type="button"
                              onClick={() => act(() => onSelectDepartment(dept.slug))}
                              className="w-full px-5 py-2 min-h-[46px] flex items-center justify-between gap-2 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">{isAm ? dept.labelAm : dept.label}</span>
                                {bd && (
                                  <span className="block text-[10px] font-mono text-[#6B736E] dark:text-[#98A69D] truncate">
                                    Avail {bd.available} · New 7d {bd.newlyAdded7d} · AM {amCount} · AA {aaCount}
                                    {topCond ? ` · ${topCond[0]} ${topCond[1]}` : ''}
                                  </span>
                                )}
                              </span>
                              {renderCountPill(bd ? bd.total : null)}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setSubView('departments')}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'ሁሉንም ምድቦች ይመልከቱ' : `See All Departments (${categories.length || 20})`}</span>
                          <ChevronRight className="w-4 h-4 shrink-0" />
                        </button>
                        {divisions.filter((d) => d.enabled && d.slug !== 'market').length > 0 && (
                          <div className="pt-1 border-t border-[#E6E1D6] dark:border-[#223028]">
                            <div className="px-5 py-1.5 text-[11px] font-mono uppercase tracking-wider text-[#8A6D2D] dark:text-[#E2BC5B] flex items-center justify-between">
                              <span>{isAm ? 'FINDIT GLOBAL ክፍሎች' : 'FINDIT GLOBAL Divisions'}</span>
                              <span>{divisions.filter((d) => d.enabled).length} Active</span>
                            </div>
                            {divisions
                              .filter((d) => d.enabled && d.slug !== 'market')
                              .map((d) => (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => act(() => onTabChange(d.slug as ActiveTab))}
                                  className={`w-full px-5 min-h-[40px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                                    activeTab === d.slug ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                                  }`}
                                >
                                  <span>{isAm ? d.nameAm : d.name}</span>
                                  <span className="text-[10px] font-mono text-[#78827C]">{d.id}</span>
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 4. CITIES & ORIGIN FILTERS */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleGroup('cities')}
                      aria-expanded={openGroups.cities}
                      className="w-full px-5 min-h-[46px] flex items-center justify-between text-[14px] font-bold text-[#121A15] dark:text-[#FAF8F3] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'ከተሞች እና የምርት መነሻ' : 'Cities & Product Origin'}</span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-[#78827C] transition-transform ${openGroups.cities ? 'rotate-180' : ''}`} />
                    </button>
                    {openGroups.cities && (
                      <div className="pb-2">
                        <button
                          type="button"
                          onClick={() => act(() => onSelectCity('Arba Minch'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between gap-2 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#78827C]" />
                            <span>{isAm ? 'አርባምንጭ' : 'Arba Minch'}</span>
                          </span>
                          {renderCountPill(getCityLiveCount('Arba Minch'))}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onSelectCity('Addis Ababa'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between gap-2 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#78827C]" />
                            <span>{isAm ? 'አዲስ አበባ' : 'Addis Ababa'}</span>
                          </span>
                          {renderCountPill(getCityLiveCount('Addis Ababa'))}
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('arbaminch-addis'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'arbaminch-addis' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span>{isAm ? 'አርባምንጭ እና አዲስ አበባ' : 'Arba Minch & Addis Corridor'}</span>
                          <span className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">Selam AI</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onSelectOrigin('local'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'የኢትዮጵያ ምርቶች' : 'Ethiopian Made'}</span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onSelectOrigin('global'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'ዓለም አቀፍ ምርቶች' : 'Global Imports'}</span>
                          <Globe className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onSelectOrigin('digital'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'ዲጂታል ምርቶች' : 'Digital Downloads'}</span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubView('cities')}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'ሁሉም ከተሞች' : 'All Cities & Regional Hubs'}</span>
                          <ChevronRight className="w-4 h-4 shrink-0" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 5. LABS / BETA — EXPERIMENTAL AI CHILDREN & VENTURE ENGINES (COLLAPSED BY DEFAULT) */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleGroup('labs')}
                      aria-expanded={openGroups.labs}
                      className="w-full px-5 min-h-[50px] flex items-center justify-between text-[14px] font-bold text-[#121A15] dark:text-[#FAF8F3] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Network className="w-4 h-4 text-[#9E7823] dark:text-[#DFC48C] shrink-0" />
                        <span className="truncate">
                          <span className="block leading-tight">{dict.drawerLabsBeta}</span>
                          <span className="block text-[10px] font-normal text-[#6B736E] dark:text-[#98A69D] truncate">
                            {dict.labsBetaSubtitle}
                          </span>
                        </span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-[#78827C] shrink-0 transition-transform ${openGroups.labs ? 'rotate-180' : ''}`} />
                    </button>
                    {openGroups.labs && (
                      <div>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('motorcycles-spare-parts'))}
                          className={`w-full px-5 min-h-[48px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left border-b border-[#E6E1D6] dark:border-[#223028] ${
                            activeTab === 'motorcycles-spare-parts' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <MotorcyclesPartsGlowingIcon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold">Motorcycles &amp; Spare Parts</span>
                              <span className="block text-[10px] text-[#5A635D] dark:text-[#98A69D] truncate">
                                {isAm ? '30 ምድቦች · 19 አምራቾች' : '30 Categories · 19 Brands · Supermarket'}
                              </span>
                            </span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C] shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('request-anything'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left border-b border-[#E6E1D6] dark:border-[#223028] ${
                            activeTab === 'request-anything' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Sparkles className="w-4 h-4 text-[#C59B38]" />
                            <span className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                              {isAm ? 'ማንኛውንም ይጠይቁ (AI ፈላጊ)' : 'Request Anything (AI Finder)'}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                            Beta
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-2070-engine'))}
                          className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#0E1813] hover:bg-[#15261E] text-[#FAF8F3] transition-colors text-left border-b border-white/10 ${
                            activeTab === 'findit-2070-engine' ? 'font-bold ring-1 ring-[#DFC48C]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <TrendingUp className="w-5 h-5 text-[#DFC48C] shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#DFC48C]">FINDIT 2070 (CHILD #1)</span>
                              <span className="block text-[10px] text-[#B8CEC2] truncate">
                                Autonomous Global Opportunity &amp; Revenue Engine
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A059] text-[#0B100D] font-bold shrink-0">
                            2070
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-empire'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#090B12] hover:bg-[#131724] text-[#FAF8F3] transition-colors text-left border-b border-[#F5B942]/25 ${
                            activeTab === 'findit-empire' ? 'font-bold ring-1 ring-[#F5B942]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Building className="w-5 h-5 text-[#F5B942] shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#F5B942]">FINDIT EMPIRE (CHILD #2)</span>
                              <span className="block text-[10px] text-[#A2AFC2] truncate">
                                {isAm ? '12 ክፍሎች · የቢዝነስ መፍጠሪያ እና አስተዳደር መረብ' : 'Venture Studio · 12 Depts · Business Ownership'}
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F5B942] text-[#090B12] font-bold shrink-0">
                            EMPIRE
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-civilization'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#081214] hover:bg-[#0D1B1E] text-[#FAF8F3] transition-colors text-left border-b border-teal-400/25 ${
                            activeTab === 'findit-civilization' ? 'font-bold ring-1 ring-teal-400' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <BookOpen className="w-5 h-5 text-teal-400 shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-teal-300">FINDIT CIVILIZATION</span>
                              <span className="block text-[10px] text-[#98B4B8] truncate">
                                Global Knowledge · 12 Depts · Research &amp; Invention
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-teal-400 text-[#081214] font-bold shrink-0">
                            CIV
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-infinity'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#060A10] hover:bg-[#0D131D] text-[#FAF8F3] transition-colors text-left border-b border-sky-400/25 ${
                            activeTab === 'findit-infinity' ? 'font-bold ring-1 ring-sky-400' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Network className="w-5 h-5 text-sky-400 shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-sky-300">FINDIT ∞ (CHILD #3)</span>
                              <span className="block text-[10px] text-[#9CB0C9] truncate">
                                The World Engine · Economic Map &amp; System Factory
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-400 text-[#060A10] font-bold shrink-0">
                            ∞
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-ai-world'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#0C2119] hover:bg-[#133226] text-[#FAF8F3] transition-colors text-left border-b border-[#C5A059]/30 ${
                            activeTab === 'findit-ai-world' ? 'font-bold ring-1 ring-[#C5A059]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <GitFork className="w-5 h-5 text-[#DFC48C] shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#DFC48C]">FINDIT AI WORLD (CHILD #4)</span>
                              <span className="block text-[10px] text-[#B8CEC2] truncate">
                                Wealth Creation · Children A–J · Parenthood
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#174E3F] text-white border border-[#286B54] font-bold shrink-0">
                            AIW
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-venture-foundry'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#10261D] hover:bg-[#17362A] text-[#FAF8F3] transition-colors text-left border-b border-[#C5A059]/30 ${
                            activeTab === 'findit-venture-foundry' ? 'font-bold ring-1 ring-[#C5A059]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <VentureFoundryIcon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#DFC48C]">VENTURE FOUNDRY (CHILD #5)</span>
                              <span className="block text-[10px] text-[#B8CEC2] truncate">
                                Operational Ventures · Motor Sourcing · Profit
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A059] text-[#0B100D] font-bold shrink-0">
                            VF
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('property'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#091A13] hover:bg-[#102B20] text-[#FAF8F3] transition-colors text-left border-b border-[#6FB5AC]/30 ${
                            activeTab === 'property' ? 'font-bold ring-1 ring-[#DFC48C]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <PropertyGuardianIcon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#FAF8F3]">PROPERTY &amp; ASSETS (CHILD #6)</span>
                              <span className="block text-[10px] text-[#DFC48C] truncate">
                                Personal Wealth &amp; Asset Empire · 19 Sections
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#174E3F] text-white border border-[#286B54] font-bold shrink-0">
                            06
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('wealth-ecosystem'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#0B1F17] hover:bg-[#133326] text-[#FAF8F3] transition-colors text-left border-b border-[#C5A059]/30 ${
                            activeTab === 'wealth-ecosystem' ? 'font-bold ring-1 ring-[#C5A059]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <PropertyGuardianIcon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#DFC48C]">WEALTH 8–∞ · COMMAND CENTER</span>
                              <span className="block text-[10px] text-[#B8CEC2] truncate">
                                Treasury · Trade · Energy · IP · Infinite Engine
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A059] text-[#0B100D] font-bold shrink-0">
                            8–∞
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('smart-solutions'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#0F291E] hover:bg-[#173A2B] text-[#FAF8F3] transition-colors text-left border-b border-[#C5A059]/30 ${
                            activeTab === 'smart-solutions' ? 'font-bold ring-1 ring-[#C5A059]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Sparkles className="w-5 h-5 text-[#DFC48C] shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#DFC48C]">FINDIT SMART SOLUTIONS</span>
                              <span className="block text-[10px] text-[#B8CEC2] truncate">
                                Desire-to-Revenue · 10-Part Guide · Seller Success
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A059] text-[#0B100D] font-bold shrink-0">
                            D2R
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('ai-corporation'))}
                          className={`w-full px-5 min-h-[52px] flex items-center justify-between text-sm bg-[#0E1520] hover:bg-[#152030] text-[#FAF8F3] transition-colors text-left border-b border-white/10 ${
                            activeTab === 'ai-corporation' ? 'font-bold ring-1 ring-[#C59B38]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Building2 className="w-5 h-5 text-[#E2BC5B] shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#FAF8F3]">FINDIT GLOBAL AI CORPORATION</span>
                              <span className="block text-[10px] text-[#9FB0C4] truncate">
                                {isAm ? '10 አመራሮች · 9 ክፍሎች · 100+ AI ሰራተኞች' : '10 Executives · 9 Depts · 100+ AI Workforce ($1M Goal)'}
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38] text-[#0A1018] font-bold shrink-0">
                            CORP
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('global-hub'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm font-bold hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'global-hub' ? 'text-[#0F291E] dark:text-[#E2BC5B]' : 'text-[#9E7823] dark:text-[#E2BC5B]'
                          }`}
                        >
                          <span>{isAm ? '🌍 FINDIT GLOBAL (10 ክፍሎች)' : '🌍 FINDIT GLOBAL Hub (10 Divisions)'}</span>
                          <Globe className="w-4 h-4 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-2100'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'findit-2100' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                            <Sparkles className="w-4 h-4 text-[#C59B38]" />
                            <span>{isAm ? '2100 AI ስነ-ምህዳር' : 'FINDIT ETHIO 2100'}</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                            2100 Core
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('global-search'))}
                          className="w-full px-5 min-h-[42px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left border-b border-[#E6E1D6] dark:border-[#223028]"
                        >
                          <span>{isAm ? 'ሁሉንም ክፍሎች ይፈልጉ' : 'Universal Global Search (Ctrl+K)'}</span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('cashflow-first'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left border-b border-[#E6E1D6] dark:border-[#223028] ${
                            activeTab === 'cashflow-first' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Zap className="w-4 h-4 text-[#C59B38]" />
                            <span className="font-semibold">FINDIT Cashflow First</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                            Beta
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            act(() => {
                              window.dispatchEvent(new CustomEvent('findit:open-money-hunter'));
                            })
                          }
                          className="w-full px-5 min-h-[48px] flex items-center justify-between text-sm bg-[#06130E] hover:bg-[#0B2219] text-[#ECFDF5] transition-colors text-left border-b border-[#D4AF37]/30"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" />
                            <span className="truncate">
                              <span className="block font-bold text-[#F5CE62]">MONEY HUNTER AI RADAR</span>
                              <span className="block text-[10px] text-emerald-300/80 truncate">
                                Motorcycle Discovery &amp; Commission Radar
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#05070A] font-bold shrink-0">
                            AI
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('inventory-manager'))}
                          className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#07191A] hover:bg-[#0C2728] text-teal-100 transition-colors text-left border-b border-teal-400/20 ${
                            activeTab === 'inventory-manager' ? 'ring-1 ring-teal-400 font-bold' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <ChatGptInventoryAgentIcon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-extrabold text-teal-200">CHATGPT INVENTORY AGENT</span>
                              <span className="block text-[10px] text-teal-300/80 truncate">
                                {isAm ? 'ራስ-ሰር ክምችት እና የአቅራቢ ቁጥጥር' : 'Autonomous Inventory Growth & Control Center'}
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-teal-400 text-[#041414] font-bold shrink-0">
                            24/7 AI
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('money-engine'))}
                          className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#05070A] hover:bg-[#0B1016] text-[#F2CA52] transition-colors text-left border-b border-[#D4AF37]/30 ${
                            activeTab === 'money-engine' ? 'font-bold ring-1 ring-[#D4AF37]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <MoneyEngine2070Icon className="w-6 h-6 shrink-0" />
                            <span className="truncate">
                              <span className="block font-extrabold text-[#F2CA52]">FINDIT MONEY ENGINE 2070</span>
                              <span className="block text-[10px] text-[#94A8B8] truncate">
                                {isAm ? 'ዕድሎችን ያግኙ። ሰዎችን ያገናኙ። ገቢ ያመንጩ።' : 'Discover opportunities. Connect people. Generate revenue.'}
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#05070A] font-bold shrink-0">
                            2070
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('paid-tasks'))}
                          className={`w-full px-5 min-h-[48px] flex items-center justify-between text-sm bg-gradient-to-r from-[#07120e] to-[#0b1f17] hover:from-[#0b1d16] hover:to-[#102e22] transition-colors text-left ${
                            activeTab === 'paid-tasks' ? 'font-bold ring-1 ring-emerald-400' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <PaidTasksIcon size={24} className="shrink-0" />
                            <span className="truncate">
                              <span className="block font-extrabold text-emerald-300">PAID TASKS &amp; JOBS HUB</span>
                              <span className="block text-[10px] text-[#94A8B8] truncate">
                                {isAm ? 'እውነተኛ የስራ ድረ-ገጾች እና የኮሚሽን ስራዎች' : '12 real earning sites · Post tasks with small commission'}
                              </span>
                            </span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-400 text-[#05070A] font-bold shrink-0">
                            LIVE
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('earn-with-findit'))}
                          className={`w-full px-5 min-h-[46px] flex items-center justify-between text-sm bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors text-left ${
                            activeTab === 'earn-with-findit' ? 'font-bold ring-1 ring-emerald-500/40' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <EarnWalletIcon className="w-5 h-5 shrink-0" />
                            <span className="font-extrabold text-emerald-700 dark:text-emerald-400">EARN WITH FINDIT</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">
                            80/20
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('money-bridge'))}
                          className={`w-full px-5 min-h-[46px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'money-bridge' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <MoneyBridge2070Orb className="w-5 h-5 shrink-0" />
                            <span className="truncate font-semibold">FINDIT MONEY BRIDGE 2070</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('first-money'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'first-money' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <TrendingUp className="w-4 h-4 text-[#C59B38] shrink-0" />
                            <span className="font-semibold">FIRST MONEY ENGINE · HUNTER</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('deal-connector'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'deal-connector' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <ShieldCheck className="w-4 h-4 text-[#C59B38] shrink-0" />
                            <span className="font-semibold">AI DEAL CONNECTOR</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('global-brokers'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'global-brokers' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Bot className="w-4 h-4 text-[#C59B38] shrink-0" />
                            <span className="font-semibold">GLOBAL AI BROKERS</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('account'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <UserIcon className="w-4 h-4 text-[#78827C]" />
                            <span>{isAm ? 'የተዋሃደ መለያ እና CV' : 'Unified Account, CV & Saved'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => (onOpenSubmitImport ? onOpenSubmitImport('manual') : onOpenPostListing()))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left font-semibold"
                        >
                          <span className="flex items-center gap-2.5">
                            <Upload className="w-4 h-4 text-[#8B6816] dark:text-[#E2BC5B]" />
                            <span>{isAm ? 'ምርት ያስገቡ / ፓርትነር ማስመጣት' : 'Submit Listing / Partner Import'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('sell'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <Store className="w-4 h-4 text-[#78827C]" />
                            <span>{isAm ? 'የሻጭ ፖርታል' : 'Seller Portal & Onboarding'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(onOpenChat)}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <MessageSquare className="w-4 h-4 text-[#78827C]" />
                            <span>{isAm ? 'ቀጥታ ውይይት እና ድርድር' : 'Live Chat & Make an Offer'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('findit-ai'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'findit-ai' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Sparkles className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                            <span>{isAm ? 'FINDIT AI ምርት ማፈላለጊያ' : 'FINDIT AI Sourcing'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        {onOpenSmartBargain && (
                          <button
                            type="button"
                            onClick={() => act(onOpenSmartBargain)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2 font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                              <Sparkles className="w-4 h-4 text-[#C59B38]" />
                              <span>{isAm ? 'ስማርት ድርድር እና ኤስክሮው' : 'Smart Bargain & Escrow Matrix'}</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                        {onOpenClientOutreach && (
                          <button
                            type="button"
                            onClick={() => act(onOpenClientOutreach)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2 font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                              <Zap className="w-4 h-4 fill-current text-[#C59B38]" />
                              <span>{isAm ? 'የደንበኛ ማፈላለጊያ እና አውቶ-ኢሜይል' : 'Client Finder AI & Outreach'}</span>
                            </span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold">
                              Auto
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('traffic'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'traffic' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2 font-semibold">
                            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span>{isAm ? 'እድገት እና የቫይራል ትራፊክ' : 'Growth & Traffic Hub'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('launch'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'የጅምር ዘመቻ' : 'Launch Campaign'}</span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => (onOpenSponsor ? onOpenSponsor() : onTabChange('sponsor')))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <TrendingUp className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                            <span>{isAm ? 'ማስታወቂያ እና ስፖንሰርሺፕ' : 'Advertise & Sponsor'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('money-radar'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'money-radar' ? 'font-bold text-[#9E7823] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <GoldWalletRadarSvg className="w-4 h-4 shrink-0" />
                            <span className="font-semibold text-[#9E7823] dark:text-[#E2BC5B]">MONEY RADAR</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                            BI Admin
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('ai-command'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'ai-command' ? 'font-bold text-[#9E7823] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Bot className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                            <span>{isAm ? 'FINDIT AI ማዘዣ ማዕከል' : 'FINDIT AI Command Center'}</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                            7 Agents
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('growth-command'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'growth-command' ? 'font-bold text-[#9E7823] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Zap className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                            <span>{isAm ? 'የእድገት እና የገቢ ማዕከል' : 'AI Growth & Revenue Command'}</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold">
                            Admin
                          </span>
                        </button>
                        {onOpenFindit2070 && (
                          <button
                            type="button"
                            onClick={() => act(onOpenFindit2070)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5">
                              <Globe className="w-4 h-4 text-[#C5A059]" />
                              <span className="font-semibold">FINDIT 2070 — Global Intelligence</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                        {onOpenOpportunityFoundry && (
                          <button
                            type="button"
                            onClick={() => act(onOpenOpportunityFoundry)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5">
                              <Sparkles className="w-4 h-4 text-[#C59B38]" />
                              <span>Opportunity Foundry (2070)</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                        {onOpenGlobalIntelligence && (
                          <button
                            type="button"
                            onClick={() => act(onOpenGlobalIntelligence)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5">
                              <TrendingUp className="w-4 h-4 text-emerald-600" />
                              <span>Global Autonomous Commerce (5 Engines)</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                        {onOpenLiveEarning && (
                          <button
                            type="button"
                            onClick={() => act(onOpenLiveEarning)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5">
                              <Zap className="w-4 h-4 text-emerald-600" />
                              <span>Live Earning Engine</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                        {onOpenCustomize && (
                          <button
                            type="button"
                            onClick={() => act(onOpenCustomize)}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5">
                              <Menu className="w-4 h-4 text-[#C59B38]" />
                              <span className="font-semibold">{isAm ? 'FINDITን አስተካክል' : 'Customize My FINDIT'}</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                        {user?.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => act(() => onTabChange('owner'))}
                            className="w-full px-5 min-h-[46px] flex items-center justify-between text-sm bg-[#0F291E] text-[#E2BC5B] hover:bg-[#173D2D] transition-colors text-left font-bold"
                          >
                            <span className="flex items-center gap-2.5">
                              <ShieldCheck className="w-4 h-4 shrink-0" />
                              <span>{isAm ? 'የባለቤት መቆጣጠሪያ ማዕከል' : 'Owner Control Center'}</span>
                            </span>
                            <ChevronRight className="w-4 h-4 shrink-0" />
                          </button>
                        )}
                        {user?.role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => act(() => onTabChange('admin'))}
                            className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                          >
                            <span className="flex items-center gap-2.5">
                              <ShieldCheck className="w-4 h-4 text-[#78827C]" />
                              <span>{isAm ? 'አስተዳደር ኮንሶል' : 'Full Admin Console'}</span>
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#78827C]" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 7. SETTINGS, CURRENCY, LANGUAGE & HELP */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleGroup('settings')}
                      aria-expanded={openGroups.settings}
                      className="w-full px-5 min-h-[46px] flex items-center justify-between text-[14px] font-bold text-[#121A15] dark:text-[#FAF8F3] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>{isAm ? 'ቅንብሮች፣ እገዛ እና ደህንነት' : 'Settings, Currency & Support'}</span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-[#78827C] transition-transform ${openGroups.settings ? 'rotate-180' : ''}`} />
                    </button>
                    {openGroups.settings && (
                      <div className="pb-3 space-y-1">
                        <div className="px-5 py-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#5A635D] dark:text-[#98A69D]">
                            {isAm ? 'ምንዛሪ' : 'Currency'}
                          </span>
                          <div className="flex items-center gap-1 p-0.5 bg-[#EFEAE0] dark:bg-[#1B2621] rounded-lg border border-[#DDD5C4] dark:border-[#24342C]">
                            {(['ETB', 'USD', 'EUR'] as CurrencyCode[]).map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => onChangeCurrency(c)}
                                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                                  currency === c
                                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                                    : 'text-[#4D5550] dark:text-[#A9B4AD]'
                                }`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleLanguage}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <Languages className="w-4 h-4 text-[#78827C]" />
                            <span>{isAm ? 'ቋንቋ (Language)' : 'Language / ቋንቋ'}</span>
                          </span>
                          <span className="text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                            {isAm ? 'አማርኛ → English' : 'English → አማርኛ'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={onToggleTheme}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            {theme === 'dark' ? (
                              <Sun className="w-4 h-4 text-[#E2BC5B]" />
                            ) : (
                              <Moon className="w-4 h-4 text-[#78827C]" />
                            )}
                            <span>{isAm ? 'ገጽታ' : 'Appearance'}</span>
                          </span>
                          <span className="text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD]">
                            {theme === 'dark' ? 'Dark' : 'Light'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onTabChange('trust'))}
                          className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                            activeTab === 'trust' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-500" />
                            <span>{isAm ? 'የእምነት እና ደህንነት ማዕከል (ሪፖርት)' : 'Trust & Safety Center / Report'}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onOpenPolicy('safety'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'የገዢ ደህንነት' : 'Buyer Safety & Escrow'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onOpenPolicy('pricing'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'የሻጭ ዋጋ እና ማስታወቂያ' : 'Seller Pricing & Advertising'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onOpenPolicy('returns'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? 'ክፍያ እና ተመላሽ ገንዘብ' : 'Settlement & Refunds'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => onOpenPolicy('help'))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span>{isAm ? `ድጋፍ (${SUPPORT_PHONE})` : `Customer Service (${SUPPORT_PHONE})`}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </motion.aside>

          {/* Amazon-Style Floating 'X' Close Button Just Outside the Drawer */}
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.16 }}
            type="button"
            onClick={onClose}
            aria-label="Close browse menu"
            className="relative z-10 m-3 w-11 h-11 rounded-full bg-black/55 text-white border border-white/25 flex items-center justify-center hover:bg-black/80 transition-colors shrink-0"
          >
            <X className="w-6 h-6" />
          </motion.button>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Compact left-edge quick trigger so users can pull open the Amazon-style
 * Browse drawer in one touch from anywhere on the page.
 */
export function SideBrowseEdgeTab({ onOpen, label }: { onOpen: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className="hidden md:flex fixed left-0 top-[44%] -translate-y-1/2 z-30 flex-col items-center justify-center gap-1 w-7 h-16 bg-[#0F291E]/92 dark:bg-[#C59B38]/95 text-[#FAF8F3] dark:text-[#0C120F] rounded-r-xl border border-l-0 border-[#C5A059]/50 shadow-lg hover:w-9 transition-all duration-150"
    >
      <Menu className="w-4 h-4 shrink-0" />
      <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-85" />
    </button>
  );
}
