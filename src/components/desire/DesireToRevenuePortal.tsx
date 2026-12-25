import {
  ArrowLeft,
  Bell,
  Bookmark,
  CheckCircle2,
  Copy,
  RefreshCw,
  Scale,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  analyzeSellerListing,
  EXAMPLE_PROBLEM_PROMPTS,
  getEmotionalCue,
  matchProductsToNeed,
  understandCustomerNeed,
  type EmotionKey,
} from '../../lib/desireToRevenueEngine';
import { auth, isFirebaseVerifiedOwner } from '../../lib/firebase';
import {
  deleteD2RCustomerRecord,
  loadAllD2RCustomerRecordsAdmin,
  loadD2REventsAdmin,
  loadD2ROwnerRecords,
  loadMyD2RCustomerRecords,
  readLocalD2REvents,
  saveD2RCustomerRecord,
  trackD2REvent,
  type D2RCustomerRecord,
  type D2RFunnelEvent,
  type D2ROwnerRecord,
} from '../../services/firestoreDesireToRevenue';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../../types/marketplace';
import { ConvincingPresentationModal } from './ConvincingPresentationModal';
import {
  AutonomousImprovementPanel,
  CustomerJourneyPanel,
  OwnerDashboardPanel,
  RevenueFunnelPanel,
} from './OwnerAnalyticsPanels';

type PortalTab =
  | 'solutions'
  | 'journey'
  | 'seller'
  | 'return'
  | 'funnel'
  | 'autonomous'
  | 'owner';

interface DesireToRevenuePortalProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  user: MarketplaceUser | null;
  isOwner: boolean;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenAuth: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

