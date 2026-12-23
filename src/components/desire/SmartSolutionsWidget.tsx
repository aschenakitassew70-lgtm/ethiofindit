import {
  ArrowRight,
  Bell,
  Bookmark,
  CheckCircle2,
  Compass,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  EXAMPLE_PROBLEM_PROMPTS,
  getEmotionalCue,
  matchProductsToNeed,
  understandCustomerNeed,
  type CustomerNeedInsight,
} from '../../lib/desireToRevenueEngine';
import {
  saveD2RCustomerRecord,
  trackD2REvent,
} from '../../services/firestoreDesireToRevenue';
import { auth } from '../../lib/firebase';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../../types/marketplace';
import { ConvincingPresentationModal } from './ConvincingPresentationModal';

interface SmartSolutionsWidgetProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  user: MarketplaceUser | null;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenPortal?: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

export function SmartSolutionsWidget({
  products,
  language,
  currency,
  rates,
  user,
  onSelectProduct,
  onAddToCart,
  onOpenPortal,
  onNotify,
}: SmartSolutionsWidgetProps) {
  const isAm = language === 'am';
  const [queryInput, setQueryInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [activeGuideProduct, setActiveGuideProduct] = useState<Product | null>(null);
  const [savingSearch, setSavingSearch] = useState(false);

  const usdRate = rates.USD ? Math.round(1 / rates.USD) : 125;

  const needInsight: CustomerNeedInsight | null = useMemo(() => {
    if (!submittedQuery.trim()) return null;
    return understandCustomerNeed(submittedQuery, language, usdRate);
  }, [submittedQuery, language, usdRate]);

  const matches = useMemo(() => {
    if (!needInsight) return [];
    return matchProductsToNeed(products, needInsight, 3);
  }, [products, needInsight]);

  const cue = getEmotionalCue('understood', language);

  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb * (rates.USD || 0.008)).toLocaleString('en-US')}`;
    if (currency === 'EUR') return `€${Math.round(etb * (rates.EUR || 0.0074)).toLocaleString('en-US')}`;
    return `${Math.round(etb).toLocaleString('en-US')} ETB`;
  };

  const runSearch = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setQueryInput(clean);
    setSubmittedQuery(clean);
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
    void trackD2REvent({
      stage: 'understand',
      problem_query: clean,
      category_slug: parsed.matchedCategories[0],
      city: parsed.preferredCity || undefined,
      budget_etb: parsed.maxBudgetEtb || undefined,
      language: parsed.detectedLanguage,
      matched_count: found.length,
    });
  };

  const handleSaveSearch = async () => {
    if (!needInsight) return;
    if (!auth.currentUser) {
      onNotify(
        isAm ? 'ፍለጋዎን ለማስቀመጥ መጀመሪያ ይግቡ።' : 'Please sign in first to save searches across sessions.',
        'info',
      );
      return;
    }
    setSavingSearch(true);
    try {
      await saveD2RCustomerRecord({
        owner_uid: auth.currentUser.uid,
        record_type: 'saved_search',
        title: needInsight.rawQuery.slice(0, 140),
        query_text: needInsight.rawQuery,
        category_slug: needInsight.matchedCategories[0],
        city: needInsight.preferredCity || undefined,
        target_price_etb: needInsight.maxBudgetEtb || undefined,
        status: 'active',
      });
      void trackD2REvent({
        stage: 'return',
        problem_query: needInsight.rawQuery,
        reason: 'saved_search',
        language,
      });
      onNotify(
        isAm ? 'ፍለጋዎ በደንበኛ መመለሻ ዝርዝርዎ ተቀምጧል።' : 'Saved to your Smart Solutions alerts.',
        'success',
      );
    } catch {
      onNotify(isAm ? 'ፍለጋ ማስቀመጥ አልተቻለም።' : 'Could not save search right now.', 'error');
    } finally {
      setSavingSearch(false);
    }
  };

  const handleSavePriceAlert = async (product: Product) => {
    if (!auth.currentUser) {
      onNotify(
        isAm ? 'የዋጋ ማስጠንቀቂያ ለማስቀመጥ መጀመሪያ ይግቡ።' : 'Please sign in first to save a price alert.',
        'info',
      );
      return;
    }
    try {
      await saveD2RCustomerRecord({
        owner_uid: auth.currentUser.uid,
        record_type: 'price_alert',
        title: product.title,
        product_id: product.id,
        category_slug: product.category_slug,
        city: product.city,
        current_price_etb: product.price_etb,
        target_price_etb: Math.round(product.price_etb * 0.92),
        status: 'active',
      });
      onNotify(
        isAm
          ? `ለ${product.title} የዋጋ ማስጠንቀቂያ ተዘጋጅቷል።`
          : `Price alert saved for ${product.title}.`,
        'success',
      );
    } catch {
      onNotify(isAm ? 'ማስጠንቀቂያ ማስቀመጥ አልተቻለም።' : 'Could not save price alert right now.', 'error');
    }
  };

  return (
    <section
      aria-label="FINDIT Smart Solutions"
      className="max-w-7xl mx-auto px-4 sm:px-6 pt-0 pb-0"
    >
      <div className="bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#C5A059]/30 rounded-xl p-5 sm:p-7 space-y-5">
        {/* Heading row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1">
            <p className="text-[11px] font-medium text-[#8B6E2F] dark:text-[#DFC48C] tracking-[0.06em]">
              {isAm ? 'ችግር-መር ፍለጋ እና እውነተኛ መፍትሄ' : 'Customer Desire-to-Revenue Engine'}
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#0F291E] dark:text-[#F2EEE6] text-balance">
              FINDIT SMART SOLUTIONS
            </h2>
            <p className="text-sm text-[#4A554E] dark:text-[#B9C2BC]">
              {isAm
                ? 'የሚፈልጉትን ይንገሩን። ትክክለኛውን መፍትሄ እንድታገኙ እናግዝዎታለን።'
                : "Tell us what you need. We'll help you find the right solution."}
            </p>
          </div>
          {onOpenPortal && (
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0F291E]/20 dark:border-[#C5A059]/40 text-xs font-semibold text-[#0F291E] dark:text-[#DFC48C] hover:bg-[#0F291E] hover:text-[#FAF8F3] dark:hover:bg-[#C5A059] dark:hover:text-[#0B100D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{isAm ? 'ሙሉ Smart Solutions ዳሽቦርድ' : 'Open Full Engine'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Interactive Problem Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(queryInput);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#6B746E] dark:text-[#8E9892] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={
                isAm
                  ? 'ምሳሌ፡ ለጠጣር መንገድ አስተማማኝ ሞተር ሳይክል በ180,000 ብር በጀት እፈልጋለሁ'
                  : 'Describe your need, budget, or city (e.g., reliable motorcycle for rough roads under 180,000 ETB)'
              }
              className="w-full h-12 pl-10 pr-4 rounded-lg bg-white dark:bg-[#0B100D] border border-[#141916]/15 dark:border-white/15 text-sm text-[#141916] dark:text-[#F2EEE6] placeholder:text-[#78827C] focus:outline-none focus:border-[#C5A059]"
            />
          </div>
          <button
            type="submit"
            className="h-12 px-6 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-sm font-semibold hover:bg-[#173B2C] dark:hover:bg-[#D5B26B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isAm ? 'መፍትሄ ፈልግ' : 'Find Solutions'}
          </button>
        </form>

        {/* Example problem starters */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#556059] dark:text-[#A9B3AD]">
          <span className="font-medium text-[#0F291E] dark:text-[#DFC48C]">
            {isAm ? 'ምሳሌዎች፡' : 'Try:'}
          </span>
          {EXAMPLE_PROBLEM_PROMPTS.slice(0, 3).map((ex, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => runSearch(isAm ? ex.am : ex.en)}
              className="text-left underline decoration-[#C5A059]/45 underline-offset-4 hover:text-[#0F291E] dark:hover:text-[#FAF8F3] transition-colors cursor-pointer"
            >
              {isAm ? ex.am : ex.en}
            </button>
          ))}
        </div>

        {/* Quiet reassurance line before search */}
        {!needInsight && (
          <p className="text-xs text-[#5D6862] dark:text-[#9FA9A3] pt-1 border-t border-[#141916]/8 dark:border-white/8">
            {cue.title} · {cue.message}
          </p>
        )}

        {/* Live Understanding + Real Listing Matches */}
        {needInsight && (
          <div className="pt-5 border-t border-[#141916]/10 dark:border-white/10 space-y-5">
            {/* A. What we understood */}
            <div className="grid gap-4 md:grid-cols-3 bg-[#F3EEE4] dark:bg-[#131C18] rounded-lg p-4 border border-[#141916]/8 dark:border-white/8 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                  {isAm ? 'የተረዳነው ችግር' : 'Problem Detected'}
                </p>
                <p className="text-[#3C4641] dark:text-[#CBD3CE] leading-relaxed">
                  {needInsight.problems[0]}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                  {isAm ? 'በጀት እና ከተማ' : 'Budget & Location'}
                </p>
                <p className="font-mono tabular-nums text-[#3C4641] dark:text-[#CBD3CE]">
                  {needInsight.maxBudgetEtb
                    ? `${needInsight.maxBudgetEtb.toLocaleString('en-US')} ETB max`
                    : isAm
                      ? 'በጀት አልተገለጸም'
                      : 'Open budget'}
                  {' · '}
                  {needInsight.preferredCity || (isAm ? 'ሁሉም ከተሞች' : 'All cities')}
                </p>
                <p className="text-[#5D6862] dark:text-[#9FA9A3]">
                  {needInsight.desiredOutcomes.slice(0, 2).join(' · ')}
                </p>
              </div>
              <div className="space-y-1.5 flex flex-col justify-between">
                <div>
                  <p className="font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                    {isAm ? 'ከግዢ በፊት የሚታዩ ነገሮች' : 'Watchouts & Alternatives'}
                  </p>
                  <p className="text-[#3C4641] dark:text-[#CBD3CE] leading-relaxed">
                    {needInsight.alternatives[0]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingSearch}
                    onClick={handleSaveSearch}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#C5A059]/45 text-[11px] font-semibold text-[#0F291E] dark:text-[#DFC48C] hover:bg-[#C5A059]/12 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Bookmark className="w-3 h-3" />
                    <span>{savingSearch ? (isAm ? 'በማስቀመጥ ላይ…' : 'Saving…') : isAm ? 'ፍለጋ አስቀምጥ' : 'Save Search'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedQuery('');
                      setQueryInput('');
                    }}
                    className="text-[11px] text-[#5D6862] dark:text-[#9FA9A3] hover:underline cursor-pointer px-1"
                  >
                    {isAm ? 'አጽዳ' : 'Clear'}
                  </button>
                </div>
              </div>
            </div>

            {/* Real matched listings */}
            {matches.length === 0 ? (
              <div className="p-5 rounded-lg border border-[#141916]/10 dark:border-white/10 text-sm text-[#4A554E] dark:text-[#B9C2BC]">
                {isAm
                  ? 'እስካሁን ከዚህ ፍላጎት ጋር የተዛመደ ዝርዝር የለም። ፍለጋዎን በማስቀመጥ አዲስ ምርት ሲገባ ማየት ይችላሉ።'
                  : 'No approved listings matched yet. Save this search so our team can prioritize sourcing genuine supply.'}
              </div>
            ) : (
              <>
                <div className="grid gap-4 md:grid-cols-3 items-stretch">
                  {matches.map((m) => {
                    const p = m.product;
                    return (
                      <article
                        key={p.id}
                        className="flex flex-col justify-between bg-white dark:bg-[#0B100D] border border-[#141916]/10 dark:border-white/10 rounded-lg overflow-hidden"
                      >
                        <div>
                          <div className="relative h-40 bg-[#EFEAE0] dark:bg-[#141C18] overflow-hidden">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs text-[#6B746E] dark:text-[#8E9892] px-4 text-center">
                                {p.category_name || p.category_slug} · {isAm ? 'ፎቶ ከሻጭ ይጠይቁ' : 'Request photo from seller'}
                              </div>
                            )}
                          </div>
                          <div className="p-4 space-y-2">
                            <p className="text-[11px] text-[#6B746E] dark:text-[#98A39C]">
                              {p.category_name || p.category_slug} · {p.city || (isAm ? 'ኢትዮጵያ' : 'Ethiopia')} · {p.seller_verified ? (isAm ? 'የተረጋገጠ' : 'Verified') : (isAm ? 'ያልተረጋገጠ' : 'Unverified')}
                            </p>
                            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#F2EEE6] line-clamp-2 min-h-[2.5rem]">
                              {isAm && p.title_am ? p.title_am : p.title}
                            </h3>
                            <p className="text-base font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#DFC48C]">
                              {formatPrice(p.price_etb)}
                            </p>
                            <div className="space-y-1 text-[11px] text-[#3C4641] dark:text-[#C4CDC7]">
                              {m.fitReasons.slice(0, 2).map((r, i) => (
                                <p key={i} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="w-3 h-3 text-[#1B6B4F] dark:text-[#6FB5AC] shrink-0 mt-0.5" />
                                  <span>{r}</span>
                                </p>
                              ))}
                              {m.gaps.slice(0, 1).map((g, i) => (
                                <p key={i} className="text-[#8A3B22] dark:text-[#E59D84]">
                                  {isAm ? 'ማሳሰቢያ፡ ' : 'Note: '}{g}
                                </p>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveGuideProduct(p);
                              void trackD2REvent({
                                stage: 'convince',
                                product_id: p.id,
                                product_title: p.title,
                                category_slug: p.category_slug,
                                city: p.city,
                                value_etb: p.price_etb,
                                language,
                              });
                            }}
                            className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                          >
                            <Scale className="w-3.5 h-3.5" />
                            <span>{isAm ? 'ለምን ይስማማል?' : 'Why This Fits'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(p)}
                            className="inline-flex items-center justify-center h-9 px-3 rounded-lg border border-[#141916]/15 dark:border-white/15 text-[11px] font-medium text-[#141916] dark:text-[#F2EEE6] hover:border-[#C5A059] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {isAm ? 'ሻጭ / ዝርዝር' : 'Seller'}
                          </button>
                          {user && (
                            <button
                              type="button"
                              aria-label={isAm ? 'የዋጋ ማስጠንቀቂያ' : 'Save price alert'}
                              onClick={() => void handleSavePriceAlert(p)}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#141916]/15 dark:border-white/15 text-[#4A554E] dark:text-[#B9C2BC] hover:border-[#C5A059] transition-colors cursor-pointer"
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Quick Side-by-Side Comparison */}
                {matches.length >= 2 && (
                  <div className="overflow-x-auto border border-[#141916]/10 dark:border-white/10 rounded-lg">
                    <table className="w-full text-left text-xs min-w-[560px]">
                      <thead className="bg-[#F3EEE4] dark:bg-[#131C18] text-[#3F4944] dark:text-[#B9C2BC]">
                        <tr>
                          <th className="py-2 px-3 font-semibold">{isAm ? 'ተመራጭ ዝርዝር' : 'Option'}</th>
                          <th className="py-2 px-3 font-semibold text-right">{isAm ? 'ዋጋ' : 'Price'}</th>
                          <th className="py-2 px-3 font-semibold">{isAm ? 'ከተማ' : 'City'}</th>
                          <th className="py-2 px-3 font-semibold">{isAm ? 'ሁኔታ' : 'Condition'}</th>
                          <th className="py-2 px-3 font-semibold">{isAm ? 'ማረጋገጫ' : 'Trust'}</th>
                          <th className="py-2 px-3 font-semibold">{isAm ? 'በጀት' : 'Budget Fit'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#141916]/8 dark:divide-white/8 bg-white dark:bg-[#0B100D]">
                        {matches.map((m) => (
                          <tr key={m.product.id}>
                            <td className="py-2 px-3 font-medium max-w-[220px] truncate">
                              {isAm && m.product.title_am ? m.product.title_am : m.product.title}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatPrice(m.product.price_etb)}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">{m.product.city || '—'}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{m.product.condition || '—'}</td>
                            <td className="py-2 px-3 whitespace-nowrap inline-flex items-center gap-1">
                              {m.product.seller_verified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#1B6B4F] dark:text-[#6FB5AC]" />
                              )}
                              <span>
                                {m.product.seller_verified ? (isAm ? 'የተረጋገጠ' : 'Verified') : (isAm ? 'ያልተረጋገጠ' : 'Check seller')}
                              </span>
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {needInsight.maxBudgetEtb === null
                                ? isAm ? 'ክፍት' : 'Open'
                                : m.withinBudget
                                  ? isAm ? 'በበጀት ውስጥ' : 'Within budget'
                                  : isAm ? 'ከበጀት በላይ' : 'Over budget'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <ConvincingPresentationModal
        open={Boolean(activeGuideProduct)}
        product={activeGuideProduct}
        allProducts={products}
        need={needInsight}
        language={language}
        currency={currency}
        rates={rates}
        onClose={() => setActiveGuideProduct(null)}
        onSelectProduct={onSelectProduct}
        onAddToCart={onAddToCart}
        onSavePriceAlert={handleSavePriceAlert}
      />
    </section>
  );
}
