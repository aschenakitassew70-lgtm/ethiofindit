import {
  ArrowRight,
  BadgeCheck,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import { getPriceGuideStats } from '../lib/smartMarketplaceStore';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

/* ---------------- #1 Autonomous Deal-Finder AI Agent Bar ---------------- */

export function AutonomousDealFinderBar({
  products,
  currency,
  rates,
  language,
  onSelectProduct,
  onNotify,
}: {
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onSelectProduct: (p: Product) => void;
  onNotify: (msg: string) => void;
}) {
  const isAm = language === 'am';
  const [need, setNeed] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [deadline, setDeadline] = useState('This Week');
  const [matchResult, setMatchResult] = useState<{
    product: Product;
    targetOfferEtb: number;
    savingsEtb: number;
    reasoning: string;
  } | null>(null);
  const [searched, setSearched] = useState(false);

  const handleFind = (e: React.FormEvent) => {
    e.preventDefault();
    setSearched(true);
    const tokens = need.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const budget = Number(maxBudget) || Infinity;

    const scored = products
      .filter((p) => p.price_etb > 0)
      .map((p) => {
        const hay = `${p.title} ${p.title_am || ''} ${p.brand} ${p.category_slug} ${p.city} ${p.description}`.toLowerCase();
        let score = 0;
        for (const tk of tokens) {
          if (hay.includes(tk)) score += 30;
        }
        if (p.price_etb <= budget) score += 25;
        else if (p.price_etb <= budget * 1.15) score += 10;
        if (p.seller_verified) score += 18;
        if (p.attributes?.live_proof_stamped_at) score += 10;
        return { p, score };
      })
      .sort((a, b) => b.score - a.score || a.p.price_etb - b.p.price_etb);

    const best = scored[0]?.p;
    if (!best) {
      setMatchResult(null);
      return;
    }

    const hiddenMin = Number(best.attributes?.min_offer_etb || 0);
    const proposed = Math.round(best.price_etb * 0.93);
    const targetOfferEtb = hiddenMin > 0 ? Math.max(hiddenMin, Math.min(best.price_etb, proposed)) : proposed;
    const boundedOffer = Math.min(targetOfferEtb, Number.isFinite(budget) ? budget : targetOfferEtb);
    const savingsEtb = Math.max(0, best.price_etb - boundedOffer);

    setMatchResult({
      product: best,
      targetOfferEtb: boundedOffer > 0 ? boundedOffer : best.price_etb,
      savingsEtb,
      reasoning:
        `Matched by live keywords, ${best.seller_verified ? 'verified seller status, ' : ''}and ${deadline} timeline. ` +
        `Suggested opening offer: ${formatMoney(boundedOffer > 0 ? boundedOffer : best.price_etb, currency, rates)}.`,
    });
    onNotify('AI Deal-Finder matched the best live listing for your budget.');
  };

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#0F291E] via-[#133325] to-[#0A1B13] border border-[#C59B38]/60 p-5 text-[#FAF8F3] space-y-3 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <Bot className="w-5 h-5 text-[#E2BC5B]" />
          <h3 className="font-display text-base font-bold">
            {isAm ? 'AI ድርድር እና እቃ ፈላጊ ወኪል' : 'Let AI Negotiate & Find For Me'}
          </h3>
        </div>
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#C59B38]/20 text-[#E2BC5B] border border-[#C59B38]/40">
          Autonomous Deal-Finder
        </span>
      </div>

      <form onSubmit={handleFind} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
        <input
          required
          value={need}
          onChange={(e) => setNeed(e.target.value)}
          placeholder={isAm ? 'ምን ይፈልጋሉ? (ምሳሌ፡ Bajaj BM150፣ iPhone)' : 'What do you need? (e.g., Bajaj BM150, Solar inverter, iPhone)'}
          className="sm:col-span-5 px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/60 focus:outline-none focus:border-[#E2BC5B]"
        />
        <input
          type="number"
          min="1"
          value={maxBudget}
          onChange={(e) => setMaxBudget(e.target.value)}
          placeholder={isAm ? 'ከፍተኛ በጀት (ETB)' : 'Max Budget (ETB)'}
          className="sm:col-span-3 px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/60 focus:outline-none focus:border-[#E2BC5B]"
        />
        <select
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className="sm:col-span-2 px-2.5 py-2.5 rounded-xl bg-[#0D2118] border border-white/20 text-white"
        >
          <option value="Today">Today</option>
          <option value="This Week">This Week</option>
          <option value="Flexible">Flexible</option>
        </select>
        <button
          type="submit"
          className="sm:col-span-2 py-2.5 px-3 rounded-xl bg-[#C59B38] hover:bg-[#D8AD47] text-[#0B110E] font-extrabold cursor-pointer inline-flex items-center justify-center gap-1"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isAm ? 'ፈልግ' : 'Find Deal'}</span>
        </button>
      </form>

      {matchResult ? (
        <div className="p-3.5 rounded-xl bg-black/30 border border-[#C59B38]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-1 min-w-0 flex-1">
            <p className="font-bold text-[#E2BC5B] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Top Match: {matchResult.product.title}</span>
            </p>
            <p className="text-[11px] text-[#D4DED8]">{matchResult.reasoning}</p>
            <p className="font-mono text-[11px] text-emerald-300">
              Ask: {formatMoney(matchResult.product.price_etb, currency, rates)} → AI Target Offer:{' '}
              <strong>{formatMoney(matchResult.targetOfferEtb, currency, rates)}</strong>
              {matchResult.savingsEtb > 0 ? ` (Save ~${formatMoney(matchResult.savingsEtb, currency, rates)})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectProduct(matchResult.product)}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-[#04140D] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>Open &amp; Book</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        searched && (
          <p className="text-xs text-amber-200">No priced listings matched yet. Try broader keywords or post in Buyer Requests below.</p>
        )
      )}
    </div>
  );
}

/* ---------------- #2 Merchant Trust & Credit Score Engine ---------------- */

export function MerchantTrustCreditCard({
  sellerName,
  verified,
  activeListingsCount,
  completedSales,
  liveProofCount,
}: {
  sellerName: string;
  verified: boolean;
  activeListingsCount: number;
  completedSales: number;
  liveProofCount: number;
}) {
  const score = Math.min(
    99,
    42 +
      (verified ? 26 : 0) +
      Math.min(14, activeListingsCount * 2) +
      Math.min(12, completedSales * 2) +
      Math.min(5, liveProofCount * 2)
  );
  const eligibleBnpl = verified && score >= 70;
  const estLimitEtb = eligibleBnpl ? Math.min(500000, score * 3000) : 0;

  return (
    <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#C59B38]/55 p-4 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
          Platform Trust &amp; Credit Tier
        </span>
        <span className="font-mono text-sm font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
          {score}/100
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-[#ECE7DC] dark:bg-[#1E2B24] overflow-hidden">
        <div
          className={`h-full rounded-full ${score >= 75 ? 'bg-emerald-500' : score >= 55 ? 'bg-[#C59B38]' : 'bg-amber-500'}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <p className="text-[11px] text-[#525D55] dark:text-[#A9B4AD]">
        {sellerName}: {activeListingsCount} active · {completedSales} sales · {liveProofCount} live proof checks.
      </p>
      {eligibleBnpl ? (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 text-[10px] font-bold">
          <BadgeCheck className="w-3.5 h-3.5" />
          <span>Verified Installment Eligible (Est. up to {estLimitEtb.toLocaleString()} ETB)</span>
        </div>
      ) : (
        <p className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
          Verify seller ID &amp; add Live Proof-of-Life photos to unlock BNPL / Installment badges.
        </p>
      )}
    </div>
  );
}

/* ---------------- #3 Live Market Demand & Price Prediction Radar ---------------- */

export function MarketDemandRadarTicker({
  products,
  currency,
  rates,
  language,
}: {
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
}) {
  const [open, setOpen] = useState(false);

  const insights = useMemo(() => {
    const byCat = new Map<string, Product[]>();
    for (const p of products) {
      const list = byCat.get(p.category_slug) || [];
      list.push(p);
      byCat.set(p.category_slug, list);
    }
    return Array.from(byCat.entries())
      .map(([slug, items]) => {
        const stats = getPriceGuideStats(products, slug);
        const totalViews = items.reduce((s, p) => s + (p.views || 0), 0);
        return {
          slug,
          label: items[0]?.category_name || slug.replace(/-/g, ' '),
          count: items.length,
          totalViews,
          medianEtb: stats?.medianEtb || 0,
        };
      })
      .sort((a, b) => b.count - a.count || b.totalViews - a.totalViews)
      .slice(0, 6);
  }, [products]);

  if (insights.length === 0) return null;

  return (
    <div className="rounded-2xl bg-[#0D1A14] border border-[#C59B38]/40 text-[#FAF8F3] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left text-xs cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0 truncate">
          <TrendingUp className="w-4 h-4 text-[#E2BC5B] shrink-0" />
          <span className="font-bold text-[#E2BC5B] shrink-0">
            {language === 'am' ? 'የገበያ ፍላጎት ራዳር፡' : 'Market Intelligence:'}
          </span>
          <span className="text-[#C7D2CC] truncate">
            {insights.map((x) => `${x.label} (${x.count})`).join(' · ')}
          </span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {insights.map((row) => (
            <div key={row.slug} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold capitalize truncate">{row.label}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                  {row.count} live
                </span>
              </div>
              <p className="font-mono text-[#E2BC5B]">
                Median: {row.medianEtb > 0 ? formatMoney(row.medianEtb, currency, rates) : '—'}
              </p>
              <p className="text-[10px] text-[#9FB2A7]">{row.totalViews} tracked views</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- #4 Omnichannel 1-Click Sync Hub ---------------- */

export function OmnichannelSyncHub({
  product,
  currency,
  rates,
  onNotify,
}: {
  product: Product;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onNotify?: (msg: string) => void;
}) {
  const price = formatMoney(product.price_etb, currency, rates);
  const url = `https://ethiofindit.com/api/og?slug=${encodeURIComponent(product.slug || String(product.id))}`;
  const tgPost = `🔥 ${product.title}\n💰 ${price}\n📍 ${product.city}\n📞 ${product.seller_phone || 'Message via FINDIT'}\n🔗 ${url}`;
  const tiktokScript = `[Hook] Looking for ${product.title} in ${product.city}? Upfront price: ${price}. Inspect before paying via ethiofindit.com!`;

  const copy = (txt: string, label: string) => {
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    if (onNotify) onNotify(`${label} copied — ready to paste!`);
  };

  return (
    <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] p-3 space-y-2 text-[11px]">
      <p className="font-bold text-[#0F291E] dark:text-[#E2BC5B]">Omnichannel 1-Click Sync Hub</p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => copy(tgPost, 'Telegram channel post')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#229ED9]/15 border border-[#229ED9]/40 text-[#0B73A8] dark:text-[#7DD3FC] font-semibold cursor-pointer"
        >
          <Send className="w-3 h-3" />
          <span>Copy Telegram Post</span>
        </button>
        <button
          type="button"
          onClick={() => copy(tiktokScript, 'TikTok script')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C59B38]/15 border border-[#C59B38]/40 text-[#0F291E] dark:text-[#E2BC5B] font-semibold cursor-pointer"
        >
          <Copy className="w-3 h-3" />
          <span>Copy TikTok Script</span>
        </button>
        <a
          href={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] font-semibold"
        >
          <QrCode className="w-3 h-3" />
          <span>Printable QR</span>
        </a>
      </div>
    </div>
  );
}

/* ---------------- #5 Smart Escrow & Micro-Node Handover Tracker ---------------- */

const ESCROW_STEPS = [
  'Funds Locked',
  'Physical Check Passed',
  'Handover QR Scanned',
  'Instant Seller Payout',
] as const;

export function SmartEscrowTracker({ initialStep = 0 }: { initialStep?: number }) {
  const [step, setStep] = useState(initialStep);

  return (
    <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Protected Escrow &amp; Handover Milestones
        </span>
        <span className="text-[10px] font-mono text-[#5A635D]">
          Step {step + 1} / {ESCROW_STEPS.length}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {ESCROW_STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
              idx <= step
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold'
                : 'bg-white dark:bg-[#0D1310] border-[#E3DDD0] dark:border-[#24342C] text-[#6A736D]'
            }`}
          >
            <span className="block text-[9px] font-mono">{idx + 1}.</span>
            <span className="text-[11px]">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
