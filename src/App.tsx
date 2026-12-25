import {
  Bot,
  CheckCircle2,
  ChevronDown,
  Heart,
  Home,
  LayoutGrid,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Send,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeLiveCategoryCounts,
  mergeCatalogProducts,
  useFirestoreProducts,
} from './lib/useFirestoreProducts';
import { AdminConsole } from './components/AdminConsole';
import { OwnerControlCenter } from './components/OwnerControlCenter';
import { ProjectFilesCenter } from './components/ProjectFilesCenter';
import { SubmitImportCenter, type SubmitImportTab } from './components/SubmitImportCenter';
import {
  dismissAdminWriteError,
  subscribeAdminWriteErrors,
  type AdminWriteErrorEvent,
} from './lib/adminErrorBus';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection, CategoriesDirectoryView } from './components/CatalogSection';
import { ArbaMinchAddisHub } from './components/ArbaMinchAddisHub';
import { ChatDrawer } from './components/ChatDrawer';
import { ClientOutreachDockedTab, ClientOutreachSidePanel } from './components/ClientOutreachSidePanel';
import { FastRegisterModal } from './components/FastRegisterModal';
import { FinditAiPortal } from './components/FinditAiPortal';
import { Findit2100EvolutionPortal } from './components/Findit2100EvolutionPortal';
import { GrowthTrafficHub } from './components/GrowthTrafficHub';
import { LaunchCampaignPortal } from './components/LaunchCampaignPortal';
import { LockDealModal, type LockDealTarget } from './components/LockDealModal';
import { PaidMonetizationModal } from './components/PaidMonetizationModal';
import { PolicyModal, type PolicyTab } from './components/PolicyModal';
import { PostListingModal } from './components/PostListingModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { SellerPortal } from './components/SellerPortal';
import { SideBrowseDrawer, SideBrowseEdgeTab } from './components/SideBrowseDrawer';
import { SmartBargainModal, type SmartBargainTarget } from './components/SmartBargainModal';
import { BrandMark, TopBar, type ActiveTab } from './components/TopBar';
import { TrustAndSafetyPortal } from './components/TrustAndSafetyPortal';
import { WholesalePortal } from './components/WholesalePortal';
import { MoneyRadarPortal } from './components/MoneyRadarPortal';
import { GrowthRevenueCommandCenter } from './components/GrowthRevenueCommandCenter';
import { AiCommandCenter } from './components/AiCommandCenter';
import { MoneyHunterAiWidget } from './components/MoneyHunterAiWidget';
import { SponsorInquiryModal } from './components/SponsorInquiryModal';
import { MotorsPortal } from './components/MotorsPortal';
import { MotorExchangePortal } from './components/MotorExchangePortal';
import { MotorcyclesSupermarketPortal } from './components/MotorcyclesSupermarketPortal';
import { ArbaMinchPartsPortal, type ArbaMinchTab } from './components/ArbaMinchPartsPortal';
import { JijiMotorcycleScoutPortal } from './components/JijiMotorcycleScoutPortal';
import { MotorPartsUniversePortal } from './components/MotorPartsUniversePortal';
import { Findit2070AutonomousPortal } from './components/Findit2070AutonomousPortal';
import { FinditCashflowFirstPortal } from './components/FinditCashflowFirstPortal';
import { FinditAiCorporationPortal } from './components/FinditAiCorporationPortal';
import { FinditEmpirePortal } from './components/FinditEmpirePortal';
import { FinditCivilizationPortal } from './components/FinditCivilizationPortal';
import { FinditInfinityPortal } from './components/FinditInfinityPortal';
import { FinditAiWorldPortal } from './components/FinditAiWorldPortal';
import { FinditVentureFoundryPortal } from './components/FinditVentureFoundryPortal';
import { FinditPropertyGuardianPortal } from './components/FinditPropertyGuardianPortal';
import { GlobalWealthEcosystemPortal } from './components/GlobalWealthEcosystemPortal';
import { DesireToRevenuePortal } from './components/desire/DesireToRevenuePortal';
import { trackD2REvent } from './services/firestoreDesireToRevenue';
import { MoneyEngine2070Portal, type MoneyEngineTab } from './components/MoneyEngine2070Portal';
import { PaidTasksPortal, type PaidTasksTab } from './components/PaidTasksPortal';
import { CarsPortal } from './components/CarsPortal';
import { RealEstatePortal } from './components/RealEstatePortal';
import { ElectronicsPortal } from './components/ElectronicsPortal';
import { SolarIndustrialPortal } from './components/SolarIndustrialPortal';
import { DiscoveryDetailModal } from './components/DiscoveryDetailModal';
import { GlobalEcosystemHub } from './components/global/GlobalEcosystemHub';
import { UniversalSearchView } from './components/global/UniversalSearchView';
import { UniversalAccountPortal } from './components/global/UniversalAccountPortal';
import { FinditJobsPortal } from './components/global/FinditJobsPortal';
import { FinditLearnPortal } from './components/global/FinditLearnPortal';
import { FinditSportsPortal } from './components/global/FinditSportsPortal';
import { FinditDigitalStorePortal } from './components/global/FinditDigitalStorePortal';
import { FinditSocialPortal } from './components/global/FinditSocialPortal';
import { FinditPlayPortal } from './components/global/FinditPlayPortal';
import { FinditCreatorPortal } from './components/global/FinditCreatorPortal';
import { FinditServicesPortal } from './components/global/FinditServicesPortal';
import { FinditIntelligencePortal } from './components/global/FinditIntelligencePortal';
import { EarnWithFinditPortal } from './components/EarnWithFinditPortal';
import { RequestAnythingPortal } from './components/RequestAnythingPortal';
import { FinditAiOpportunityPortal } from './components/FinditAiOpportunityPortal';
import { MarketplaceGrowthSuite } from './components/MarketplaceGrowthSuite';
import { ExitIntentDealsPrompt } from './components/SmartDiscoveryEnhancements';
import { SellerMiniStorefront, cacheListingsForDataSaver } from './components/NextGenMarketplaceFeatures';
import { LiveEarningEnginePortal } from './components/LiveEarningEnginePortal';
import { Findit2070Portal } from './components/Findit2070Portal';
import { GlobalIntelligencePortal } from './components/GlobalIntelligencePortal';
import { OpportunityFoundryPortal } from './components/OpportunityFoundryPortal';
import { MoneyBridge2070Page } from './components/MoneyBridge2070Page';
import { FirstMoneyHunterPortal } from './components/FirstMoneyHunterPortal';
import { ShareableOpportunityPage } from './components/ShareableOpportunityPage';
import { DealConnectorPortal } from './components/DealConnectorPortal';
import { ThreeBrokerNetworkPortal } from './components/ThreeBrokerNetworkPortal';
import { SmartInterfacePersonalizationModal } from './components/SmartInterfacePersonalizationModal';
import {
  loadUserInterfacePreferences,
  saveUserInterfacePreferences,
} from './lib/interfacePersonalization';
import type { InterfacePreferences } from './types/interfacePersonalization';
import { CURATED_BEST_SELLERS } from './data/curatedBestSellers';
import { GLOBAL_DIVISIONS_CATALOG } from './data/globalDivisions';
import type { GlobalDivisionConfig, GlobalDivisionSlug } from './types/globalPlatform';
import type { DiscoveryItem } from './types/discovery';
import {
  dismissAnalyticsNotice,
  getAnalyticsConsent,
  getAnalyticsSessionId,
  hasAnalyticsConsentBannerBeenDismissed,
  initFirebaseAnalyticsIfAvailable,
  sendEngagementPing,
  setAnalyticsConsent,
  trackFirstPartyAndGa4Event,
  type ConsentLevel,
} from './lib/analytics';
import { onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, testConnection } from './lib/firebase';
import { getSupabaseConfigError, isSupabaseConfigured, supabase } from './lib/supabase';
import { applyDynamicSeo } from './lib/seo';
import { isStaticApiOffline, safeFetchJson } from './lib/safeFetch';
import { FINDIT_DEPARTMENTS } from './lib/catalogSchema';
import {
  getCloudUserAndSellerProfile,
  saveCloudSellerApplication,
  saveCloudUser,
} from './services/firestoreMarketplace';
import {
  fetchSupabaseCatalogCounts,
  fetchSupabaseListings,
  getCurrentSupabaseSessionAndProfile,
  signOutSupabase,
} from './services/supabaseMarketplace';
import { ADMIN_PHONE_LOCAL, COPY, openDirectChat, SUPPORT_EMAIL, SUPPORT_PHONE } from './lib/i18n';
import type {
  CartItem,
  Category,
  CurrencyCode,
  GatewayStatus,
  LanguageCode,
  MarketplaceUser,
  Product,
} from './types/marketplace';

const ALL_VALID_TABS: ActiveTab[] = [
  'marketplace',
  'categories',
  'motor-exchange',
  'arba-minch-parts',
  'motor-parts-universe',
  'jiji-scout',
  'findit-2070-engine',
  'findit-empire',
  'findit-civilization',
  'findit-infinity',
  'findit-ai-world',
  'findit-venture-foundry',
  'property',
  'wealth-ecosystem',
  'smart-solutions',
  'cashflow-first',
  'ai-corporation',
  'motorcycles-spare-parts',
  'inventory-manager',
  'money-engine',
  'paid-tasks',
  'motors',
  'cars',
  'real-estate',
  'electronics',
  'solar',
  'findit-ai',
  'wholesale',
  'sell',
  'owner',
  'admin',
  'project-files',
  'money-radar',
  'launch',
  'arbaminch-addis',
  'findit-2100',
  'traffic',
  'trust',
  'global-hub',
  'global-search',
  'account',
  'jobs',
  'social',
  'learn',
  'play',
  'sports',
  'digital-store',
  'creator',
  'services',
  'intelligence',
  'growth-command',
  'ai-command',
  'sponsor',
  'earn-with-findit',
  'request-anything',
  'money-bridge',
  'first-money',
  'deal-connector',
  'global-brokers',
  'growth-suite',
  'seller-shop',
];

const PUBLIC_SEO_TAB_META: Record<string, { title: string; description: string }> = {
  'motor-exchange': {
    title: 'FINDIT Motor Exchange 2070 · Motorcycles, Electric Bikes, Bajaj & Gear | Ethio Find It',
    description:
      'Shop sport, street, commuter, touring, adventure, off-road, electric motorcycles, scooters, three-wheelers, spare parts, helmets, and certified repair services across Ethiopia.',
  },
  'arba-minch-parts': {
    title: 'Arba Minch Motor Parts Distribution · 50 Categories Wholesale & Retail | Ethio Find It',
    description:
      '1,050+ distinct motorcycle spare part SKUs in Arba Minch, Ethiopia. Verified compatibility for Bajaj, TVS, Yamaha, Honda, Suzuki, Lifan & Electric bikes with 3-tier pricing and 10 Southern Ethiopia routes.',
  },
  'motor-parts-universe': {
    title: 'FINDIT Motor Parts Universe · Every Part. Every Brand. Every Connection.',
    description:
      'Comprehensive Ethiopian motorcycle spare-parts catalog across 12 departments, 144 part categories, 15 brands, verified supplier registry, and fitment tracking.',
  },
  'jiji-scout': {
    title: 'FINDIT Live Motorcycle Scout · Rolling 30-Day Discovery | Ethio Find It',
    description:
      'Compliant rolling 30-day motorcycle and scooter discovery, attribution, opportunities, and authorized seller intake across Ethiopia.',
  },
  'findit-2070-engine': {
    title: 'FINDIT 2070 · Autonomous Global Opportunity & Revenue Engine',
    description:
      'Ten controlled-autonomy intelligence agents discovering real demand, verified suppliers, consented leads, and verified Ethiopian & global revenue.',
  },
  'cashflow-first': {
    title: 'FINDIT Cashflow First · Personal Wealth Accelerator',
    description:
      'Shortest realistic paths from existing skills, no-inventory supplier connections, and pre-validated demand to actual collected revenue.',
  },
  'ai-corporation': {
    title: 'FINDIT GLOBAL AI CORPORATION · Executive Workforce & Revenue Command',
    description:
      'Self-operating AI corporation led by 10 C-Suite AI executives across 9 departments targeting global sales, verified USD revenue, and marketplace growth.',
  },
  'findit-empire': {
    title: 'FINDIT EMPIRE · Global Business Creation, Ownership & Operations Network',
    description:
      'Second child platform inside FINDIT turning verified FINDIT 2070 opportunities into governed, measurable businesses across 12 operating departments.',
  },
  'findit-civilization': {
    title: 'FINDIT CIVILIZATION · Global Knowledge, Research & Invention Network',
    description:
      'Knowledge and innovation intelligence child platform spanning 12 departments, 14 research disciplines, invention lab, and open curriculum.',
  },
  'findit-infinity': {
    title: 'FINDIT ∞ · The World Engine (Child No. 3)',
    description:
      'Third independent child platform uniting the Living Global Economic Map, System Creation Factory, Ten Fundamental Powers, and Global Governance.',
  },
  'findit-ai-world': {
    title: 'FINDIT AI WORLD · Wealth Creation & Intelligent Parenthood (Child No. 4)',
    description:
      'Fourth smart child inside FINDIT transforming verified marketplace demand into measurable revenue through Children A–J and owner-governed descendants.',
  },
  'findit-venture-foundry': {
    title: 'FINDIT VENTURE FOUNDRY · Zero-Upfront Commercial Venture Builder (Child No. 5)',
    description:
      'Fifth smart child transforming verified market demand into consent-backed operational businesses, starting with zero-upfront motorcycle & spare-parts sourcing.',
  },
  property: {
    title: 'PROPERTY & ASSETS · FINDIT Personal Wealth & Asset Empire (Child No. 6)',
    description:
      'Owner-protected 19-section global wealth management platform, zero-capital acquisition engine, Acquisition Fund, and permanent register.',
  },
  'wealth-ecosystem': {
    title: "WEALTH 8–∞ · Owner's Command Center & Children 8 to Infinity | FINDIT",
    description:
      'Global Capital & Treasury, Trade, Infrastructure & Energy, IP Empire, Distribution, R&D, Enterprise Builder, Risk Protection, and Infinite Specialization Engine.',
  },
  'smart-solutions': {
    title: 'FINDIT SMART SOLUTIONS · Customer Desire-to-Revenue Engine',
    description:
      "Tell us what you need. We'll help you find the right solution with honest comparisons, 10-part guides, Seller Success tools, and real conversion analytics.",
  },
  'money-engine': {
    title: 'FINDIT MONEY ENGINE 2070 · Discover Opportunities, Connect People & Generate Revenue',
    description:
      'Discover real opportunities across 15 Ethiopian sectors, connect buyers with verified suppliers, prepare quotations, and track verified ETB revenue.',
  },
  'paid-tasks': {
    title: 'PAID TASKS & JOBS HUB · Real Ethiopian & Global Earning Sites | FINDIT ETHIO',
    description:
      'Browse real Ethiopian and global paid task websites or upload your own paid task with a small transparent finder commission.',
  },
  'motorcycles-spare-parts': {
    title: 'MOTORCYCLES & SPARE PARTS Supermarket · 30 Categories & 19 Brands | Ethio Find It',
    description:
      'Search 1,200+ OEM & aftermarket motorcycle spare parts across 30 categories and 19 manufacturers including Bajaj, TVS, Honda, Yamaha, Suzuki, KTM, BMW & EVs in Ethiopia.',
  },
  'inventory-manager': {
    title: 'CHATGPT — FINDIT INVENTORY MANAGER · Autonomous Inventory Growth Command | Ethio Find It',
    description:
      'Autonomous inventory discovery, deduplication, compatibility indexing, and supplier approval dashboard for FINDIT ETHIO.',
  },
  'global-hub': {
    title: 'FINDIT GLOBAL · 10 Divisions & 100 Capabilities | Ethio Find It',
    description:
      'Explore 10 integrated divisions on FINDIT GLOBAL: Market, Jobs, Social, Learn, Play, Sports, Digital Store, Creator, Services, and AI Intelligence.',
  },
  jobs: {
    title: 'Jobs in Ethiopia & Remote Global Careers | FINDIT JOBS — Ethio Find It',
    description:
      'Browse verified Addis Ababa, Ethiopian regional, and remote global jobs, skilled trades, internships, and AI interview coaching.',
  },
  learn: {
    title: 'Online Academies, Tech & Business Courses | FINDIT LEARN — Ethio Find It',
    description:
      'Enroll in software engineering, solar tech, agribusiness, and digital commerce courses with tracked progress and certificates.',
  },
  services: {
    title: 'Verified Local & B2B Services in Ethiopia | FINDIT SERVICES',
    description:
      'Book vetted engineers, solar installers, legal translators, logistics teams, and home specialists across Ethiopia.',
  },
  'digital-store': {
    title: 'Verified Software, Templates & Digital Tools | FINDIT DIGITAL STORE',
    description:
      'Discover Amharic-ready POS tools, mobile utilities, templates, and official software links curated for Ethiopian businesses.',
  },
  sports: {
    title: 'Ethiopian & Global Football, Athletics & Club Hub | FINDIT SPORTS',
    description:
      'Follow Ethiopian athletics, Premier League club headlines, fixtures, and verified fan discussions.',
  },
  creator: {
    title: 'Creator Thumbnail Studio & Stock Media | FINDIT CREATOR',
    description:
      'Design 1280x720 HD YouTube & social thumbnails in-browser and source Ethiopian stock media and brand collaborations.',
  },
  play: {
    title: 'Interactive Trivia, Strategy & Play Hub | FINDIT PLAY',
    description:
      'Play instant browser trivia and strategy games alongside curated Android and esports tournaments.',
  },
  social: {
    title: 'Community Forums, Stories & Trade Groups | FINDIT SOCIAL',
    description:
      'Connect with verified Ethiopian entrepreneurs, buyers, creators, and regional trade communities.',
  },
  intelligence: {
    title: 'FINDIT AI Copilot & Business Intelligence | Ethio Find It',
    description:
      'Run bilingual Amharic and English market research, product sourcing, and pricing intelligence with human review.',
  },
  motors: {
    title: 'Motorcycles, Bajaj & Spare Parts in Ethiopia | Ethio Find It Motors',
    description:
      'Compare Bajaj Boxer, TVS Apache, Pulsar motorcycles, and genuine engine spare parts with upfront ETB prices.',
  },
  cars: {
    title: 'Cars, Electric SUVs & Automotive Spares in Ethiopia | Ethio Find It',
    description:
      'Shop verified EVs, sedans, pickups, commercial fleets, and OEM spare parts across Addis Ababa and Ethiopia.',
  },
  'real-estate': {
    title: 'Homes, Apartments & Commercial Real Estate Ethiopia | Ethio Find It',
    description:
      'Explore verified apartments, villas, commercial buildings, and land listings in Addis Ababa, Hawassa, and Bahir Dar.',
  },
  electronics: {
    title: 'Smartphones, Laptops & Studio Electronics Ethiopia | Ethio Find It',
    description:
      'Compare verified iPhones, ultrabooks, smart TVs, and studio gear with upfront ETB pricing and warranty info.',
  },
  solar: {
    title: 'Solar Panels, Inverters & Industrial Power Ethiopia | Ethio Find It',
    description:
      'Source lithium battery banks, hybrid inverters, generators, and agricultural machinery across Ethiopia.',
  },
  wholesale: {
    title: 'Ethiopian Wholesale & B2B Export Sourcing | Ethio Find It',
    description:
      'Request wholesale RFQ quotes for Yirgacheffe coffee, white honey, solar hardware, and bulk cartons.',
  },
  sponsor: {
    title: 'Advertise & Sponsor on FINDIT ETHIO | Media Kit & Rate Card',
    description:
      'Reach Ethiopian retail shoppers, B2B importers, and diaspora buyers with transparent, telemetry-backed sponsorships.',
  },
  'earn-with-findit': {
    title: 'EARN WITH FINDIT — 80/20 Share & Earn Referral Marketplace | Ethio Find It',
    description:
      'Generate trackable referral links for verified Ethiopian marketplace listings and earn 80% of seller-funded commissions on delivered orders.',
  },
  'request-anything': {
    title: "FINDIT Request Anything — Can't Find What You Need? Let AI Find It",
    description:
      'Submit any product or wholesale sourcing request for free. FINDIT AI matches verified sellers, compares quotes, and finds global suppliers.',
  },
  'money-bridge': {
    title: 'FINDIT MONEY BRIDGE 2070 — Turn Every Unfulfilled Demand Into a Commercial Opportunity',
    description:
      'Capture any unfulfilled buyer demand worldwide, discover real marketplace & global suppliers, score opportunity economics, and track verified commission pipelines.',
  },
  'first-money': {
    title: 'NEXT CUSTOMER HUNTER & FIRST MONEY ENGINE | Ethio Find It',
    description:
      'Find a Need, Find a Supplier, Close a Deal. Verified Ethiopian & global commission opportunities, shareable inquiry pages, and authoritative payment tracking.',
  },
  'deal-connector': {
    title: 'AI DEAL CONNECTOR 2070 · Find Buyers, Connect Sellers, Earn Commissions | Ethio Find It',
    description:
      'Match real buyer requirements against verified Ethiopian sellers, track the 10-stage pipeline, and audit verified commission payouts.',
  },
  'global-brokers': {
    title: 'GLOBAL AI BROKERS · FINDIT Three-Broker Network 2070 | Ethio Find It',
    description:
      'Autonomous Global Scout, Customer Hunter, and Global Deal Broker turning international supply and demand into verified commissions.',
  },
};