export function DesireToRevenuePortal({
  products,
  language,
  currency,
  rates,
  user,
  isOwner,
  onBack,
  onSelectProduct,
  onAddToCart,
  onOpenAuth,
  onNotify,
}: DesireToRevenuePortalProps) {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<PortalTab>('solutions');

  // Smart Solutions state
  const [problemQuery, setProblemQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [guideProduct, setGuideProduct] = useState<Product | null>(null);

  // Seller Success state
  const [selectedSellerProductId, setSelectedSellerProductId] = useState<number>(
    products[0]?.id || 0,
  );

  // Return Engine form state
  const [reorderItem, setReorderItem] = useState('');
  const [reorderDays, setReorderDays] = useState('30');
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [referralCode, setReferralCode] = useState('');

  // Persistent Firestore state
  const [customerRecords, setCustomerRecords] = useState<D2RCustomerRecord[]>([]);
  const [events, setEvents] = useState<D2RFunnelEvent[]>([]);
  const [ownerRecords, setOwnerRecords] = useState<D2ROwnerRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const localEvents = useMemo(() => readLocalD2REvents(), [activeTab, activeQuery]);
  const usdRate = rates.USD ? Math.round(1 / rates.USD) : 125;

  const loadData = async () => {
    setLoading(true);
    try {
      if (isOwner && isFirebaseVerifiedOwner(auth.currentUser)) {
        const [ev, ow, cr] = await Promise.all([
          loadD2REventsAdmin(),
          loadD2ROwnerRecords(),
          loadAllD2RCustomerRecordsAdmin(),
        ]);
        setEvents(ev);
        setOwnerRecords(ow);
        setCustomerRecords(cr);
      } else if (auth.currentUser) {
        const mine = await loadMyD2RCustomerRecords(auth.currentUser.uid);
        setCustomerRecords(mine);
      } else {
        setCustomerRecords([]);
      }
    } catch (err) {
      console.warn('D2R load warning:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isOwner, user?.id]);

  const needInsight = useMemo(() => {
    if (!activeQuery.trim()) return null;
    return understandCustomerNeed(activeQuery, language, usdRate);
  }, [activeQuery, language, usdRate]);

  const solutionMatches = useMemo(() => {
    if (!needInsight) return [];
    return matchProductsToNeed(products, needInsight, 6);
  }, [products, needInsight]);

  const selectedSellerProduct = useMemo(
    () => products.find((p) => p.id === selectedSellerProductId) || products[0] || null,
    [products, selectedSellerProductId],
  );

  const sellerAudit = useMemo(
    () => (selectedSellerProduct ? analyzeSellerListing(selectedSellerProduct, products, language) : null),
    [selectedSellerProduct, products, language],
  );

  const emotions: EmotionKey[] = [
    'understood',
    'inspired',
    'appreciated',
    'excited',
    'respected',
    'satisfied',
  ];

  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb * (rates.USD || 0.008)).toLocaleString('en-US')}`;
    if (currency === 'EUR') return `€${Math.round(etb * (rates.EUR || 0.0074)).toLocaleString('en-US')}`;
    return `${Math.round(etb).toLocaleString('en-US')} ETB`;
  };

  const runSmartSearch = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setProblemQuery(clean);
    setActiveQuery(clean);
    const parsed = understandCustomerNeed(clean, language, usdRate);
    const found = matchProductsToNeed(products, parsed, 6);
    void trackD2REvent({
      stage: 'search',
      problem_query: clean,
      category_slug: parsed.matchedCategories[0],
      city: parsed.preferredCity || undefined,
      budget_etb: parsed.maxBudgetEtb || undefined,
      language: parsed.detectedLanguage,
      matched_count: found.length,
    });
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(isAm ? 'ጽሁፉ ተቀድቷል።' : 'Copied to clipboard.', 'success');
    } catch {
      onNotify(isAm ? 'መቅዳት አልተቻለም።' : 'Copy blocked by browser.', 'error');
    }
  };

  const handleSaveReorder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      onOpenAuth();
      return;
    }
    if (!reorderItem.trim()) return;
    const days = Math.max(7, Math.min(365, Number(reorderDays) || 30));
    const due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    const saved = await saveD2RCustomerRecord({
      owner_uid: auth.currentUser.uid,
      record_type: 'reorder_reminder',
      title: reorderItem.trim(),
      interval_days: days,
      next_due_at: due,
      status: 'active',
    });
    setCustomerRecords([saved, ...customerRecords]);
    setReorderItem('');
    onNotify(isAm ? 'የድጋሚ ትእዛዝ አስታዋሽ ተቀምጧል።' : 'Reorder reminder saved.', 'success');
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      onOpenAuth();
      return;
    }
    if (!reviewTitle.trim() || !reviewText.trim()) return;
    const saved = await saveD2RCustomerRecord({
      owner_uid: auth.currentUser.uid,
      record_type: 'review',
      title: reviewTitle.trim(),
      rating: reviewRating,
      feedback_text: reviewText.trim(),
      status: 'pending_verification',
    });
    setCustomerRecords([saved, ...customerRecords]);
    void trackD2REvent({ stage: 'review', product_title: reviewTitle.trim(), language });
    setReviewTitle('');
    setReviewText('');
    onNotify(
      isAm ? 'ግምገማዎ ለማረጋገጥ ተልኳል።' : 'Review submitted for purchase verification.',
      'success',
    );
  };

  const handleSaveReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      onOpenAuth();
      return;
    }
    if (!referralCode.trim()) return;
    const saved = await saveD2RCustomerRecord({
      owner_uid: auth.currentUser.uid,
      record_type: 'referral_request',
      title: `Referral credit request — ${referralCode.trim()}`,
      referral_code: referralCode.trim(),
      status: 'pending_verification',
    });
    setCustomerRecords([saved, ...customerRecords]);
    setReferralCode('');
    onNotify(
      isAm
        ? 'የሪፈራል ጥያቄዎ ተመዝግቧል። እውነተኛ ትእዛዝ ሲረጋገጥ ይከፈላል።'
        : 'Referral request logged — rewards release only after verified completed orders.',
      'success',
    );
  };

  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'solutions', label: isAm ? 'Smart Solutions' : 'Smart Solutions' },
    { id: 'journey', label: isAm ? 'የደንበኛ ጉዞ' : 'Customer Journey' },
    { id: 'seller', label: isAm ? 'የሻጭ ስኬት' : 'Seller Success' },
    { id: 'return', label: isAm ? 'ተመላሽ ደንበኛ' : 'Return Engine' },
    { id: 'funnel', label: isAm ? 'ፈነልና ገቢ' : 'Funnel & Revenue' },
    { id: 'autonomous', label: isAm ? 'ራስ-ማሻሻያ' : 'Autonomous Review' },
    { id: 'owner', label: isAm ? 'የባለቤት ዳሽቦርድ' : 'Owner Dashboard' },
  ];

  const myLoyaltyPoints = customerRecords
    .filter((r) => r.record_type === 'loyalty_entry' && r.status === 'verified')
    .reduce((sum, r) => sum + (r.points_delta || 0), 0);

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0B100D] text-[#141916] dark:text-[#F2EEE6]">
      {/* Header Banner */}
      <div className="bg-[#0F291E] text-[#FAF8F3] border-b border-[#C5A059]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs text-[#DFC48C] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-semibold text-balance">
              {isAm ? 'FINDIT የፍላጎት-ወደ-ገቢ ሞተር' : 'FINDIT Customer Desire-to-Revenue Engine'}
            </h1>
            <p className="text-sm text-[#C9D1CC]">
              {isAm
                ? 'መፍትሄ + እውነተኛ ማሳመኛ + ስሜት = የደንበኛ እሴት። የሚፈልጉትን ይንገሩን፤ ትክክለኛውን መፍትሄ እንድታገኙ እናግዝዎታለን።'
                : "SOLUTION + CONVINCE + FEELING = CUSTOMER VALUE. Tell us what you need. We'll help you find the right solution."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-white/25 text-xs font-medium hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAm ? 'አድስ' : 'Refresh Live Data'}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto pb-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#C5A059] text-[#DFC48C]'
                  : 'border-transparent text-[#C9D1CC] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* TAB 1: Smart Solutions (A + B + C + H) */}
        {activeTab === 'solutions' && (
          <div className="space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSmartSearch(problemQuery);
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6B746E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={problemQuery}
                  onChange={(e) => setProblemQuery(e.target.value)}
                  placeholder={
                    isAm
                      ? 'ችግርዎን፣ በጀትዎን እና ከተማዎን ይግለጹ…'
                      : 'Describe the problem you want to solve, your budget, and city…'
                  }
                  className="w-full h-12 pl-10 pr-4 rounded-lg bg-white dark:bg-[#0F1713] border border-[#141916]/15 dark:border-white/15 text-sm"
                />
              </div>
              <button
                type="submit"
                className="h-12 px-6 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                {isAm ? 'ፍላጎቴን ተንትን' : 'Analyze & Match'}
              </button>
            </form>

            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#556059] dark:text-[#A9B3AD]">
              {EXAMPLE_PROBLEM_PROMPTS.map((ex, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => runSmartSearch(isAm ? ex.am : ex.en)}
                  className="underline decoration-[#C5A059]/45 underline-offset-4 hover:text-[#0F291E] dark:hover:text-[#FAF8F3] text-left cursor-pointer"
                >
                  {isAm ? ex.am : ex.en}
                </button>
              ))}
            </div>

            {needInsight && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 p-5 rounded-xl bg-white dark:bg-[#0F1713] border border-[#C5A059]/30 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'የሚፈልጉት' : 'Searching For'}
                    </p>
                    <p>{needInsight.searchingFor.join(' · ')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'ችግሩ' : 'Problem Experienced'}
                    </p>
                    <p>{needInsight.problems.join(' ')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'በጀት / ከተማ' : 'Affordability & Location'}
                    </p>
                    <p className="font-mono tabular-nums">
                      {needInsight.maxBudgetEtb
                        ? `${needInsight.maxBudgetEtb.toLocaleString('en-US')} ETB`
                        : isAm ? 'አልተገለጸም' : 'Open budget'}{' '}
                      · {needInsight.preferredCity || (isAm ? 'ሁሉም ከተሞች' : 'All cities')}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'የሚፈለግ ውጤት' : 'Desired Outcomes'}
                    </p>
                    <p>{needInsight.desiredOutcomes.join(' · ')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#8A3B22] dark:text-[#E59D84]">
                      {isAm ? 'የግዢ እንቅፋቶች' : 'Barriers to Address'}
                    </p>
                    <p>{needInsight.purchaseBarriers.join(' · ')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'ተለዋጭ አማራጮች' : 'Alternatives Considered'}
                    </p>
                    <p>{needInsight.alternatives.join(' · ')}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {solutionMatches.map((m) => (
                    <article
                      key={m.product.id}
                      className="flex flex-col justify-between p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-3"
                    >
                      <div className="space-y-2">
                        <p className="text-[11px] text-[#6B746E] dark:text-[#98A39C]">
                          {m.product.category_name || m.product.category_slug} · {m.product.city || 'Ethiopia'}
                        </p>
                        <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
                          {isAm && m.product.title_am ? m.product.title_am : m.product.title}
                        </h3>
                        <p className="font-mono font-bold tabular-nums text-base text-[#0F291E] dark:text-[#DFC48C]">
                          {formatPrice(m.product.price_etb)}
                        </p>
                        <div className="space-y-1 text-[11px]">
                          {m.fitReasons.map((r, i) => (
                            <p key={i} className="flex items-start gap-1.5 text-[#1B6B4F] dark:text-[#6FB5AC]">
                              <CheckCircle2 className="w-3 h-3 shrink-0 mt-0.5" />
                              <span>{r}</span>
                            </p>
                          ))}
                          {m.gaps.slice(0, 2).map((g, i) => (
                            <p key={i} className="text-[#8A3B22] dark:text-[#E59D84]">{g}</p>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setGuideProduct(m.product);
                          void trackD2REvent({
                            stage: 'convince',
                            product_id: m.product.id,
                            product_title: m.product.title,
                            category_slug: m.product.category_slug,
                            value_etb: m.product.price_etb,
                            language,
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>{isAm ? 'ባለ 10 ክፍል ማሳመኛ' : 'Open 10-Part Guide'}</span>
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {/* C. Emotional Experience Pillars */}
            <section className="pt-4 border-t border-[#141916]/10 dark:border-white/10 space-y-3">
              <h2 className="text-base font-semibold text-[#0F291E] dark:text-[#F2EEE6]">
                {isAm ? 'የደንበኛ ስሜት እና እርካታ መርሆዎች' : 'Emotional Experience Standards'}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {emotions.map((key) => {
                  const cue = getEmotionalCue(key, language);
                  return (
                    <div
                      key={key}
                      className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-1"
                    >
                      <p className="text-xs font-semibold text-[#0F291E] dark:text-[#DFC48C]">{cue.title}</p>
                      <p className="text-xs leading-relaxed text-[#4A554E] dark:text-[#B9C2BC]">{cue.message}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: Customer Journey (D) */}
        {activeTab === 'journey' && (
          <CustomerJourneyPanel
            language={language}
            isOwner={isOwner}
            events={events}
            localEvents={localEvents}
            products={products}
            onNotify={onNotify}
          />
        )}

        {/* TAB 3: Seller Success Engine (E) */}
        {activeTab === 'seller' && (
          <div className="space-y-5">
            {!selectedSellerProduct || !sellerAudit ? (
              <p className="text-sm text-[#556059] dark:text-[#A9B3AD]">
                {isAm ? 'ለመገምገም ምንም ዝርዝር አልተገኘም።' : 'No approved listings available yet to audit.'}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-[#0F291E] dark:text-[#DFC48C] flex flex-wrap items-center gap-2">
                    <span>{isAm ? 'የሚገመገም ዝርዝር ይምረጡ፡' : 'Select listing to improve:'}</span>
                    <select
                      value={selectedSellerProduct.id}
                      onChange={(e) => setSelectedSellerProductId(Number(e.target.value))}
                      className="h-10 px-3 rounded-lg bg-white dark:bg-[#0F1713] border border-[#141916]/15 dark:border-white/15 text-xs max-w-[360px]"
                    >
                      {products.slice(0, 60).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({Math.round(p.price_etb).toLocaleString('en-US')} ETB)
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="text-right">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">
                      {isAm ? 'የዝርዝር ዝግጁነት' : 'Listing Readiness'}
                    </p>
                    <p className="text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#DFC48C]">
                      {sellerAudit.readinessScore} / 100
                    </p>
                  </div>
                </div>

                {/* Live Performance Row */}
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'እይታዎች' : 'Views'}</p>
                    <p className="font-mono font-bold tabular-nums text-lg">{(selectedSellerProduct.views || 0).toLocaleString('en-US')}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'ትእዛዞች' : 'Orders'}</p>
                    <p className="font-mono font-bold tabular-nums text-lg">{selectedSellerProduct.sales_count || 0}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የተገመተ ሽያጭ' : 'Recorded Sales Value'}</p>
                    <p className="font-mono font-bold tabular-nums text-lg">
                      {Math.round((selectedSellerProduct.sales_count || 0) * selectedSellerProduct.price_etb).toLocaleString('en-US')} ETB
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የዋጋ አቀማመጥ' : 'Peer Price Position'}</p>
                    <p className="text-xs font-semibold mt-1">{sellerAudit.pricingComparison.positionLabel}</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {/* Checklist */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2.5">
                    <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'የዝርዝር ጥራት ማረጋገጫ' : 'Honest Quality Checklist'}
                    </h3>
                    <ul className="space-y-2 text-xs">
                      {sellerAudit.checklist.map((item) => (
                        <li key={item.label} className="flex items-start gap-2">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${item.done ? 'text-[#1B6B4F] dark:text-[#6FB5AC]' : 'text-[#A0A9A3]'}`}
                          />
                          <div>
                            <p className="font-medium">{item.label}</p>
                            {!item.done && (
                              <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{item.tip}</p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Photography + Pricing */}
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2">
                      <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                        {isAm ? 'የምርት ፎቶ መመሪያ' : 'Photography Guidance'}
                      </h3>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[#3C4641] dark:text-[#CBD3CE]">
                        {sellerAudit.photoGuidance.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-1.5 text-xs">
                      <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                        {isAm ? 'የምድብ ዋጋ ንጽጽር' : 'Category Price Benchmark'}
                      </h3>
                      <p className="font-mono tabular-nums">
                        Peers: {sellerAudit.pricingComparison.peerCount} · Min:{' '}
                        {sellerAudit.pricingComparison.peerMinEtb?.toLocaleString('en-US') || '—'} · Median:{' '}
                        {sellerAudit.pricingComparison.peerMedianEtb?.toLocaleString('en-US') || '—'} · Max:{' '}
                        {sellerAudit.pricingComparison.peerMaxEtb?.toLocaleString('en-US') || '—'} ETB
                      </p>
                    </div>
                  </div>
                </div>

                {/* Title, Descriptions & Promo Copy */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                        {isAm ? 'የተሻለ ርዕስና መግለጫ (EN)' : 'Upgraded Title & Description (EN)'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void copyText(sellerAudit.suggestedDescriptionEn)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F291E] dark:text-[#DFC48C] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{isAm ? 'ቅዳ' : 'Copy'}</span>
                      </button>
                    </div>
                    <p className="text-xs font-semibold">{sellerAudit.suggestedTitle}</p>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#3C4641] dark:text-[#CBD3CE] bg-[#F6F2E9] dark:bg-[#131C18] p-3 rounded-lg">
                      {sellerAudit.suggestedDescriptionEn}
                    </pre>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                        {isAm ? 'የማስተዋወቂያ ጽሁፍ (Telegram / WhatsApp)' : 'Truthful Promo Copy (Shareable)'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void copyText(isAm ? sellerAudit.promoCopyAm : sellerAudit.promoCopyEn)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F291E] dark:text-[#DFC48C] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{isAm ? 'ቅዳ' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#3C4641] dark:text-[#CBD3CE] bg-[#F6F2E9] dark:bg-[#131C18] p-3 rounded-lg">
                      {isAm ? sellerAudit.promoCopyAm : sellerAudit.promoCopyEn}
                    </pre>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 4: Customer Return Engine (F) */}
        {activeTab === 'return' && (
          <div className="space-y-6">
            {!user ? (
              <div className="p-8 rounded-xl bg-white dark:bg-[#0F1713] border border-[#C5A059]/35 text-center space-y-3">
                <Bell className="w-6 h-6 mx-auto text-[#C5A059]" />
                <h3 className="text-base font-semibold">
                  {isAm ? 'የተቀመጡ ፍለጋዎች፣ ማስጠንቀቂያዎችና ሽልማቶች' : 'Saved Searches, Price Alerts & Rewards'}
                </h3>
                <p className="text-xs text-[#556059] dark:text-[#A9B3AD] max-w-md mx-auto">
                  {isAm
                    ? 'የተቀመጡ ፍለጋዎችዎን፣ የዋጋ ማስጠንቀቂያዎችዎን፣ የድጋሚ ትእዛዝ አስታዋሾችዎን እና እውነተኛ የሽልማት መዝገብዎን ለመክፈት ይግቡ።'
                    : 'Sign in to persist saved searches, price drop alerts, reorder reminders, verified reviews, and transparent loyalty rewards.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-4 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer"
                >
                  {isAm ? 'ግባ / ተመዝገብ' : 'Sign In / Join'}
                </button>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የተረጋገጡ ሎያሊቲ ነጥቦች' : 'Verified Loyalty Points'}</p>
                    <p className="mt-1 text-xl font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#DFC48C]">
                      {myLoyaltyPoints}
                    </p>
                    <p className="text-[11px] text-[#6B746E] dark:text-[#98A39C]">
                      {isAm ? 'ከተረጋገጡ ግዢዎች ብቻ ይሰላል' : 'Funded solely by completed orders'}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የተቀመጡ ፍለጋዎች / ማስጠንቀቂያዎች' : 'Saved Searches & Alerts'}</p>
                    <p className="mt-1 text-xl font-mono font-bold tabular-nums">
                      {customerRecords.filter((r) => r.record_type === 'saved_search' || r.record_type === 'price_alert').length}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10">
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">{isAm ? 'የድጋሚ ትእዛዝ አስታዋሾች' : 'Reorder Reminders'}</p>
                    <p className="mt-1 text-xl font-mono font-bold tabular-nums">
                      {customerRecords.filter((r) => r.record_type === 'reorder_reminder').length}
                    </p>
                  </div>
                </div>

                {/* Forms */}
                <div className="grid gap-4 lg:grid-cols-3">
                  <form
                    onSubmit={handleSaveReorder}
                    className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2.5"
                  >
                    <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'የድጋሚ ትእዛዝ አስታዋሽ' : 'Reorder Reminder'}
                    </h3>
                    <input
                      type="text"
                      required
                      value={reorderItem}
                      onChange={(e) => setReorderItem(e.target.value)}
                      placeholder={isAm ? 'ምሳሌ፡ የሞተር ዘይት / ፍሬን' : 'e.g., Motorcycle engine oil / brake pads'}
                      className="w-full h-9 px-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
                    />
                    <input
                      type="number"
                      min="7"
                      max="365"
                      value={reorderDays}
                      onChange={(e) => setReorderDays(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs font-mono"
                    />
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer"
                    >
                      {isAm ? 'አስታዋሽ አስቀምጥ' : 'Save Reminder'}
                    </button>
                  </form>

                  <form
                    onSubmit={handleSaveReview}
                    className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2.5"
                  >
                    <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C] flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5" />
                      <span>{isAm ? 'እውነተኛ ግምገማ ይጻፉ' : 'Submit Honest Review'}</span>
                    </h3>
                    <input
                      type="text"
                      required
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder={isAm ? 'የምርት ስም' : 'Product purchased'}
                      className="w-full h-9 px-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
                    />
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="w-full h-9 px-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} / 5</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder={isAm ? 'እውነተኛ ልምድዎን ይግለጹ' : 'Share your honest experience'}
                      className="w-full h-9 px-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
                    />
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer"
                    >
                      {isAm ? 'ግምገማ ላክ' : 'Submit for Verification'}
                    </button>
                  </form>

                  <form
                    onSubmit={handleSaveReferral}
                    className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2.5"
                  >
                    <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                      {isAm ? 'የሪፈራል ሽልማት መከታተያ' : 'Transparent Referral Tracker'}
                    </h3>
                    <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">
                      {isAm
                        ? 'ሽልማቶች የሚከፈሉት በተረጋገጠና በተከፈለ ትእዛዝ ላይ ብቻ ነው።'
                        : 'Economically sustainable: rewards accrue only on funded, verified sales.'}
                    </p>
                    <input
                      type="text"
                      required
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value)}
                      placeholder={isAm ? 'የሪፈራል ኮድ ወይም ትእዛዝ ቁጥር' : 'Referral code or order reference'}
                      className="w-full h-9 px-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-xs"
                    />
                    <button
                      type="submit"
                      className="w-full h-9 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold cursor-pointer"
                    >
                      {isAm ? 'ጥያቄ መዝግብ' : 'Log Referral'}
                    </button>
                  </form>
                </div>

                {/* Persistent Record List */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#0F1713] border border-[#141916]/10 dark:border-white/10 space-y-2">
                  <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C] flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{isAm ? 'የተቀመጡ መዝገቦች' : 'Your Saved Return-Engine Records'}</span>
                  </h3>
                  {customerRecords.length === 0 ? (
                    <p className="text-xs text-[#6B746E] dark:text-[#98A39C] py-2">
                      {isAm ? 'ገና ምንም የተቀመጠ መዝገብ የለም።' : 'No saved searches, alerts, or reminders yet.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#141916]/8 dark:divide-white/8 text-xs">
                      {customerRecords.map((r) => (
                        <div key={r.record_uid} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium truncate">{r.title}</p>
                            <p className="text-[11px] text-[#5D6862] dark:text-[#9CA6A0]">
                              {r.record_type.replace(/_/g, ' ')} · {r.status.replace(/_/g, ' ')}
                              {r.next_due_at ? ` · Due ${r.next_due_at}` : ''}
                              {r.rating ? ` · ${r.rating}/5` : ''}
                              {r.target_price_etb ? ` · Target ${Math.round(r.target_price_etb).toLocaleString('en-US')} ETB` : ''}
                            </p>
                          </div>
                          {(r.record_type === 'saved_search' || r.record_type === 'price_alert' || r.record_type === 'reorder_reminder') && (
                            <button
                              type="button"
                              aria-label="Delete record"
                              onClick={async () => {
                                await deleteD2RCustomerRecord(r.record_uid);
                                setCustomerRecords(customerRecords.filter((x) => x.record_uid !== r.record_uid));
                              }}
                              className="text-[#8A3B22] dark:text-[#E59D84] shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 5: Revenue Conversion Intelligence (G) */}
        {activeTab === 'funnel' && (
          <RevenueFunnelPanel
            language={language}
            isOwner={isOwner}
            products={products}
            events={events}
            localEvents={localEvents}
            customerRecords={customerRecords}
            ownerRecords={ownerRecords}
            loading={loading}
            onRefresh={() => void loadData()}
            onOpenAuth={onOpenAuth}
            onOwnerRecordsChange={setOwnerRecords}
            onNotify={onNotify}
          />
        )}

        {/* TAB 6: Autonomous Daily Improvement (I) */}
        {activeTab === 'autonomous' && (
          <AutonomousImprovementPanel
            language={language}
            isOwner={isOwner}
            products={products}
            events={events}
            localEvents={localEvents}
            customerRecords={customerRecords}
            ownerRecords={ownerRecords}
            loading={loading}
            onRefresh={() => void loadData()}
            onOpenAuth={onOpenAuth}
            onOwnerRecordsChange={setOwnerRecords}
            onNotify={onNotify}
          />
        )}

        {/* TAB 7: Dedicated Owner Dashboard (J) */}
        {activeTab === 'owner' && (
          <OwnerDashboardPanel
            language={language}
            isOwner={isOwner}
            products={products}
            events={events}
            localEvents={localEvents}
            customerRecords={customerRecords}
            ownerRecords={ownerRecords}
            loading={loading}
            onRefresh={() => void loadData()}
            onOpenAuth={onOpenAuth}
            onOwnerRecordsChange={setOwnerRecords}
            onNotify={onNotify}
          />
        )}
      </div>

      <ConvincingPresentationModal
        open={Boolean(guideProduct)}
        product={guideProduct}
        allProducts={products}
        need={needInsight}
        language={language}
        currency={currency}
        rates={rates}
        onClose={() => setGuideProduct(null)}
        onSelectProduct={onSelectProduct}
        onAddToCart={onAddToCart}
      />
    </div>
  );
}
