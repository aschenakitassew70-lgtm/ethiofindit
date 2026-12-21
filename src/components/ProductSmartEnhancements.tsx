import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  HelpCircle,
  MessageCircle,
  Phone,
  QrCode,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import { buildCallHref, buildTelegramHref } from '../lib/supabase';
import {
  addProductQuestion,
  formatRelativeFreshness,
  getProductQuestions,
  getSimilarItems,
  recordSuspiciousReportLocal,
} from '../lib/smartMarketplaceStore';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

interface ReviewLike {
  id: number;
  rating: number;
  author_name: string;
  comment: string;
  verified_purchase?: boolean;
  created_at?: string;
}

/* ---------------- At-a-Glance 4-Bullet Summary Box ---------------- */

export function AtAGlanceSummary({
  product,
  language,
  currency,
  rates,
}: {
  product: Product;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
}) {
  const isAm = language === 'am';
  const freshness = formatRelativeFreshness(product.created_at, language);
  const installmentEst = product.price_etb >= 10000 ? Math.round(product.price_etb / 6) : 0;

  return (
    <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-2 text-xs">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F291E] dark:text-[#E2BC5B]">
        {isAm ? 'በጨረፍታ (At-a-Glance)' : 'At-a-Glance Summary'}
      </p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#334039] dark:text-[#CFD9D2]">
        <li className="flex items-start gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            {product.stock > 0
              ? isAm
                ? `${product.stock} በመጋዘን አለ · ${freshness}`
                : `${product.stock <= 3 ? `Only ${product.stock} left` : `${product.stock} in stock`} · ${freshness}`
              : isAm
                ? `ተገኝነትን ያረጋግጡ · ${freshness}`
                : `Confirm availability · ${freshness}`}
          </span>
        </li>
        <li className="flex items-start gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C59B38] shrink-0 mt-0.5" />
          <span>
            {product.seller_verified
              ? isAm
                ? 'የተረጋገጠ ሻጭ · ፈጣን ምላሽ'
                : 'Verified Seller · Replies fast'
              : isAm
                ? 'ከመክፈልዎ በፊት እቃውን ያረጋግጡ'
                : 'Inspect in person before paying'}
          </span>
        </li>
        <li className="flex items-start gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#0F291E] dark:text-[#E2BC5B] shrink-0 mt-0.5" />
          <span>
            {isAm ? `ሁኔታ፡ ${product.condition}` : `Condition: ${product.condition}`}
            {product.negotiable ? (isAm ? ' · ድርድር ይቻላል' : ' · Negotiable') : ''}
          </span>
        </li>
        <li className="flex items-start gap-1.5">
          <BadgeCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
          <span>
            {installmentEst > 0
              ? isAm
                ? `ግምት 6x ${formatMoney(installmentEst, currency, rates)}/ወር`
                : `Est. 6x ${formatMoney(installmentEst, currency, rates)}/mo (split calc)`
              : isAm
                ? `ቦታ፡ ${product.city}`
                : `Located in ${product.city}, ${product.country}`}
          </span>
        </li>
      </ul>
    </div>
  );
}

/* ---------------- Trust, Freshness & Safety Tips Banner ---------------- */

