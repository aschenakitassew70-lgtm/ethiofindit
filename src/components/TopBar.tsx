import {
  Activity,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  FolderOpen,
  GitFork,
  Globe2,
  Handshake,
  Layers,
  MapPin,
  Menu,
  Moon,
  Motorbike,
  Network,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Sun,
  TrendingUp,
  User as UserIcon,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { COPY } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { MoneyRadarNavButton } from './MoneyRadarIcon';
import { Findit2070Icon } from './Findit2070Icon';
import { VentureFoundryIcon } from './VentureFoundryIcon';
import { PropertyGuardianIcon } from './PropertyGuardianIcon';
import { DataSaverToggle } from './NextGenMarketplaceFeatures';

export type ActiveTab =
  | 'marketplace'
  | 'categories'
  | 'motor-exchange'
  | 'arba-minch-parts'
  | 'motor-parts-universe'
  | 'jiji-scout'
  | 'findit-2070-engine'
  | 'findit-empire'
  | 'findit-civilization'
  | 'findit-infinity'
  | 'findit-ai-world'
  | 'findit-venture-foundry'
  | 'property'
  | 'wealth-ecosystem'
  | 'smart-solutions'
  | 'cashflow-first'
  | 'ai-corporation'
  | 'motorcycles-spare-parts'
  | 'inventory-manager'
  | 'money-engine'
  | 'paid-tasks'
  | 'motors'
  | 'cars'
  | 'real-estate'
  | 'electronics'
  | 'solar'
  | 'findit-ai'
  | 'wholesale'
  | 'sell'
  | 'owner'
  | 'admin'
  | 'project-files'
  | 'money-radar'
  | 'launch'
  | 'arbaminch-addis'
  | 'findit-2100'
  | 'traffic'
  | 'trust'
  | 'global-hub'
  | 'global-search'
  | 'account'
  | 'jobs'
  | 'social'
  | 'learn'
  | 'play'
  | 'sports'
  | 'digital-store'
  | 'creator'
  | 'services'
  | 'intelligence'
  | 'growth-command'
  | 'ai-command'
  | 'sponsor'
  | 'earn-with-findit'
  | 'request-anything'
  | 'money-bridge'
  | 'first-money'
  | 'deal-connector'
  | 'global-brokers'
  | 'growth-suite'
  | 'seller-shop';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  language: LanguageCode;
  onToggleLanguage: () => void;
  currency: CurrencyCode;
  onChangeCurrency: (c: CurrencyCode) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  cartCount: number;
  onOpenCart: () => void;
  user: MarketplaceUser | null;
  moneyRadarBadge?: number;
  onOpenAuth: () => void;
  onOpenChat: () => void;
  onOpenPostListing: () => void;
  onOpenSmartBargain?: () => void;
  onOpenSideMenu: () => void;
  onOpenSafetyTips?: () => void;
  onOpenAiOpportunity?: () => void;
  onOpenLiveEarning?: () => void;
  onOpenFindit2070?: () => void;
  onOpenCustomize?: () => void;
  countryFilter?: string;
  onChangeCountry?: (country: string) => void;
  hiddenIconIds?: string[];
  uiMode?: 'compact' | 'expanded';
}

export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="8" fill="#0F291E" />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="7.25"
        stroke="#C5A059"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <path d="M18 7L29 18L18 29L7 18L18 7Z" stroke="#C5A059" strokeWidth="1.25" />
      <path
        d="M18 11.75L24.25 18L18 24.25L11.75 18L18 11.75Z"
        stroke="#F7F4EE"
        strokeOpacity="0.82"
        strokeWidth="1"
      />
      <circle cx="18" cy="18" r="2.2" fill="#C5A059" />
    </svg>
  );
}

interface RibbonEntry {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'champagne' | 'turquoise';
  active?: boolean;
  onClick: () => void;
  title?: string;
}

