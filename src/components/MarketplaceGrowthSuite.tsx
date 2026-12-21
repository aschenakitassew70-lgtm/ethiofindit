import {
  ArrowLeft,
  BadgeDollarSign,
  Calculator,
  CheckCircle2,
  Code2,
  Copy,
  Flame,
  Gift,
  Globe2,
  MapPin,
  Search,
  Share2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import {
  buildReferralShareUrl,
  claimDailyCheckIn,
  getLoyaltyState,
  getPriceGuideStats,
  getSavedSearches,
  removeSavedSearch,
  saveDigestSignup,
} from '../lib/smartMarketplaceStore';
import type { Category, CurrencyCode, LanguageCode, Product } from '../types/marketplace';

interface RevenueMechanism {
  id: number;
  module: number;
  title: string;
  tier: 'Live' | 'Interactive' | 'Policy';
}

const MODULES = [
  { id: 1, name: 'Seller Visibility & Ad Monetization', short: 'Ads & Boosts' },
  { id: 2, name: 'Seller Subscriptions & Listing Fees', short: 'Subscriptions' },
  { id: 3, name: 'Transaction, Escrow & Fintech Revenue', short: 'Fintech & Escrow' },
  { id: 4, name: 'Amazon-Style Scarcity & Urgency Triggers', short: 'Urgency' },
  { id: 5, name: 'Social Proof & Trust Conversion', short: 'Trust & Proof' },
  { id: 6, name: 'Average Order Value (AOV) & Upsells', short: 'AOV & Bundles' },
  { id: 7, name: 'Retention, Retargeting & Hooks', short: 'Retention' },
  { id: 8, name: 'Traffic, SEO & Viral Growth Loops', short: 'Traffic & SEO' },
  { id: 9, name: 'B2B, Logistics & Ecosystem Revenue', short: 'B2B & Logistics' },
  { id: 10, name: 'UX Friction-Killers & Conversion', short: 'UX & Mobile' },
] as const;

const MECHANISMS: RevenueMechanism[] = [
  // Module 1
  { id: 1, module: 1, title: 'Top VIP / Boosted paid listing slots pinned at top of search', tier: 'Live' },
  { id: 2, module: 1, title: 'Homepage Spotlight paid carousel for featured sellers', tier: 'Live' },
  { id: 3, module: 1, title: 'Urgent Sale red highlight badge upgrade', tier: 'Policy' },
  { id: 4, module: 1, title: 'Auto-Bump to Top scheduled refresh (6h / 12h / 24h)', tier: 'Policy' },
  { id: 5, module: 1, title: 'Category Sponsor Banner slots (Cars, Motors, Electronics)', tier: 'Policy' },
  { id: 6, module: 1, title: 'Pay-Per-Click (PPC) Sponsored tags inside feeds', tier: 'Live' },
  { id: 7, module: 1, title: 'Bold Title & Colored Border visual listing upgrades', tier: 'Live' },
  { id: 8, module: 1, title: 'Social Media Cross-Post Boost (Telegram / TikTok)', tier: 'Policy' },
  { id: 9, module: 1, title: 'Flash Deal of the Day countdown slot', tier: 'Policy' },
  { id: 10, module: 1, title: 'Competitor Page Ad ("Sponsored Alternative")', tier: 'Policy' },
  // Module 2
  { id: 11, module: 2, title: 'Freemium posting limit (first 3 ads free, paid unlimited)', tier: 'Policy' },
  { id: 12, module: 2, title: 'Pro Verified Storefront monthly subscription tier', tier: 'Policy' },
  { id: 13, module: 2, title: 'Verified Business / ID Badge paid trust verification', tier: 'Live' },
  { id: 14, module: 2, title: 'High-value category posting fees (Cars, Real Estate, Machinery)', tier: 'Policy' },
  { id: 15, module: 2, title: 'Extended listing duration upgrades (14d free vs 60–90d paid)', tier: 'Policy' },
  { id: 16, module: 2, title: 'Multi-photo & video upload unlock for Pro sellers', tier: 'Live' },
  { id: 17, module: 2, title: 'Seller Analytics Dashboard (views, calls, search ROI)', tier: 'Live' },
  { id: 18, module: 2, title: 'Bulk CSV / JSON Upload tool for dealers', tier: 'Live' },
  { id: 19, module: 2, title: 'Auto-Reply & Lead CRM tools for merchants', tier: 'Policy' },
  { id: 20, module: 2, title: 'Priority Customer Support badge & faster approval queue', tier: 'Policy' },
  // Module 3
  { id: 21, module: 3, title: 'Optional Safe Escrow Payment (2%–5% service fee)', tier: 'Interactive' },
  { id: 22, module: 3, title: 'Pay-Per-Lead credit wallet for buyer phone unlocks', tier: 'Policy' },
  { id: 23, module: 3, title: 'Cash-on-Delivery (COD) Verification Fee calculator', tier: 'Interactive' },
  { id: 24, module: 3, title: 'Instant Seller Payout fee (48h free vs instant %)', tier: 'Interactive' },
  { id: 25, module: 3, title: 'Installment / Split-Payment calculator badge', tier: 'Live' },
  { id: 26, module: 3, title: 'Buyer Protection Insurance optional checkout checkbox', tier: 'Live' },
  { id: 27, module: 3, title: 'Currency converter toggle (ETB / USD / EUR)', tier: 'Live' },
  { id: 28, module: 3, title: 'Make an Offer / Negotiate binding deposit flow', tier: 'Live' },
  { id: 29, module: 3, title: 'Digital Wallet / Store Credit cashback system', tier: 'Policy' },
  { id: 30, module: 3, title: 'Automated Invoice & Receipt generator', tier: 'Live' },
  // Module 4
  { id: 31, module: 4, title: 'Live Stock Counter ("Only 2 left in stock")', tier: 'Live' },
  { id: 32, module: 4, title: 'Real-Time Viewer Counter (tracked views)', tier: 'Live' },
  { id: 33, module: 4, title: 'Recent Activity & Freshness timestamp', tier: 'Live' },
  { id: 34, module: 4, title: 'Countdown Timer on limited-time price drops', tier: 'Policy' },
  { id: 35, module: 4, title: 'Price Drop Alert badge (strikethrough + % saved)', tier: 'Live' },
  { id: 36, module: 4, title: 'Fast-Selling / Hot Item flame badge', tier: 'Live' },
  { id: 37, module: 4, title: 'Seller response SLA notice ("Replies fast")', tier: 'Live' },
  { id: 38, module: 4, title: 'Seasonal / Holiday urgency promo banners', tier: 'Policy' },
  { id: 39, module: 4, title: 'Last Chance expiring listing alert', tier: 'Policy' },
  { id: 40, module: 4, title: 'Back in Stock high-demand indicator', tier: 'Policy' },
  // Module 5
  { id: 41, module: 5, title: '5-Star Rating summary bar & distribution', tier: 'Live' },
  { id: 42, module: 5, title: 'Verified Buyer review gallery & tag', tier: 'Live' },
  { id: 43, module: 5, title: 'Most Helpful Review highlight box', tier: 'Live' },
  { id: 44, module: 5, title: 'Seller Track Record scorecard (completed sales)', tier: 'Live' },
  { id: 45, module: 5, title: 'Platform Choice / Top Rated algorithmic badge', tier: 'Policy' },
  { id: 46, module: 5, title: 'Public Q&A section on product pages', tier: 'Live' },
  { id: 47, module: 5, title: 'Official Brand / Authorized Dealer checkmark', tier: 'Live' },
  { id: 48, module: 5, title: 'Transparent Safety Checklist modal', tier: 'Live' },
  { id: 49, module: 5, title: 'Report Suspicious Ad 1-click moderation button', tier: 'Live' },
  { id: 50, module: 5, title: 'Sold Out archive display on store profiles', tier: 'Policy' },
  // Module 6
  { id: 51, module: 6, title: 'Frequently Bought Together carousel & bundle box', tier: 'Live' },
  { id: 52, module: 6, title: 'Complete the Setup / Matching Accessories cross-sell', tier: 'Live' },
  { id: 53, module: 6, title: 'Compare with Similar Models side-by-side table', tier: 'Live' },
  { id: 54, module: 6, title: 'Upgrade to Newer/Pro Model upsell callout', tier: 'Policy' },
  { id: 55, module: 6, title: 'Volume / Wholesale Tiered Pricing display', tier: 'Live' },
  { id: 56, module: 6, title: 'Free Delivery Threshold progress bar in Cart', tier: 'Live' },
  { id: 57, module: 6, title: 'Post-Inquiry upsell recommendations', tier: 'Live' },
  { id: 58, module: 6, title: 'Bundle & Save seller tag', tier: 'Policy' },
  { id: 59, module: 6, title: 'Extended Warranty / Service add-on option', tier: 'Policy' },
  { id: 60, module: 6, title: 'Gift Wrap / Special Delivery Note add-on in Cart', tier: 'Live' },
  // Module 7
  { id: 61, module: 7, title: 'Save Search & Notify Me tracker', tier: 'Live' },
  { id: 62, module: 7, title: 'Price Drop Watchlist heart icon (guest + member)', tier: 'Live' },
  { id: 63, module: 7, title: 'Recently Viewed Items persistent horizontal bar', tier: 'Live' },
  { id: 64, module: 7, title: 'Continue Where You Left Off homepage row', tier: 'Live' },
  { id: 65, module: 7, title: 'Exit-Intent Popup (Telegram / Email deal alerts)', tier: 'Live' },
  { id: 66, module: 7, title: 'One-Click Telegram alert subscription link', tier: 'Live' },
  { id: 67, module: 7, title: 'Daily Check-In / Loyalty Points streak system', tier: 'Interactive' },
  { id: 68, module: 7, title: 'Share & Earn referral link generator', tier: 'Interactive' },
  { id: 69, module: 7, title: 'Abandoned Inquiry / Cart reminder prompt', tier: 'Policy' },
  { id: 70, module: 7, title: 'Weekly Top Price Drops digest signup', tier: 'Interactive' },
  // Module 8
  { id: 71, module: 8, title: 'Auto-generated SEO URLs, meta tags & bilingual keywords', tier: 'Live' },
  { id: 72, module: 8, title: 'Share to Telegram / WhatsApp pre-filled buttons', tier: 'Live' },
  { id: 73, module: 8, title: 'Auto-generated 1080×1080 Social Promo Card PNG', tier: 'Live' },
  { id: 74, module: 8, title: 'City & Neighborhood SEO Landing Page quick filters', tier: 'Interactive' },
  { id: 75, module: 8, title: 'Request an Item (Wanted Ads) board', tier: 'Live' },
  { id: 76, module: 8, title: 'Embeddable My Shop Widget HTML snippet', tier: 'Interactive' },
  { id: 77, module: 8, title: 'Price Guide / Market Value Estimator (live catalog stats)', tier: 'Interactive' },
  { id: 78, module: 8, title: 'Blog / Buying Guide section linked to listings', tier: 'Live' },
  { id: 79, module: 8, title: 'QR Code Flyer generator on every listing', tier: 'Live' },
  { id: 80, module: 8, title: 'Affiliate Partner Program links for local creators', tier: 'Interactive' },
  // Module 9
  { id: 81, module: 9, title: 'Book Delivery / Rider integration launcher', tier: 'Policy' },
  { id: 82, module: 9, title: 'Inspection / Mechanic Verification booking flow', tier: 'Policy' },
  { id: 83, module: 9, title: 'Non-intrusive Banner Ad Network zones', tier: 'Policy' },
  { id: 84, module: 9, title: 'Wholesale / Bulk Suppliers dedicated B2B tab', tier: 'Live' },
  { id: 85, module: 9, title: 'Job & Service Gigs monetization tab', tier: 'Live' },
  { id: 86, module: 9, title: 'Flash Auction / Bidding mode for rare items', tier: 'Policy' },
  { id: 87, module: 9, title: 'Trade-In / Swap listing tag', tier: 'Policy' },
  { id: 88, module: 9, title: 'Sponsored Brand Takeover header banner', tier: 'Policy' },
  { id: 89, module: 9, title: 'Market Trend & Demand Reports export', tier: 'Policy' },
  { id: 90, module: 9, title: 'API / Webhook inventory sync for large retailers', tier: 'Policy' },
  // Module 10
  { id: 91, module: 10, title: 'Sticky Mobile Bottom Action Bar (Call, Telegram, Buy)', tier: 'Live' },
  { id: 92, module: 10, title: 'Instant Predictive Search with typo-tolerance', tier: 'Live' },
  { id: 93, module: 10, title: 'One-Tap Filter Chips (Under 5K, Verified, New, Negotiable)', tier: 'Live' },
  { id: 94, module: 10, title: 'Lazy-loading + auto WebP client-side image compression', tier: 'Live' },
  { id: 95, module: 10, title: 'Skeleton loading states to prevent bounce', tier: 'Live' },
  { id: 96, module: 10, title: 'Instant Bilingual Toggle (English / Amharic)', tier: 'Live' },
  { id: 97, module: 10, title: 'Guest browsing, wishlist & inquiry before signup', tier: 'Live' },
  { id: 98, module: 10, title: 'Smart Location filter ("Trending Near You")', tier: 'Live' },
  { id: 99, module: 10, title: 'High-contrast Call / Chat ROI tracking counter', tier: 'Live' },
  { id: 100, module: 10, title: 'Edge OG dynamic social previews for shared links', tier: 'Live' },
];

const LOCAL_SEO_LANDINGS = [
  { label: 'Best Deals in Addis Ababa', city: 'Addis Ababa', cat: 'All' },
  { label: 'Motors & Parts in Arba Minch', city: 'Arba Minch', cat: 'automotive-motorcycle' },
  { label: 'Electronics in Hawassa', city: 'Hawassa', cat: 'electronics' },
  { label: 'Deals in Adama', city: 'Adama', cat: 'All' },
  { label: 'Deals in Bahir Dar', city: 'Bahir Dar', cat: 'All' },
  { label: 'Deals in Dire Dawa', city: 'Dire Dawa', cat: 'All' },
];

export function MarketplaceGrowthSuite({
  language,
  currency,
  rates,
  products,
  categories,
  onNavigateCatalog,
  onNotify,
  onBack,
}: {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  products: Product[];
  categories: Category[];
  onNavigateCatalog: (opts: { city?: string; category?: string }) => void;
  onNotify: (msg: string) => void;
  onBack: () => void;
}) {
  const isAm = language === 'am';
  const [selectedModule, setSelectedModule] = useState<number>(0);
  const [query, setQuery] = useState('');
  const [estCategory, setEstCategory] = useState('all');
  const [escrowAmount, setEscrowAmount] = useState('25000');
  const [loyalty, setLoyalty] = useState(() => getLoyaltyState());
  const [savedSearches, setSavedSearches] = useState(() => getSavedSearches());
  const [digestContact, setDigestContact] = useState('');

  const priceStats = useMemo(
    () => getPriceGuideStats(products, estCategory),
    [products, estCategory]
  );

  const filteredMechanisms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MECHANISMS.filter((m) => {
      if (selectedModule > 0 && m.module !== selectedModule) return false;
      if (q && !m.title.toLowerCase().includes(q) && !String(m.id).includes(q)) return false;
      return true;
    });
  }, [selectedModule, query]);

  const refUrl = buildReferralShareUrl(loyalty.referralCode);
  const widgetCode = `<iframe src="https://ethiofindit.com/?embed=shop" width="100%" height="520" style="border:0;border-radius:16px;" loading="lazy" title="EthioFindIt Shop"></iframe>`;
  const escrowNum = Math.max(0, Number(escrowAmount) || 0);
  const liveCount = MECHANISMS.filter((m) => m.tier === 'Live').length;
  const interactiveCount = MECHANISMS.filter((m) => m.tier === 'Interactive').length;

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    onNotify(`${label} copied.`);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#24342C] pb-5">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-[#E2BC5B] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? '100 የገቢና እድገት መሣሪያዎች ማዕከል' : 'Marketplace Growth & Monetization Suite (100)'}
          </h1>
          <p className="text-xs sm:text-sm text-[#525D55] dark:text-[#A9B4AD]">
            {isAm
              ? 'ሁሉም 10 ሞጁሎች ከነዋሪ ገጾችዎ ጋር ሳይነኩ የተጨመሩ።'
              : `Additive 10-module conversion, retention & revenue toolkit — ${liveCount} live features, ${interactiveCount} interactive tools, and configurable seller policies.`}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="px-3 py-2 rounded-xl bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/60">
            <span className="text-[#E2BC5B] font-bold">{loyalty.points}</span> pts · {loyalty.streakDays}d streak
          </div>
        </div>
      </div>

      {/* Interactive Live Revenue & Growth Tools Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 77. Price Guide / Market Value Estimator */}
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#C59B38]" />
            Price Guide &amp; Market Value Estimator
          </h2>
          <select
            value={estCategory}
            onChange={(e) => setEstCategory(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
          >
            <option value="all">All Live Listings ({products.length})</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name_en}
              </option>
            ))}
          </select>
          {priceStats ? (
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#ECE7DC] dark:border-[#1E2B24]">
                <dt className="text-[10px] text-[#5A635D]">Median ETB</dt>
                <dd className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  {formatMoney(priceStats.medianEtb, currency, rates)}
                </dd>
              </div>
              <div className="p-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#ECE7DC] dark:border-[#1E2B24]">
                <dt className="text-[10px] text-[#5A635D]">Average ETB</dt>
                <dd className="font-mono font-bold">{formatMoney(priceStats.avgEtb, currency, rates)}</dd>
              </div>
              <div className="p-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#ECE7DC] dark:border-[#1E2B24]">
                <dt className="text-[10px] text-[#5A635D]">Lowest</dt>
                <dd className="font-mono">{formatMoney(priceStats.minEtb, currency, rates)}</dd>
              </div>
              <div className="p-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#ECE7DC] dark:border-[#1E2B24]">
                <dt className="text-[10px] text-[#5A635D]">Highest ({priceStats.count})</dt>
                <dd className="font-mono">{formatMoney(priceStats.maxEtb, currency, rates)}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-[#6A736D]">No priced listings yet in this category.</p>
          )}
        </div>

        {/* 67 & 68. Daily Check-In Loyalty + Share & Earn Referral Link */}
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#C59B38]" />
            Daily Check-In &amp; Share-to-Earn
          </h2>
          <p className="text-xs text-[#525D55] dark:text-[#A9B4AD]">
            Check in daily for bonus loyalty points and share your personal link to invite buyers &amp; sellers.
          </p>
          <button
            type="button"
            onClick={() => {
              const res = claimDailyCheckIn();
              setLoyalty(res.state);
              onNotify(
                res.awarded
                  ? `+${res.rewardPoints} loyalty points earned! Streak: ${res.state.streakDays}d`
                  : 'Already checked in today — come back tomorrow!'
              );
            }}
            className="w-full py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Claim Daily Check-In ({loyalty.points} pts)</span>
          </button>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={refUrl}
              className="flex-1 px-2.5 py-1.5 text-[11px] font-mono rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <button
              type="button"
              onClick={() => copyText(refUrl, 'Referral link')}
              className="px-2.5 py-1.5 rounded-lg border border-[#C59B38] text-[11px] font-semibold text-[#0F291E] dark:text-[#E2BC5B] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 21, 23, 24, 25. Escrow / COD / Instant Payout Fee Estimator */}
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#C59B38]" />
            Escrow, COD &amp; Split-Pay Calculator
          </h2>
          <label className="block text-[11px] text-[#5A635D]">
            Order Amount (ETB)
            <input
              type="number"
              min="0"
              value={escrowAmount}
              onChange={(e) => setEscrowAmount(e.target.value)}
              className="w-full mt-1 px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </label>
          <ul className="space-y-1 text-[11px] font-mono text-[#334039] dark:text-[#CFD9D2]">
            <li className="flex justify-between">
              <span>Safe Escrow Fee (2.5%):</span>
              <strong>{Math.round(escrowNum * 0.025).toLocaleString()} ETB</strong>
            </li>
            <li className="flex justify-between">
              <span>Instant Payout Fee (1.5%):</span>
              <strong>{Math.round(escrowNum * 0.015).toLocaleString()} ETB</strong>
            </li>
            <li className="flex justify-between">
              <span>Buyer Protection (1.0%):</span>
              <strong>{Math.round(escrowNum * 0.01).toLocaleString()} ETB</strong>
            </li>
            <li className="flex justify-between border-t border-[#E3DDD0] dark:border-[#24342C] pt-1">
              <span>Est. 6-Mo Split Payment:</span>
              <strong className="text-[#0F291E] dark:text-[#E2BC5B]">
                {Math.round(escrowNum / 6).toLocaleString()} ETB/mo
              </strong>
            </li>
          </ul>
        </div>

        {/* 74. City & Neighborhood SEO Landing Links */}
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#C59B38]" />
            City &amp; Neighborhood SEO Pages
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {LOCAL_SEO_LANDINGS.map((loc) => (
              <button
                key={loc.label}
                type="button"
                onClick={() => onNavigateCatalog({ city: loc.city, category: loc.cat })}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] cursor-pointer"
              >
                {loc.label}
              </button>
            ))}
          </div>
        </div>

        {/* 76. Embeddable Shop Widget */}
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#C59B38]" />
            Embeddable "My Shop Widget"
          </h2>
          <textarea
            readOnly
            rows={3}
            value={widgetCode}
            className="w-full p-2 text-[10px] font-mono rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="button"
            onClick={() => copyText(widgetCode, 'Embed widget code')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Copy Bio/Site Embed Code</span>
          </button>
        </div>

        {/* 61 & 70. Saved Searches & Weekly Deals Digest */}
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3">
          <h2 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-[#C59B38]" />
            Saved Searches &amp; Weekly Digest
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!digestContact.trim()) return;
              saveDigestSignup(digestContact);
              setDigestContact('');
              onNotify('Weekly price drops digest subscribed!');
            }}
            className="flex gap-2"
          >
            <input
              value={digestContact}
              onChange={(e) => setDigestContact(e.target.value)}
              placeholder="Email or @telegram"
              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold cursor-pointer"
            >
              Join
            </button>
          </form>
          {savedSearches.length > 0 ? (
            <ul className="space-y-1 max-h-24 overflow-y-auto text-[11px]">
              {savedSearches.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 bg-white dark:bg-[#0D1310] px-2 py-1 rounded border border-[#ECE7DC] dark:border-[#1E2B24]">
                  <span className="truncate">{s.query} · {s.city}</span>
                  <button
                    type="button"
                    onClick={() => setSavedSearches(removeSavedSearch(s.id))}
                    className="text-rose-600 font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-[#6A736D]">Save any search in the marketplace to track it here.</p>
          )}
        </div>
      </div>

      {/* Complete 10-Module / 100-Mechanism Directory */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
            <BadgeDollarSign className="w-5 h-5 text-[#C59B38]" />
            All 10 Modules · 100 Marketplace Revenue &amp; Conversion Features
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6A736D]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter 100 features..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedModule(0)}
            className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
              selectedModule === 0
                ? 'bg-[#0F291E] text-white border-[#0F291E] dark:bg-[#C59B38] dark:text-[#0C120F]'
                : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            All (100)
          </button>
          {MODULES.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => setSelectedModule(mod.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                selectedModule === mod.id
                  ? 'bg-[#0F291E] text-white border-[#0F291E] dark:bg-[#C59B38] dark:text-[#0C120F]'
                  : 'bg-white dark:bg-[#131B17] border-[#DDD5C4] dark:border-[#24342C]'
              }`}
            >
              M{mod.id}: {mod.short}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredMechanisms.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] flex items-start justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] font-mono text-[#6A736D]">
                  #{item.id} · Module {item.module}
                </span>
                <p className="font-medium text-[#161A18] dark:text-[#FAF8F3] leading-snug">
                  {item.title}
                </p>
              </div>
              <span
                className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  item.tier === 'Live'
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : item.tier === 'Interactive'
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {item.tier === 'Live' && <CheckCircle2 className="w-2.5 h-2.5" />}
                {item.tier === 'Interactive' && <Sparkles className="w-2.5 h-2.5" />}
                {item.tier}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
