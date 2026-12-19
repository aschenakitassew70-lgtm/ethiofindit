import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  MapPin,
  Package,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  CANONICAL_SITE_URL,
  formatMoney,
  formatPriceOrCall,
  getSafeImageUrl,
} from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

interface BudgetShopStudioProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  onNotify?: (msg: string) => void;
}

const BUDGET_STOPS_ETB = [
  1500,
  3000,
  5000,
  10000,
  25000,
  50000,
  100000,
  250000,
  500000,
  1500000,
  5000000,
  20000000,
];

function formatBudgetShort(etb: number, currency: CurrencyCode, rates: { USD: number; EUR: number }): string {
  if (currency === 'USD') {
    const usd = etb / (rates.USD || 125);
    return usd >= 1000 ? `$${(usd / 1000).toFixed(1)}k` : `$${Math.round(usd)}`;
  }
  if (currency === 'EUR') {
    const eur = etb / (rates.EUR || 135);
    return eur >= 1000 ? `€${(eur / 1000).toFixed(1)}k` : `€${Math.round(eur)}`;
  }
  if (etb >= 1_000_000) return `${(etb / 1_000_000).toFixed(etb % 1_000_000 === 0 ? 0 : 1)}M ETB`;
  if (etb >= 1000) return `${Math.round(etb / 1000)}k ETB`;
  return `${etb} ETB`;
}

