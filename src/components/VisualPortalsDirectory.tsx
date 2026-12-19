import {
  ArrowUpRight,
  Bot,
  Briefcase,
  Building2,
  Car,
  Compass,
  Cpu,
  Globe,
  GraduationCap,
  Handshake,
  Home,
  LayoutGrid,
  Megaphone,
  MessageSquare,
  Play,
  Radar,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import type { ActiveTab } from './TopBar';

export interface VisualPortalsDirectoryProps {
  onNavigateTab: (tab: ActiveTab) => void;
  onJumpHomeSection?: (sectionId: string) => void;
  onOpenAiOpportunity?: () => void;
  onOpenLiveEarning?: () => void;
  onOpenFindit2070?: () => void;
  onOpenSmartBargain?: () => void;
  onOpenChat?: () => void;
  onOpenGlobalIntelligence?: () => void;
  onOpenOpportunityFoundry?: () => void;
}

interface PortalCardItem {
  id: string;
  title: string;
  description: string;
  icon: typeof Globe;
  accent: string;
  action: () => void;
}

interface PortalGroup {
  heading: string;
  subtitle: string;
  items: PortalCardItem[];
}

export function VisualPortalsDirectory({
  onNavigateTab,
  onJumpHomeSection,
  onOpenAiOpportunity,
  onOpenLiveEarning,
  onOpenFindit2070,
  onOpenSmartBargain,
  onOpenChat,
  onOpenGlobalIntelligence,
  onOpenOpportunityFoundry,
}: VisualPortalsDirectoryProps) {
  const jumpToHome = (sectionId?: string) => {
    if (onJumpHomeSection && sectionId) {
      onJumpHomeSection(sectionId);
    } else {
      onNavigateTab('marketplace');
      if (sectionId) {
        setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 180);
      }
    }
  };

  const groups: PortalGroup[] = [
    {
      heading: 'Homepage Beautiful Displays & Editorial Showcases',
      subtitle: 'One-click visit to every visual section on the live marketplace homepage.',
      items: [
        {
          id: 'home-hero',
          title: 'Marketplace Hero & Trust Display',
          description: 'Opening architectural hero, search bar, trust pillars, and live product grid.',
          icon: Home,
          accent: 'from-[#0F291E] to-[#1A4331] text-[#E2BC5B]',
          action: () => jumpToHome(),
        },
        {
          id: 'home-budget-studio',
          title: 'Live Budget & City Matcher',
          description: 'Interactive price histogram slider, city filter, instant real picks & share links.',
          icon: Sparkles,
          accent: 'from-[#133325] to-[#234C32] text-[#E2BC5B]',
          action: () => jumpToHome('budget-shop-studio'),
        },
        {
          id: 'home-shelves',
          title: 'Dynamic Shopping Shelves',
          description: 'Just Added, Trending, Best Deals, Electronics, Vehicles, Real Estate & more.',
          icon: ShoppingBag,
          accent: 'from-emerald-800 to-teal-900 text-emerald-200',
          action: () => jumpToHome('shelf-just-added'),
        },
        {
          id: 'home-pinterest',
          title: 'Pinterest Editorial Lookbook',
          description: 'Shop-the-Look visual masonry showcase gallery.',
          icon: LayoutGrid,
          accent: 'from-amber-800 to-yellow-900 text-amber-200',
          action: () => jumpToHome('pinterest-showcase'),
        },
        {
          id: 'home-spotlight',
          title: 'Trade, EV & Export Spotlight',
          description: 'Wuling EV banner, Auto News, Ethiopia Market, Origin Passport & Trade Digest.',
          icon: Car,
          accent: 'from-slate-800 to-emerald-950 text-sky-200',
          action: () => jumpToHome('trade-spotlight'),
        },
        {
          id: 'home-discover',
          title: 'Discover Ethiopia Showcase',
          description: 'Origin-verified coffee, spices, handwoven crafts, fashion & local artisans.',
          icon: Compass,
          accent: 'from-[#0E3122] to-[#3A2F12] text-[#E2BC5B]',
          action: () => jumpToHome('discover-ethiopia'),
        },
        {
          id: 'home-catalog',
          title: 'Live Full Catalog & Filters',
          description: 'Advanced search, saved alerts, price tiers, verified filter & comparison matrix.',
          icon: Sparkles,
          accent: 'from-teal-900 to-emerald-950 text-teal-200',
          action: () => jumpToHome('live-catalog'),
        },
      ],
    },
    {
      heading: 'Dedicated Vertical Hubs & Visual Portals',
      subtitle: 'Visit every specialized showcase and trade hub.',
      items: [
        {
          id: 'motors',
          title: 'Motors & Mobility Hub',
          description: 'Full visual showcase for motorcycles, EVs, and mobility gear.',
          icon: Car,
          accent: 'from-zinc-800 to-slate-900 text-amber-300',
          action: () => onNavigateTab('motors'),
        },
        {
          id: 'cars',
          title: 'Cars Showcase',
          description: 'Curated automobile listings across Addis & regional cities.',
          icon: Car,
          accent: 'from-emerald-900 to-slate-900 text-emerald-300',
          action: () => onNavigateTab('cars'),
        },
        {
          id: 'real-estate',
          title: 'Real Estate & Properties',
          description: 'Visual property listings, apartments, villas & commercial spaces.',
          icon: Building2,
          accent: 'from-stone-800 to-amber-950 text-amber-200',
          action: () => onNavigateTab('real-estate'),
        },
        {
          id: 'electronics',
          title: 'Electronics Showcase',
          description: 'Gadgets, phones, smart devices & tech inventory.',
          icon: Cpu,
          accent: 'from-indigo-950 to-slate-900 text-sky-300',
          action: () => onNavigateTab('electronics'),
        },
        {
          id: 'solar',
          title: 'Solar & Clean Energy',
          description: 'Solar kits, inverters, panels & off-grid power solutions.',
          icon: Sun,
          accent: 'from-amber-700 to-orange-900 text-yellow-200',
          action: () => onNavigateTab('solar'),
        },
        {
          id: 'arbaminch-addis',
          title: 'Arba Minch ↔ Addis Hub',
          description: 'Direct corridor trade, white honey, fruits, crafts & logistics.',
          icon: Compass,
          accent: 'from-emerald-800 to-green-950 text-[#E2BC5B]',
          action: () => onNavigateTab('arbaminch-addis'),
        },
        {
          id: 'global-hub',
          title: 'Global Commerce Hub',
          description: 'International sourcing, cross-border imports & global trade.',
          icon: Globe,
          accent: 'from-sky-900 to-slate-900 text-sky-200',
          action: () => onNavigateTab('global-hub'),
        },
        {
          id: 'wholesale',
          title: 'Wholesale & B2B RFQ Portal',
          description: 'Bulk pricing tiers, export cartons & direct supplier RFQs.',
          icon: ShoppingBag,
          accent: 'from-[#0F291E] to-[#1D3E2F] text-emerald-200',
          action: () => onNavigateTab('wholesale'),
        },
      ],
    },
    {
      heading: 'Futuristic Vision, AI & Revenue Displays',
      subtitle: 'All AI portals, earning hubs, growth centers & futuristic experiences.',
      items: [
        {
          id: 'findit-ai',
          title: 'Findit AI Portal',
          description: 'Full-screen AI shopping, sourcing & market assistant.',
          icon: Bot,
          accent: 'from-emerald-950 to-teal-900 text-[#00F0A8]',
          action: () => onNavigateTab('findit-ai'),
        },
        {
          id: 'findit-2100',
          title: 'Findit 2100 Evolution Portal',
          description: 'Signature futuristic marketplace display & innovation showcase.',
          icon: Rocket,
          accent: 'from-slate-950 to-emerald-950 text-[#E2BC5B]',
          action: () => onNavigateTab('findit-2100'),
        },
        {
          id: 'money-bridge',
          title: 'Money Bridge 2070',
          description: 'Demand-to-opportunity bridge portal & interactive showcase.',
          icon: Zap,
          accent: 'from-sky-950 to-emerald-950 text-sky-300',
          action: () => onNavigateTab('money-bridge'),
        },
        {
          id: 'money-radar',
          title: 'Money Radar BI',
          description: 'Live business intelligence & verified cash truth radar.',
          icon: Radar,
          accent: 'from-[#0B2218] to-[#233D18] text-[#E2BC5B]',
          action: () => onNavigateTab('money-radar'),
        },
        {
          id: 'ai-command',
          title: 'AI Command Center',
          description: 'Orchestrated commerce agents & human approval controls.',
          icon: Sparkles,
          accent: 'from-emerald-900 to-zinc-900 text-amber-300',
          action: () => onNavigateTab('ai-command'),
        },
        {
          id: 'growth-command',
          title: 'Growth & Revenue Command',
          description: 'Seller acquisition, conversion pipelines & revenue ops.',
          icon: TrendingUp,
          accent: 'from-emerald-900 to-teal-950 text-emerald-300',
          action: () => onNavigateTab('growth-command'),
        },
        {
          id: 'earn-with-findit',
          title: 'Earn With Findit (80/20)',
          description: 'Referral promoter dashboard & share-and-earn hub.',
          icon: Wallet,
          accent: 'from-green-900 to-emerald-950 text-green-300',
          action: () => onNavigateTab('earn-with-findit'),
        },
        {
          id: 'request-anything',
          title: 'Request Anything AI Engine',
          description: 'Buyer demand intake & AI supplier matching portal.',
          icon: Sparkles,
          accent: 'from-amber-900 to-[#0F291E] text-[#E2BC5B]',
          action: () => onNavigateTab('request-anything'),
        },
        {
          id: 'first-money',
          title: 'First Money & Hunter Portal',
          description: 'Live commercial leads & opportunity hunter workspace.',
          icon: Wallet,
          accent: 'from-amber-800 to-stone-900 text-amber-200',
          action: () => onNavigateTab('first-money'),
        },
        {
          id: 'deal-connector',
          title: 'AI Deal Connector',
          description: 'Automated buyer-seller matching & deal tracking.',
          icon: Handshake,
          accent: 'from-teal-900 to-slate-900 text-teal-200',
          action: () => onNavigateTab('deal-connector'),
        },
        {
          id: 'global-brokers',
          title: 'Global AI Brokers',
          description: 'Three-broker cross-border sourcing & deal desk.',
          icon: Globe,
          accent: 'from-cyan-950 to-slate-900 text-cyan-200',
          action: () => onNavigateTab('global-brokers'),
        },
        {
          id: 'launch',
          title: 'Launch Campaign Portal',
          description: 'Campaign assets, featured drops & growth broadcasts.',
          icon: Megaphone,
          accent: 'from-rose-950 to-stone-900 text-rose-200',
          action: () => onNavigateTab('launch'),
        },
        {
          id: 'traffic',
          title: 'Traffic & Growth Hub',
          description: 'Organic search, social sharing & traffic growth hub.',
          icon: TrendingUp,
          accent: 'from-emerald-950 to-slate-900 text-emerald-200',
          action: () => onNavigateTab('traffic'),
        },
        {
          id: 'sponsor',
          title: 'Sponsor Portal',
          description: 'Brand sponsorship placements & featured partner packages.',
          icon: Megaphone,
          accent: 'from-yellow-900 to-stone-900 text-yellow-200',
          action: () => onNavigateTab('sponsor'),
        },
        {
          id: 'trust',
          title: 'Trust & Safety Portal',
          description: 'Escrow protection, seller verification & dispute center.',
          icon: ShieldCheck,
          accent: 'from-emerald-900 to-slate-900 text-emerald-300',
          action: () => onNavigateTab('trust'),
        },
      ],
    },
    {
      heading: 'Global Divisions (10 Divisions)',
      subtitle: 'Direct visit to every FINDIT Global division.',
      items: [
        { id: 'jobs', title: 'Jobs & Careers', description: 'Local & remote opportunities.', icon: Briefcase, accent: 'from-slate-800 to-slate-900 text-sky-200', action: () => onNavigateTab('jobs') },
        { id: 'learn', title: 'Learn Academy', description: 'Courses, skills & guides.', icon: GraduationCap, accent: 'from-indigo-900 to-slate-900 text-indigo-200', action: () => onNavigateTab('learn') },
        { id: 'sports', title: 'Sports Hub', description: 'Scores, gear & community.', icon: Trophy, accent: 'from-emerald-900 to-slate-900 text-emerald-200', action: () => onNavigateTab('sports') },
        { id: 'digital-store', title: 'Digital Store', description: 'Templates, software & e-goods.', icon: Cpu, accent: 'from-cyan-900 to-slate-900 text-cyan-200', action: () => onNavigateTab('digital-store') },
        { id: 'social', title: 'Social Feed', description: 'Community stories & sellers.', icon: Users, accent: 'from-teal-900 to-slate-900 text-teal-200', action: () => onNavigateTab('social') },
        { id: 'play', title: 'Play Hub', description: 'Interactive media & games.', icon: Play, accent: 'from-fuchsia-950 to-slate-900 text-fuchsia-200', action: () => onNavigateTab('play') },
        { id: 'creator', title: 'Creator Studio', description: 'Seller & creator storefronts.', icon: Sparkles, accent: 'from-amber-900 to-slate-900 text-amber-200', action: () => onNavigateTab('creator') },
        { id: 'services', title: 'Local Services', description: 'Verified pros & bookings.', icon: Handshake, accent: 'from-green-900 to-slate-900 text-green-200', action: () => onNavigateTab('services') },
        { id: 'intelligence', title: 'Intelligence Hub', description: 'Market insights & trends.', icon: Radar, accent: 'from-slate-900 to-emerald-950 text-[#E2BC5B]', action: () => onNavigateTab('intelligence') },
      ],
    },
  ];

  const modalShortcuts = [
    onOpenFindit2070 && { label: 'Open Findit 2070 Vision', action: onOpenFindit2070, icon: Rocket },
    onOpenAiOpportunity && { label: 'Open AI Opportunity Engine', action: onOpenAiOpportunity, icon: Sparkles },
    onOpenLiveEarning && { label: 'Open Live Earning Modal', action: onOpenLiveEarning, icon: Wallet },
    onOpenOpportunityFoundry && { label: 'Open Opportunity Foundry', action: onOpenOpportunityFoundry, icon: Zap },
    onOpenGlobalIntelligence && { label: 'Open Global Intelligence', action: onOpenGlobalIntelligence, icon: Globe },
    onOpenSmartBargain && { label: 'Open Smart Bargain', action: onOpenSmartBargain, icon: Handshake },
    onOpenChat && { label: 'Open Buyer/Seller Chat', action: onOpenChat, icon: MessageSquare },
  ].filter(Boolean) as Array<{ label: string; action: () => void; icon: typeof Sparkles }>;

  return (
    <div className="space-y-6">
      {modalShortcuts.length > 0 && (
        <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-4 sm:p-5 border border-[#C59B38]/35 space-y-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
              Instant Interactive Overlays &amp; Vision Windows
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold">
              Launch Any Special Display Directly
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {modalShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#C59B38] hover:text-[#0B110E] border border-white/20 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.heading} className="space-y-3">
          <div className="border-b border-[#E3DDD0] dark:border-[#24342C] pb-2">
            <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              {group.heading}
            </h3>
            <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">{group.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className="group text-left rounded-2xl overflow-hidden bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38] shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col"
                >
                  <div className={`px-4 py-3 bg-gradient-to-r ${item.accent} flex items-center justify-between`}>
                    <Icon className="w-5 h-5" />
                    <ArrowUpRight className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                  <div className="p-3.5 space-y-1 flex-1">
                    <p className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#5A635D] dark:text-[#A3B1A8] leading-snug">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