export function TrustAndFreshnessStrip({
  product,
  language,
  onNotify,
}: {
  product: Product;
  language: LanguageCode;
  onNotify?: (msg: string) => void;
}) {
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const isAm = language === 'am';

  return (
    <>
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-3 space-y-2 text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 dark:text-emerald-200">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            {isAm ? 'የገዢ ጥበቃ እና የደህንነት ምክሮች' : 'Buyer Protection & Safety Tips'}
          </span>
          <span className="text-[10px] font-mono text-emerald-800 dark:text-emerald-300">
            {formatRelativeFreshness(product.created_at, language)}
            {product.sales_count > 0 ? ` · ${product.sales_count} ${isAm ? 'ሽያጭ' : 'completed sales'}` : ''}
          </span>
        </div>
        <p className="text-emerald-900/85 dark:text-emerald-100/80 leading-relaxed">
          {isAm
            ? 'በሕዝብ ቦታ ይገናኙ፣ ከመክፈልዎ በፊት እቃውን እና ሰነዶችን (Libre/ዋስትና) በደንብ ያረጋግጡ። ያልተረጋገጠ ቅድመ ክፍያ አይላኩ።'
            : 'Meet in a public location, inspect the item and documents (Libre/warranty) before paying, and avoid unverified advance transfers.'}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-0.5">
          <button
            type="button"
            onClick={() => setSafetyModalOpen(true)}
            className="font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
          >
            {isAm ? 'ሙሉ የደህንነት ዝርዝር →' : 'Safety Checklist →'}
          </button>
          <button
            type="button"
            onClick={() => {
              recordSuspiciousReportLocal(product.id, 'Quick 1-click buyer flag');
              if (onNotify) {
                onNotify(isAm ? 'ሪፖርቱ ተመዝግቧል፤ በቡድናችን ይጣራል።' : 'Suspicious ad flagged for review.');
              }
            }}
            className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
          >
            <Flag className="w-3 h-3" />
            <span>{isAm ? 'አጠራጣሪ ማስታወቂያ ሪፖርት አድርግ' : 'Report Suspicious Ad'}</span>
          </button>
        </div>
      </div>

      {safetyModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#C59B38]" />
                {isAm ? 'የደህንነት ማረጋገጫ ዝርዝር' : 'Buyer Safety Checklist'}
              </h4>
              <button type="button" onClick={() => setSafetyModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-[#334039] dark:text-[#CFD9D2]">
              <li>1. Meet in daylight at a busy public place or verified storefront.</li>
              <li>2. For motors/vehicles, verify engine/chassis numbers against the original Libre.</li>
              <li>3. Test electronics thoroughly (IMEI, battery health, charging port, screen).</li>
              <li>4. Never send Telebirr/bank deposits to an unverified account before seeing the item.</li>
              <li>5. Keep a screenshot of the listing, seller phone, and payment receipt.</li>
            </ul>
            <button
              type="button"
              onClick={() => setSafetyModalOpen(false)}
              className="w-full py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold cursor-pointer"
            >
              {isAm ? 'ተረድቻለሁ' : 'Got It'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- Lightbox Photo Zoom Trigger ---------------- */

export function PhotoZoomLightbox({
  imageUrl,
  alt,
  open,
  onClose,
}: {
  imageUrl: string | null;
  alt: string;
  open: boolean;
  onClose: () => void;
}) {
  const [scale, setScale] = useState(1.6);
  if (!open || !imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/90 flex flex-col items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="flex items-center gap-3 mb-3" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setScale((s) => (s >= 2.2 ? 1 : Number((s + 0.6).toFixed(1))))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-semibold cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
          <span>Zoom {scale}x</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full bg-white/15 text-white cursor-pointer"
          aria-label="Close zoom viewer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div
        className="max-w-5xl max-h-[80vh] overflow-auto rounded-xl border border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={imageUrl}
          alt={alt}
          style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
          className="max-h-[75vh] object-contain transition-transform duration-200"
        />
      </div>
    </div>
  );
}

/* ---------------- 1-5 Star Breakdown & Public Q&A ---------------- */

export function RatingBreakdownAndQA({
  product,
  reviews,
  language,
  userName,
}: {
  product: Product;
  reviews: ReviewLike[];
  language: LanguageCode;
  userName?: string;
}) {
  const isAm = language === 'am';
  const [questions, setQuestions] = useState(() => getProductQuestions(product.id));
  const [qText, setQText] = useState('');

  const breakdown = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const k = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[k] = (counts[k] || 0) + 1;
    }
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      pct: reviews.length ? Math.round((counts[stars] / reviews.length) * 100) : 0,
    }));
  }, [reviews]);

  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : product.avg_rating > 0
      ? Number(product.avg_rating).toFixed(1)
      : '—';

  const mostHelpful = useMemo(
    () => [...reviews].sort((a, b) => (b.comment?.length || 0) - (a.comment?.length || 0))[0] || null,
    [reviews]
  );

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim()) return;
    const next = addProductQuestion(product.id, userName || 'Guest Buyer', qText);
    setQuestions(next);
    setQText('');
  };

  return (
    <div className="space-y-5 pt-4 border-t border-[#E3DDD0] dark:border-[#24342C]">
      {/* Honest 1-5 Star Rating Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-4 p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] text-center space-y-1">
          <p className="font-display text-3xl font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
            {avgRating}
          </p>
          <div className="flex items-center justify-center gap-0.5 text-amber-400">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`w-3.5 h-3.5 ${
                  reviews.length && Number(avgRating) >= n - 0.3 ? 'fill-current' : 'opacity-30'
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
            {reviews.length} {isAm ? 'የገዢ ግምገማዎች' : 'verified/submitted reviews'}
          </p>
        </div>
        <div className="md:col-span-8 space-y-1.5">
          {breakdown.map((row) => (
            <div key={row.stars} className="flex items-center gap-2 text-[11px]">
              <span className="w-10 font-mono text-[#4D5550] dark:text-[#C7D2CC]">{row.stars}★</span>
              <div className="flex-1 h-2 rounded-full bg-[#ECE7DC] dark:bg-[#1E2B24] overflow-hidden">
                <div className="h-full bg-[#C59B38] rounded-full" style={{ width: `${row.pct}%` }} />
              </div>
              <span className="w-10 text-right font-mono text-[#5A635D] dark:text-[#A9B4AD] tabular-nums">
                {row.count}
              </span>
            </div>
          ))}
          {mostHelpful && (
            <div className="mt-2 p-2.5 rounded-lg bg-[#F4EFE6] dark:bg-[#19231E] border border-[#C59B38]/35 text-[11px]">
              <span className="font-bold text-[#0F291E] dark:text-[#E2BC5B]">Most Helpful Review:</span>{' '}
              <span className="text-[#334039] dark:text-[#CFD9D2]">"{mostHelpful.comment}"</span>
            </div>
          )}
        </div>
      </div>

      {/* Public Q&A Section */}
      <div className="space-y-3">
        <h4 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-[#C59B38]" />
          <span>{isAm ? 'ጥያቄ እና መልስ (Q&A)' : 'Public Questions & Answers'}</span>
        </h4>
        <form onSubmit={handleAsk} className="flex gap-2">
          <input
            type="text"
            value={qText}
            onChange={(e) => setQText(e.target.value)}
            placeholder={
              isAm ? 'ስለዚህ እቃ ጥያቄ ይጠይቁ...' : 'Ask about availability, warranty, or delivery...'
            }
            className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-bold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] cursor-pointer"
          >
            {isAm ? 'ጠይቅ' : 'Ask'}
          </button>
        </form>
        {questions.length > 0 && (
          <div className="space-y-2">
            {questions.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] text-xs space-y-1"
              >
                <p className="font-semibold text-[#161A18] dark:text-[#FAF8F3]">Q: {item.question}</p>
                <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                  Asked by {item.author} · {formatRelativeFreshness(item.createdAt, language)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Compare With Similar Items Table ---------------- */

export function CompareSimilarTable({
  product,
  allProducts,
  currency,
  rates,
  language,
  onSelectProduct,
}: {
  product: Product;
  allProducts: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onSelectProduct: (p: Product) => void;
}) {
  const isAm = language === 'am';
  const rivals = useMemo(() => getSimilarItems(product, allProducts, 3), [product, allProducts]);
  if (rivals.length === 0) return null;

  const cols = [product, ...rivals];

  return (
    <div className="pt-6 border-t border-[#E3DDD0] dark:border-[#24342C] space-y-3">
      <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
        {isAm ? 'ከተመሳሳይ እቃዎች ጋር ያወዳድሩ' : 'Compare with Similar Items'}
      </h3>
      <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C]">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF8F3] dark:bg-[#0D1310] border-b border-[#E3DDD0] dark:border-[#24342C]">
            <tr>
              <th className="p-2.5 font-semibold text-[#5A635D] dark:text-[#A9B4AD]">Spec</th>
              {cols.map((c, idx) => (
                <th key={c.id} className="p-2.5 min-w-[140px]">
                  <button
                    type="button"
                    onClick={() => idx > 0 && onSelectProduct(c)}
                    className={`text-left font-bold ${
                      idx === 0
                        ? 'text-[#0F291E] dark:text-[#E2BC5B]'
                        : 'text-[#161A18] dark:text-[#FAF8F3] hover:underline cursor-pointer'
                    }`}
                  >
                    {idx === 0 && <span className="block text-[9px] uppercase text-[#C59B38]">This Item</span>}
                    <span className="line-clamp-2">{c.title}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECE7DC] dark:divide-[#1E2B24] bg-white dark:bg-[#131B17]">
            <tr>
              <td className="p-2.5 font-semibold text-[#5A635D]">Price</td>
              {cols.map((c) => (
                <td key={c.id} className="p-2.5 font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                  {formatMoney(c.price_etb, currency, rates)}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-2.5 font-semibold text-[#5A635D]">City</td>
              {cols.map((c) => (
                <td key={c.id} className="p-2.5">{c.city}</td>
              ))}
            </tr>
            <tr>
              <td className="p-2.5 font-semibold text-[#5A635D]">Condition</td>
              {cols.map((c) => (
                <td key={c.id} className="p-2.5">{c.condition}</td>
              ))}
            </tr>
            <tr>
              <td className="p-2.5 font-semibold text-[#5A635D]">Seller Verified</td>
              {cols.map((c) => (
                <td key={c.id} className="p-2.5">
                  {c.seller_verified ? (
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Yes ✓</span>
                  ) : (
                    <span className="text-amber-700 dark:text-amber-300">Pending</span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-2.5 font-semibold text-[#5A635D]">Stock</td>
              {cols.map((c) => (
                <td key={c.id} className="p-2.5 font-mono tabular-nums">{c.stock}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Viral Share + Social Promo Card + Scannable Share Matrix ---------------- */

export function ListingShareTools({
  product,
  currency,
  rates,
  language,
  onNotify,
}: {
  product: Product;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onNotify?: (msg: string) => void;
}) {
  const isAm = language === 'am';
  const shareUrl = `https://ethiofindit.com/api/og?slug=${encodeURIComponent(product.slug || String(product.id))}`;
  const priceLabel = formatMoney(product.price_etb, currency, rates);
  const shareText = `${product.title} — ${priceLabel} (${product.city}) on FINDIT ETHIO`;

  const downloadPromoCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#0F291E');
    grad.addColorStop(1, '#08150F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = '#C59B38';
    ctx.lineWidth = 8;
    ctx.strokeRect(48, 48, 984, 984);

    ctx.fillStyle = '#E2BC5B';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('FINDIT ETHIO · ETHIOFINDIT.COM', 92, 130);

    ctx.fillStyle = '#FAF8F3';
    ctx.font = 'bold 54px sans-serif';
    const titleLines = (product.title || '').match(/.{1,26}(\s|$)/g)?.slice(0, 3) || [product.title];
    titleLines.forEach((ln, i) => ctx.fillText(ln.trim(), 92, 310 + i * 74));

    ctx.fillStyle = '#E2BC5B';
    ctx.font = 'bold 76px monospace';
    ctx.fillText(priceLabel, 92, 640);

    ctx.fillStyle = '#C7D2CC';
    ctx.font = '36px sans-serif';
    ctx.fillText(`${product.city} · ${product.condition}`, 92, 720);
    if (product.seller_phone) {
      ctx.fillStyle = '#5BD9A7';
      ctx.font = 'bold 40px monospace';
      ctx.fillText(`Call: ${product.seller_phone}`, 92, 810);
    }

    ctx.fillStyle = '#FAF8F3';
    ctx.font = '28px sans-serif';
    ctx.fillText(`Open online: ethiofindit.com/?item=${product.slug || product.id}`, 92, 950);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ethiofindit-${product.slug || product.id}.png`;
    a.click();
    if (onNotify) onNotify(isAm ? 'የማህበራዊ ሚዲያ ፖስተር ወርዷል።' : 'Promo card image downloaded for TikTok/Telegram!');
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      <a
        href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#229ED9]/12 border border-[#229ED9]/40 text-[#0B73A8] dark:text-[#7DD3FC] text-[11px] font-semibold"
      >
        <Send className="w-3 h-3" />
        <span>Telegram</span>
      </a>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold"
      >
        <Share2 className="w-3 h-3" />
        <span>WhatsApp</span>
      </a>
      <button
        type="button"
        onClick={downloadPromoCard}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C59B38]/15 border border-[#C59B38]/50 text-[#0F291E] dark:text-[#E2BC5B] text-[11px] font-semibold cursor-pointer"
      >
        <Download className="w-3 h-3" />
        <span>{isAm ? 'ፖስተር አውርድ' : 'Promo Card'}</span>
      </button>
      <a
        href={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(shareUrl)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFF1EA] dark:bg-[#1E2B24] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] text-[11px] font-semibold"
      >
        <QrCode className="w-3 h-3" />
        <span>QR Flyer</span>
      </a>
    </div>
  );
}

/* ---------------- Sticky Mobile Bottom Action Bar ---------------- */

export function StickyMobileActionBar({
  product,
  onOpenInquiry,
  language,
}: {
  product: Product;
  onOpenInquiry: () => void;
  language: LanguageCode;
}) {
  const isAm = language === 'am';
  const callHref = buildCallHref(product.seller_phone);
  const tgHref = buildTelegramHref(product.attributes?.telegram_handle, product.seller_phone, product.title);

  return (
    <div className="md:hidden sticky bottom-0 left-0 right-0 z-30 bg-[#0F291E]/95 backdrop-blur border-t border-[#C59B38]/50 px-3 py-2.5 flex items-center gap-2 -mx-6 -mb-6 rounded-b-3xl">
      {callHref && (
        <a
          href={callHref}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white text-[#0F291E] text-xs font-bold"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>{isAm ? 'ደውል' : 'Call Now'}</span>
        </a>
      )}
      {tgHref && (
        <a
          href={tgHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#229ED9] text-white text-xs font-bold"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Telegram</span>
        </a>
      )}
      <button
        type="button"
        onClick={onOpenInquiry}
        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold cursor-pointer"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        <span>{isAm ? 'ግዛ / ዋጋ ስጥ' : 'Buy / Offer'}</span>
      </button>
    </div>
  );
}

/* ---------------- Helper: Check safe zoomable URL ---------------- */
export function resolveZoomImageUrl(url: string | undefined): string | null {
  return getSafeImageUrl(url || '');
}