function StudioProductTile({
  product,
  budgetEtb,
  language,
  currency,
  rates,
  onSelect,
  onAddToCart,
}: {
  product: Product;
  budgetEtb: number;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelect: () => void;
  onAddToCart: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeImg = getSafeImageUrl(product.image_url);
  const isAm = language === 'am';
  const title = isAm && product.title_am ? product.title_am : product.title;
  const leftover = Math.max(0, budgetEtb - Number(product.price_etb || 0));
  const hasDiscount =
    Number(product.old_price_etb) > Number(product.price_etb) && Number(product.price_etb) > 0;
  const discountPct = hasDiscount
    ? Math.round(((Number(product.old_price_etb) - Number(product.price_etb)) / Number(product.old_price_etb)) * 100)
    : 0;

  return (
    <div className="group bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38] rounded-xl overflow-hidden flex flex-col transition-all hover:shadow-md">
      <div
        onClick={onSelect}
        className="relative aspect-[4/3] bg-[#F3EFE6] dark:bg-[#19231E] overflow-hidden cursor-pointer"
      >
        {safeImg && !imgFailed ? (
          <img
            src={safeImg}
            alt={title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#6B736E] dark:text-[#98A69E] gap-1">
            <Package className="w-6 h-6 opacity-60" />
            <span className="text-[10px]">{isAm ? 'ፎቶ በመጫን ላይ' : 'Photo pending'}</span>
          </div>
        )}
        {hasDiscount && discountPct >= 3 && (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] text-[10px] font-mono font-bold tabular-nums">
            -{discountPct}%
          </span>
        )}
      </div>

      <div className="p-2.5 sm:p-3 flex flex-col flex-1 gap-1.5">
        <p
          onClick={onSelect}
          className="text-xs sm:text-[13px] font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-2 leading-snug cursor-pointer hover:text-[#0F291E] dark:hover:text-[#E2BC5B] min-h-[2.4em]"
        >
          {title}
        </p>

        <div className="flex items-baseline justify-between gap-1 flex-wrap">
          <span className="font-mono text-sm font-extrabold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
            {formatPriceOrCall(product.price_etb, currency, rates, language)}
          </span>
          {product.seller_verified && (
            <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
        </div>

        <p className="text-[10px] text-[#5A635D] dark:text-[#9EB0A6] flex items-center gap-1 truncate">
          <MapPin className="w-3 h-3 shrink-0 text-[#9E7823] dark:text-[#E2BC5B]" />
          <span className="truncate">
            {product.city} · {isAm ? 'ቀሪ' : 'Save'} {formatBudgetShort(leftover, currency, rates)}
          </span>
        </p>

        <div className="mt-auto pt-1 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSelect}
            className="flex-1 px-2 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-[11px] font-semibold hover:opacity-95 cursor-pointer"
          >
            {isAm ? 'ይመልከቱ' : 'View'}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart();
            }}
            aria-label="Add to cart"
            className="w-7 h-7 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] flex items-center justify-center text-[#0F291E] dark:text-[#E2BC5B] hover:border-[#C59B38] cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive "What Can I Buy Right Now?" Live Budget & City Matcher.
 * Computes 100% real matches and price distribution directly from live inventory
 * (works identically on live backend, Firestore real-time updates, and static hosting).
 */
export function BudgetShopStudio({
  products,
  language,
  currency,
  rates,
  onSelectProduct,
  onAddToCart,
  onNotify,
}: BudgetShopStudioProps) {
  const isAm = language === 'am';
  const [stopIdx, setStopIdx] = useState<number>(4); // Default: 25,000 ETB
  const [city, setCity] = useState<string>('All');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);
  const [dealsOnly, setDealsOnly] = useState<boolean>(false);
  const [wholesaleOnly, setWholesaleOnly] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const budgetEtb = BUDGET_STOPS_ETB[stopIdx] ?? 25000;

  const pricedProducts = useMemo(
    () => products.filter((p) => Number(p.price_etb) > 0),
    [products]
  );

  const availableCities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of pricedProducts) {
      const c = (p.city || '').trim();
      if (!c) continue;
      counts.set(c, (counts.get(c) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }, [pricedProducts]);

  const matching = useMemo(() => {
    return pricedProducts
      .filter((p) => {
        if (Number(p.price_etb) > budgetEtb) return false;
        if (city !== 'All' && (p.city || '').toLowerCase() !== city.toLowerCase()) return false;
        if (verifiedOnly && !p.seller_verified) return false;
        if (dealsOnly && !(Number(p.old_price_etb) > Number(p.price_etb))) return false;
        if (wholesaleOnly && !(Number(p.wholesale_price_etb) > 0 || p.moq > 1)) return false;
        return true;
      })
      .sort((a, b) => {
        const aImg = a.image_url?.trim() ? 1 : 0;
        const bImg = b.image_url?.trim() ? 1 : 0;
        if (bImg !== aImg) return bImg - aImg;
        const aDisc = Number(a.old_price_etb) > Number(a.price_etb) ? 1 : 0;
        const bDisc = Number(b.old_price_etb) > Number(b.price_etb) ? 1 : 0;
        if (bDisc !== aDisc) return bDisc - aDisc;
        return Number(b.price_etb) - Number(a.price_etb);
      });
  }, [pricedProducts, budgetEtb, city, verifiedOnly, dealsOnly, wholesaleOnly]);

  // Real inventory histogram across the 12 budget stops
  const histogram = useMemo(() => {
    const bins = BUDGET_STOPS_ETB.map((maxVal, i) => {
      const prevMax = i === 0 ? 0 : BUDGET_STOPS_ETB[i - 1];
      const count = pricedProducts.filter((p) => {
        const pr = Number(p.price_etb);
        return pr > prevMax && pr <= maxVal;
      }).length;
      return { maxVal, count };
    });
    const maxCount = Math.max(1, ...bins.map((b) => b.count));
    return { bins, maxCount };
  }, [pricedProducts]);

  const featuredPicks = matching.slice(0, 4);
  const totalSavingsAvailable = useMemo(
    () =>
      matching.reduce((sum, p) => {
        const diff = Number(p.old_price_etb || 0) - Number(p.price_etb || 0);
        return diff > 0 ? sum + diff : sum;
      }, 0),
    [matching]
  );

  function handleShareBudgetView() {
    const params = new URLSearchParams();
    params.set('maxPrice', String(budgetEtb));
    if (city !== 'All') params.set('city', city);
    const base = CANONICAL_SITE_URL.includes('ethiofindit.com')
      ? 'https://www.ethiofindit.com'
      : CANONICAL_SITE_URL;
    const shareUrl = `${base}/?${params.toString()}#budget-shop-studio`;
    if (navigator.share) {
      navigator
        .share({
          title: `Ethio Find It — Finds Under ${formatMoney(budgetEtb, currency, rates)}`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
    }
    setCopied(true);
    onNotify?.(`Shareable link copied: ${shareUrl}`);
    setTimeout(() => setCopied(false), 2200);
  }

  if (pricedProducts.length === 0) return null;

  return (
    <section
      id="budget-shop-studio"
      className="max-w-7xl mx-auto px-3 sm:px-6"
      aria-label="Live Budget Matcher"
    >
      <div className="rounded-2xl bg-gradient-to-br from-[#0F291E] via-[#133325] to-[#0B1B14] border border-[#C59B38]/40 p-4 sm:p-6 shadow-md space-y-5 text-[#FAF8F3]">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/10 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#E2BC5B]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAm ? 'ቀጥታ የበጀት መፈለጊያ' : 'Live Budget Matcher · Interactive'}</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
              {isAm ? 'በያዙት ገንዘብ አሁኑኑ ምን መግዛት ይችላሉ?' : 'What Can I Buy Right Now?'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="text-right">
              <p className="text-[10px] font-mono uppercase text-[#B7CFC3]">
                {isAm ? 'የእርስዎ ከፍተኛ በጀት' : 'Your Max Budget'}
              </p>
              <p className="font-mono text-lg sm:text-2xl font-extrabold text-[#E2BC5B] tabular-nums leading-none">
                {formatMoney(budgetEtb, currency, rates)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleShareBudgetView}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#C59B38] hover:text-[#0B110E] border border-white/20 text-xs font-semibold transition-colors cursor-pointer shrink-0"
              title="Copy shareable www.ethiofindit.com link"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : isAm ? 'አጋራ' : 'Share'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Budget Histogram + Slider */}
        <div className="space-y-2">
          <div
            className="flex items-end gap-1 sm:gap-1.5 h-12 sm:h-14 pt-1"
            role="img"
            aria-label="Real inventory distribution by price range"
          >
            {histogram.bins.map((bin, idx) => {
              const active = idx <= stopIdx;
              const pct = Math.max(10, Math.round((bin.count / histogram.maxCount) * 100));
              return (
                <button
                  key={bin.maxVal}
                  type="button"
                  onClick={() => setStopIdx(idx)}
                  title={`${bin.count} listings up to ${formatBudgetShort(bin.maxVal, currency, rates)}`}
                  className="flex-1 h-full flex items-end group cursor-pointer"
                >
                  <span
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t transition-all duration-200 ${
                      active
                        ? 'bg-[#C59B38] group-hover:bg-[#E2BC5B]'
                        : 'bg-white/15 group-hover:bg-white/30'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <input
            type="range"
            min={0}
            max={BUDGET_STOPS_ETB.length - 1}
            step={1}
            value={stopIdx}
            onChange={(e) => setStopIdx(Number(e.target.value))}
            aria-label="Adjust maximum budget"
            className="w-full accent-[#C59B38] cursor-pointer h-2 rounded-lg"
          />

          <div className="flex items-center justify-between text-[10px] font-mono text-[#B7CFC3] tabular-nums">
            <span>{formatBudgetShort(BUDGET_STOPS_ETB[0], currency, rates)}</span>
            <span className="text-[#FAF8F3] font-semibold">
              {matching.length} {isAm ? 'ምርቶች ተገኝተዋል' : 'real listings match'}
              {totalSavingsAvailable > 0 && (
                <span className="text-[#00F0A8] ml-1.5">
                  · {formatBudgetShort(totalSavingsAvailable, currency, rates)} {isAm ? 'ጠቅላላ ቅናሽ' : 'total discounts'}
                </span>
              )}
            </span>
            <span>{formatBudgetShort(BUDGET_STOPS_ETB[BUDGET_STOPS_ETB.length - 1], currency, rates)}</span>
          </div>
        </div>

        {/* Interactive City & Quick Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCity('All')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              city === 'All'
                ? 'bg-[#C59B38] text-[#0B110E] border-[#C59B38]'
                : 'bg-white/5 text-[#E4DED2] border-white/15 hover:border-[#C59B38]'
            }`}
          >
            {isAm ? 'ሁሉም ከተሞች' : 'All Cities'}
          </button>
          {availableCities.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCity(city === c ? 'All' : c)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                city === c
                  ? 'bg-[#C59B38] text-[#0B110E] border-[#C59B38] font-semibold'
                  : 'bg-white/5 text-[#D4DED8] border-white/15 hover:border-[#C59B38]'
              }`}
            >
              {c}
            </button>
          ))}

          <span className="w-px h-4 bg-white/15 mx-0.5 hidden sm:inline-block" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              verifiedOnly
                ? 'bg-emerald-500 text-white border-emerald-300'
                : 'bg-white/5 text-[#D4DED8] border-white/15 hover:border-emerald-400'
            }`}
          >
            <BadgeCheck className="w-3 h-3" />
            <span>{isAm ? 'የተረጋገጡ' : 'Verified'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDealsOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              dealsOnly
                ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                : 'bg-white/5 text-[#D4DED8] border-white/15 hover:border-[#C59B38]'
            }`}
          >
            <Tag className="w-3 h-3" />
            <span>{isAm ? 'ቅናሽ' : 'On Sale'}</span>
          </button>

          <button
            type="button"
            onClick={() => setWholesaleOnly((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              wholesaleOnly
                ? 'bg-sky-500 text-white border-sky-300'
                : 'bg-white/5 text-[#D4DED8] border-white/15 hover:border-sky-400'
            }`}
          >
            {isAm ? 'ጅምላ' : 'Wholesale'}
          </button>
        </div>

        {/* Instant Matching Real Products */}
        {featuredPicks.length > 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {featuredPicks.map((item) => (
              <StudioProductTile
                key={`budget-${item.id}`}
                product={item}
                budgetEtb={budgetEtb}
                language={language}
                currency={currency}
                rates={rates}
                onSelect={() => onSelectProduct(item)}
                onAddToCart={() => onAddToCart(item)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white/5 border border-white/15 p-5 text-center space-y-2">
            <p className="text-xs text-[#D4DED8]">
              {isAm
                ? 'በዚህ በጀት እና ማጣሪያ ምርት አልተገኘም። በጀቱን ከፍ ያድርጉ ወይም ማጣሪያዎቹን ያፅዱ።'
                : 'No real listings match this exact budget & filter combination yet. Try raising your budget or clearing a filter.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setStopIdx(BUDGET_STOPS_ETB.length - 1);
                setCity('All');
                setVerifiedOnly(false);
                setDealsOnly(false);
                setWholesaleOnly(false);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#C59B38] text-[#0B110E] text-xs font-bold cursor-pointer"
            >
              {isAm ? 'ማጣሪያዎችን አጽዳ' : 'Reset Matcher'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