export function TopBar({
  activeTab,
  onTabChange,
  language,
  onToggleLanguage,
  currency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  cartCount,
  onOpenCart,
  user,
  moneyRadarBadge = 0,
  onOpenAuth,
  onOpenPostListing,
  onOpenSideMenu,
  onOpenSafetyTips,
  onOpenAiOpportunity,
  onOpenLiveEarning,
  onOpenFindit2070,
  onOpenCustomize,
  countryFilter = 'All',
  onChangeCountry,
  hiddenIconIds = [],
  uiMode = 'expanded',
}: TopBarProps) {
  const t = COPY[language];
  const isAm = language === 'am';
  const [ribbonExpanded, setRibbonExpanded] = useState(false);

  const isOwner = user?.role === 'admin';
  const primaryNav: Array<{ id: ActiveTab; label: string }> = [
    { id: 'marketplace', label: isAm ? 'ገበያ' : 'Marketplace' },
    { id: 'categories', label: isAm ? 'ምድቦች' : 'Categories' },
    { id: 'findit-ai', label: 'Findit AI' },
    { id: 'wholesale', label: t.navWholesale },
    { id: 'sell', label: isAm ? 'ሽያጭ' : 'Sell' },
    ...(isOwner ? [{ id: 'owner' as ActiveTab, label: isAm ? 'ባለቤት' : 'Owner' }] : []),
  ];

  const isHidden = (iconId: string) => uiMode === 'compact' || hiddenIconIds.includes(iconId);

  // Unified, architecturally curated feature ribbon — ALL existing destinations preserved
  const mobilityAndCommerce: RibbonEntry[] = [
    {
      id: 'smart-solutions',
      label: isAm ? 'Smart Solutions' : 'Smart Solutions',
      icon: Sparkles,
      accent: 'champagne',
      active: activeTab === 'smart-solutions',
      onClick: () => onTabChange('smart-solutions'),
      title: 'FINDIT Smart Solutions — Customer Desire-to-Revenue Engine',
    },
    {
      id: 'motor-exchange',
      label: isAm ? 'ሞተር ኤክስቼንጅ' : 'Motor Exchange',
      icon: Motorbike,
      accent: 'champagne',
      active: activeTab === 'motor-exchange',
      onClick: () => onTabChange('motor-exchange'),
      title: 'FINDIT Motor Exchange 2070',
    },
    {
      id: 'motorcycles-spare-parts',
      label: isAm ? 'ሞተርና መለዋወጫ' : 'Motorcycles & Parts',
      icon: Wrench,
      accent: 'turquoise',
      active: activeTab === 'motorcycles-spare-parts',
      onClick: () => onTabChange('motorcycles-spare-parts'),
      title: 'Motorcycles & Spare Parts Supermarket',
    },
    {
      id: 'arba-minch-parts',
      label: isAm ? 'አርባ ምንጭ' : 'Arba Minch',
      icon: MapPin,
      accent: 'champagne',
      active: activeTab === 'arba-minch-parts',
      onClick: () => onTabChange('arba-minch-parts'),
      title: 'Arba Minch Motor Parts & Accessories',
    },
    {
      id: 'inventory-manager',
      label: isAm ? 'ኢንቨንቶሪ ወኪል' : 'Inventory Agent',
      icon: PackageCheck,
      accent: 'turquoise',
      active: activeTab === 'inventory-manager',
      onClick: () => onTabChange('inventory-manager'),
      title: 'Findit Inventory Manager',
    },
    {
      id: 'arbaminch-addis',
      label: isAm ? 'አርባምንጭ · አዲስ' : 'Addis Corridor',
      icon: Compass,
      accent: 'champagne',
      active: activeTab === 'arbaminch-addis',
      onClick: () => onTabChange('arbaminch-addis'),
    },
    {
      id: 'global-hub',
      label: isAm ? 'ግሎባል ሀብ' : 'Global Hub',
      icon: Globe2,
      accent: 'turquoise',
      active: activeTab === 'global-hub',
      onClick: () => onTabChange('global-hub'),
    },
  ];

  const intelligenceAndRevenue: RibbonEntry[] = [
    ...(!isHidden('request-anything')
      ? [
          {
            id: 'request-anything',
            label: isAm ? 'AI ፈልግ' : 'AI Finder',
            icon: Sparkles,
            accent: 'champagne' as const,
            active: activeTab === 'request-anything',
            onClick: () => onTabChange('request-anything'),
          },
        ]
      : []),
    {
      id: 'findit-2070-engine',
      label: isAm ? '2070 ገቢ ሞተር' : 'FINDIT 2070',
      icon: TrendingUp,
      accent: 'champagne',
      active: activeTab === 'findit-2070-engine',
      onClick: () => onTabChange('findit-2070-engine'),
      title: 'FINDIT 2070 Autonomous Global Opportunity & Revenue Engine',
    },
    {
      id: 'findit-empire',
      label: isAm ? 'FINDIT EMPIRE' : 'FINDIT EMPIRE',
      icon: Layers,
      accent: 'champagne',
      active: activeTab === 'findit-empire',
      onClick: () => onTabChange('findit-empire'),
      title: 'FINDIT EMPIRE — Global Business Creation, Ownership & Operations Network',
    },
    {
      id: 'findit-civilization',
      label: 'CIVILIZATION',
      icon: BookOpen,
      accent: 'turquoise',
      active: activeTab === 'findit-civilization',
      onClick: () => onTabChange('findit-civilization'),
      title: 'FINDIT CIVILIZATION — Global Knowledge & Innovation Network',
    },
    {
      id: 'findit-infinity',
      label: 'FINDIT ∞',
      icon: Network,
      accent: 'turquoise',
      active: activeTab === 'findit-infinity',
      onClick: () => onTabChange('findit-infinity'),
      title: 'FINDIT ∞ — The World Engine (Child No. 3)',
    },
    {
      id: 'findit-ai-world',
      label: 'AI WORLD',
      icon: GitFork,
      accent: 'champagne',
      active: activeTab === 'findit-ai-world',
      onClick: () => onTabChange('findit-ai-world'),
      title: 'FINDIT AI WORLD — Wealth Creation & Intelligent Parenthood (Child No. 4)',
    },
    {
      id: 'findit-venture-foundry',
      label: 'Venture Foundry',
      icon: VentureFoundryIcon,
      accent: 'champagne',
      active: activeTab === 'findit-venture-foundry',
      onClick: () => onTabChange('findit-venture-foundry'),
      title: 'FINDIT VENTURE FOUNDRY — Commercial Ventures (Child No. 5)',
    },
    ...(isOwner || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com'
      ? [
          {
            id: 'property',
            label: 'PROPERTY & ASSETS',
            icon: PropertyGuardianIcon,
            accent: 'champagne' as const,
            active: activeTab === 'property',
            onClick: () => onTabChange('property'),
            title: 'PROPERTY & ASSETS — Owner-Only Personal Wealth & Asset Empire (Child No. 6)',
          },
          {
            id: 'wealth-ecosystem',
            label: 'WEALTH 8–∞',
            icon: Activity,
            accent: 'turquoise' as const,
            active: activeTab === 'wealth-ecosystem',
            onClick: () => onTabChange('wealth-ecosystem'),
            title: "Owner's Command Center, Continuous Wealth Cycle & Children 8 to Infinity",
          },
        ]
      : []),
    {
      id: 'ai-corporation',
      label: isAm ? 'AI ኮርፖሬሽን' : 'AI Corporation',
      icon: Building2,
      accent: 'champagne',
      active: activeTab === 'ai-corporation',
      onClick: () => onTabChange('ai-corporation'),
      title: 'FINDIT GLOBAL AI CORPORATION — 100+ AI Workforce & $1M USD Command',
    },
    {
      id: 'cashflow-first',
      label: isAm ? 'ፈጣን ገቢ' : 'Cashflow First',
      icon: Wallet,
      accent: 'turquoise',
      active: activeTab === 'cashflow-first',
      onClick: () => onTabChange('cashflow-first'),
      title: 'FINDIT Cashflow First — Personal Wealth Accelerator',
    },
    {
      id: 'money-engine',
      label: isAm ? 'ገቢ 2070' : 'Money Engine',
      icon: TrendingUp,
      accent: 'champagne',
      active: activeTab === 'money-engine',
      onClick: () => onTabChange('money-engine'),
    },
    {
      id: 'paid-tasks',
      label: isAm ? 'የሚከፈል ስራ' : 'Paid Tasks',
      icon: Briefcase,
      accent: 'turquoise',
      active: activeTab === 'paid-tasks',
      onClick: () => onTabChange('paid-tasks'),
    },
    {
      id: 'growth-suite',
      label: isAm ? 'እድገት 100' : 'Growth 100',
      icon: Layers,
      accent: 'champagne',
      active: activeTab === 'growth-suite',
      onClick: () => onTabChange('growth-suite'),
    },
    ...(onOpenAiOpportunity && !isHidden('findit-ai')
      ? [
          {
            id: 'ai-opportunity',
            label: isAm ? 'AI ዕድል' : 'AI Opportunity',
            icon: Sparkles,
            accent: 'turquoise' as const,
            onClick: onOpenAiOpportunity,
          },
        ]
      : []),
    ...(!isHidden('first-money')
      ? [
          {
            id: 'first-money',
            label: isAm ? 'ፈርስት መኒ' : 'First Money',
            icon: Banknote,
            accent: 'champagne' as const,
            active: activeTab === 'first-money',
            onClick: () => onTabChange('first-money'),
          },
        ]
      : []),
    ...(!isHidden('deal-connector')
      ? [
          {
            id: 'deal-connector',
            label: isAm ? 'ዲል አገናኝ' : 'Deal Connector',
            icon: Handshake,
            accent: 'turquoise' as const,
            active: activeTab === 'deal-connector',
            onClick: () => onTabChange('deal-connector'),
          },
        ]
      : []),
    ...(!isHidden('global-brokers')
      ? [
          {
            id: 'global-brokers',
            label: isAm ? 'ግሎባል ደላሎች' : 'Global Brokers',
            icon: Globe2,
            accent: 'turquoise' as const,
            active: activeTab === 'global-brokers',
            onClick: () => onTabChange('global-brokers'),
          },
        ]
      : []),
    ...(!isHidden('money-bridge')
      ? [
          {
            id: 'money-bridge',
            label: 'Money Bridge',
            icon: Coins,
            accent: 'champagne' as const,
            active: activeTab === 'money-bridge',
            onClick: () => onTabChange('money-bridge'),
          },
        ]
      : []),
    ...(onOpenLiveEarning && !isHidden('live-earning')
      ? [
          {
            id: 'live-earning',
            label: isAm ? 'ቀጥታ ገቢ' : 'Live Earning',
            icon: Activity,
            accent: 'turquoise' as const,
            onClick: onOpenLiveEarning,
          },
        ]
      : []),
    ...(onOpenFindit2070 && !isHidden('findit-2070')
      ? [
          {
            id: 'findit-2070',
            label: '2070',
            icon: Compass,
            accent: 'champagne' as const,
            onClick: onOpenFindit2070,
          },
        ]
      : []),
    ...(!isHidden('findit-2100')
      ? [
          {
            id: 'findit-2100',
            label: 'Findit 2100',
            icon: Sparkles,
            accent: 'turquoise' as const,
            active: activeTab === 'findit-2100',
            onClick: () => onTabChange('findit-2100'),
          },
        ]
      : []),
  ];

  const marketplaceCountries = ['All', 'Ethiopia', 'Kenya', 'UAE', 'China', 'Germany', 'United Kingdom', 'United States'];

  const renderRibbonButton = (entry: RibbonEntry) => {
    const Icon = entry.icon;
    const isActive = Boolean(entry.active);
    const iconColor = isActive
      ? 'text-[#DFC48C]'
      : entry.accent === 'turquoise'
        ? 'text-[#6FB5AC]'
        : 'text-[#C5A059]';

    return (
      <button
        key={entry.id}
        type="button"
        onClick={() => {
          entry.onClick();
          setRibbonExpanded(false);
        }}
        title={entry.title || entry.label}
        className={`relative inline-flex items-center gap-1.5 h-9 px-2.5 text-[11px] font-medium tracking-[0.015em] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer group ${
          isActive ? 'text-[#F7F4EE]' : 'text-[#C9D1CC] hover:text-[#F7F4EE]'
        }`}
      >
        <Icon className={`w-3.5 h-3.5 stroke-[1.5] shrink-0 transition-colors ${iconColor}`} />
        <span>{entry.label}</span>
        <span
          aria-hidden="true"
          className={`absolute inset-x-2.5 bottom-0 h-[1.5px] transition-opacity duration-150 bg-[#C5A059] ${
            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-45'
          }`}
        />
      </button>
    );
  };

  return (
    <div className="w-full max-w-full overflow-x-clip">
      {/* LAYER 1 — THE UTILITY STRIP */}
      <div className="bg-[#0B100D] text-[#C5CCC7] border-b border-white/[0.06]">
        <div className="max-w-[1400px] mx-auto px-2.5 sm:px-6 min-h-8 py-1 flex items-center justify-between gap-2 text-[11px] overflow-x-auto luxury-ribbon-scroll">
          <p className="hidden lg:block tracking-[0.04em] text-[#9BA49E] truncate whitespace-nowrap">
            {isAm
              ? 'FINDIT ETHIO — የወደፊት ግኝት · አዲስ አበባ · አርባ ምንጭ · ሀዋሳ'
              : 'FINDIT ETHIO — The Future of Discovery · Ethiopia & Global Markets'}
          </p>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label="Toggle Language English / Amharic"
              className="font-mono text-[10px] tracking-wider text-[#E6E2D8] hover:text-[#DFC48C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === 'en' ? 'EN / አማ' : 'አማ / EN'}
            </button>

            <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0" role="group" aria-label="Currency selector">
              {(['ETB', 'USD', 'EUR'] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangeCurrency(c)}
                  className={`font-mono text-[10px] tracking-wider px-1 py-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currency === c
                      ? 'text-[#DFC48C] font-semibold'
                      : 'text-[#8C948E] hover:text-[#E6E2D8]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {onChangeCountry && (
              <>
                <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />
                <label className="inline-flex items-center gap-1 shrink-0 text-[10px] text-[#DFC48C]">
                  <Globe2 className="w-3 h-3 stroke-[1.6] shrink-0" />
                  <select
                    value={countryFilter || 'All'}
                    onChange={(e) => onChangeCountry(e.target.value)}
                    aria-label="Select Global or Local Market"
                    className="bg-transparent text-[10px] font-mono text-[#E6E2D8] hover:text-[#DFC48C] outline-none cursor-pointer pr-1"
                  >
                    {marketplaceCountries.map((countryName) => (
                      <option key={countryName} value={countryName} className="bg-[#0B100D] text-[#E6E2D8]">
                        {countryName === 'All' ? (isAm ? 'ሁሉም ገበያዎች' : 'All Markets') : countryName}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            <span className="h-3 w-px bg-white/15 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              className="inline-flex items-center gap-1 text-[#C5CCC7] hover:text-[#DFC48C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3 h-3 stroke-[1.6] text-[#DFC48C]" />
              ) : (
                <Moon className="w-3 h-3 stroke-[1.6]" />
              )}
              <span className="hidden sm:inline text-[10px]">
                {theme === 'dark' ? (isAm ? 'ብርሃን' : 'Light') : isAm ? 'ጨለማ' : 'Dark'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <DataSaverToggle language={language} />

            {onOpenSafetyTips && (
              <button
                type="button"
                onClick={onOpenSafetyTips}
                className="inline-flex items-center gap-1 text-[#C5CCC7] hover:text-[#DFC48C] transition-colors whitespace-nowrap shrink-0 text-[10px] cursor-pointer"
              >
                <ShieldCheck className="w-3 h-3 stroke-[1.6] text-[#6FB5AC]" />
                <span className="hidden xs:inline sm:inline">{isAm ? 'ደህንነት' : 'Safety'}</span>
              </button>
            )}

            {onOpenCustomize && (
              <button
                type="button"
                onClick={onOpenCustomize}
                aria-label="Customize My FINDIT"
                className="inline-flex items-center gap-1 text-[#C5CCC7] hover:text-[#DFC48C] transition-colors whitespace-nowrap shrink-0 text-[10px] cursor-pointer"
              >
                <Sliders className="w-3 h-3 stroke-[1.6]" />
                <span className="hidden sm:inline">{isAm ? 'አስተካክል' : 'Customize'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* LAYER 2 — THE SIGNATURE BRAND HEADER */}
      <div className="sticky top-0 z-40 bg-[#F7F4EE]/95 dark:bg-[#0B100D]/95 backdrop-blur-md hairline-b">
        <header className="max-w-[1400px] mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Brand Identity */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <button
              type="button"
              onClick={onOpenSideMenu}
              aria-label={isAm ? 'ምናሌ ክፈት' : 'Open Browse Menu'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#0F291E] dark:text-[#F2EEE6] border border-[#141916]/12 dark:border-white/12 hover:border-[#C5A059] transition-colors shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4 stroke-[1.5]" />
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onTabChange('marketplace');
              }}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink min-w-0 group"
              aria-label="FINDIT ETHIO Home"
            >
              <BrandMark className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
              <span className="font-display text-base sm:text-[21px] font-semibold tracking-[-0.015em] text-[#0F291E] dark:text-[#F7F4EE] truncate">
                FINDIT <span className="text-[#A48136] dark:text-[#DFC48C]">ETHIO</span>
              </span>
            </a>
          </div>

          {/* Editorial Primary Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#4F5852] dark:text-[#A9B2AC]"
          >
            {primaryNav.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#0F291E] dark:text-[#F7F4EE] font-semibold'
                      : 'hover:text-[#0F291E] dark:hover:text-[#F7F4EE]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C5A059]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Refined Utility & Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onTabChange('findit-2070-engine')}
              title="FINDIT 2070 — Autonomous Global Opportunity & Revenue Engine"
              aria-label="Open FINDIT 2070 Revenue Engine"
              className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'findit-2070-engine'
                  ? 'bg-[#18251E] text-[#DFC48C] border-[#C5A059]'
                  : 'text-[#0F291E] dark:text-[#DFC48C] border-[#C5A059]/45 hover:bg-[#C5A059]/10'
              }`}
            >
              <Findit2070Icon className="w-5 h-5 shrink-0" />
              <span className="hidden lg:inline">2070</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('property')}
              title="PROPERTY & ASSETS — FINDIT Personal Wealth & Asset Empire (Child No. 6)"
              aria-label="Open Property and Assets Empire"
              className={`inline-flex items-center gap-1.5 h-9 px-2 sm:px-3 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'property'
                  ? 'bg-[#0B1F17] text-[#DFC48C] border-[#C5A059]'
                  : 'text-[#0F291E] dark:text-[#DFC48C] border-[#C5A059]/55 hover:bg-[#C5A059]/12'
              }`}
            >
              <PropertyGuardianIcon className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline">PROPERTY &amp; ASSETS</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('earn-with-findit')}
              title="Earn With Findit — Referral Program"
              className={`hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'earn-with-findit'
                  ? 'bg-[#0F291E] text-[#DFC48C] border-[#C5A059]'
                  : 'text-[#0F291E] dark:text-[#DFC48C] border-[#C5A059]/45 hover:bg-[#C5A059]/10'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 stroke-[1.6]" />
              <span>{isAm ? 'ገቢ' : 'Earn'}</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('global-search')}
              aria-label="Global Search"
              title="Search across all divisions"
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                activeTab === 'global-search'
                  ? 'border-[#C5A059] bg-[#0F291E] text-[#DFC48C]'
                  : 'border-[#141916]/12 dark:border-white/12 text-[#141916] dark:text-[#F2EEE6] hover:border-[#C5A059]'
              }`}
            >
              <Search className="w-4 h-4 stroke-[1.5]" />
            </button>

            <button
              type="button"
              onClick={user ? () => onTabChange('account') : onOpenAuth}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-[#141916] dark:text-[#F2EEE6] border border-[#141916]/12 dark:border-white/12 rounded-lg hover:border-[#C5A059] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="w-3.5 h-3.5 stroke-[1.5]" />
              <span className="max-w-[88px] truncate">
                {user ? user.name.split(' ')[0] : isAm ? 'ግባ' : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping Bag (${cartCount} items)`}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-mono font-medium text-[#0F291E] dark:text-[#F2EEE6] border border-[#141916]/12 dark:border-white/12 hover:border-[#C5A059] rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 stroke-[1.6] text-[#A48136] dark:text-[#DFC48C]" />
              <span>{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPostListing}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 sm:px-4 text-xs font-semibold bg-[#0F291E] dark:bg-[#C5A059] text-[#F7F4EE] dark:text-[#0B100D] hover:bg-[#173A2B] dark:hover:bg-[#D4B06A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2]" />
              <span className="hidden sm:inline">{isAm ? 'ማስታወቂያ' : 'Post Ad'}</span>
            </button>
          </div>
        </header>
      </div>

      {/* LAYER 3 — MASTER FEATURE NAVIGATION RIBBON */}
      <nav
        aria-label="Master Feature Navigation"
        className="bg-[#0F241B] dark:bg-[#0E1713] border-b border-[#C5A059]/20"
      >
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 flex items-center gap-2">
          <div className="flex-1 flex items-center overflow-x-auto luxury-ribbon-scroll gap-0.5">
            {mobilityAndCommerce.map(renderRibbonButton)}

            <span className="h-4 w-px bg-white/15 mx-2 shrink-0" aria-hidden="true" />

            {intelligenceAndRevenue.map(renderRibbonButton)}

            {isOwner && (
              <>
                <span className="h-4 w-px bg-white/15 mx-2 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onTabChange('owner')}
                  className={`relative inline-flex items-center gap-1.5 h-9 px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'owner' ? 'text-[#DFC48C]' : 'text-[#C9D1CC] hover:text-[#F7F4EE]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 stroke-[1.5] text-[#C5A059]" />
                  <span>{isAm ? 'ባለቤት' : 'Owner'}</span>
                </button>

                {!isHidden('money-radar') && (
                  <MoneyRadarNavButton
                    active={activeTab === 'money-radar'}
                    badgeCount={moneyRadarBadge}
                    compact
                    onClick={() => onTabChange('money-radar')}
                  />
                )}

                <button
                  type="button"
                  onClick={() => onTabChange('project-files')}
                  className={`relative inline-flex items-center gap-1.5 h-9 px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'project-files' ? 'text-[#DFC48C]' : 'text-[#C9D1CC] hover:text-[#F7F4EE]'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5 stroke-[1.5] text-[#C5A059]" />
                  <span>Files</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setRibbonExpanded((v) => !v)}
            aria-expanded={ribbonExpanded}
            aria-label={ribbonExpanded ? 'Collapse feature directory' : 'Expand all features'}
            className="inline-flex items-center gap-1 h-9 px-2 text-[11px] font-medium text-[#DFC48C] hover:text-[#F7F4EE] whitespace-nowrap shrink-0 cursor-pointer border-l border-white/10 pl-3"
          >
            <span>{ribbonExpanded ? (isAm ? 'ዝጋ' : 'Less') : isAm ? 'ሁሉም' : 'All'}</span>
            {ribbonExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 stroke-[1.5]" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 stroke-[1.5]" />
            )}
          </button>
        </div>

        {/* Expandable Architectural Feature Tray (grouped cleanly for mobile & desktop) */}
        {ribbonExpanded && (
          <div className="border-t border-white/10 bg-[#0B1913] dark:bg-[#09110E] max-h-[70vh] overflow-y-auto">
            <div className="max-w-[1400px] mx-auto px-3 sm:px-6 py-4 space-y-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#DFC48C] mb-2">
                  {isAm ? 'ግብይት እና ተሽከርካሪዎች' : 'Shopping, Mobility & Global Markets'}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {mobilityAndCommerce.map((entry) => {
                    const Icon = entry.icon;
                    const isActive = Boolean(entry.active);
                    return (
                      <button
                        key={`tray-${entry.id}`}
                        type="button"
                        onClick={() => {
                          entry.onClick();
                          setRibbonExpanded(false);
                        }}
                        className={`flex items-center gap-2 px-3 py-2.5 min-h-[42px] rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[#C5A059] bg-[#163427] text-[#F7F4EE]'
                            : 'border-white/[0.08] bg-white/[0.02] text-[#CFD6D1] hover:border-[#C5A059]/60 hover:text-[#F7F4EE]'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 stroke-[1.5] shrink-0 ${
                            entry.accent === 'turquoise' ? 'text-[#6FB5AC]' : 'text-[#C5A059]'
                          }`}
                        />
                        <span className="truncate">{entry.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#6FB5AC] mb-2">
                  {isAm ? 'የAI ልጆች እና የንግድ ሞተሮች' : 'FINDIT Smart Children & Business Systems'}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {intelligenceAndRevenue.map((entry) => {
                    const Icon = entry.icon;
                    const isActive = Boolean(entry.active);
                    return (
                      <button
                        key={`tray-${entry.id}`}
                        type="button"
                        onClick={() => {
                          entry.onClick();
                          setRibbonExpanded(false);
                        }}
                        className={`flex items-center gap-2 px-3 py-2.5 min-h-[42px] rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[#C5A059] bg-[#163427] text-[#F7F4EE]'
                            : 'border-white/[0.08] bg-white/[0.02] text-[#CFD6D1] hover:border-[#C5A059]/60 hover:text-[#F7F4EE]'
                        }`}
                      >
                        <Icon
                          className={`w-3.5 h-3.5 stroke-[1.5] shrink-0 ${
                            entry.accent === 'turquoise' ? 'text-[#6FB5AC]' : 'text-[#C5A059]'
                          }`}
                        />
                        <span className="truncate">{entry.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </nav>
    </div>
  );
}
