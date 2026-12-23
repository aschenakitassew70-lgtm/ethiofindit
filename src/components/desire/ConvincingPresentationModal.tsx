import { Bell, CheckCircle2, ExternalLink, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useMemo } from 'react';
import {
  buildPersuasivePresentation,
  getEmotionalCue,
  type CustomerNeedInsight,
} from '../../lib/desireToRevenueEngine';
import type { CurrencyCode, LanguageCode, Product } from '../../types/marketplace';

interface ConvincingPresentationModalProps {
  open: boolean;
  product: Product | null;
  allProducts: Product[];
  need: CustomerNeedInsight | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSavePriceAlert?: (product: Product) => void;
}

export function ConvincingPresentationModal({
  open,
  product,
  allProducts,
  need,
  language,
  currency,
  rates,
  onClose,
  onSelectProduct,
  onAddToCart,
  onSavePriceAlert,
}: ConvincingPresentationModalProps) {
  const isAm = language === 'am';

  const presentation = useMemo(() => {
    if (!product) return null;
    return buildPersuasivePresentation(product, allProducts, need, language, rates);
  }, [product, allProducts, need, language, rates]);

  if (!open || !product || !presentation) return null;

  const cue = getEmotionalCue('respected', language);
  const { sections } = presentation;
  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb * (rates.USD || 0.008)).toLocaleString('en-US')}`;
    if (currency === 'EUR') return `€${Math.round(etb * (rates.EUR || 0.0074)).toLocaleString('en-US')}`;
    return `${Math.round(etb).toLocaleString('en-US')} ETB`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={presentation.storyHeadline}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#0E1512] text-[#141916] dark:text-[#F2EEE6] border border-[#C5A059]/35 rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 sm:px-7 py-4 bg-[#0F291E] text-[#FAF8F3] border-b border-[#C5A059]/35">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#DFC48C] tracking-[0.06em]">
              {isAm ? 'ባለ 10 ክፍል እውነተኛ የምርት መግለጫ' : '10-Part Honest Solution Guide'}
            </p>
            <h2 className="mt-1 text-lg sm:text-xl font-semibold leading-snug text-balance">
              {presentation.storyHeadline}
            </h2>
            <p className="mt-1 text-xs text-[#C9D1CC]">
              {product.category_name || product.category_slug} · {product.city || (isAm ? 'ኢትዮጵያ' : 'Ethiopia')} · {product.seller_verified ? (isAm ? 'የተረጋገጠ ሻጭ' : 'Verified seller') : (isAm ? 'ያልተረጋገጠ ሻጭ' : 'Seller unverified')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAm ? 'ዝጋ' : 'Close guide'}
            className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-lg border border-white/20 text-[#FAF8F3] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* Storytelling + Respectful Emotional Framing */}
          <section className="grid gap-4 md:grid-cols-[1.5fr_1fr] items-stretch pb-6 border-b border-[#141916]/10 dark:border-white/10">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#7A6128] dark:text-[#DFC48C]">
                {isAm ? 'እውነተኛ የአጠቃቀም ምሳሌ' : 'Real-World Decision Scenario'}
              </p>
              <p className="text-sm leading-relaxed text-[#2C3530] dark:text-[#D8DDD9]">
                {presentation.storyScenario}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#F1ECE2] dark:bg-[#131D18] border border-[#141916]/8 dark:border-white/10 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-[#0F291E] dark:text-[#DFC48C]">{cue.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#45504A] dark:text-[#B9C2BC]">{cue.message}</p>
              </div>
              <p className="mt-3 text-[11px] font-medium text-[#5A645E] dark:text-[#9CA6A0]">
                {isAm ? 'መፍትሄ + እውነተኛ ማሳመኛ + ስሜት = የደንበኛ እሴት' : 'Solution + Convince + Feeling = Customer Value'}
              </p>
            </div>
          </section>

          {/* 1–5 */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '01. የደንበኛው ችግር' : '01. The Customer’s Problem'}
              </h3>
              <p className="text-sm leading-relaxed text-[#38413C] dark:text-[#CED5D0]">{sections.customerProblem}</p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '02. የቀረበው መፍትሄ' : '02. The Proposed Solution'}
              </h3>
              <p className="text-sm leading-relaxed text-[#38413C] dark:text-[#CED5D0]">{sections.proposedSolution}</p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '03. ለምን ተገቢ ነው?' : '03. Why This Solution Is Relevant'}
              </h3>
              <p className="text-sm leading-relaxed text-[#38413C] dark:text-[#CED5D0]">{sections.whyRelevant}</p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '04. ዋና ዋና ጥቅሞች (ከተመዘገበ መረጃ)' : '04. Strongest Factual Benefits'}
              </h3>
              <ul className="space-y-1 text-sm text-[#38413C] dark:text-[#CED5D0]">
                {sections.strongestBenefits.map((b, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1B6B4F] dark:text-[#6FB5AC] shrink-0 mt-1" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* 5. Evidence */}
          <section className="pt-4 border-t border-[#141916]/10 dark:border-white/10 space-y-2">
            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1B6B4F] dark:text-[#6FB5AC]" />
              <span>{isAm ? '05. የሚደግፍ እውነተኛ ማስረጃ' : '05. Evidence Supporting Its Claims'}</span>
            </h3>
            <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-[#38413C] dark:text-[#CED5D0]">
              {sections.supportingEvidence.map((e, i) => (
                <li key={i} className="py-1.5 border-b border-[#141916]/6 dark:border-white/6">
                  {e}
                </li>
              ))}
            </ul>
          </section>

          {/* 6. Comparison with real alternatives */}
          <section className="pt-4 border-t border-[#141916]/10 dark:border-white/10 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
              {isAm ? '06. ከእውነተኛ አማራጮች ጋር ንጽጽር' : '06. Comparison With Live Alternatives'}
            </h3>
            <div className="overflow-x-auto border border-[#141916]/10 dark:border-white/10 rounded-lg">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead className="bg-[#F1ECE2] dark:bg-[#141E19] text-[#3F4944] dark:text-[#B9C2BC]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">{isAm ? 'ዝርዝር' : 'Listing'}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{isAm ? 'ዋጋ' : 'Price'}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{isAm ? 'ልዩነት' : 'Delta'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isAm ? 'ከተማ' : 'City'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isAm ? 'ሁኔታ' : 'Condition'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isAm ? 'ማረጋገጫ' : 'Verified'}</th>
                    <th className="py-2.5 px-3 font-semibold">{isAm ? 'ግምገማ' : 'Reviews'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141916]/8 dark:divide-white/8">
                  {sections.alternativesComparison.map((row, idx) => (
                    <tr
                      key={row.productId}
                      className={idx === 0 ? 'bg-[#C5A059]/10 dark:bg-[#C5A059]/12 font-medium' : ''}
                    >
                      <td className="py-2.5 px-3 max-w-[210px] truncate">
                        {idx === 0 ? `${isAm ? '★ ' : 'Selected: '}${row.title}` : row.title}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPrice(row.priceEtb)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#5A645E] dark:text-[#9CA6A0]">
                        {idx === 0
                          ? '—'
                          : `${row.priceDeltaVsSelectedEtb >= 0 ? '+' : ''}${Math.round(row.priceDeltaVsSelectedEtb).toLocaleString('en-US')} ETB`}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{row.city}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{row.condition}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.sellerVerified ? (isAm ? 'አዎ' : 'Yes') : (isAm ? 'አይ' : 'Not yet')}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">{row.reviewLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7–9 */}
          <div className="grid gap-6 md:grid-cols-3 pt-4 border-t border-[#141916]/10 dark:border-white/10">
            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '07. ትክክለኛ ዋጋ እና ጠቅላላ ወጪ' : '07. Actual Price & Total Costs'}
              </h3>
              <p className="text-base font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#F2EEE6]">
                {formatPrice(sections.priceAndTotalCosts.listedPriceEtb)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#5A645E] dark:text-[#9CA6A0]">
                {sections.priceAndTotalCosts.currencySummary}
              </p>
              {sections.priceAndTotalCosts.savingsEtb !== null && (
                <p className="text-xs text-[#1B6B4F] dark:text-[#6FB5AC]">
                  {isAm
                    ? `ከቀድሞው ዋጋ ${Math.round(sections.priceAndTotalCosts.savingsEtb).toLocaleString('en-US')} ብር ያነሰ`
                    : `${Math.round(sections.priceAndTotalCosts.savingsEtb).toLocaleString('en-US')} ETB below previous listed price`}
                </p>
              )}
              <p className="text-xs text-[#38413C] dark:text-[#CED5D0]">{sections.priceAndTotalCosts.deliveryNote}</p>
              <p className="text-[11px] text-[#5A645E] dark:text-[#9CA6A0]">{sections.priceAndTotalCosts.hiddenFeeNote}</p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '08. በጣም የሚጠቅማቸው እነማን ናቸው?' : '08. Who Benefits Most'}
              </h3>
              <ul className="space-y-1.5 text-xs leading-relaxed text-[#38413C] dark:text-[#CED5D0]">
                {sections.whoBenefitsMost.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#8A3B22] dark:text-[#E59D84]">
                {isAm ? '09. ሊኖሩ የሚችሉ ገደቦች' : '09. Potential Limitations'}
              </h3>
              <ul className="space-y-1.5 text-xs leading-relaxed text-[#38413C] dark:text-[#CED5D0]">
                {sections.potentialLimitations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          </div>

          {/* 10. Next step + Actions */}
          <section className="p-4 sm:p-5 rounded-lg bg-[#F1ECE2] dark:bg-[#131D18] border border-[#C5A059]/30 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#DFC48C]">
                {isAm ? '10. ግልጽ ቀጣይ እርምጃ' : '10. Clear Next Step'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#38413C] dark:text-[#CED5D0]">
                {sections.clearNextStep}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectProduct(product);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C5A059] text-[#FAF8F3] dark:text-[#0B100D] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAm ? 'ሙሉ ዝርዝርና ሻጭ ክፈት' : 'Inspect Listing & Seller'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddToCart(product);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#0F291E]/25 dark:border-[#C5A059]/45 text-[#0F291E] dark:text-[#DFC48C] text-xs font-semibold hover:bg-[#0F291E]/5 dark:hover:bg-[#C5A059]/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{isAm ? 'ወደ ቅርጫት / ዲል መዝጋት' : 'Add to Cart / Lock Deal'}</span>
              </button>
              {onSavePriceAlert && (
                <button
                  type="button"
                  onClick={() => onSavePriceAlert(product)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#141916]/15 dark:border-white/15 text-[#2C3530] dark:text-[#D8DDD9] text-xs font-medium hover:border-[#C5A059] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>{isAm ? 'የዋጋ ማስጠንቀቂያ አስቀምጥ' : 'Save Price Alert'}</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#5A645E] dark:text-[#9CA6A0] pt-2 border-t border-[#141916]/8 dark:border-white/8">
              {presentation.honestyStatement}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