function resolveOpportunitySlugFromPath(pathname: string): string | null {
  if (!pathname.startsWith('/opportunity/')) return null;
  const raw = decodeURIComponent(pathname.slice('/opportunity/'.length).replace(/\/+$/, '')).toLowerCase();
  return /^[a-z0-9\-]+$/.test(raw) ? raw : null;
}

function resolveTabFromLocation(pathname: string, search: string): ActiveTab {
  const cleanSlug = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (cleanSlug === 'owner' || cleanSlug === 'owner-control') return 'owner';
  if (cleanSlug === 'motor-exchange/parts' || cleanSlug.startsWith('motor-exchange/parts/')) return 'arba-minch-parts';
  if (cleanSlug === 'motor-parts-universe' || cleanSlug.startsWith('motor-parts-universe/')) return 'motor-parts-universe';
  if (cleanSlug === 'motorcycles-scout' || cleanSlug === 'jiji-scout' || cleanSlug.startsWith('motorcycles-scout/')) return 'jiji-scout';
  if (cleanSlug === 'findit-2070-engine' || cleanSlug.startsWith('findit-2070-engine/')) return 'findit-2070-engine';
  if (cleanSlug === 'findit-empire' || cleanSlug === 'empire' || cleanSlug.startsWith('findit-empire/')) return 'findit-empire';
  if (cleanSlug === 'findit-civilization' || cleanSlug === 'civilization' || cleanSlug.startsWith('findit-civilization/')) return 'findit-civilization';
  if (cleanSlug === 'findit-infinity' || cleanSlug === 'infinity' || cleanSlug === 'world-engine' || cleanSlug.startsWith('findit-infinity/')) return 'findit-infinity';
  if (cleanSlug === 'findit-ai-world' || cleanSlug === 'ai-world' || cleanSlug.startsWith('findit-ai-world/')) return 'findit-ai-world';
  if (cleanSlug === 'findit-venture-foundry' || cleanSlug === 'venture-foundry' || cleanSlug.startsWith('findit-venture-foundry/')) return 'findit-venture-foundry';
  if (
    cleanSlug === 'property' ||
    cleanSlug === 'property-assets' ||
    cleanSlug === 'findit-property-guardian' ||
    cleanSlug === 'property-guardian' ||
    cleanSlug.startsWith('property/') ||
    cleanSlug.startsWith('property-assets/')
  ) {
    return 'property';
  }
  if (
    cleanSlug === 'wealth-ecosystem' ||
    cleanSlug === 'command-center' ||
    cleanSlug === 'children-8-infinity' ||
    cleanSlug.startsWith('wealth-ecosystem/')
  ) {
    return 'wealth-ecosystem';
  }
  if (
    cleanSlug === 'smart-solutions' ||
    cleanSlug === 'desire-to-revenue' ||
    cleanSlug.startsWith('smart-solutions/')
  ) {
    return 'smart-solutions';
  }
  if (cleanSlug === 'cashflow-first' || cleanSlug.startsWith('cashflow-first/')) return 'cashflow-first';
  if (
    cleanSlug === 'ai-corporation' ||
    cleanSlug === 'ai-cor' ||
    cleanSlug === 'corp' ||
    cleanSlug.startsWith('ai-corporation/') ||
    cleanSlug.startsWith('ai-cor/')
  ) {
    return 'ai-corporation';
  }
  if (cleanSlug === 'motor' || cleanSlug === 'motor-exchange' || cleanSlug.startsWith('motor-exchange/')) return 'motor-exchange';
  if (cleanSlug === 'motorcycles-spare-parts' || cleanSlug.startsWith('motorcycles-spare-parts/')) return 'motorcycles-spare-parts';
  if (cleanSlug === 'inventory-manager') return 'inventory-manager';
  if (cleanSlug === 'money-engine' || cleanSlug.startsWith('money-engine/')) return 'money-engine';
  if (cleanSlug === 'paid-tasks' || cleanSlug.startsWith('paid-tasks/')) return 'paid-tasks';
  if (cleanSlug === 'project-files' || cleanSlug === 'admin/project-files') return 'project-files';
  if (cleanSlug === 'admin/money-radar') return 'money-radar';
  if (cleanSlug === 'admin/growth-command') return 'growth-command';
  if (cleanSlug === 'ai-command' || cleanSlug === 'admin/ai-command') return 'ai-command';
  if (cleanSlug === 'earn-with-findit') return 'earn-with-findit';
  if (cleanSlug === 'request-anything') return 'request-anything';
  if (cleanSlug === 'money-bridge') return 'money-bridge';
  if (cleanSlug === 'first-money' || cleanSlug === 'next-customer-hunter' || cleanSlug === 'my-first-payment') {
    return 'first-money';
  }
  if (cleanSlug === 'deal-connector') return 'deal-connector';
  if (cleanSlug === 'global-brokers') return 'global-brokers';
  if (cleanSlug === 'sponsor') return 'sponsor';
  if (cleanSlug === 'growth-suite' || cleanSlug === 'growth-100') return 'growth-suite';
  if (cleanSlug.startsWith('shop/')) return 'seller-shop';
  if (cleanSlug && PUBLIC_SEO_TAB_META[cleanSlug]) {
    return cleanSlug as ActiveTab;
  }
  const urlTab = new URLSearchParams(search).get('tab');
  if (urlTab && ALL_VALID_TABS.includes(urlTab as ActiveTab)) {
    return urlTab as ActiveTab;
  }
  return 'marketplace';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    try {
      return resolveTabFromLocation(window.location.pathname || '/', window.location.search || '');
    } catch {
      return 'marketplace';
    }
  });
  const [activeSellerSlug, setActiveSellerSlug] = useState<string>(() => {
    try {
      const clean = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      return clean.toLowerCase().startsWith('shop/') ? decodeURIComponent(clean.slice(5)) : '';
    } catch {
      return '';
    }
  });
  const [opportunitySlug, setOpportunitySlug] = useState<string | null>(() => {
    try {
      return resolveOpportunitySlugFromPath(window.location.pathname || '/');
    } catch {
      return null;
    }
  });
  const [motorRouteCategory, setMotorRouteCategory] = useState<string>(() => {
    try {
      const p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      if (p.toLowerCase().startsWith('motor-exchange/category/')) {
        return decodeURIComponent(p.slice('motor-exchange/category/'.length));
      }
      return 'all';
    } catch {
      return 'all';
    }
  });
  const [motorRouteSlug, setMotorRouteSlug] = useState<string | null>(() => {
    try {
      const p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      const low = p.toLowerCase();
      if (
        low.startsWith('motor-exchange/') &&
        !low.startsWith('motor-exchange/category/') &&
        low !== 'motor-exchange/parts' &&
        !low.startsWith('motor-exchange/parts/')
      ) {
        return decodeURIComponent(p.slice('motor-exchange/'.length));
      }
      return null;
    } catch {
      return null;
    }
  });
  const [ampInitialTab, setAmpInitialTab] = useState<ArbaMinchTab>('catalog');
  const [moneyEngineInitialTab, setMoneyEngineInitialTab] = useState<MoneyEngineTab>('mission');
  const [paidTasksInitialTab, setPaidTasksInitialTab] = useState<PaidTasksTab>('platforms');
  const [ampCitySlug, setAmpCitySlug] = useState<string | null>(() => {
    try {
      const p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      if (p.toLowerCase().startsWith('motor-exchange/parts/location/')) {
        return decodeURIComponent(p.slice('motor-exchange/parts/location/'.length));
      }
      return null;
    } catch {
      return null;
    }
  });
  const [ampProductSlug, setAmpProductSlug] = useState<string | null>(() => {
    try {
      const p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      const low = p.toLowerCase();
      if (
        low.startsWith('motor-exchange/parts/') &&
        !low.startsWith('motor-exchange/parts/location/')
      ) {
        return decodeURIComponent(p.slice('motor-exchange/parts/'.length));
      }
      return null;
    } catch {
      return null;
    }
  });
  const [supermarketCatSlug, setSupermarketCatSlug] = useState<string | null>(() => {
    try {
      const p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      if (p.toLowerCase().startsWith('motorcycles-spare-parts/category/')) {
        return decodeURIComponent(p.slice('motorcycles-spare-parts/category/'.length));
      }
      return null;
    } catch {
      return null;
    }
  });
  const [supermarketProdSlug, setSupermarketProdSlug] = useState<string | null>(() => {
    try {
      const p = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '');
      if (
        p.toLowerCase().startsWith('motorcycles-spare-parts/') &&
        !p.toLowerCase().startsWith('motorcycles-spare-parts/category/')
      ) {
        return decodeURIComponent(p.slice('motorcycles-spare-parts/'.length));
      }
      return null;
    } catch {
      return null;
    }
  });
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [currency, setCurrency] = useState<CurrencyCode>('ETB');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('findit_theme_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [rates, setRates] = useState<{ USD: number; EUR: number }>({ USD: 125, EUR: 135 });
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus>({
    geminiConfigured: false,
    telebirrAutomated: false,
    chapaAutomated: false,
    stripeAutomated: false,
    stripeWebhookConfigured: false,
    emailConfigured: false,
    smsOtpConfigured: false,
    adminPasscodeEnvConfigured: false,
    adminClaimed: false,
  });

  // Session state held in React memory & sessionStorage (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<MarketplaceUser | null>(null);

  const handleAuthSessionSuccess = useCallback((token: string, nextUser: MarketplaceUser) => {
    setAuthToken(token);
    setUser(nextUser);
    try {
      sessionStorage.setItem('ethiofindit_auth_token_v1', token);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Catalog & filters
  const [categories, setCategories] = useState<Category[]>([]);
  const [apiProducts, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const { liveProducts: liveFirestoreProducts } = useFirestoreProducts();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [originFilter, setOriginFilter] = useState<
    'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved'
  >('all');
  const [maxUsdTier, setMaxUsdTier] = useState<number | null>(null);
  const [cityFilter, setCityFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [minPriceEtb, setMinPriceEtb] = useState('');
  const [maxPriceEtb, setMaxPriceEtb] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [initialCoupon, setInitialCoupon] = useState('');

  // Shopping state
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('findit_cart_v1') || '[]');
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('findit_wishlist_v1') || '[]');
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('findit_recent_v1') || '[]');
    } catch {
      return [];
    }
  });

  // Drawers & Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedDiscovery, setSelectedDiscovery] = useState<DiscoveryItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authRecoveryMode, setAuthRecoveryMode] = useState(false);
  const [postListingOpen, setPostListingOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiOpportunityOpen, setAiOpportunityOpen] = useState(false);
  const [liveEarningOpen, setLiveEarningOpen] = useState(false);
  const [findit2070Open, setFindit2070Open] = useState(false);
  const [globalIntelligenceOpen, setGlobalIntelligenceOpen] = useState(false);
  const [opportunityFoundryOpen, setOpportunityFoundryOpen] = useState(false);
  const [customizeModalOpen, setCustomizeModalOpen] = useState(false);
  const [interfacePrefs, setInterfacePrefs] = useState<InterfacePreferences>(() =>
    loadUserInterfacePreferences(null)
  );
  const [aiInitialQuery, setAiInitialQuery] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTargetProduct, setChatTargetProduct] = useState<Product | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [policyTab, setPolicyTab] = useState<PolicyTab>('about');
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [lockDealTarget, setLockDealTarget] = useState<LockDealTarget | null>(null);
  const [smartBargainTarget, setSmartBargainTarget] = useState<SmartBargainTarget | null>(null);
  const [fastRegisterOpen, setFastRegisterOpen] = useState(false);
  const [paidUpgradeOpen, setPaidUpgradeOpen] = useState(false);
  const [sponsorModalOpen, setSponsorModalOpen] = useState(false);
  const [supabaseBannerDismissed, setSupabaseBannerDismissed] = useState(false);
  const [activeGuide, setActiveGuide] = useState<{
    title: string;
    title_am?: string;
    slug: string;
    target_city?: string;
    target_category?: string;
    body_en?: string;
    body_am?: string;
  } | null>(null);
  const [clientOutreachOpen, setClientOutreachOpen] = useState(false);
  const [submitImportOpen, setSubmitImportOpen] = useState(false);
  const [submitImportTab, setSubmitImportTab] = useState<SubmitImportTab>('manual');
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [adminErrors, setAdminErrors] = useState<AdminWriteErrorEvent[]>([]);
  const [toast, setToast] = useState('');
  const [moneyRadarBadge, setMoneyRadarBadge] = useState(0);
  const [analyticsConsent, setAnalyticsConsentState] = useState<ConsentLevel>(() => getAnalyticsConsent());
  const [analyticsNoticeDismissed, setAnalyticsNoticeDismissed] = useState<boolean>(() =>
    hasAnalyticsConsentBannerBeenDismissed()
  );

  useEffect(() => {
    return subscribeAdminWriteErrors((events) => {
      setAdminErrors(events);
    });
  }, []);

  // Personalization session & recommendations
  const [sessionId] = useState<string>(() => getAnalyticsSessionId());
  const sessionStartRef = useRef<number>(Date.now());
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [recommendationReason, setRecommendationReason] = useState('');
  const [globalDivisions, setGlobalDivisions] = useState<GlobalDivisionConfig[]>(GLOBAL_DIVISIONS_CATALOG);
  const [globalSearchSeed, setGlobalSearchSeed] = useState('');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('findit_theme_v1', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const localPrefs = loadUserInterfacePreferences(user?.id);
    setInterfacePrefs(localPrefs);
    if (user?.id && !isStaticApiOffline()) {
      safeFetchJson<{
        ok?: boolean;
        preferences?: {
          hiddenIconIds?: string[];
          mode?: string;
          customizedAt?: string | null;
        };
      }>('/api/user/interface-preferences', {
        headers: { 'x-user-id': String(user.id) },
      })
        .then((res) => {
          const d = res.data;
          if (res.ok && d?.ok && d.preferences && Array.isArray(d.preferences.hiddenIconIds)) {
            setInterfacePrefs({
              hiddenIconIds: d.preferences.hiddenIconIds,
              mode: d.preferences.mode === 'compact' ? 'compact' : 'expanded',
              customizedAt: d.preferences.customizedAt || null,
            });
          }
        })
        .catch(() => {});
    }
  }, [user?.id]);

  const openPolicy = useCallback((tab: PolicyTab) => {
    setPolicyTab(tab);
    setPolicyOpen(true);
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3200);
  }, []);

  const fetchStatus = useCallback(async () => {
    if (isStaticApiOffline()) return;
    const res = await safeFetchJson<{
      geminiConfigured?: boolean;
      telebirrAutomated?: boolean;
      chapaAutomated?: boolean;
      stripeAutomated?: boolean;
      stripeWebhookConfigured?: boolean;
      emailConfigured?: boolean;
      smsOtpConfigured?: boolean;
      adminPasscodeEnvConfigured?: boolean;
      adminClaimed?: boolean;
      rates?: { USD: number; EUR: number };
      gaMeasurementId?: string;
    }>('/api/status');
    if (res.ok && res.data) {
      const data = res.data;
      setGatewayStatus({
        geminiConfigured: Boolean(data.geminiConfigured),
        telebirrAutomated: Boolean(data.telebirrAutomated),
        chapaAutomated: Boolean(data.chapaAutomated),
        stripeAutomated: Boolean(data.stripeAutomated),
        stripeWebhookConfigured: Boolean(data.stripeWebhookConfigured),
        emailConfigured: Boolean(data.emailConfigured),
        smsOtpConfigured: Boolean(data.smsOtpConfigured),
        adminPasscodeEnvConfigured: Boolean(data.adminPasscodeEnvConfigured),
        adminClaimed: Boolean(data.adminClaimed),
      });
      if (data.rates) setRates(data.rates);
      initFirebaseAnalyticsIfAvailable(data.gaMeasurementId).catch(() => {});
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    if (!isStaticApiOffline()) {
      const res = await safeFetchJson<{ categories?: Category[] }>('/api/categories');
      if (res.ok && res.data && Array.isArray(res.data.categories) && res.data.categories.length > 0) {
        setCategories(res.data.categories);
        return;
      }
    }
    // Dynamic Supabase category counts fallback when running static-only
    const sbCounts = isSupabaseConfigured ? await fetchSupabaseCatalogCounts().catch(() => null) : null;
    const fallbackCategories: Category[] = FINDIT_DEPARTMENTS.flatMap((dept, deptIdx) =>
      dept.categorySlugs.map((slug, sIdx) => ({
        id: deptIdx * 10 + sIdx + 1,
        slug,
        name_en: slug
          .split('-')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' '),
        name_am: dept.labelAm,
        group_name: dept.label,
        description: `${dept.label} — ${dept.subdepartments.join(', ')}`,
        commission_rate: 0.05,
        product_count: sbCounts?.categoryCounts?.[slug] ?? 0,
      }))
    );
    setCategories(fallbackCategories);
  }, []);

  const fetchGlobalDivisions = useCallback(async () => {
    if (isStaticApiOffline()) return;
    const res = await safeFetchJson<{ divisions?: GlobalDivisionConfig[] }>('/api/global/divisions');
    if (res.ok && res.data && Array.isArray(res.data.divisions) && res.data.divisions.length > 0) {
      setGlobalDivisions(res.data.divisions);
    }
  }, []);

  useEffect(() => {
    fetchGlobalDivisions();
  }, [fetchGlobalDivisions]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('global-search');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isDivisionEnabled = useCallback(
    (slug: GlobalDivisionSlug) => {
      const match = globalDivisions.find((d) => d.slug === slug);
      return match ? match.enabled : true;
    },
    [globalDivisions]
  );

  const fetchRecommendations = useCallback(async () => {
    if (isStaticApiOffline()) return;
    const res = await safeFetchJson<{ products?: Product[]; reason?: string }>(
      `/api/recommendations/home?sessionId=${encodeURIComponent(sessionId)}`,
      { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
    );
    if (res.ok && res.data) {
      setRecommendedProducts(res.data.products || []);
      setRecommendationReason(res.data.reason || '');
    }
  }, [sessionId, authToken]);

  const trackEvent = useCallback(
    (
      eventType:
        | 'page_view'
        | 'view'
        | 'search'
        | 'click'
        | 'cart_add'
        | 'select_item'
        | 'add_to_favorites'
        | 'compare_item',
      details: {
        productId?: number;
        productTitle?: string;
        categorySlug?: string;
        queryText?: string;
        pagePath?: string;
        searchResultsCount?: number | null;
        priceEtb?: number;
        brandTag?: string;
      }
    ) => {
      const mappedType =
        eventType === 'view'
          ? 'view_item'
          : eventType === 'click'
            ? 'select_item'
            : eventType === 'cart_add'
              ? 'begin_checkout'
              : eventType;

      trackFirstPartyAndGa4Event({
        sessionId,
        authToken,
        eventType: mappedType,
        productId: details.productId,
        productTitle: details.productTitle,
        categorySlug: details.categorySlug,
        queryText: details.queryText,
        pagePath: details.pagePath || window.location.pathname,
        city: cityFilter !== 'All' ? cityFilter : undefined,
        searchResultsCount: details.searchResultsCount,
        priceEtb: details.priceEtb,
        brandTag: details.brandTag,
      });

      if (eventType !== 'page_view') {
        setTimeout(() => {
          fetchRecommendations();
        }, 120);
      }
    },
    [sessionId, authToken, cityFilter, fetchRecommendations]
  );

  const fetchProducts = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const sbRows = isSupabaseConfigured
        ? await fetchSupabaseListings({
            search: searchQuery.trim() || undefined,
            category: selectedCategory !== 'All' ? selectedCategory : undefined,
            city: cityFilter !== 'All' ? cityFilter : undefined,
            condition: conditionFilter !== 'All' ? conditionFilter : undefined,
            minPriceEtb: minPriceEtb.trim() ? Number(minPriceEtb) : undefined,
            maxPriceEtb: maxPriceEtb.trim() ? Number(maxPriceEtb) : undefined,
            verifiedOnly,
          })
        : [];

      let apiRows: Product[] = [];
      let apiAvailable = false;
      if (!isStaticApiOffline()) {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (selectedCategory !== 'All') params.set('category', selectedCategory);
        if (cityFilter !== 'All') params.set('city', cityFilter);
        if (conditionFilter !== 'All') params.set('condition', conditionFilter);
        if (minPriceEtb.trim() && Number(minPriceEtb) > 0) params.set('minPrice', minPriceEtb.trim());
        if (maxPriceEtb.trim() && Number(maxPriceEtb) > 0) params.set('maxPrice', maxPriceEtb.trim());
        if (verifiedOnly) params.set('verified', '1');
        if (sortBy) params.set('sort', sortBy);

        const res = await safeFetchJson<{ products?: Product[] }>(`/api/products?${params.toString()}`);
        if (res.ok && res.data) {
          apiRows = res.data.products || [];
          apiAvailable = true;
        }
      }

      const curatedFallbackRows = !apiAvailable
        ? CURATED_BEST_SELLERS.filter((item) => {
            const q = searchQuery.trim().toLowerCase();
            if (q) {
              const haystack = [
                item.title,
                item.title_am,
                item.brand,
                item.model,
                item.subcategory,
                item.category_slug,
                item.tag,
                item.description,
              ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
              if (!haystack.includes(q)) return false;
            }
            if (selectedCategory !== 'All') {
              const allowed = selectedCategory
                .split(',')
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean);
              if (!allowed.includes((item.category_slug || '').toLowerCase())) return false;
            }
            if (cityFilter !== 'All' && item.city.toLowerCase() !== cityFilter.toLowerCase()) {
              return false;
            }
            if (conditionFilter !== 'All' && item.condition.toLowerCase() !== conditionFilter.toLowerCase()) {
              return false;
            }
            const minP = Number(minPriceEtb);
            if (minPriceEtb.trim() && Number.isFinite(minP) && minP > 0 && item.price_etb < minP) {
              return false;
            }
            const maxP = Number(maxPriceEtb);
            if (maxPriceEtb.trim() && Number.isFinite(maxP) && maxP > 0 && item.price_etb > maxP) {
              return false;
            }
            if (verifiedOnly && !item.seller_verified) {
              return false;
            }
            return true;
          }).sort((a, b) => {
            if (sortBy === 'price_asc') return a.price_etb - b.price_etb;
            if (sortBy === 'price_desc') return b.price_etb - a.price_etb;
            return b.id - a.id;
          })
        : [];

      const combined =
        sbRows.length > 0
          ? [...sbRows, ...apiRows, ...curatedFallbackRows]
          : apiRows.length > 0
            ? apiRows
            : curatedFallbackRows;
      const seenSlugs = new Set<string>();
      const deduped: Product[] = [];
      for (const item of combined) {
        const key = item.slug || String(item.id);
        if (seenSlugs.has(key)) continue;
        seenSlugs.add(key);
        deduped.push(item);
      }

      setProducts(deduped);
      cacheListingsForDataSaver(deduped);
      if (searchQuery.trim().length >= 3) {
        trackFirstPartyAndGa4Event({
          sessionId,
          authToken,
          eventType: 'search',
          queryText: searchQuery.trim(),
          categorySlug: selectedCategory !== 'All' ? selectedCategory : undefined,
          city: cityFilter !== 'All' ? cityFilter : undefined,
          searchResultsCount: deduped.length,
        });
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [
    searchQuery,
    selectedCategory,
    cityFilter,
    conditionFilter,
    minPriceEtb,
    maxPriceEtb,
    verifiedOnly,
    sortBy,
    sessionId,
    authToken,
  ]);

  useEffect(() => {
    testConnection().catch(() => {});
  }, []);

  // Restore & subscribe to active Auth session (Supabase, Express /api/auth/me, or Firebase)
  useEffect(() => {
    let mounted = true;
    if (isSupabaseConfigured && supabase) {
      getCurrentSupabaseSessionAndProfile()
        .then((res) => {
          if (!mounted || !res) return;
          setAuthToken(res.token);
          setUser(res.user);
        })
        .catch(() => {});

      const { data: sub } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') {
          setAuthToken(null);
          setUser(null);
          setAuthRecoveryMode(false);
        } else if (event === 'PASSWORD_RECOVERY') {
          setAuthRecoveryMode(true);
          setAuthOpen(true);
          getCurrentSupabaseSessionAndProfile()
            .then((res) => {
              if (!mounted || !res) return;
              setAuthToken(res.token);
              setUser(res.user);
            })
            .catch(() => {});
        } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          getCurrentSupabaseSessionAndProfile()
            .then((res) => {
              if (!mounted || !res) return;
              setAuthToken(res.token);
              setUser(res.user);
            })
            .catch(() => {});
        }
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    }

    // Restore Express session token from sessionStorage if available
    let storedToken = '';
    try {
      storedToken = sessionStorage.getItem('ethiofindit_auth_token_v1') || '';
    } catch {
      // ignore
    }

    if (storedToken && !isStaticApiOffline()) {
      safeFetchJson<{ user?: MarketplaceUser }>('/api/auth/me', {
        headers: { Authorization: `Bearer ${storedToken}` },
      })
        .then((res) => {
          if (mounted && res.ok && res.data?.user) {
            setAuthToken(storedToken);
            setUser(res.data.user);
            return;
          }
          try {
            sessionStorage.removeItem('ethiofindit_auth_token_v1');
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    }

    const unsubFb = onAuthStateChanged(auth, async (fbUser) => {
      if (!mounted || !fbUser) return;
      try {
        const idToken = await fbUser.getIdToken();
        if (fbUser.emailVerified) {
          const pendingKey = `ethiofindit_fb_pending_profile_${fbUser.uid}`;
          try {
            const rawPending = localStorage.getItem(pendingKey);
            if (rawPending) {
              const pending = JSON.parse(rawPending) as {
                name?: string;
                phone?: string;
                city?: string;
                role?: 'buyer' | 'seller';
                businessName?: string;
                businessCategory?: string;
              };
              const fbEmail = (fbUser.email || '').trim().toLowerCase();
              await saveCloudUser({
                name: pending.name || fbUser.displayName || fbEmail.split('@')[0],
                email: fbEmail,
                phone: pending.phone || fbUser.phoneNumber || '',
                city: pending.city || 'Addis Ababa',
                country: 'Ethiopia',
              }).catch(() => {});
              if (pending.role === 'seller') {
                await saveCloudSellerApplication({
                  userId: fbUser.uid,
                  fullName: pending.name || fbUser.displayName || fbEmail.split('@')[0],
                  businessName: pending.businessName || pending.name || fbEmail.split('@')[0],
                  phone: pending.phone || '',
                  email: fbEmail,
                  city: pending.city || 'Addis Ababa',
                  address: pending.city || 'Addis Ababa',
                  businessCategory: pending.businessCategory || 'Electronics & Gadgets',
                  sellerDescription: 'Registered merchant storefront.',
                }).catch(() => {});
              }
              localStorage.removeItem(pendingKey);
            }
          } catch {
            // ignore
          }

          // Exchange Firebase token for a live Express session token when the backend is active
          let alreadyValidExpress = false;
          if (!isStaticApiOffline()) {
            try {
              const cur = sessionStorage.getItem('ethiofindit_auth_token_v1') || '';
              if (cur) {
                const checkRes = await safeFetchJson<{ user?: MarketplaceUser }>('/api/auth/me', {
                  headers: { Authorization: `Bearer ${cur}` },
                });
                if (checkRes.ok && checkRes.data?.user) alreadyValidExpress = true;
              }
            } catch {
              // ignore
            }
          }

          if (!alreadyValidExpress && !isStaticApiOffline()) {
            const exRes = await safeFetchJson<{ token?: string; user?: MarketplaceUser }>(
              '/api/auth/firebase',
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken }),
              }
            );
            if (mounted && exRes.ok && exRes.data?.token && exRes.data?.user) {
              handleAuthSessionSuccess(exRes.data.token, exRes.data.user);
              return;
            }
          } else if (alreadyValidExpress) {
            return;
          }
        }
        const profile = await getCloudUserAndSellerProfile(fbUser.uid).catch(() => null);
        if (mounted && profile) {
          setAuthToken(idToken);
          setUser(profile);
        }
      } catch {
        // ignore
      }
    });

    return () => {
      mounted = false;
      unsubFb();
    };
  }, []);

  // Dynamic SEO title, canonical, description, Open Graph & Twitter tags on route change
  useEffect(() => {
    const meta = PUBLIC_SEO_TAB_META[activeTab];
    if (meta) {
      applyDynamicSeo({
        title: meta.title,
        description: meta.description,
        path: window.location.pathname || '/',
      });
    } else if (activeTab === 'marketplace') {
      applyDynamicSeo({
        title: 'FINDIT ETHIO · Official Marketplace & Global Platform | ethiofindit.com',
        description:
          'Verified Ethiopian marketplace with upfront ETB pricing across motors, electronics, real estate, coffee wholesale, and services.',
        path: '/',
      });
    }
  }, [activeTab]);

  useEffect(() => {
    fetchStatus();
    fetchCategories();

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    canonical.href = isLocalHost ? `${window.location.origin}/` : 'https://ethiofindit.com/';

    const pathname = window.location.pathname || '/';
    const urlParams = new URLSearchParams(window.location.search);
    const qParam = urlParams.get('q');
    const catParam = urlParams.get('cat') || urlParams.get('category');
    const cityParam = urlParams.get('city');
    const couponParam = urlParams.get('coupon');
    const ewfParam = urlParams.get('ewf');
    const refParam = ewfParam || urlParams.get('ref');
    const itemOrProdParam = urlParams.get('item') || urlParams.get('product');

    if (refParam && refParam.trim()) {
      const normalizedRef = refParam.trim().toUpperCase().slice(0, 32);
      try {
        localStorage.setItem('findit_ref_code', normalizedRef);
        if (!isStaticApiOffline() && sessionStorage.getItem('findit_ref_tracked') !== normalizedRef) {
          sessionStorage.setItem('findit_ref_tracked', normalizedRef);
          safeFetchJson(`/api/referrals/track?code=${encodeURIComponent(normalizedRef)}`).catch(() => {});
          safeFetchJson(`/api/earn-with-findit/track-click?code=${encodeURIComponent(normalizedRef)}`).catch(() => {});
        }
      } catch {
        // ignore storage errors
      }
    }

    if (qParam) setSearchQuery(qParam);
    if (catParam) setSelectedCategory(catParam);
    if (cityParam) setCityFilter(cityParam);

    const resolvedTab = resolveTabFromLocation(pathname, window.location.search || '');
    if (resolvedTab !== 'marketplace') {
      setActiveTab(resolvedTab);
    }

    if (couponParam && couponParam.trim()) {
      const normalized = couponParam.trim().toUpperCase();
      setInitialCoupon(normalized);
      notify(`Promo code ${normalized} ready in your cart!`);
    }

    if (pathname.startsWith('/category/')) {
      const slugPart = decodeURIComponent(pathname.slice('/category/'.length).replace(/\/+$/, ''));
      if (slugPart) {
        setSelectedCategory(slugPart);
        setActiveTab('marketplace');
      }
    }

    if (pathname.startsWith('/ethiopia/')) {
      const parts = pathname.slice('/ethiopia/'.length).split('/').filter(Boolean);
      if (parts[0]) {
        const formattedCity = decodeURIComponent(parts[0])
          .split('-')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ');
        if (formattedCity) setCityFilter(formattedCity);
      }
      if (parts[1]) {
        setSelectedCategory(decodeURIComponent(parts[1]));
      }
      setActiveTab('marketplace');
    }

    const guideSlug =
      pathname.startsWith('/guides/')
        ? decodeURIComponent(pathname.slice('/guides/'.length).replace(/\/+$/, ''))
        : urlParams.get('guide') || '';
    if (guideSlug && !isStaticApiOffline()) {
      safeFetchJson<{ guide?: typeof activeGuide }>(`/api/guides/${encodeURIComponent(guideSlug)}`)
        .then((res) => {
          if (res.ok && res.data?.guide) setActiveGuide(res.data.guide);
        })
        .catch(() => {});
    }

    if (pathname.startsWith('/discover/')) {
      const deptPart = decodeURIComponent(pathname.slice('/discover/'.length).replace(/\/+$/, ''));
      if (deptPart) {
        setSelectedCategory(deptPart);
        setActiveTab('marketplace');
        setTimeout(() => {
          document.getElementById('todays-finds-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 250);
      }
    }

    if (pathname.startsWith('/discovery/')) {
      const discSlug = decodeURIComponent(pathname.slice('/discovery/'.length).replace(/\/+$/, ''));
      if (discSlug && !isStaticApiOffline()) {
        safeFetchJson<{ item?: DiscoveryItem }>(`/api/discovery/items/${encodeURIComponent(discSlug)}`)
          .then((res) => {
            if (res.ok && res.data?.item) setSelectedDiscovery(res.data.item);
          })
          .catch(() => {});
      }
    }

    let directProductTarget = itemOrProdParam?.trim() || '';
    if (!directProductTarget && pathname.startsWith('/product/')) {
      directProductTarget = decodeURIComponent(pathname.slice('/product/'.length).replace(/\/+$/, ''));
    }

    if (directProductTarget) {
      if (!isStaticApiOffline()) {
        safeFetchJson<{ product?: Product }>(`/api/products/${encodeURIComponent(directProductTarget)}`)
          .then((res) => {
            if (res.ok && res.data?.product) setSelectedProduct(res.data.product);
          })
          .catch(() => {});
      } else {
        const localMatch = CURATED_BEST_SELLERS.find(
          (p) =>
            p.slug === directProductTarget ||
            p.sku === directProductTarget ||
            String(p.id) === directProductTarget
        );
        if (localMatch) setSelectedProduct(localMatch);
      }
    }

    trackEvent('page_view', { pagePath: pathname });

    const stripeSessionId = urlParams.get('stripe_session_id');
    const stripeOrder = urlParams.get('order');
    const stripeCancelled = urlParams.get('stripe_cancelled');
    if (stripeSessionId && stripeOrder && !isStaticApiOffline()) {
      safeFetchJson<{ ok?: boolean; orderNumber?: string; error?: string }>('/api/payments/stripe/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: stripeSessionId, orderNumber: stripeOrder }),
      })
        .then((res) => {
          const d = res.data;
          if (res.ok && d?.ok) {
            notify(`Stripe payment verified for order ${d.orderNumber}.`);
          } else {
            notify(d?.error || 'Stripe payment confirmation pending.');
          }
          window.history.replaceState({}, '', '/');
        })
        .catch(() => {});
    } else if (stripeCancelled && stripeOrder) {
      notify(`Card checkout cancelled for order ${stripeOrder}. You can pay via Telebirr or COD.`);
      window.history.replaceState({}, '', '/');
    }

    const chapaTxRef = urlParams.get('chapa_tx_ref');
    if (chapaTxRef && !isStaticApiOffline()) {
      safeFetchJson<{ ok?: boolean; orderNumber?: string; error?: string }>('/api/payments/chapa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txRef: chapaTxRef }),
      })
        .then((res) => {
          const d = res.data;
          if (res.ok && d?.ok) {
            notify(`Chapa payment verified for order ${d.orderNumber}.`);
          } else {
            notify(d?.error || 'Chapa payment verification pending.');
          }
          window.history.replaceState({}, '', '/');
        })
        .catch(() => {});
    }
  }, [fetchStatus, fetchCategories, notify, trackEvent]);

  useEffect(() => {
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const base = isLocalHost ? window.location.origin : 'https://ethiofindit.com';
    const defaultTitle = 'FINDIT ETHIO | Verified Ethiopian Marketplace & Global Platform';
    const defaultDesc =
      'Ethiopia’s premier marketplace & FINDIT GLOBAL platform (ethiofindit.com): verified ETB prices, wholesale sourcing, motors, real estate, jobs, academies, and trusted direct trade.';

    let nextTitle = defaultTitle;
    let nextDesc = defaultDesc;
    let nextCanonical = `${base}/`;

    if (selectedDiscovery) {
      nextCanonical = `${base}/discovery/${encodeURIComponent(selectedDiscovery.slug)}`;
      nextTitle = `${selectedDiscovery.title} | Today's Finds — Ethio Find It`;
      nextDesc = (selectedDiscovery.description || defaultDesc).slice(0, 155);
    } else if (selectedProduct) {
      const slug = selectedProduct.slug || selectedProduct.sku || String(selectedProduct.id);
      nextCanonical = `${base}/product/${encodeURIComponent(slug)}`;
      nextTitle = `${selectedProduct.title} | Ethio Find It`;
      nextDesc = (selectedProduct.description || defaultDesc).slice(0, 155);
    } else if (activeTab === 'marketplace' && selectedCategory !== 'All') {
      nextCanonical = `${base}/category/${encodeURIComponent(selectedCategory)}`;
      nextTitle = `${selectedCategory} Marketplace Ethiopia | Ethio Find It`;
    } else if (activeTab === 'money-radar') {
      nextCanonical = `${base}/admin/money-radar`;
      nextTitle = 'Money Radar — Business Intelligence | Ethio Find It';
    } else if (activeTab === 'growth-command') {
      nextCanonical = `${base}/admin/growth-command`;
      nextTitle = 'AI Growth & Revenue Command Center | Ethio Find It';
    } else if (activeTab === 'ai-command') {
      nextCanonical = `${base}/ai-command`;
      nextTitle = 'FINDIT AI Command Center · Autonomous Commerce & Quotes | Ethio Find It';
    } else if (PUBLIC_SEO_TAB_META[activeTab]) {
      nextCanonical = `${base}/${encodeURIComponent(activeTab)}`;
      nextTitle = PUBLIC_SEO_TAB_META[activeTab].title;
      nextDesc = PUBLIC_SEO_TAB_META[activeTab].description;
    } else if (activeTab !== 'marketplace') {
      nextCanonical = `${base}/?tab=${encodeURIComponent(activeTab)}`;
    }

    canonical.href = nextCanonical;
    document.title = nextTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', nextDesc);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', nextTitle);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', nextDesc);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', nextCanonical);
  }, [selectedDiscovery, selectedProduct, selectedCategory, activeTab]);

  // Sync browser history popstate & admin Money Radar notification badge
  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname || '/';
      setOpportunitySlug(resolveOpportunitySlugFromPath(p));
      const clean = p.replace(/^\/+|\/+$/g, '');
      const low = clean.toLowerCase();
      if (low.startsWith('motor-exchange/parts/location/')) {
        setAmpCitySlug(decodeURIComponent(clean.slice('motor-exchange/parts/location/'.length)));
        setAmpProductSlug(null);
        setMotorRouteCategory('all');
        setMotorRouteSlug(null);
      } else if (low.startsWith('motor-exchange/parts/')) {
        setAmpProductSlug(decodeURIComponent(clean.slice('motor-exchange/parts/'.length)));
        setAmpCitySlug(null);
        setMotorRouteCategory('all');
        setMotorRouteSlug(null);
      } else if (low === 'motor-exchange/parts') {
        setAmpCitySlug(null);
        setAmpProductSlug(null);
        setMotorRouteCategory('all');
        setMotorRouteSlug(null);
      } else if (low.startsWith('motor-exchange/category/')) {
        setMotorRouteCategory(decodeURIComponent(clean.slice('motor-exchange/category/'.length)));
        setMotorRouteSlug(null);
        setAmpCitySlug(null);
        setAmpProductSlug(null);
      } else if (low.startsWith('motor-exchange/')) {
        setMotorRouteSlug(decodeURIComponent(clean.slice('motor-exchange/'.length)));
        setMotorRouteCategory('all');
        setAmpCitySlug(null);
        setAmpProductSlug(null);
      } else {
        setMotorRouteCategory('all');
        setMotorRouteSlug(null);
        setAmpCitySlug(null);
        setAmpProductSlug(null);
      }
      if (clean.toLowerCase().startsWith('motorcycles-spare-parts/category/')) {
        setSupermarketCatSlug(decodeURIComponent(clean.slice('motorcycles-spare-parts/category/'.length)));
        setSupermarketProdSlug(null);
      } else if (clean.toLowerCase().startsWith('motorcycles-spare-parts/')) {
        setSupermarketProdSlug(decodeURIComponent(clean.slice('motorcycles-spare-parts/'.length)));
        setSupermarketCatSlug(null);
      } else {
        setSupermarketCatSlug(null);
        setSupermarketProdSlug(null);
      }
      const resolved = resolveTabFromLocation(p, window.location.search || '');
      setActiveTab(resolved);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!authToken || user?.role !== 'admin' || isStaticApiOffline()) {
      setMoneyRadarBadge(0);
      return;
    }
    const loadBadge = () => {
      if (isStaticApiOffline()) return;
      safeFetchJson<{ pendingEnquiriesBadge?: number }>('/api/admin/money-radar/badge', {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((res) => {
          if (res.ok && res.data && typeof res.data.pendingEnquiriesBadge === 'number') {
            setMoneyRadarBadge(res.data.pendingEnquiriesBadge);
          }
        })
        .catch(() => {});
    };
    loadBadge();
    const timer = setInterval(loadBadge, 30000);
    return () => clearInterval(timer);
  }, [authToken, user?.role]);

  // Engagement duration ping on tab hide / periodic 45s heartbeat
  useEffect(() => {
    const flushEngagement = () => {
      const elapsedSec = Math.round((Date.now() - sessionStartRef.current) / 1000);
      if (elapsedSec >= 3) {
        sendEngagementPing(sessionId, elapsedSec, authToken);
      }
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        flushEngagement();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('pagehide', flushEngagement);
    const heartbeat = setInterval(flushEngagement, 45000);
    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pagehide', flushEngagement);
      clearInterval(heartbeat);
    };
  }, [sessionId, authToken]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  useEffect(() => {
    localStorage.setItem('findit_cart_v1', JSON.stringify(cart));
    if (authToken && !isStaticApiOffline()) {
      safeFetchJson('/api/cart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          items: cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        }),
      }).catch(() => {});
    }
  }, [cart, authToken]);

  useEffect(() => {
    if (!authToken || isStaticApiOffline()) return;
    safeFetchJson<{ items?: CartItem[] }>('/api/cart', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => {
        if (res.ok && Array.isArray(res.data?.items) && res.data.items.length > 0 && cart.length === 0) {
          setCart(res.data.items);
        }
      })
      .catch(() => {});
  }, [authToken]);

  useEffect(() => {
    localStorage.setItem('findit_wishlist_v1', JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem('findit_recent_v1', JSON.stringify(recentlyViewedIds));
  }, [recentlyViewedIds]);

  const handleTabNavigate = useCallback(
    (nextTab: ActiveTab) => {
      setOpportunitySlug(null);
      setActiveTab(nextTab);
      try {
        const nextUrl =
          nextTab === 'marketplace'
            ? '/'
            : nextTab === 'owner'
              ? '/owner'
              : nextTab === 'motor-exchange'
                ? '/motor-exchange'
              : nextTab === 'arba-minch-parts'
                ? '/motor-exchange/parts'
              : nextTab === 'motor-parts-universe'
                ? '/motor-parts-universe'
              : nextTab === 'jiji-scout'
                ? '/motorcycles-scout'
              : nextTab === 'findit-2070-engine'
                ? '/findit-2070-engine'
              : nextTab === 'findit-empire'
                ? '/findit-empire'
              : nextTab === 'findit-civilization'
                ? '/findit-civilization'
              : nextTab === 'findit-infinity'
                ? '/findit-infinity'
              : nextTab === 'findit-ai-world'
                ? '/findit-ai-world'
              : nextTab === 'findit-venture-foundry'
                ? '/findit-venture-foundry'
              : nextTab === 'property'
                ? '/property'
              : nextTab === 'wealth-ecosystem'
                ? '/wealth-ecosystem'
              : nextTab === 'smart-solutions'
                ? '/smart-solutions'
              : nextTab === 'cashflow-first'
                ? '/cashflow-first'
              : nextTab === 'ai-corporation'
                ? '/ai-corporation'
              : nextTab === 'motorcycles-spare-parts'
                ? '/motorcycles-spare-parts'
              : nextTab === 'inventory-manager'
                ? '/inventory-manager'
              : nextTab === 'money-engine'
                ? '/money-engine'
              : nextTab === 'paid-tasks'
                ? '/paid-tasks'
              : nextTab === 'project-files'
                ? '/admin/project-files'
              : nextTab === 'money-radar'
                ? '/admin/money-radar'
                : nextTab === 'growth-command'
                  ? '/admin/growth-command'
                  : nextTab === 'ai-command'
                    ? '/ai-command'
                  : PUBLIC_SEO_TAB_META[nextTab]
                  ? `/${nextTab}`
                  : `/?tab=${encodeURIComponent(nextTab)}`;
        const currentFull = `${window.location.pathname}${window.location.search}`;
        if (currentFull !== nextUrl) {
          window.history.pushState({}, '', nextUrl);
        }
        trackEvent('page_view', {
          pagePath: nextUrl,
        });
      } catch {
        // ignore history error
      }
    },
    [trackEvent]
  );

  const handleOpenOpportunitySlug = useCallback(
    (slug: string) => {
      const clean = slug.trim().toLowerCase();
      setOpportunitySlug(clean);
      try {
        const nextUrl = `/opportunity/${encodeURIComponent(clean)}`;
        window.history.pushState({}, '', nextUrl);
        trackEvent('page_view', { pagePath: nextUrl });
      } catch {
        // ignore
      }
    },
    [trackEvent]
  );

  function handleSelectProduct(p: Product) {
    setSelectedProduct(p);
    setRecentlyViewedIds((prev) => [p.id, ...prev.filter((x) => x !== p.id)].slice(0, 8));
    trackEvent('select_item', {
      productId: p.id,
      productTitle: p.title,
      categorySlug: p.category_slug,
      priceEtb: p.price_etb,
      brandTag: p.brand,
    });
    void trackD2REvent({
      stage: 'product_view',
      product_id: p.id,
      product_title: p.title,
      category_slug: p.category_slug,
      city: p.city,
      value_etb: p.price_etb,
      language,
    });
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('product');
      nextUrl.searchParams.set('item', p.sku || String(p.id));
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
    } catch {
      // ignore
    }
  }

  function handleOpenProductChat(p?: Product) {
    setChatTargetProduct(p || null);
    setChatOpen(true);
  }

  function handleAddToCart(product: Product, qty = 1) {
    if ((Number(product.price_etb) || 0) <= 0) {
      notify(`"${product.title}" is Call for Price — open Details to call or message directly.`);
      return;
    }
    if (!product.is_digital && product.stock <= 0) {
      notify(`"${product.title}" is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      const maxAllowed = product.is_digital ? 999 : Math.max(1, product.stock);
      if (existing) {
        const nextQty = Math.min(maxAllowed, existing.quantity + qty);
        return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { product, quantity: Math.min(maxAllowed, Math.max(1, qty)) }];
    });
    trackEvent('cart_add', {
      productId: product.id,
      productTitle: product.title,
      categorySlug: product.category_slug,
      priceEtb: product.price_etb,
    });
    void trackD2REvent({
      stage: 'checkout_start',
      product_id: product.id,
      product_title: product.title,
      category_slug: product.category_slug,
      city: product.city,
      value_etb: product.price_etb * qty,
      language,
    });
    notify(`Added "${product.title}" to cart.`);
  }

  function handleToggleWishlist(id: number) {
    const productMatch = products.find((p) => p.id === id);
    setWishlistIds((prev) => {
      const exists = prev.includes(id);
      if (!exists) {
        trackEvent('add_to_favorites', {
          productId: id,
          productTitle: productMatch?.title,
          categorySlug: productMatch?.category_slug,
          priceEtb: productMatch?.price_etb,
        });
      }
      notify(exists ? 'Removed from saved wishlist.' : 'Saved to wishlist.');
      return exists ? prev.filter((x) => x !== id) : [id, ...prev];
    });
  }

  function handleToggleCompare(id: number) {
    const productMatch = products.find((p) => p.id === id);
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        notify('Compare up to 3 products at once.');
        return prev;
      }
      trackEvent('compare_item', {
        productId: id,
        productTitle: productMatch?.title,
        categorySlug: productMatch?.category_slug,
      });
      return [...prev, id];
    });
  }

  async function handleLogout() {
    if (isSupabaseConfigured) {
      await signOutSupabase().catch(() => {});
    }
    await firebaseSignOut(auth).catch(() => {});
    if (authToken && !isSupabaseConfigured && !isStaticApiOffline()) {
      safeFetchJson('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    try {
      sessionStorage.removeItem('ethiofindit_auth_token_v1');
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    notify('Signed out.');
  }

  const handleOpenSmartBargain = useCallback((product: Product, initialQty: number = 1) => {
    setSmartBargainTarget({ product, initialQuantity: initialQty });
  }, []);

  const products = useMemo(
    () =>
      mergeCatalogProducts(apiProducts, liveFirestoreProducts, {
        searchQuery,
        selectedCategory,
        cityFilter,
        conditionFilter,
        minPriceEtb,
        maxPriceEtb,
        verifiedOnly,
      }),
    [
      apiProducts,
      liveFirestoreProducts,
      searchQuery,
      selectedCategory,
      cityFilter,
      conditionFilter,
      minPriceEtb,
      maxPriceEtb,
      verifiedOnly,
    ]
  );

  const liveCategories = useMemo(
    () => computeLiveCategoryCounts(categories, apiProducts, liveFirestoreProducts),
    [categories, apiProducts, liveFirestoreProducts]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentlyViewedIds, products]
  );

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const t = COPY[language];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EE] dark:bg-[#0B100D] text-[#141916] dark:text-[#F7F4EE] transition-colors">
      <TopBar
        activeTab={activeTab}
        onTabChange={handleTabNavigate}
        language={language}
        onToggleLanguage={() => setLanguage((l) => (l === 'en' ? 'am' : 'en'))}
        currency={currency}
        onChangeCurrency={setCurrency}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        moneyRadarBadge={moneyRadarBadge}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenChat={() => handleOpenProductChat()}
        onOpenPostListing={() => {
          if (!user) {
            setFastRegisterOpen(true);
          } else {
            setPostListingOpen(true);
          }
        }}
        onOpenSmartBargain={() => {
          if (products.length > 0) {
            handleOpenSmartBargain(products[0]);
          }
        }}
        onOpenSideMenu={() => setSideMenuOpen(true)}
        onOpenSafetyTips={() => openPolicy('safety')}
        onOpenAiOpportunity={() => setAiOpportunityOpen(true)}
        onOpenLiveEarning={() => setLiveEarningOpen(true)}
        onOpenFindit2070={() => setFindit2070Open(true)}
        onOpenCustomize={() => setCustomizeModalOpen(true)}
        hiddenIconIds={interfacePrefs.hiddenIconIds}
        uiMode={interfacePrefs.mode}
      />

      {!isSupabaseConfigured && !supabaseBannerDismissed && (
        <div
          role="status"
          className="w-full border-b border-amber-400/40 bg-amber-50 dark:bg-amber-950/60 px-4 py-2 text-xs text-amber-900 dark:text-amber-100"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <span className="truncate sm:whitespace-normal">
              {getSupabaseConfigError()} Preview mode remains active with curated catalog &amp; cloud Firestore modules.
            </span>
            <button
              type="button"
              onClick={() => setSupabaseBannerDismissed(true)}
              className="shrink-0 rounded border border-amber-500/40 px-2 py-0.5 text-[11px] font-medium hover:bg-amber-200/50 dark:hover:bg-amber-900/50 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {opportunitySlug ? (
          <ShareableOpportunityPage
            slug={opportunitySlug}
            language={language}
            currency={currency}
            rates={rates}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onOpenFirstMoneyPortal={() => handleTabNavigate('first-money')}
            onNotify={notify}
          />
        ) : (
          <>
        {activeTab === 'marketplace' && (
          <CatalogSection
            catalogVersion={catalogVersion}
            products={products}
            categories={liveCategories}
            recommendedProducts={recommendedProducts}
            recommendationReason={recommendationReason}
            loading={loadingCatalog}
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            authToken={authToken}
            onNotify={notify}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            originFilter={originFilter}
            onOriginFilterChange={setOriginFilter}
            maxUsdTier={maxUsdTier}
            onMaxUsdTierChange={setMaxUsdTier}
            cityFilter={cityFilter}
            onCityFilterChange={setCityFilter}
            conditionFilter={conditionFilter}
            onConditionFilterChange={setConditionFilter}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            minPriceEtb={minPriceEtb}
            onMinPriceChange={setMinPriceEtb}
            maxPriceEtb={maxPriceEtb}
            onMaxPriceChange={setMaxPriceEtb}
            verifiedOnly={verifiedOnly}
            onVerifiedOnlyChange={setVerifiedOnly}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            recentlyViewed={recentlyViewedProducts}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(p, qty = 1) => {
              handleAddToCart(p, qty);
              setLockDealTarget({
                product: p,
                quantity: qty,
                unitPriceEtb: p.price_etb,
                intent: 'order',
              });
            }}
            onLockDeal={setLockDealTarget}
            onOpenSmartBargain={handleOpenSmartBargain}
            onOpenRegister={() => setFastRegisterOpen(true)}
            onOpenAiAssistant={(q) => {
              setAiInitialQuery(q || '');
              setAiOpen(true);
            }}
            onOpenWholesaleTab={() => handleTabNavigate('wholesale')}
            onOpenSellTab={() => handleTabNavigate('sell')}
            onOpenArbaMinchHub={() => handleTabNavigate('arbaminch-addis')}
            onExploreGlobalHub={() => handleTabNavigate('global-hub')}
            onOpenSideMenu={() => setSideMenuOpen(true)}
            onSelectDiscovery={(item) => setSelectedDiscovery(item)}
            onOpenAiAutopilot={() => handleTabNavigate('ai-command')}
            onOpenRequestAnything={() => handleTabNavigate('request-anything')}
            onOpenEarnWithFindit={() => handleTabNavigate('earn-with-findit')}
            onOpenMoneyBridge={() => handleTabNavigate('money-bridge')}
            onOpenFirstMoney={() => handleTabNavigate('first-money')}
            onOpenMotorcyclesSupermarket={() => handleTabNavigate('motorcycles-spare-parts')}
            onOpenInventoryManager={() => handleTabNavigate('inventory-manager')}
            onOpenMotorExchange={() => handleTabNavigate('motor-exchange')}
            onOpenPartsUniverse={() => handleTabNavigate('motor-parts-universe')}
            onOpenJijiScout={() => handleTabNavigate('jiji-scout')}
            onOpenArbaMinchParts={(t) => {
              setAmpInitialTab(t || 'catalog');
              setAmpCitySlug(null);
              setAmpProductSlug(null);
              handleTabNavigate('arba-minch-parts');
            }}
            onOpenMoneyEngine={(t) => {
              setMoneyEngineInitialTab(t || 'mission');
              handleTabNavigate('money-engine');
            }}
            onOpenPaidTasks={(t) => {
              setPaidTasksInitialTab(t || 'platforms');
              handleTabNavigate('paid-tasks');
            }}
            onOpenSmartSolutions={() => handleTabNavigate('smart-solutions')}
            onOpenProperty={() => handleTabNavigate('property')}
            onOpenWealthEcosystem={() => handleTabNavigate('wealth-ecosystem')}
          />
        )}

        {activeTab === 'findit-2100' && (
          <Findit2100EvolutionPortal
            products={products}
            currency={currency}
            rates={rates}
            language={language}
            user={user}
            authToken={authToken}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onLockDeal={setLockDealTarget}
            onOpenSmartBargain={handleOpenSmartBargain}
            onOpenWholesaleTab={() => setActiveTab('wholesale')}
            onOpenArbaMinchHub={() => setActiveTab('arbaminch-addis')}
            onNotify={notify}
          />
        )}

        {activeTab === 'traffic' && (
          <GrowthTrafficHub
            user={user}
            authToken={authToken}
            language={language}
            currency={currency}
            rates={rates}
            onNavigateTab={setActiveTab}
            onOpenProductDetail={handleSelectProduct}
            onNotify={notify}
          />
        )}

        {activeTab === 'trust' && (
          <TrustAndSafetyPortal
            user={user}
            authToken={authToken}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'arbaminch-addis' && (
          <ArbaMinchAddisHub
            products={products}
            currency={currency}
            rates={rates}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onNotify={notify}
          />
        )}

        {activeTab === 'motor-exchange' && (
          <MotorExchangePortal
            language={language}
            currency={currency}
            user={user}
            token={authToken}
            rates={rates}
            initialCategory={motorRouteCategory}
            initialSlug={motorRouteSlug}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(p, q) => handleAddToCart(p, q)}
            onBuyNow={(p, q) => {
              handleAddToCart(p, q);
              setCartOpen(true);
            }}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {(activeTab === 'motorcycles-spare-parts' || activeTab === 'inventory-manager') && (
          <MotorcyclesSupermarketPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            token={authToken}
            initialView={activeTab === 'inventory-manager' ? 'inventory-manager' : 'supermarket'}
            initialCategorySlug={supermarketCatSlug}
            initialProductSlug={supermarketProdSlug}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenMotorExchange={() => handleTabNavigate('motor-exchange')}
            onAddToCart={(p, q) => handleAddToCart(p, q)}
            onBuyNow={(p, q) => {
              handleAddToCart(p, q);
              setCartOpen(true);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'arba-minch-parts' && (
          <ArbaMinchPartsPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            authToken={authToken}
            initialTab={ampInitialTab}
            initialCitySlug={ampCitySlug}
            initialProductSlug={ampProductSlug}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
            onBack={() => handleTabNavigate('marketplace')}
          />
        )}

        {activeTab === 'motor-parts-universe' && (
          <MotorPartsUniversePortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenArbaMinchParts={() => handleTabNavigate('arba-minch-parts')}
            onOpenJijiScout={() => handleTabNavigate('jiji-scout')}
            onOpenMotorExchange={() => handleTabNavigate('motor-exchange')}
            onNotify={notify}
          />
        )}

        {activeTab === 'jiji-scout' && (
          <JijiMotorcycleScoutPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenPartsHub={() => handleTabNavigate('motor-parts-universe')}
            onOpenMotorExchange={() => handleTabNavigate('motor-exchange')}
            onNotify={notify}
          />
        )}

        {activeTab === 'findit-2070-engine' && (
          <Findit2070AutonomousPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenPartsUniverse={() => handleTabNavigate('motor-parts-universe')}
            onOpenMotorExchange={() => handleTabNavigate('motor-exchange')}
            onNotify={notify}
          />
        )}

        {activeTab === 'cashflow-first' && (
          <FinditCashflowFirstPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenFindit2070={() => handleTabNavigate('findit-2070-engine')}
            onNotify={notify}
          />
        )}

        {activeTab === 'ai-corporation' && (
          <FinditAiCorporationPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBack={() => handleTabNavigate('marketplace')}
            onOpenCashflowFirst={() => handleTabNavigate('cashflow-first')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'findit-empire' && (
          <FinditEmpirePortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenFindit2070={() => handleTabNavigate('findit-2070-engine')}
            onOpenInfinity={() => handleTabNavigate('findit-infinity')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'findit-civilization' && (
          <FinditCivilizationPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenInfinity={() => handleTabNavigate('findit-infinity')}
            onOpenEmpire={() => handleTabNavigate('findit-empire')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'findit-infinity' && (
          <FinditInfinityPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenFindit2070={() => handleTabNavigate('findit-2070-engine')}
            onOpenEmpire={() => handleTabNavigate('findit-empire')}
            onOpenCivilization={() => handleTabNavigate('findit-civilization')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'findit-ai-world' && (
          <FinditAiWorldPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'findit-venture-foundry' && (
          <FinditVentureFoundryPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'property' && (
          <FinditPropertyGuardianPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            authToken={authToken}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'wealth-ecosystem' && (
          <GlobalWealthEcosystemPortal
            language={language}
            isAdmin={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            onBackToParent={() => handleTabNavigate('marketplace')}
            onOpenPropertyEmpire={() => handleTabNavigate('property')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'smart-solutions' && (
          <DesireToRevenuePortal
            products={products}
            language={language}
            currency={currency}
            rates={{ ETB: 1, USD: rates.USD, EUR: rates.EUR }}
            user={user}
            isOwner={Boolean(user?.role === 'admin' || user?.email?.toLowerCase() === 'aschenakitassew69@gmail.com')}
            onBack={() => handleTabNavigate('marketplace')}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(product) => handleAddToCart(product, 1)}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={(msg) => notify(msg)}
          />
        )}

        {activeTab === 'money-engine' && (
          <MoneyEngine2070Portal
            language={language}
            user={user}
            authToken={authToken}
            initialTab={moneyEngineInitialTab}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'paid-tasks' && (
          <PaidTasksPortal
            language={language}
            user={user}
            authToken={authToken}
            initialTab={paidTasksInitialTab}
            onNotify={notify}
            onBack={() => handleTabNavigate('marketplace')}
          />
        )}

        {activeTab === 'growth-suite' && (
          <MarketplaceGrowthSuite
            language={language}
            currency={currency}
            rates={rates}
            products={products}
            categories={categories}
            onNavigateCatalog={({ city, category }) => {
              if (city) setCityFilter(city);
              if (category) setSelectedCategory(category);
              handleTabNavigate('marketplace');
            }}
            onNotify={notify}
            onBack={() => handleTabNavigate('marketplace')}
          />
        )}

        {activeTab === 'seller-shop' && (
          <SellerMiniStorefront
            sellerSlug={activeSellerSlug || 'ethiofindit'}
            products={products}
            currency={currency}
            rates={rates}
            language={language}
            onSelectProduct={handleSelectProduct}
            onBack={() => handleTabNavigate('marketplace')}
          />
        )}

        {activeTab === 'motors' && (
          <MotorsPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            authToken={authToken}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenPostListing={() => setPostListingOpen(true)}
            onSelectProduct={handleSelectProduct}
            onOpenChat={handleOpenProductChat}
            onAddToCart={(p, q) => handleAddToCart(p, q)}
            onBuyNow={(p, q) => {
              handleAddToCart(p, q);
              setCartOpen(true);
            }}
            onLockDeal={(p) =>
              setLockDealTarget({
                product: p,
                quantity: 1,
                unitPriceEtb: p.price_etb,
                intent: 'order',
              })
            }
            onSmartBargain={handleOpenSmartBargain}
            notify={notify}
          />
        )}

        {activeTab === 'cars' && (
          <CarsPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenPostListing={() => setPostListingOpen(true)}
            onSelectProduct={handleSelectProduct}
            onOpenChat={handleOpenProductChat}
            onLockDeal={(p) =>
              setLockDealTarget({
                product: p,
                quantity: 1,
                unitPriceEtb: p.price_etb,
                intent: 'order',
              })
            }
            onSmartBargain={handleOpenSmartBargain}
            notify={notify}
          />
        )}

        {activeTab === 'real-estate' && (
          <RealEstatePortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenPostListing={() => setPostListingOpen(true)}
            onSelectProduct={handleSelectProduct}
            onOpenChat={handleOpenProductChat}
            onLockDeal={(p) =>
              setLockDealTarget({
                product: p,
                quantity: 1,
                unitPriceEtb: p.price_etb,
                intent: 'order',
              })
            }
            onSmartBargain={handleOpenSmartBargain}
            notify={notify}
          />
        )}

        {activeTab === 'electronics' && (
          <ElectronicsPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenPostListing={() => setPostListingOpen(true)}
            onSelectProduct={handleSelectProduct}
            onOpenChat={handleOpenProductChat}
            onLockDeal={(p) =>
              setLockDealTarget({
                product: p,
                quantity: 1,
                unitPriceEtb: p.price_etb,
                intent: 'order',
              })
            }
            onSmartBargain={handleOpenSmartBargain}
            notify={notify}
          />
        )}

        {activeTab === 'solar' && (
          <SolarIndustrialPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenPostListing={() => setPostListingOpen(true)}
            onSelectProduct={handleSelectProduct}
            onOpenChat={handleOpenProductChat}
            onLockDeal={(p) =>
              setLockDealTarget({
                product: p,
                quantity: 1,
                unitPriceEtb: p.price_etb,
                intent: 'order',
              })
            }
            onSmartBargain={handleOpenSmartBargain}
            notify={notify}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesDirectoryView
            categories={categories}
            language={language}
            onSelectCategory={(slug) => {
              setSelectedCategory(slug);
              setActiveTab('marketplace');
            }}
            onOpenMotorcyclesSupermarket={() => setActiveTab('motorcycles-spare-parts')}
            onOpenInventoryManager={() => setActiveTab('inventory-manager')}
            onOpenMotorExchange={() => setActiveTab('motor-exchange')}
            onOpenPartsUniverse={() => handleTabNavigate('motor-parts-universe')}
            onOpenJijiScout={() => handleTabNavigate('jiji-scout')}
            onOpenArbaMinchParts={(t) => {
              setAmpInitialTab(t || 'catalog');
              setAmpCitySlug(null);
              setAmpProductSlug(null);
              handleTabNavigate('arba-minch-parts');
            }}
            onOpenMoneyEngine={(t) => {
              setMoneyEngineInitialTab(t || 'mission');
              handleTabNavigate('money-engine');
            }}
            onOpenPaidTasks={(t) => {
              setPaidTasksInitialTab(t || 'platforms');
              handleTabNavigate('paid-tasks');
            }}
          />
        )}

        {activeTab === 'findit-ai' && (
          <FinditAiPortal
            user={user}
            authToken={authToken}
            categories={categories}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenSellTab={() => setActiveTab('sell')}
            onCatalogChanged={() => {
              fetchProducts();
              fetchCategories();
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'wholesale' && (
          <WholesalePortal
            products={products}
            currency={currency}
            rates={rates}
            authToken={authToken}
            onSelectProduct={handleSelectProduct}
            onLockDeal={setLockDealTarget}
            onNotify={notify}
          />
        )}

        {activeTab === 'sell' && (
          <SellerPortal
            user={user}
            authToken={authToken}
            categories={categories}
            currency={currency}
            rates={rates}
            smsOtpConfigured={gatewayStatus.smsOtpConfigured}
            onAuthSuccess={handleAuthSessionSuccess}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenChat={() => handleOpenProductChat()}
            onUserUpdated={setUser}
            onCatalogChanged={() => {
              fetchProducts();
              fetchCategories();
            }}
            onOpenPolicy={openPolicy}
            onNotify={notify}
            language={language}
          />
        )}

        {activeTab === 'project-files' && (
          <ProjectFilesCenter
            user={user}
            authToken={authToken}
            onOpenAuth={() => setAuthOpen(true)}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onNotify={notify}
          />
        )}

        {activeTab === 'owner' && (
          <OwnerControlCenter
            user={user}
            authToken={authToken}
            gatewayStatus={gatewayStatus}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNavigateTab={handleTabNavigate}
            onOpenAiOpportunity={() => setAiOpportunityOpen(true)}
            onOpenLiveEarning={() => setLiveEarningOpen(true)}
            onOpenFindit2070={() => setFindit2070Open(true)}
            onOpenSmartBargain={() => {
              if (products.length > 0) handleOpenSmartBargain(products[0]);
            }}
            onOpenChat={() => handleOpenProductChat()}
            onOpenGlobalIntelligence={() => setGlobalIntelligenceOpen(true)}
            onOpenOpportunityFoundry={() => setOpportunityFoundryOpen(true)}
            onCatalogChanged={() => {
              fetchProducts();
              fetchCategories();
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'admin' && (
          <AdminConsole
            user={user}
            authToken={authToken}
            gatewayStatus={gatewayStatus}
            categories={liveCategories}
            currency={currency}
            rates={rates}
            onAuthSuccess={handleAuthSessionSuccess}
            onStatusRefresh={fetchStatus}
            onCatalogChanged={() => {
              fetchProducts();
              fetchCategories();
            }}
            onGlobalDivisionsChanged={fetchGlobalDivisions}
            onOpenGrowthCommand={() => handleTabNavigate('growth-command')}
            onOpenEarnDashboard={() => handleTabNavigate('earn-with-findit')}
            onOpenPhoenixDashboard={() => handleTabNavigate('request-anything')}
            onNavigateTab={handleTabNavigate}
            onOpenAiOpportunity={() => setAiOpportunityOpen(true)}
            onOpenLiveEarning={() => setLiveEarningOpen(true)}
            onOpenFindit2070={() => setFindit2070Open(true)}
            onOpenSmartBargain={() => {
              if (products.length > 0) handleOpenSmartBargain(products[0]);
            }}
            onOpenChat={() => handleOpenProductChat()}
            onOpenGlobalIntelligence={() => setGlobalIntelligenceOpen(true)}
            onOpenOpportunityFoundry={() => setOpportunityFoundryOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'launch' && (
          <LaunchCampaignPortal
            user={user}
            authToken={authToken}
            products={products}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
            onCatalogChanged={() => {
              fetchProducts();
              fetchCategories();
            }}
          />
        )}

        {activeTab === 'money-radar' && (
          <MoneyRadarPortal
            user={user}
            authToken={authToken}
            gatewayStatus={gatewayStatus}
            currency={currency}
            rates={rates}
            onAuthSuccess={handleAuthSessionSuccess}
            onOpenAuth={() => setAuthOpen(true)}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onOpenGrowthCommand={() => handleTabNavigate('growth-command')}
            onNotify={notify}
          />
        )}

        {activeTab === 'growth-command' && (
          <GrowthRevenueCommandCenter
            user={user}
            authToken={authToken}
            categories={categories}
            products={products}
            currency={currency}
            rates={rates}
            onOpenAdminLogin={() => handleTabNavigate('admin')}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onNotify={notify}
          />
        )}

        {activeTab === 'ai-command' && (
          <AiCommandCenter
            user={user}
            authToken={authToken}
            categories={categories}
            language={language}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenGrowthCommand={() => handleTabNavigate('growth-command')}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onNotify={notify}
          />
        )}

        {activeTab === 'sponsor' && (
          <SponsorInquiryModal
            open={true}
            inline={true}
            onClose={() => handleTabNavigate('marketplace')}
            language={language}
            currency={currency}
            rates={rates}
            onNotify={notify}
          />
        )}

        {activeTab === 'earn-with-findit' && (
          <EarnWithFinditPortal
            language={language}
            currency={currency}
            rates={rates}
            products={products}
            user={user}
            authToken={authToken}
            onOpenAuth={() => setAuthOpen(true)}
            onSelectProduct={handleSelectProduct}
            onOpenSellerPortal={() => handleTabNavigate('sell')}
            onNotify={notify}
          />
        )}

        {activeTab === 'request-anything' && (
          <RequestAnythingPortal
            language={language}
            currency={currency}
            rates={rates}
            products={products}
            user={user}
            authToken={authToken}
            onOpenAuth={() => setAuthOpen(true)}
            onSelectProduct={handleSelectProduct}
            onNotify={notify}
          />
        )}

        {activeTab === 'money-bridge' && (
          <MoneyBridge2070Page
            language={language}
            currency={currency}
            user={user}
            authToken={authToken}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
          />
        )}

        {activeTab === 'first-money' && (
          <FirstMoneyHunterPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            authToken={authToken}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onOpenOpportunitySlug={handleOpenOpportunitySlug}
            onOpenMoneyBridge={() => handleTabNavigate('money-bridge')}
            onNotify={notify}
          />
        )}

        {activeTab === 'deal-connector' && (
          <DealConnectorPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            authToken={authToken}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'global-brokers' && (
          <ThreeBrokerNetworkPortal
            language={language}
            currency={currency}
            rates={rates}
            user={user}
            authToken={authToken}
            onBackToMarketplace={() => handleTabNavigate('marketplace')}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'global-hub' && (
          <GlobalEcosystemHub
            divisions={globalDivisions}
            language={language}
            onNavigateTab={handleTabNavigate}
            onOpenSearch={() => handleTabNavigate('global-search')}
            onOpenAccount={() => handleTabNavigate('account')}
          />
        )}

        {activeTab === 'global-search' && (
          <UniversalSearchView
            divisions={globalDivisions}
            language={language}
            currency={currency}
            rates={rates}
            initialQuery={globalSearchSeed}
            onNavigateResult={(tab, item) => {
              setGlobalSearchSeed('');
              if (tab === 'marketplace' && item.rawId) {
                const found = products.find((p) => p.id === Number(item.rawId));
                if (found) {
                  handleSelectProduct(found);
                }
              }
              handleTabNavigate(tab);
            }}
          />
        )}

        {activeTab === 'account' && (
          <UniversalAccountPortal
            user={user}
            authToken={authToken}
            language={language}
            onOpenAuth={() => setAuthOpen(true)}
            onNavigateTab={handleTabNavigate}
            onNotify={notify}
          />
        )}

        {(['jobs', 'social', 'learn', 'play', 'sports', 'digital-store', 'creator', 'services', 'intelligence'] as const).includes(
          activeTab as any
        ) &&
          !isDivisionEnabled(activeTab as GlobalDivisionSlug) && (
            <section className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
              <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 space-y-3">
                <h1 className="font-display text-xl font-bold">Division Temporarily Disabled</h1>
                <p className="text-xs text-[#5A635D] dark:text-[#9AA79E]">
                  This FINDIT GLOBAL module has been turned off by the platform administrator.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleTabNavigate('marketplace')}
                    className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
                  >
                    Return to Marketplace
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabNavigate('global-hub')}
                    className="px-4 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                  >
                    Browse Active Divisions
                  </button>
                </div>
              </div>
            </section>
          )}

        {activeTab === 'jobs' && isDivisionEnabled('jobs') && (
          <FinditJobsPortal
            user={user}
            authToken={authToken}
            language={language}
            onOpenAuth={() => setAuthOpen(true)}
            onNavigateTab={handleTabNavigate}
            onNotify={notify}
          />
        )}

        {activeTab === 'learn' && isDivisionEnabled('learn') && (
          <FinditLearnPortal
            user={user}
            authToken={authToken}
            language={language}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'sports' && isDivisionEnabled('sports') && (
          <FinditSportsPortal language={language} onNavigateTab={handleTabNavigate} />
        )}

        {activeTab === 'digital-store' && isDivisionEnabled('digital-store') && (
          <FinditDigitalStorePortal
            user={user}
            authToken={authToken}
            language={language}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'social' && isDivisionEnabled('social') && (
          <FinditSocialPortal
            user={user}
            authToken={authToken}
            language={language}
            onOpenAuth={() => setAuthOpen(true)}
            onOpenChat={() => handleOpenProductChat()}
            onNotify={notify}
          />
        )}

        {activeTab === 'play' && isDivisionEnabled('play') && (
          <FinditPlayPortal
            user={user}
            authToken={authToken}
            language={language}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'creator' && isDivisionEnabled('creator') && (
          <FinditCreatorPortal
            user={user}
            authToken={authToken}
            language={language}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'services' && isDivisionEnabled('services') && (
          <FinditServicesPortal
            user={user}
            authToken={authToken}
            language={language}
            currency={currency}
            rates={rates}
            onOpenAuth={() => setAuthOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'intelligence' && isDivisionEnabled('intelligence') && (
          <FinditIntelligencePortal
            authToken={authToken}
            language={language}
            divisions={globalDivisions}
            onNavigateTab={handleTabNavigate}
          />
        )}
          </>
        )}
      </main>

      <footer className="bg-[#0B100D] dark:bg-[#080C0A] text-[#F7F4EE] border-t border-[#C5A059]/20">
        {/* Mobile Streamlined Compact Footer (< md) */}
        <div className="block md:hidden px-4 pt-6 pb-28 space-y-4 max-w-lg mx-auto text-xs">
          {/* Brand & Concise Summary */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2">
              <BrandMark className="w-6 h-6 shrink-0" />
              <span className="font-display text-base font-bold tracking-tight">
                Ethio <span className="text-[#D6AE4B]">Find It</span>
              </span>
            </div>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-white/10 text-[#D6AE4B]">
              Addis Ababa · Ethiopia
            </span>
          </div>
          <p className="text-[11px] text-[#C7D2CC] leading-relaxed">
            {language === 'am'
              ? '100% የተረጋገጡ ዋጋዎች እና እውነተኛ ነጋዴዎች በአዲስ አበባ እና በመላው ኢትዮጵያ።'
              : 'Verified prices, real sellers, and safe direct transactions across Addis Ababa and all Ethiopian regions.'}
          </p>

          {/* Addis Ababa Office & Service Notice */}
          <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1 text-[11px] text-[#D8E1DC]">
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#D6AE4B] shrink-0 mt-0.5" />
              <span>
                Bole Road, Mega Building 4th Floor, Addis Ababa, Ethiopia · Support Hours: Mon–Sat 8:00 AM – 8:00 PM EAT
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
              <a href="tel:0716904480" className="text-[#E2BC5B] font-bold hover:underline">
                Phone: 0716904480
              </a>
              <a
                href="https://t.me/EthioFindItSupport"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#38BDF8] font-bold hover:underline"
              >
                @EthioFindItSupport
              </a>
            </div>
          </div>

          {/* Quick-Access Support Bar */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <a
              href="tel:0716904480"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#FAF8F3] border border-white/10 text-xs font-semibold min-h-[42px]"
            >
              <Phone className="w-3.5 h-3.5 text-[#D6AE4B]" />
              <span className="font-mono">0716904480</span>
            </a>
            <a
              href="https://t.me/EthioFindItSupport"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#229ED9] text-white text-xs font-bold hover:brightness-95 transition-all shadow-xs min-h-[42px]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>@EthioFindItSupport</span>
            </a>
            <button
              type="button"
              onClick={() =>
                openDirectChat('wa', `Selam Ethio Find It (${ADMIN_PHONE_LOCAL})! I have an inquiry.`)
              }
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#1FA855] text-white text-xs font-bold hover:brightness-95 transition-all shadow-xs min-h-[42px]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#FAF8F3] border border-white/10 text-xs font-semibold truncate min-h-[42px]"
            >
              <Mail className="w-3.5 h-3.5 text-[#D6AE4B] shrink-0" />
              <span className="truncate">Email Desk</span>
            </a>
          </div>

          {/* Primary Trust Links on Mobile */}
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-semibold">
            <button type="button" onClick={() => openPolicy('about')} className="text-left py-1.5 px-3 rounded-lg bg-white/5 hover:text-[#E2BC5B]">
              {language === 'am' ? 'ማረጋገጫ እንዴት ማግኘት ይቻላል?' : 'How to Get Verified'}
            </button>
            <button type="button" onClick={() => setSponsorModalOpen(true)} className="text-left py-1.5 px-3 rounded-lg bg-[#C59B38]/20 text-[#E2BC5B] hover:bg-[#C59B38]/30">
              {language === 'am' ? 'ስፖንሰር ይሁኑ / ያስተዋውቁ' : 'Advertise & Sponsor'}
            </button>
            <button type="button" onClick={() => openPolicy('pricing')} className="text-left py-1.5 px-3 rounded-lg bg-white/5 hover:text-[#E2BC5B]">
              {language === 'am' ? 'ማስታወቂያ ያሳድጉ (ዋጋ)' : 'Boost Your Ad (Pricing)'}
            </button>
            <button type="button" onClick={() => openPolicy('safety')} className="text-left py-1.5 px-3 rounded-lg bg-white/5 hover:text-[#E2BC5B]">
              {language === 'am' ? 'የደህንነት ደንቦች' : 'Safety Rules'}
            </button>
            <button
              type="button"
              onClick={() => {
                handleTabNavigate('trust');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-left py-1.5 px-3 rounded-lg bg-white/5 text-amber-300 hover:text-amber-200"
            >
              {language === 'am' ? 'ማጭበርበር ሪፖርት ያድርጉ' : 'Report a Scam'}
            </button>
          </div>

          {/* Collapsible Full Policies Accordion on Mobile */}
          <details className="group border border-[#1E4433] dark:border-[#1B2B23] rounded-xl bg-[#0D241A] dark:bg-[#0A1610] overflow-hidden">
            <summary className="flex items-center justify-between p-3 text-xs font-semibold text-[#FAF8F3] cursor-pointer select-none list-none">
              <span>More Guides &amp; Legal Policies</span>
              <ChevronDown className="w-4 h-4 transition-transform duration-200 group-open:rotate-180 text-[#D6AE4B]" />
            </summary>
            <div className="p-3 pt-1 border-t border-[#1E4433]/70 dark:border-[#1B2B23] grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] text-[#D8E1DC]">
              <button type="button" onClick={() => openPolicy('returns')} className="text-left hover:text-[#E2BC5B] py-0.5">
                Settlement &amp; Refunds
              </button>
              <button type="button" onClick={() => openPolicy('privacy')} className="text-left hover:text-[#E2BC5B] py-0.5">
                Privacy Policy
              </button>
              <button type="button" onClick={() => openPolicy('terms')} className="text-left hover:text-[#E2BC5B] py-0.5">
                Terms of Service
              </button>
              <button type="button" onClick={() => setAuthOpen(true)} className="text-left hover:text-[#E2BC5B] py-0.5">
                Track Order
              </button>
              <a href="/jobs" onClick={(e) => { e.preventDefault(); handleTabNavigate('jobs'); }} className="text-left hover:text-[#E2BC5B] py-0.5">
                FINDIT Jobs
              </a>
              <a href="/learn" onClick={(e) => { e.preventDefault(); handleTabNavigate('learn'); }} className="text-left hover:text-[#E2BC5B] py-0.5">
                FINDIT Learn
              </a>
              <a href="/motors" onClick={(e) => { e.preventDefault(); handleTabNavigate('motors'); }} className="text-left hover:text-[#E2BC5B] py-0.5">
                Motors &amp; Spares
              </a>
              <a href="/wholesale" onClick={(e) => { e.preventDefault(); handleTabNavigate('wholesale'); }} className="text-left hover:text-[#E2BC5B] py-0.5">
                Wholesale B2B
              </a>
              <a href="/feed.xml" target="_blank" rel="noreferrer" className="text-left hover:text-[#E2BC5B] py-0.5">
                RSS Catalog Feed
              </a>
              <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="text-left hover:text-[#E2BC5B] py-0.5">
                Sitemap XML
              </a>
            </div>
          </details>

          <p className="text-[10px] text-center text-[#8E9B93] pt-1">
            © 2026 Ethio Find It · Support: 0716904480 · @EthioFindItSupport
          </p>
        </div>

        {/* Desktop Trust-Building Footer (>= md) */}
        <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-3">
              <div className="inline-flex items-center gap-2.5">
                <BrandMark className="w-7 h-7 shrink-0" />
                <span className="font-display text-lg font-bold tracking-tight">
                  Ethio <span className="text-[#D6AE4B]">Find It</span>
                </span>
              </div>
              <p className="text-xs text-[#C7D2CC] max-w-md leading-relaxed">{t.footerSummary}</p>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-[#D8E1DC] space-y-1">
                <p className="font-semibold text-[#FAF8F3] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D6AE4B] shrink-0" />
                  <span>Addis Ababa Office &amp; Service Notice</span>
                </p>
                <p className="text-[11px] text-[#C7D2CC]">
                  Bole Road, Mega Building 4th Floor, Addis Ababa, Ethiopia. Customer verification &amp; safe escrow desk open Mon–Sat, 8:00 AM – 8:00 PM EAT.
                </p>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-semibold text-[#FAF8F3]">Official Support &amp; Telegram Desk</p>
              <div className="space-y-1.5 text-[#C7D2CC]">
                <a href="tel:0716904480" className="flex items-center gap-2 hover:text-[#E2BC5B]">
                  <Phone className="w-3.5 h-3.5 text-[#D6AE4B]" />
                  <span className="font-mono font-bold text-[#FAF8F3]">0716904480</span>
                  <span className="text-[11px] text-[#A4B2A9]">({SUPPORT_PHONE})</span>
                </a>
                <a
                  href="https://t.me/EthioFindItSupport"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-[#38BDF8]"
                >
                  <Send className="w-3.5 h-3.5 text-[#229ED9]" />
                  <span className="font-mono font-bold text-[#38BDF8]">@EthioFindItSupport</span>
                  <span className="text-[11px] text-[#A4B2A9]">(Official Telegram)</span>
                </a>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2 hover:text-[#E2BC5B] truncate">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#D6AE4B]" />
                  <span className="truncate">{SUPPORT_EMAIL}</span>
                </a>
                <p className="text-[11px] font-mono text-[#D6AE4B] pt-0.5">
                  Telebirr Escrow Merchant: 0900094852
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="https://t.me/EthioFindItSupport"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#229ED9] hover:bg-[#1E8DBF] text-white rounded-lg font-semibold transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Chat on Telegram</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    openDirectChat('wa', `Selam Ethio Find It (${ADMIN_PHONE_LOCAL})! I have a question.`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1FA855] hover:brightness-95 text-white rounded-lg font-semibold transition-all"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-semibold text-[#FAF8F3]">Trust, Verification &amp; Safety Links</p>
              <p className="text-[#C7D2CC]">{t.footerSafety}</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 text-[#D8E1DC]">
                <button type="button" onClick={() => openPolicy('about')} className="text-left hover:text-[#E2BC5B] font-semibold">
                  {language === 'am' ? 'ማረጋገጫ እንዴት ይገኛል?' : 'How to Get Verified'}
                </button>
                <button type="button" onClick={() => setSponsorModalOpen(true)} className="text-left text-[#E2BC5B] hover:underline font-semibold">
                  {language === 'am' ? 'ስፖንሰር ይሁኑ / ያስተዋውቁ' : 'Advertise & Sponsor'}
                </button>
                <button type="button" onClick={() => openPolicy('pricing')} className="text-left hover:text-[#E2BC5B] font-semibold">
                  {language === 'am' ? 'ማስታወቂያ ያሳድጉ (ዋጋ)' : 'Boost Your Ad (Pricing)'}
                </button>
                <button type="button" onClick={() => openPolicy('safety')} className="text-left hover:text-[#E2BC5B] font-semibold">
                  {language === 'am' ? 'የደህንነት ደንቦች' : 'Safety Rules'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleTabNavigate('trust');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-left text-amber-300 hover:text-amber-200 font-semibold"
                >
                  {language === 'am' ? 'ማጭበርበር ሪፖርት ያድርጉ' : 'Report a Scam'}
                </button>
                <button type="button" onClick={() => openPolicy('returns')} className="text-left hover:text-[#E2BC5B]">
                  Settlement &amp; Refunds
                </button>
                <button type="button" onClick={() => openPolicy('privacy')} className="text-left hover:text-[#E2BC5B]">
                  Privacy Policy
                </button>
                <button type="button" onClick={() => openPolicy('terms')} className="text-left hover:text-[#E2BC5B]">
                  Terms of Service
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaidTasksInitialTab('platforms');
                    handleTabNavigate('paid-tasks');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-left text-emerald-300 hover:text-amber-300 font-semibold"
                >
                  Paid Tasks &amp; Jobs Hub
                </button>
                <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="text-left hover:text-[#E2BC5B]">
                  Sitemap XML
                </a>
                <a href="/feed.xml" target="_blank" rel="noreferrer" className="text-left hover:text-[#E2BC5B]">
                  RSS Catalog Feed
                </a>
                <a href="/llms.txt" target="_blank" rel="noreferrer" className="text-left hover:text-[#E2BC5B]">
                  AI Search Manifest
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const next: ConsentLevel = analyticsConsent === 'granted' ? 'essential_only' : 'granted';
                    setAnalyticsConsent(next);
                    setAnalyticsConsentState(next);
                    notify(
                      next === 'granted'
                        ? 'Anonymous shopping insights enabled.'
                        : 'Analytics set to Essential Only.'
                    );
                  }}
                  className="text-left hover:text-[#E2BC5B]"
                >
                  Analytics: {analyticsConsent === 'granted' ? 'Standard' : 'Essential Only'}
                </button>
              </div>
            </div>
          </div>

          {/* Crawlable SEO & Internal Linking Directory */}
          <div className="mt-10 pt-7 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6 text-[11px] text-[#C7D2CC]">
            <div className="space-y-1.5">
              <p className="font-semibold text-[#FAF8F3] uppercase tracking-wider text-[10px]">
                Marketplace Verticals
              </p>
              <div className="flex flex-col gap-1">
                <a href="/motorcycles-spare-parts" onClick={(e) => { e.preventDefault(); handleTabNavigate('motorcycles-spare-parts'); }} className="hover:text-[#52A4FF] font-semibold text-[#7DD3FC]">
                  MOTORCYCLES &amp; SPARE PARTS (30 Aisles)
                </a>
                <a href="/findit-2070-engine" onClick={(e) => { e.preventDefault(); handleTabNavigate('findit-2070-engine'); }} className="hover:text-[#DFC48C] font-semibold text-[#C5A059]">
                  FINDIT 2070 Opportunity &amp; Revenue Engine
                </a>
                <a href="/cashflow-first" onClick={(e) => { e.preventDefault(); handleTabNavigate('cashflow-first'); }} className="hover:text-[#6FB5AC] font-semibold text-[#A9D6D0]">
                  FINDIT Cashflow First (Personal Wealth Accelerator)
                </a>
                <a href="/ai-corporation" onClick={(e) => { e.preventDefault(); handleTabNavigate('ai-corporation'); }} className="hover:text-[#E2BC5B] font-semibold text-[#FAF8F3]">
                  FINDIT GLOBAL AI CORPORATION (100+ Workforce)
                </a>
                <a href="/findit-empire" onClick={(e) => { e.preventDefault(); handleTabNavigate('findit-empire'); }} className="hover:text-[#F5B942] font-semibold text-[#F5B942]">
                  FINDIT EMPIRE (Child #2 · 12 Venture Depts)
                </a>
                <a href="/findit-civilization" onClick={(e) => { e.preventDefault(); handleTabNavigate('findit-civilization'); }} className="hover:text-teal-300 font-semibold text-teal-300">
                  FINDIT CIVILIZATION (12 Intelligence Depts)
                </a>
                <a href="/findit-infinity" onClick={(e) => { e.preventDefault(); handleTabNavigate('findit-infinity'); }} className="hover:text-sky-300 font-semibold text-sky-300">
                  FINDIT ∞ · The World Engine (Child #3)
                </a>
                <a href="/findit-ai-world" onClick={(e) => { e.preventDefault(); handleTabNavigate('findit-ai-world'); }} className="hover:text-[#DFC48C] font-semibold text-emerald-300">
                  FINDIT AI WORLD (Child #4 · Wealth &amp; Parenthood)
                </a>
                <a href="/findit-venture-foundry" onClick={(e) => { e.preventDefault(); handleTabNavigate('findit-venture-foundry'); }} className="hover:text-[#F5B942] font-semibold text-amber-300">
                  FINDIT VENTURE FOUNDRY (Child #5 · Zero-Upfront Ventures)
                </a>
                <a href="/property-assets" onClick={(e) => { e.preventDefault(); handleTabNavigate('property'); }} className="hover:text-[#E2BC5B] font-semibold text-amber-200">
                  PROPERTY &amp; ASSETS · Personal Wealth &amp; Asset Empire (Child #6)
                </a>
                <a href="/wealth-ecosystem" onClick={(e) => { e.preventDefault(); handleTabNavigate('wealth-ecosystem'); }} className="hover:text-[#DFC48C] font-semibold text-emerald-300">
                  WEALTH 8–∞ · Command Center &amp; Infinite Specialization
                </a>
                <a href="/smart-solutions" onClick={(e) => { e.preventDefault(); handleTabNavigate('smart-solutions'); }} className="hover:text-[#DFC48C] font-semibold text-[#DFC48C]">
                  FINDIT SMART SOLUTIONS · Customer Desire-to-Revenue Engine
                </a>
                <a href="/motor-parts-universe" onClick={(e) => { e.preventDefault(); handleTabNavigate('motor-parts-universe'); }} className="hover:text-[#DFC48C] font-semibold text-[#C5A059]">
                  FINDIT Motor Parts Universe (12 Departments)
                </a>
                <a href="/motorcycles-scout" onClick={(e) => { e.preventDefault(); handleTabNavigate('jiji-scout'); }} className="hover:text-[#6FB5AC] font-medium text-[#A9D6D0]">
                  Live Motorcycle Scout (30-Day Window)
                </a>
                <a href="/motor-exchange/parts" onClick={(e) => { e.preventDefault(); handleTabNavigate('arba-minch-parts'); }} className="hover:text-[#E2BC5B] font-semibold text-[#FAF8F3]">
                  Arba Minch Motor Parts Distribution (50 Categories)
                </a>
                <a href="/money-engine" onClick={(e) => { e.preventDefault(); setMoneyEngineInitialTab('mission'); handleTabNavigate('money-engine'); }} className="hover:text-[#38BDF8] font-semibold text-[#F2CA52]">
                  FINDIT MONEY ENGINE 2070 (15 Sectors &amp; Revenue)
                </a>
                <a href="/inventory-manager" onClick={(e) => { e.preventDefault(); handleTabNavigate('inventory-manager'); }} className="hover:text-teal-300 font-medium text-teal-200">
                  CHATGPT — FINDIT INVENTORY MANAGER
                </a>
                <a href="/motor-exchange" onClick={(e) => { e.preventDefault(); handleTabNavigate('motor-exchange'); }} className="hover:text-[#52A4FF] font-medium text-[#E6ECF4]">
                  FINDIT Motor Exchange 2070
                </a>
                <a href="/motors" onClick={(e) => { e.preventDefault(); handleTabNavigate('motors'); }} className="hover:text-[#E2BC5B]">
                  Motorcycles, Bajaj &amp; Spare Parts
                </a>
                <a href="/cars" onClick={(e) => { e.preventDefault(); handleTabNavigate('cars'); }} className="hover:text-[#E2BC5B]">
                  Electric SUVs, Sedans &amp; Fleets
                </a>
                <a href="/real-estate" onClick={(e) => { e.preventDefault(); handleTabNavigate('real-estate'); }} className="hover:text-[#E2BC5B]">
                  Addis Ababa Homes &amp; Real Estate
                </a>
                <a href="/electronics" onClick={(e) => { e.preventDefault(); handleTabNavigate('electronics'); }} className="hover:text-[#E2BC5B]">
                  Smartphones, Laptops &amp; Studio Gear
                </a>
                <a href="/solar" onClick={(e) => { e.preventDefault(); handleTabNavigate('solar'); }} className="hover:text-[#E2BC5B]">
                  Solar Inverters &amp; Industrial Power
                </a>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#FAF8F3] uppercase tracking-wider text-[10px]">
                FINDIT GLOBAL Divisions
              </p>
              <div className="flex flex-col gap-1">
                <a href="/global-hub" onClick={(e) => { e.preventDefault(); handleTabNavigate('global-hub'); }} className="hover:text-[#E2BC5B]">
                  10 Divisions &amp; 100 Capabilities Hub
                </a>
                <a href="/jobs" onClick={(e) => { e.preventDefault(); handleTabNavigate('jobs'); }} className="hover:text-[#E2BC5B]">
                  Ethiopian &amp; Remote Global Jobs
                </a>
                <a href="/learn" onClick={(e) => { e.preventDefault(); handleTabNavigate('learn'); }} className="hover:text-[#E2BC5B]">
                  Online Tech &amp; Business Courses
                </a>
                <a href="/services" onClick={(e) => { e.preventDefault(); handleTabNavigate('services'); }} className="hover:text-[#E2BC5B]">
                  Verified Local &amp; B2B Services
                </a>
                <a href="/wholesale" onClick={(e) => { e.preventDefault(); handleTabNavigate('wholesale'); }} className="hover:text-[#E2BC5B]">
                  Ethiopian Export &amp; B2B Wholesale
                </a>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#FAF8F3] uppercase tracking-wider text-[10px]">
                Popular Ethiopian Categories
              </p>
              <div className="flex flex-col gap-1">
                <a
                  href="/category/coffee-spices"
                  onClick={(e) => {
                    e.preventDefault();
                    setSelectedCategory('coffee-spices');
                    handleTabNavigate('marketplace');
                  }}
                  className="hover:text-[#E2BC5B]"
                >
                  Yirgacheffe Coffee, Honey &amp; Spices
                </a>
                <a
                  href="/category/smartphones-accessories"
                  onClick={(e) => {
                    e.preventDefault();
                    setSelectedCategory('smartphones-accessories');
                    handleTabNavigate('marketplace');
                  }}
                  className="hover:text-[#E2BC5B]"
                >
                  Smartphones &amp; Accessories Ethiopia
                </a>
                <a href="/digital-store" onClick={(e) => { e.preventDefault(); handleTabNavigate('digital-store'); }} className="hover:text-[#E2BC5B]">
                  Amharic Software &amp; Digital Store
                </a>
                <a href="/creator" onClick={(e) => { e.preventDefault(); handleTabNavigate('creator'); }} className="hover:text-[#E2BC5B]">
                  Creator Thumbnail Studio &amp; Stock
                </a>
                <a href="/intelligence" onClick={(e) => { e.preventDefault(); handleTabNavigate('intelligence'); }} className="hover:text-[#E2BC5B]">
                  FINDIT AI Sourcing Copilot
                </a>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#FAF8F3] uppercase tracking-wider text-[10px]">
                Cities &amp; Search Indexing
              </p>
              <div className="flex flex-col gap-1">
                {(['Addis Ababa', 'Adama', 'Hawassa', 'Bahir Dar', 'Arba Minch'] as const).map((city) => (
                  <a
                    key={city}
                    href={`/?city=${encodeURIComponent(city)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setCityFilter(city);
                      handleTabNavigate('marketplace');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-[#E2BC5B]"
                  >
                    Verified Sellers in {city}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Native-Style Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#F7F4EE]/95 dark:bg-[#0B100D]/95 backdrop-blur-md border-t border-[#E4DDD0] dark:border-white/10 grid grid-cols-5 items-center px-1"
      >
        <button
          type="button"
          onClick={() => {
            handleTabNavigate('marketplace');
            setOriginFilter('all');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium ${
            activeTab === 'marketplace' && originFilter !== 'saved'
              ? 'text-[#0F291E] dark:text-[#E2BC5B] font-semibold'
              : 'text-[#5C665F] dark:text-[#A3B1A8]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabNavigate('categories')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium ${
            activeTab === 'categories'
              ? 'text-[#0F291E] dark:text-[#E2BC5B] font-semibold'
              : 'text-[#5C665F] dark:text-[#A3B1A8]'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Categories</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!user) {
              setFastRegisterOpen(true);
            } else {
              setPostListingOpen(true);
            }
          }}
          className="flex flex-col items-center justify-center -mt-3"
        >
          <span className="w-11 h-11 rounded-full bg-[#C59B38] text-[#0C120F] border-2 border-[#0F291E] dark:border-[#0C120F] shadow-md flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </span>
          <span className="text-[10px] font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-0.5">Post Ad +</span>
        </button>

        <button
          type="button"
          onClick={() => {
            handleTabNavigate('marketplace');
            setOriginFilter('saved');
            notify(
              wishlistIds.length > 0
                ? `Showing ${wishlistIds.length} saved item${wishlistIds.length === 1 ? '' : 's'}.`
                : 'No saved items yet. Tap the heart icon on any item.'
            );
          }}
          className={`relative flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium ${
            activeTab === 'marketplace' && originFilter === 'saved'
              ? 'text-[#0F291E] dark:text-[#E2BC5B] font-semibold'
              : 'text-[#5C665F] dark:text-[#A3B1A8]'
          }`}
        >
          <div className="relative">
            <Heart className="w-4 h-4" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-[9px] font-mono font-bold px-1 rounded-full">
                {wishlistIds.length}
              </span>
            )}
          </div>
          <span>Saved</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (user?.role === 'seller') {
              handleTabNavigate('sell');
            } else if (user?.role === 'admin') {
              handleTabNavigate('owner');
            } else {
              setAuthOpen(true);
            }
          }}
          className={`flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium ${
            activeTab === 'sell' || activeTab === 'owner' || activeTab === 'admin'
              ? 'text-[#0F291E] dark:text-[#E2BC5B] font-semibold'
              : 'text-[#5C665F] dark:text-[#A3B1A8]'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>{user?.role === 'admin' ? 'Owner' : user ? 'Profile' : 'Sign In'}</span>
        </button>
      </nav>

      <ProductDetailModal
        product={selectedProduct}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        authToken={authToken}
        onClose={() => {
          setSelectedProduct(null);
          try {
            const nextUrl = new URL(window.location.href);
            nextUrl.searchParams.delete('item');
            nextUrl.searchParams.delete('product');
            const cleanPath = nextUrl.pathname.startsWith('/product/') ? '/' : nextUrl.pathname;
            window.history.replaceState({}, '', `${cleanPath}${nextUrl.search}`);
          } catch {
            // ignore
          }
        }}
        onAddToCart={(p, qty) => {
          handleAddToCart(p, qty);
          setLockDealTarget({
            product: p,
            quantity: qty,
            unitPriceEtb: p.price_etb,
            intent: 'order',
          });
        }}
        onSelectRelated={handleSelectProduct}
        onOpenChat={handleOpenProductChat}
        onSmartBargain={(p, q) => handleOpenSmartBargain(p, q)}
        isSaved={Boolean(selectedProduct && wishlistIds.includes(selectedProduct.id))}
        onToggleWishlist={handleToggleWishlist}
        onOpenEarnWithFindit={() => handleTabNavigate('earn-with-findit')}
        onNotify={notify}
        allProducts={products}
        onOpenSellerShop={(slug) => {
          setSelectedProduct(null);
          setActiveSellerSlug(slug);
          setActiveTab('seller-shop');
          try {
            window.history.pushState({}, '', `/shop/${encodeURIComponent(slug)}`);
          } catch {
            // ignore
          }
        }}
      />

      <DiscoveryDetailModal
        item={selectedDiscovery}
        language={language}
        currency={currency}
        rates={rates}
        onClose={() => {
          setSelectedDiscovery(null);
          try {
            if (window.location.pathname.startsWith('/discovery/')) {
              window.history.replaceState({}, '', '/');
            }
          } catch {
            // ignore
          }
        }}
        onSelectDiscovery={(d) => setSelectedDiscovery(d)}
        onSearchItem={(queryText) => {
          setSelectedDiscovery(null);
          setSearchQuery(queryText);
          setActiveTab('marketplace');
          setTimeout(() => {
            document.getElementById('live-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }}
        onSellOnFindit={() => {
          setSelectedDiscovery(null);
          if (!user) {
            setFastRegisterOpen(true);
          } else {
            setPostListingOpen(true);
          }
        }}
        onNotify={notify}
      />

      <PostListingModal
        open={postListingOpen}
        onClose={() => setPostListingOpen(false)}
        user={user}
        authToken={authToken}
        categories={categories}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenSellerOnboarding={() => setActiveTab('sell')}
        onOpenPaidUpgrade={() => setPaidUpgradeOpen(true)}
        onListingCreated={() => {
          fetchProducts();
          fetchCategories();
          setCatalogVersion((v) => v + 1);
        }}
        onNotify={notify}
      />

      <SubmitImportCenter
        open={submitImportOpen}
        initialTab={submitImportTab}
        user={user}
        authToken={authToken}
        onClose={() => setSubmitImportOpen(false)}
        onOpenAuth={() => setAuthOpen(true)}
        onCatalogUpdated={() => {
          fetchProducts();
          fetchCategories();
          setCatalogVersion((v) => v + 1);
        }}
        onNotify={notify}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={(id, qty) => {
          if (qty <= 0) {
            setCart((prev) => prev.filter((i) => i.product.id !== id));
          } else {
            setCart((prev) =>
              prev.map((i) => {
                if (i.product.id !== id) return i;
                const capped = i.product.is_digital ? qty : Math.min(Math.max(1, i.product.stock), qty);
                return { ...i, quantity: capped };
              })
            );
          }
        }}
        onRemoveItem={(id) => setCart((prev) => prev.filter((i) => i.product.id !== id))}
        onClearCart={() => setCart([])}
        currency={currency}
        rates={rates}
        user={user}
        authToken={authToken}
        gatewayStatus={gatewayStatus}
        initialPromoCode={initialCoupon}
        onOrderCreated={() => {
          fetchProducts();
        }}
        onOpenPolicy={openPolicy}
        onNotify={notify}
      />

      <AuthModal
        open={authOpen}
        onClose={() => {
          setAuthOpen(false);
          setAuthRecoveryMode(false);
        }}
        user={user}
        authToken={authToken}
        currency={currency}
        rates={rates}
        language={language}
        onAuthSuccess={handleAuthSessionSuccess}
        onLogout={handleLogout}
        onNotify={notify}
        recoveryMode={authRecoveryMode}
        onRecoveryComplete={() => setAuthRecoveryMode(false)}
      />

      {/* Floating Selam AI Concierge Button across the website — safe mobile bounds, zero right-edge clipping */}
      <button
        type="button"
        onClick={() => setAiOpen(true)}
        aria-label="Open Selam AI Concierge"
        className="fixed bottom-20 md:bottom-5 right-3 sm:right-4 z-40 max-w-[calc(100vw-1.5rem)] bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl shadow-xl border border-[#C59B38]/40 dark:border-[#0C120F]/20 flex items-center gap-1.5 sm:gap-2 hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] transition-colors font-display text-xs font-semibold min-h-[40px] whitespace-nowrap"
      >
        <Sparkles className="w-4 h-4 text-[#D6AE4B] dark:text-[#0C120F] shrink-0" />
        <span className="hidden sm:inline">Selam AI Concierge</span>
        <span className="sm:hidden">AI Ask</span>
      </button>

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        initialQuery={aiInitialQuery}
        language={language}
        currency={currency}
        rates={rates}
        products={products}
        user={user}
        authToken={authToken}
        onSelectProduct={handleSelectProduct}
        onAddToCart={handleAddToCart}
        onNotify={notify}
      />

      <FinditAiOpportunityPortal
        open={aiOpportunityOpen}
        onClose={() => setAiOpportunityOpen(false)}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onNotify={notify}
      />

      <LiveEarningEnginePortal
        open={liveEarningOpen}
        onClose={() => setLiveEarningOpen(false)}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        onNotify={notify}
      />

      <Findit2070Portal
        open={findit2070Open}
        onClose={() => setFindit2070Open(false)}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        authToken={authToken}
        onNotify={notify}
      />

      <GlobalIntelligencePortal
        open={globalIntelligenceOpen}
        onClose={() => setGlobalIntelligenceOpen(false)}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        onNotify={notify}
      />

      <OpportunityFoundryPortal
        open={opportunityFoundryOpen}
        onClose={() => setOpportunityFoundryOpen(false)}
        language={language}
        currency={currency}
        rates={rates}
        user={user}
        onNotify={notify}
      />

      <SmartInterfacePersonalizationModal
        open={customizeModalOpen}
        onClose={() => setCustomizeModalOpen(false)}
        preferences={interfacePrefs}
        onSavePreferences={(nextPrefs) => {
          setInterfacePrefs(nextPrefs);
          saveUserInterfacePreferences(nextPrefs, user?.id);
          notify(language === 'am' ? 'የግል ምርጫዎች ተመዝግበዋል።' : 'Interface personalization saved.');
        }}
        language={language}
        onNavigateToFeature={(featureId) => {
          if (featureId === 'findit-2070' || featureId === 'floating-findit-2070') {
            setFindit2070Open(true);
          } else if (featureId === 'findit-ai') {
            setAiOpportunityOpen(true);
          } else if (featureId === 'live-earning') {
            setLiveEarningOpen(true);
          } else if (featureId === 'safety') {
            openPolicy('safety');
          } else if (ALL_VALID_TABS.includes(featureId as ActiveTab)) {
            handleTabNavigate(featureId as ActiveTab);
          }
        }}
      />

      <ChatDrawer
        open={chatOpen}
        onClose={() => {
          setChatOpen(false);
          setChatTargetProduct(null);
        }}
        user={user}
        authToken={authToken}
        targetProduct={chatTargetProduct}
        currency={currency}
        rates={rates}
        onOpenAuth={() => setAuthOpen(true)}
        onNotify={notify}
      />

      <PolicyModal
        open={policyOpen}
        activeTab={policyTab}
        onChangeTab={setPolicyTab}
        onClose={() => setPolicyOpen(false)}
        language={language}
        authToken={authToken}
        defaultName={user?.name || ''}
        defaultContact={user?.phone || user?.email || ''}
        onNotify={notify}
      />

      {/* 1-Tap Lock Deal & Cash Collection Modal */}
      <LockDealModal
        open={Boolean(lockDealTarget)}
        onClose={() => setLockDealTarget(null)}
        target={lockDealTarget}
        currency={currency}
        rates={rates}
        language={language}
        onAddToCart={(p, qty) => handleAddToCart(p, qty)}
        onNotify={notify}
      />

      {/* Signature Feature: Smart Bargain AI & Escrow Deal Matrix */}
      <SmartBargainModal
        open={Boolean(smartBargainTarget)}
        onClose={() => setSmartBargainTarget(null)}
        target={smartBargainTarget}
        currency={currency}
        rates={rates}
        language={language}
        onAddToCart={(p, qty) => handleAddToCart(p, qty)}
        onNotify={notify}
      />

      {/* 1-Minute Fast Register Wizard */}
      <FastRegisterModal
        open={fastRegisterOpen}
        onClose={() => setFastRegisterOpen(false)}
        initialRole="seller"
        onSuccess={(token, u) => {
          handleAuthSessionSuccess(token, u);
          notify(`Welcome, ${u.name}! Your account is active.`);
        }}
        onOpenPostAd={() => setPostListingOpen(true)}
        onOpenPromoterHub={() => {
          document.getElementById('promoter-earnings-hub')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onNotify={notify}
      />

      {/* Paid Monetization & Spotlight Boost Modal */}
      <PaidMonetizationModal
        open={paidUpgradeOpen}
        onClose={() => setPaidUpgradeOpen(false)}
        user={user}
        authToken={authToken}
        currency={currency}
        rates={rates}
        language={language}
        onSuccess={() => {
          notify('Payment receipt logged. Boost activation pending review.');
        }}
        onNotify={notify}
      />

      {/* Docked Edge Tab on right side to open Automated Client Finder & Outreach */}
      <ClientOutreachDockedTab
        onOpen={() => setClientOutreachOpen(true)}
      />

      {/* Automated Client Finder & Outreach Side Panel */}
      <ClientOutreachSidePanel
        open={clientOutreachOpen}
        onClose={() => setClientOutreachOpen(false)}
        user={user}
        authToken={authToken}
        language={language}
        currency={currency}
        onNotify={notify}
      />

      <SideBrowseEdgeTab
        onOpen={() => setSideMenuOpen(true)}
        label={language === 'am' ? 'ሁሉንም ከጎን ይመልከቱ' : 'Browse All Menu'}
      />

      <SideBrowseDrawer
        open={sideMenuOpen}
        onClose={() => setSideMenuOpen(false)}
        activeTab={activeTab}
        onTabChange={handleTabNavigate}
        divisions={globalDivisions}
        categories={categories}
        language={language}
        onToggleLanguage={() => setLanguage((l) => (l === 'en' ? 'am' : 'en'))}
        currency={currency}
        onChangeCurrency={setCurrency}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        user={user}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenChat={() => handleOpenProductChat()}
        onOpenPostListing={() => setPostListingOpen(true)}
        onOpenAiAssistant={() => setAiOpen(true)}
        onOpenClientOutreach={() => setClientOutreachOpen(true)}
        onOpenSponsor={() => setSponsorModalOpen(true)}
        onOpenFindit2070={() => setFindit2070Open(true)}
        onOpenOpportunityFoundry={() => setOpportunityFoundryOpen(true)}
        onOpenGlobalIntelligence={() => setGlobalIntelligenceOpen(true)}
        onOpenLiveEarning={() => setLiveEarningOpen(true)}
        onOpenCustomize={() => setCustomizeModalOpen(true)}
        catalogVersion={catalogVersion}
        onOpenSubmitImport={(tab = 'manual') => {
          setSubmitImportTab(tab);
          setSubmitImportOpen(true);
        }}
        onOpenSmartBargain={() => {
          if (products.length > 0) {
            handleOpenSmartBargain(products[0]);
          }
        }}
        onOpenPolicy={openPolicy}
        onSelectDepartment={(slug) => {
          setSelectedCategory(slug);
          setOriginFilter('all');
          setActiveTab('marketplace');
          setTimeout(() => {
            document.getElementById('live-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }}
        onSelectOrigin={(origin) => {
          setOriginFilter(origin);
          setActiveTab('marketplace');
          setTimeout(() => {
            document.getElementById('live-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }}
        onSelectCity={(city) => {
          setCityFilter(city);
          setActiveTab('marketplace');
          setTimeout(() => {
            document.getElementById('live-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }}
        onSelectMarketItems={() => {
          setActiveTab('marketplace');
          setTimeout(() => {
            document.getElementById('market-available-items')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }}
        onResetHome={() => {
          setSelectedCategory('All');
          setOriginFilter('all');
          setCityFilter('All');
          setMinPriceEtb('');
          setMaxPriceEtb('');
          setVerifiedOnly(false);
          setSearchQuery('');
          setActiveTab('marketplace');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <SponsorInquiryModal
        open={sponsorModalOpen && activeTab !== 'sponsor'}
        onClose={() => setSponsorModalOpen(false)}
        language={language}
        currency={currency}
        rates={rates}
        onNotify={notify}
      />

      {activeGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs overflow-y-auto p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-2xl w-full bg-white dark:bg-[#131B17] rounded-2xl p-6 border border-[#E3DDD0] dark:border-[#24342C] shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#9E7823]">
                  FINDIT ETHIO Buyer Guide · {activeGuide.target_city || 'Ethiopia'}
                </p>
                <h2 className="font-display text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {language === 'am' && activeGuide.title_am ? activeGuide.title_am : activeGuide.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                className="px-3 py-1 rounded-lg bg-[#EFEAE0] dark:bg-[#1C2822] text-xs font-semibold"
              >
                Close
              </button>
            </div>
            <div className="text-xs sm:text-sm text-[#36403A] dark:text-[#D4DED8] whitespace-pre-wrap leading-relaxed max-h-[60vh] overflow-y-auto">
              {language === 'am' && activeGuide.body_am ? activeGuide.body_am : activeGuide.body_en}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEAE0] dark:border-[#223028]">
              <button
                type="button"
                onClick={() => {
                  if (activeGuide.target_category) setSelectedCategory(activeGuide.target_category);
                  if (activeGuide.target_city) setCityFilter(activeGuide.target_city);
                  setActiveGuide(null);
                  handleTabNavigate('marketplace');
                }}
                className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
              >
                Browse Live Listings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Desktop Telegram Help Button (AI Command Center remains in TopBar & Side Drawer) */}
      <a
        href="https://t.me/EthioFindItSupport"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Need Help? Chat on Telegram"
        title={language === 'am' ? 'እገዛ? በቴሌግራም ያውሩ' : 'Telegram Help'}
        className="hidden md:inline-flex fixed bottom-[68px] right-4 z-30 items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#229ED9] hover:bg-[#1E8DBF] text-white text-[11px] font-semibold shadow-lg border border-white/20 transition-colors whitespace-nowrap"
      >
        <Send className="w-3.5 h-3.5 shrink-0" />
        <span>{language === 'am' ? 'ቴሌግራም' : 'Telegram'}</span>
      </a>

      <ExitIntentDealsPrompt
        language={language}
        currentQuery={searchQuery}
        currentCity={cityFilter}
        onNotify={notify}
      />

      {!analyticsNoticeDismissed && (
        <div
          role="region"
          aria-label="Analytics privacy preference"
          className="fixed bottom-[132px] md:bottom-[72px] lg:bottom-4 left-1/2 -translate-x-1/2 w-[min(94vw,520px)] z-30 bg-[#0C120F]/95 text-[#FAF8F3] border border-[#C59B38]/40 rounded-xl px-3.5 py-2.5 shadow-2xl text-[11px] flex flex-wrap items-center justify-between gap-2"
        >
          <p className="text-[#CBD2D9] leading-relaxed">
            We use anonymous first-party analytics to improve search accuracy and product availability across Ethiopia. No personal messages or passwords are ever collected.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAnalyticsConsent('granted');
                setAnalyticsConsentState('granted');
                dismissAnalyticsNotice();
                setAnalyticsNoticeDismissed(true);
              }}
              className="px-2.5 py-1 rounded-md bg-[#C59B38] text-[#0C120F] font-bold"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => {
                setAnalyticsConsent('essential_only');
                setAnalyticsConsentState('essential_only');
                dismissAnalyticsNotice();
                setAnalyticsNoticeDismissed(true);
              }}
              className="px-2.5 py-1 rounded-md bg-white/10 text-[#CBD2D9] hover:bg-white/15"
            >
              Essential Only
            </button>
          </div>
        </div>
      )}

      <MoneyHunterAiWidget
        user={user}
        authToken={authToken}
        language={language}
        currency={currency}
        rates={rates}
        onOpenAuth={() => setAuthOpen(true)}
        onNotify={notify}
      />

      {adminErrors.length > 0 && (
        <div
          role="alert"
          className="fixed bottom-32 md:bottom-20 right-4 z-50 w-[min(92vw,400px)] bg-rose-700 text-white rounded-xl shadow-2xl border border-rose-300/60 p-3.5 space-y-2 text-xs"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-rose-100 font-bold">
                Write / API Error · {adminErrors[0].source}
              </p>
              <p className="font-semibold leading-snug mt-0.5 break-words">
                {adminErrors[0].message}
              </p>
              <p className="text-[10px] font-mono text-rose-100/90 mt-0.5 truncate">
                {adminErrors[0].method} {adminErrors[0].endpoint}
                {adminErrors[0].status ? ` · HTTP ${adminErrors[0].status}` : ''}
                {adminErrors[0].details ? ` · ${adminErrors[0].details}` : ''}
                {' · '}
                {new Date(adminErrors[0].timestamp).toLocaleTimeString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismissAdminWriteError(adminErrors[0].id)}
              aria-label="Dismiss error alert"
              className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px] font-bold shrink-0"
            >
              ×
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/20">
            <span className="text-[10px] font-mono opacity-90">
              {adminErrors.length} error{adminErrors.length === 1 ? '' : 's'} logged
            </span>
            <div className="flex items-center gap-2">
              {user?.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setSubmitImportTab('health');
                    setSubmitImportOpen(true);
                  }}
                  className="px-2.5 py-1 rounded bg-white text-rose-800 text-[10px] font-bold hover:brightness-95"
                >
                  Open Health Log
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissAdminWriteError(adminErrors[0].id)}
                className="px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-[10px] font-semibold"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl border border-[#C59B38]/35 dark:border-[#0C120F]/20 flex items-center gap-2 whitespace-nowrap max-w-[90vw] truncate"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#D6AE4B] dark:text-[#0C120F]" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
