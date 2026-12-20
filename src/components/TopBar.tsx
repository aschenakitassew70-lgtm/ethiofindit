import { FolderOpen, Menu, Moon, Motorbike, Plus, Search, ShieldCheck, ShoppingBag, Sliders, Sparkles, Sun, User as UserIcon } from 'lucide-react';
import { COPY } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { EarnWalletIcon } from './EarnWithFinditPortal';
import { MoneyRadarNavButton } from './MoneyRadarIcon';
import { ChatGptInventoryAgentIcon, MotorcyclesPartsGlowingIcon } from './MotorcyclesSupermarketIcons';
import { ArbaMinchPartsIcon } from './ArbaMinchPartsIcons';

export type ActiveTab =
  | 'marketplace'
  | 'categories'
  | 'motor-exchange'
  | 'arba-minch-parts'
  | 'motorcycles-spare-parts'
  | 'inventory-manager'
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
  | 'global-brokers';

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
      <rect width="36" height="36" rx="9" fill="#0F291E" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#C59B38" strokeOpacity="0.45" strokeWidth="1.5" />
      <path d="M18 6.5L29.5 18L18 29.5L6.5 18L18 6.5Z" stroke="#C59B38" strokeWidth="1.6" />
      <path
        d="M18 11.2L24.8 18L18 24.8L11.2 18L18 11.2Z"
        fill="#FAF8F3"
        fillOpacity="0.14"
        stroke="#FAF8F3"
        strokeWidth="1.2"
      />
      <circle cx="18" cy="18" r="2.6" fill="#C59B38" />
    </svg>
  );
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
  hiddenIconIds = [],
  uiMode = 'expanded',
}: TopBarProps) {
  const t = COPY[language];
  const isAm = language === 'am';

  const isOwner = user?.role === 'admin';
  const primaryNav: Array<{ id: ActiveTab; label: string }> = [
    { id: 'marketplace', label: isAm ? 'ገበያ' : 'Marketplace' },
    { id: 'categories', label: isAm ? 'ምድቦች' : 'Categories' },
    { id: 'findit-ai', label: isAm ? 'Findit AI' : 'Findit AI' },
    { id: 'wholesale', label: t.navWholesale },
    { id: 'sell', label: isAm ? 'ሽያጭ' : 'Sell' },
    ...(isOwner ? [{ id: 'owner' as ActiveTab, label: isAm ? 'የባለቤት ማዕከል' : 'Owner Control Center' }] : []),
  ];

  const isHidden = (iconId: string) => uiMode === 'compact' || hiddenIconIds.includes(iconId);

  return (
    <>
      {/* Slim Utility Ribbon — All Signature Features Visible on Mobile & Desktop */}
      <div className="bg-[#0A1D15] dark:bg-[#070E0B] text-[#E4DED2] text-[11px] border-b border-[#C59B38]/20">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-1.5 flex flex-col gap-1.5">
          {/* Row 1 on mobile (left side on desktop): Quick Utility Controls */}
          <div className="flex items-center justify-between gap-2">
            <p className="hidden xl:block truncate font-medium tracking-wide text-[#D4CEC2] shrink-0 max-w-[340px]">
              {isAm
                ? 'አዲስ አበባ · አርባምንጭ · ሀዋሳ · ባህር ዳር — የተረጋገጠ ንግድ እና ዓለም አቀፍ ላኪ'
                : 'Addis Ababa · Arba Minch · Hawassa · Bahir Dar — Verified Ethiopian & Global Trade'}
            </p>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onToggleLanguage}
                aria-label="Toggle Language EN / አማ"
                className="font-mono font-semibold px-2 py-0.5 border border-white/15 rounded text-[10px] sm:text-[11px] text-[#FAF8F3] hover:border-[#C59B38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {language === 'en' ? 'EN / አማ' : 'አማ / EN'}
              </button>

              <div className="flex items-center border border-white/15 rounded overflow-hidden shrink-0">
                {(['ETB', 'USD', 'EUR'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChangeCurrency(c)}
                    className={`px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      currency === c
                        ? 'bg-[#C59B38] text-[#0B110E]'
                        : 'text-[#C8D4CD] hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                className="p-1 rounded text-[#E4DED2] hover:text-[#E2BC5B] transition-colors shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#E2BC5B]" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenSafetyTips && (
                <button
                  type="button"
                  onClick={onOpenSafetyTips}
                  className="inline-flex items-center gap-1 text-[#C8D4CD] hover:text-[#E2BC5B] transition-colors whitespace-nowrap shrink-0 px-1.5 py-0.5 text-[10px] sm:text-[11px] cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#5BD9A7]" />
                  <span>{isAm ? 'ደህንነት' : 'Safety'}</span>
                </button>
              )}

              {onOpenCustomize && (
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  aria-label="Customize My FINDIT"
                  title={isAm ? 'FINDITን አስተካክል' : 'Customize My FINDIT'}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-white/20 text-[#E4DED2] hover:text-[#E2BC5B] hover:border-[#C59B38] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sliders className="w-3 h-3 shrink-0" />
                  <span>{isAm ? 'አስተካክል' : 'Customize'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Row 2: ALL Signature Feature Launchers Visible Immediately on Mobile & Desktop */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {!isHidden('request-anything') && (
              <button
                type="button"
                onClick={() => onTabChange('request-anything')}
                aria-label="Can't find what you need? Let AI find it"
                title="FINDIT Request Anything — AI Buyer Demand Engine"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'request-anything'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-white/10 text-[#FAF8F3] border-white/20 hover:border-[#C59B38]'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#E2BC5B] shrink-0" />
                <span>{isAm ? 'AI ፈልግ' : 'AI Finder'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onTabChange('motorcycles-spare-parts')}
              aria-label="Open MOTORCYCLES & SPARE PARTS Supermarket"
              title="MOTORCYCLES & SPARE PARTS — 30 Categories, 19 Brands & OEM Compatibility Supermarket"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-extrabold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'motorcycles-spare-parts'
                  ? 'bg-[#38BDF8] text-[#05080D] border-[#BAE6FD]'
                  : 'bg-[#08101C] text-[#E6F1FC] border-[#38BDF8]/70 hover:border-[#7DD3FC] hover:text-[#7DD3FC]'
              }`}
            >
              <MotorcyclesPartsGlowingIcon className="w-4 h-4 shrink-0" />
              <span>MOTORCYCLES &amp; SPARE PARTS</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('inventory-manager')}
              aria-label="Open CHATGPT — FINDIT INVENTORY MANAGER"
              title="CHATGPT — FINDIT INVENTORY MANAGER — Autonomous Inventory Growth & Control Center"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-extrabold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'inventory-manager'
                  ? 'bg-teal-400 text-[#041414] border-teal-200'
                  : 'bg-[#07191A] text-teal-200 border-teal-400/60 hover:border-teal-300'
              }`}
            >
              <ChatGptInventoryAgentIcon className="w-4 h-4 shrink-0" />
              <span>INVENTORY AGENT</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('arba-minch-parts')}
              aria-label="Open MOTOR PARTS & ACCESSORIES — Arba Minch Wholesale Hub"
              title="MOTOR PARTS & ACCESSORIES — Arba Minch Wholesale & Retail Distribution (/motor-exchange/parts)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-extrabold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'arba-minch-parts'
                  ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                  : 'bg-[#0F291E] text-[#FAF8F3] border-[#C59B38]/65 hover:border-[#E2BC5B] hover:text-[#E2BC5B]'
              }`}
            >
              <ArbaMinchPartsIcon className="w-4 h-4 shrink-0" />
              <span>MOTOR PARTS &amp; ACCESSORIES</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('motor-exchange')}
              aria-label="Open FINDIT Motor Exchange 2070"
              title="MOTOR EXCHANGE — Sport, Electric, Commuter, Three-Wheel, Parts, Gear & Service"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold tracking-wide transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'motor-exchange'
                  ? 'bg-[#2F8EFF] text-[#05080D] border-[#82BDFF]'
                  : 'bg-[#080B10] text-[#E6ECF4] border-[#2F8EFF]/60 hover:border-[#52A4FF] hover:text-[#7DBDFF]'
              }`}
            >
              <Motorbike className="w-3.5 h-3.5 shrink-0" />
              <span>MOTOR EXCHANGE</span>
            </button>

            {onOpenFindit2070 && !isHidden('findit-2070') && (
              <button
                type="button"
                onClick={onOpenFindit2070}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-400/40 bg-sky-950/75 text-sky-200 hover:border-[#C59B38] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>2070</span>
              </button>
            )}

            {onOpenAiOpportunity && !isHidden('findit-ai') && (
              <button
                type="button"
                onClick={onOpenAiOpportunity}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-400/40 bg-amber-950/65 text-amber-200 hover:border-[#C59B38] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isAm ? 'AI ዕድል' : 'AI Opportunity'}</span>
              </button>
            )}

            {!isHidden('first-money') && (
              <button
                type="button"
                onClick={() => onTabChange('first-money')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'first-money'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-amber-900/45 text-amber-100 border-amber-400/35 hover:border-[#C59B38]'
                }`}
              >
                <span>{isAm ? 'ፈርስት መኒ' : 'First Money'}</span>
              </button>
            )}

            {!isHidden('deal-connector') && (
              <button
                type="button"
                onClick={() => onTabChange('deal-connector')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'deal-connector'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-teal-950/75 text-teal-200 border-teal-400/35 hover:border-[#C59B38]'
                }`}
              >
                <span>{isAm ? 'ዲል አገናኝ' : 'Deal Connector'}</span>
              </button>
            )}

            {!isHidden('global-brokers') && (
              <button
                type="button"
                onClick={() => onTabChange('global-brokers')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'global-brokers'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-cyan-950/75 text-cyan-200 border-cyan-400/35 hover:border-[#C59B38]'
                }`}
              >
                <span>{isAm ? 'ግሎባል ደላሎች' : 'Global Brokers'}</span>
              </button>
            )}

            {!isHidden('money-bridge') && (
              <button
                type="button"
                onClick={() => onTabChange('money-bridge')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'money-bridge'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-white/10 text-[#E4DED2] border-white/20 hover:border-[#C59B38]'
                }`}
              >
                <span>Money Bridge</span>
              </button>
            )}

            {onOpenLiveEarning && !isHidden('live-earning') && (
              <button
                type="button"
                onClick={onOpenLiveEarning}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-400/40 bg-emerald-950/75 text-emerald-200 hover:border-[#C59B38] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isAm ? 'ቀጥታ ገቢ' : 'Live Earning'}</span>
              </button>
            )}

            {!isHidden('findit-2100') && (
              <button
                type="button"
                onClick={() => onTabChange('findit-2100')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'findit-2100'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-emerald-950/85 text-[#00F0A8] border-emerald-500/40 hover:border-[#C59B38]'
                }`}
              >
                <span>Findit 2100</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onTabChange('arbaminch-addis')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'arbaminch-addis'
                  ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                  : 'bg-white/5 text-[#E4DED2] border-white/15 hover:border-[#C59B38]'
              }`}
            >
              <span>{isAm ? 'አርባ ምንጭ' : 'Arba Minch'}</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('global-hub')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'global-hub'
                  ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                  : 'bg-white/5 text-[#E4DED2] border-white/15 hover:border-[#C59B38]'
              }`}
            >
              <span>{isAm ? 'ግሎባል' : 'Global Hub'}</span>
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => onTabChange('owner')}
                aria-label="Open Owner Control Center"
                title="Owner Control Center — AI Workforce, Approvals, SEO & Live Domain Health"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'owner'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-[#102E21] text-[#E2BC5B] border-[#C59B38]/60 hover:border-[#E2BC5B]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{isAm ? 'ባለቤት' : 'Owner Control'}</span>
              </button>
            )}

            {isOwner && !isHidden('money-radar') && (
              <MoneyRadarNavButton
                active={activeTab === 'money-radar'}
                badgeCount={moneyRadarBadge}
                compact
                onClick={() => onTabChange('money-radar')}
              />
            )}

            {isOwner && (
              <button
                type="button"
                onClick={() => onTabChange('project-files')}
                aria-label="Open Project Files Center"
                title="PROJECT FILES — Admin-Only Source Browser, Uploads & Live Diagnostics"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'project-files'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-[#0E281D] text-[#FAF8F3] border-[#C59B38]/65 hover:border-[#E2BC5B] hover:text-[#E2BC5B]'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[#E2BC5B]" />
                <span>PROJECT FILES</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 3-Zone Architectural Header — Clean & Unclipped on Mobile */}
      <div className="sticky top-0 z-40 bg-[#FAF8F3]/95 dark:bg-[#0B110E]/95 backdrop-blur-md border-b border-[#E3DDD0] dark:border-[#1E2C25]">
        <header className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-6">
          {/* Zone 1: Menu Trigger + Clean Single-Line Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={onOpenSideMenu}
              aria-label={isAm ? 'ምናሌ ክፈት' : 'Open Browse Menu'}
              className="inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] px-2 sm:px-2.5 text-[#0F291E] dark:text-[#FAF8F3] bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1C2822] transition-colors shrink-0 whitespace-nowrap"
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline text-xs font-semibold">
                {isAm ? 'ሁሉም' : 'Browse'}
              </span>
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onTabChange('marketplace');
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 group"
              aria-label="Ethio Find It Home"
            >
              <BrandMark className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
              <span className="font-display text-[15px] sm:text-xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
                Ethio <span className="text-[#9E7823] dark:text-[#E2BC5B]">Find It</span>
              </span>
            </a>
          </div>

          {/* Zone 2: Clean Single-Line Editorial Navigation Links (tablet & desktop) */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-3.5 xl:gap-5 text-[13px] font-medium text-[#4D5550] dark:text-[#A9B4AD]">
            {primaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#C59B38] text-[#0F291E] dark:text-[#FAF8F3] font-semibold'
                    : 'border-transparent hover:text-[#0F291E] dark:hover:text-[#FAF8F3]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Permanent EARN WITH FINDIT, Search, Account, Cart + Primary CTA */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onTabChange('earn-with-findit')}
              aria-label="EARN WITH FINDIT"
              title="EARN WITH FINDIT — Share & Earn 80/20 Referral Engine"
              className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-[11px] font-extrabold rounded-lg transition-all whitespace-nowrap shrink-0 border shadow-xs cursor-pointer ${
                activeTab === 'earn-with-findit'
                  ? 'bg-emerald-500 text-white border-emerald-300 ring-2 ring-emerald-400/50'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/40'
              }`}
            >
              <EarnWalletIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">EARN WITH FINDIT</span>
              <span className="sm:hidden">EARN</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('global-search')}
              title="Search All 10 Divisions (Ctrl+K)"
              aria-label="Global Super Search"
              className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
                activeTab === 'global-search'
                  ? 'bg-[#C59B38] text-[#0B110E] border-[#C59B38]'
                  : 'bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] border-[#DDD5C4] dark:border-[#24342C] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822]'
              }`}
            >
              <Search className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
              <span className="hidden xl:inline">{isAm ? 'ፈልግ' : 'Search'}</span>
            </button>

            <button
              type="button"
              onClick={user ? () => onTabChange('account') : onOpenAuth}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#161A18] dark:text-[#F4EFE6] bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822] transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span className="max-w-[96px] truncate">
                {user ? user.name.split(' ')[0] : isAm ? 'ግባ' : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping Cart (${cartCount} items)`}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs font-mono font-semibold text-[#0F291E] dark:text-[#FAF8F3] bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
              <span>{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPostListing}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] hover:bg-[#173D2D] dark:hover:bg-[#D4AA46] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>{isAm ? 'ማስታወቂያ ለጥፍ' : 'Post Free Ad'}</span>
            </button>
          </div>
        </header>
      </div>
    </>
  );
}
