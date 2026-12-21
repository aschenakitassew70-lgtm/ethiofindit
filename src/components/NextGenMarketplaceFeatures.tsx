import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Mic,
  MicOff,
  Package,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingDown,
  TrendingUp,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import { getPriceGuideStats } from '../lib/smartMarketplaceStore';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';
import { ListingContactActions } from './ListingContactActions';
import { MerchantTrustCreditCard } from './AutonomousCommerceModules';

/* ---------------- Shared Helpers & Local Persistence ---------------- */

const DATA_SAVER_KEY = 'ethiofindit_data_saver_v1';
const CACHED_LISTINGS_KEY = 'ethiofindit_cached_listings_v1';
const GROUP_BUY_KEY = 'ethiofindit_group_buy_v1';
const BUYER_REQUESTS_KEY = 'ethiofindit_buyer_requests_v1';
const HANDOVER_KEY = 'ethiofindit_handovers_v1';

export function isDataSaverEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DATA_SAVER_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDataSaverEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DATA_SAVER_KEY, enabled ? '1' : '0');
    document.documentElement.dataset.dataSaver = enabled ? '1' : '0';
    window.dispatchEvent(new CustomEvent('ethiofindit:data-saver-changed', { detail: enabled }));
  } catch {
    // ignore
  }
}

export function cacheListingsForDataSaver(products: Product[]): void {
  if (typeof window === 'undefined' || !products.length) return;
  try {
    window.localStorage.setItem(CACHED_LISTINGS_KEY, JSON.stringify(products.slice(0, 60)));
  } catch {
    // ignore quota errors
  }
}

export function loadCachedListingsForDataSaver(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CACHED_LISTINGS_KEY);
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch {
    return [];
  }
}

export function slugifySeller(name: string): string {
  return (name || 'seller')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'verified-shop';
}

/* ---------------- #5 Data Saver Mode Header Toggle ---------------- */

export function DataSaverToggle({ language }: { language: LanguageCode }) {
  const [enabled, setEnabled] = useState(() => isDataSaverEnabled());

  useEffect(() => {
    const sync = () => setEnabled(isDataSaverEnabled());
    document.documentElement.dataset.dataSaver = enabled ? '1' : '0';
    window.addEventListener('ethiofindit:data-saver-changed', sync);
    return () => window.removeEventListener('ethiofindit:data-saver-changed', sync);
  }, [enabled]);

  return (
    <button
      type="button"
      onClick={() => {
        const next = !enabled;
        setDataSaverEnabled(next);
        setEnabled(next);
      }}
      title={
        language === 'am'
          ? 'ዝቅተኛ ዳታ ሁነታ (ፈጣን መጫኛ)'
          : 'Ultra-Lite Data Saver Mode (faster loading on 2G/3G)'
      }
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-medium tracking-[0.02em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        enabled
          ? 'bg-[#6FB5AC] text-[#0B100D] border-[#6FB5AC]'
          : 'border-white/15 text-[#CFCBC2] hover:text-[#DFC48C] hover:border-[#C5A059]/60'
      }`}
    >
      <WifiOff className="w-3 h-3 shrink-0 stroke-[1.5]" />
      <span>{enabled ? (language === 'am' ? 'ዳታ ቆጣቢ: ንቁ' : 'Lite ON') : (language === 'am' ? 'ዳታ ቆጣቢ' : 'Lite')}</span>
    </button>
  );
}

/* ---------------- #7 Fair-Deal Price Radar Badge ---------------- */

export function FairDealPriceRadar({
  product,
  allProducts,
  language,
}: {
  product: Product;
  allProducts: Product[];
  language: LanguageCode;
}) {
  const assessment = useMemo(() => {
    if (!product.price_etb || product.price_etb <= 0) return null;
    const stats = getPriceGuideStats(allProducts, product.category_slug);
    if (!stats || stats.count < 2 || stats.medianEtb <= 0) return null;
    const ratio = product.price_etb / stats.medianEtb;
    if (ratio <= 0.85) {
      return {
        kind: 'great' as const,
        label: language === 'am' ? 'ምርጥ ዋጋ' : 'Great Deal',
        pct: Math.round((1 - ratio) * 100),
      };
    }
    if (ratio >= 1.25) {
      return {
        kind: 'high' as const,
        label: language === 'am' ? 'ከአማካይ በላይ' : 'Above Average',
        pct: Math.round((ratio - 1) * 100),
      };
    }
    return {
      kind: 'fair' as const,
      label: language === 'am' ? 'ተመጣጣኝ ዋጋ' : 'Fair Market Price',
      pct: 0,
    };
  }, [product.price_etb, product.category_slug, allProducts, language]);

  if (!assessment) return null;

  const tone =
    assessment.kind === 'great'
      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-400/50'
      : assessment.kind === 'high'
        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-400/50'
        : 'bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border-sky-300/60';

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${tone}`}>
      {assessment.kind === 'great' ? (
        <TrendingDown className="w-3 h-3 shrink-0" />
      ) : assessment.kind === 'high' ? (
        <TrendingUp className="w-3 h-3 shrink-0" />
      ) : (
        <CheckCircle2 className="w-3 h-3 shrink-0" />
      )}
      <span>
        {assessment.label}
        {assessment.pct >= 5 ? ` (${assessment.kind === 'great' ? '-' : '+'}${assessment.pct}%)` : ''}
      </span>
    </span>
  );
}

/* ---------------- #11 AI Scam & Duplicate Shield Banner ---------------- */

export function ScamAndDuplicateShield({
  product,
  allProducts,
  language,
}: {
  product: Product;
  allProducts: Product[];
  language: LanguageCode;
}) {
  const warnings = useMemo(() => {
    const out: string[] = [];
    const stats = getPriceGuideStats(allProducts, product.category_slug);
    if (stats && stats.count >= 3 && product.price_etb > 0 && product.price_etb < stats.medianEtb * 0.45) {
      out.push(
        language === 'am'
          ? 'ዋጋው ከምድቡ አማካይ በጣም ዝቅተኛ ነው — ከመክፈልዎ በፊት እቃውን በአካል ያረጋግጡ።'
          : 'Price is unusually low (>55% below category median). Inspect item & ownership papers before paying.'
      );
    }
    const duplicates = allProducts.filter(
      (p) =>
        p.id !== product.id &&
        p.title.trim().toLowerCase() === product.title.trim().toLowerCase() &&
        p.price_etb === product.price_etb
    );
    if (duplicates.length > 0) {
      out.push(
        language === 'am'
          ? `ተመሳሳይ ርዕስና ዋጋ ያላቸው ${duplicates.length} ሌሎች ማስታወቂያዎች ተገኝተዋል።`
          : `Duplicate shield: ${duplicates.length} other listing(s) share this exact title and price.`
      );
    }
    if (!product.seller_verified && product.price_etb >= 50000) {
      out.push(
        language === 'am'
          ? 'ከፍተኛ ዋጋ ያለው እቃ — ሻጩ ገና ስላልተረጋገጠ በሕዝብ ቦታ ይገናኙ።'
          : 'High-value listing from an unverified seller — meet in public and avoid advance deposits.'
      );
    }
    return out;
  }, [product, allProducts, language]);

  if (warnings.length === 0) return null;

  return (
    <div className="rounded-xl border border-amber-400/70 bg-amber-50 dark:bg-amber-950/35 p-3 space-y-1.5 text-[11px] text-amber-950 dark:text-amber-100">
      <p className="font-bold inline-flex items-center gap-1.5">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>{language === 'am' ? 'AI የማጭበርበር መከላከያ ማስጠንቀቂያ' : 'AI Scam & Duplicate Shield Notice'}</span>
      </p>
      <ul className="space-y-1 pl-5 list-disc">
        {warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- #10 Group-Buy Unlock Bar ---------------- */

export function GroupBuyUnlockBar({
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
  const target = Math.max(2, Number(product.attributes?.group_deal_target || 3));
  const discountPct = Number(product.attributes?.group_deal_discount_pct || 0);
  const enabled = discountPct > 0 || Number(product.attributes?.group_deal_price_etb || 0) > 0;

  const [joinedMap, setJoinedMap] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(GROUP_BUY_KEY) || '{}') as Record<string, number>;
    } catch {
      return {};
    }
  });

  if (!enabled) return null;

  const currentJoined = joinedMap[String(product.id)] || 1;
  const pct = Math.min(100, Math.round((currentJoined / target) * 100));
  const groupPrice =
    Number(product.attributes?.group_deal_price_etb || 0) ||
    Math.round(product.price_etb * (1 - Math.min(35, Math.max(5, discountPct)) / 100));
  const unlocked = currentJoined >= target;

  const handleJoin = () => {
    const nextCount = Math.min(target, currentJoined + 1);
    const next = { ...joinedMap, [String(product.id)]: nextCount };
    setJoinedMap(next);
    try {
      window.localStorage.setItem(GROUP_BUY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (onNotify) {
      onNotify(
        nextCount >= target
          ? `Group Deal UNLOCKED at ${formatMoney(groupPrice, currency, rates)}!`
          : `Joined group buy (${nextCount}/${target}) — invite friends to unlock the discount!`
      );
    }
  };

  return (
    <div className="rounded-xl border border-[#C59B38]/60 bg-[#FAF6EA] dark:bg-[#19231B] p-3 space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-[#0F291E] dark:text-[#E2BC5B] inline-flex items-center gap-1.5">
          <Users className="w-4 h-4" />
          {unlocked
            ? language === 'am'
              ? 'የቡድን ቅናሽ ተከፍቷል!'
              : 'Group Deal Unlocked!'
            : language === 'am'
              ? 'የቡድን ግዢ ቅናሽ'
              : 'Group-Buy Deal'}
        </span>
        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
          {formatMoney(groupPrice, currency, rates)}
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-[#E5DDC8] dark:bg-[#24342C] overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#C59B38] to-emerald-500 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[#525D55] dark:text-[#A9B4AD]">
          {currentJoined} of {target} buyers joined
        </span>
        {!unlocked && (
          <button
            type="button"
            onClick={handleJoin}
            className="px-2.5 py-1 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] font-bold cursor-pointer"
          >
            Join Group Deal
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------------- #9 Voice Search Microphone Button ---------------- */

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function VoiceSearchButton({
  language,
  onTranscript,
  onNotify,
}: {
  language: LanguageCode;
  onTranscript: (text: string) => void;
  onNotify?: (msg: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<BrowserSpeechRecognition | null>(null);

  const toggleVoice = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      if (onNotify) {
        onNotify(
          language === 'am'
            ? 'ይህ አሳሽ የድምፅ ፍለጋን አይደግፍም።'
            : 'Voice search is not supported in this browser.'
        );
      }
      return;
    }
    const rec = new SpeechCtor();
    rec.lang = language === 'am' ? 'am-ET' : 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || '';
      if (spoken.trim()) {
        onTranscript(spoken.trim());
        if (onNotify) onNotify(`Heard: "${spoken.trim()}"`);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <button
      type="button"
      onClick={toggleVoice}
      aria-label={listening ? 'Stop voice search' : 'Voice search'}
      title={language === 'am' ? 'በድምፅ ፈልግ' : 'Search by voice (EN / AM)'}
      className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
        listening
          ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
          : 'bg-white dark:bg-[#131B17] text-[#0F291E] dark:text-[#E2BC5B] border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38]'
      }`}
    >
      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  );
}

/* ---------------- #6 Safe Handover QR Receipt Button & Modal ---------------- */

export function SafeHandoverQrButton({
  title,
  sellerName,
  buyerName,
  priceLabel,
  onNotify,
}: {
  title: string;
  sellerName: string;
  buyerName: string;
  priceLabel?: string;
  onNotify?: (msg: string) => void;
}) {
  const [code, setCode] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const generate = () => {
    const token = `HO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()}`;
    setCode(token);
    setConfirmed(false);
    try {
      const prev = JSON.parse(window.localStorage.getItem(HANDOVER_KEY) || '[]') as unknown[];
      window.localStorage.setItem(
        HANDOVER_KEY,
        JSON.stringify([{ code: token, title, sellerName, buyerName, at: new Date().toISOString() }, ...prev].slice(0, 20))
      );
    } catch {
      // ignore
    }
    if (onNotify) onNotify(`Safe Handover QR generated: ${token}`);
  };

  const payload = code
    ? `ETHIOFINDIT-HANDOVER|${code}|${title}|${sellerName}|${priceLabel || ''}`
    : '';

  return (
    <>
      <button
        type="button"
        onClick={generate}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-[11px] font-bold cursor-pointer"
      >
        <QrCode className="w-3.5 h-3.5" />
        <span>Generate Safe Handover QR</span>
      </button>

      {code && (
        <div className="fixed inset-0 z-[85] bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#C59B38] p-5 text-center space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F291E] dark:text-[#E2BC5B] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Safe Handover QR Receipt
              </span>
              <button type="button" onClick={() => setCode(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(payload)}`}
              alt={`Handover QR ${code}`}
              className="mx-auto w-44 h-44 rounded-xl border border-[#DDD5C4] bg-white p-2"
            />
            <p className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B]">{code}</p>
            <p className="text-[11px] text-[#525D55] dark:text-[#A9B4AD]">
              {title} · {sellerName}
            </p>
            {confirmed ? (
              <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Deal Confirmed — Verified Review Unlocked!
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmed(true);
                  if (onNotify) onNotify('Handover confirmed! Verified Transaction review unlocked.');
                }}
                className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Item Received &amp; Unlock Review
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- #2 Live Proof-of-Life Badge ---------------- */

export function LiveProofOfLifeBadge({ stampedAt }: { stampedAt?: string }) {
  if (!stampedAt) return null;
  const dateLabel = stampedAt.slice(0, 10);
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
      <Camera className="w-3 h-3 shrink-0" />
      <span>Live Verified · {dateLabel}</span>
    </span>
  );
}

/* ---------------- #4 Reverse Marketplace ("Buyer Requests" Tab) ---------------- */

interface BuyerRequestPost {
  id: string;
  item: string;
  budgetEtb: number;
  city: string;
  contact: string;
  offers: Array<{ seller: string; priceEtb: number; note: string; at: string }>;
  createdAt: string;
}

export function BuyerRequestsBoard({
  language,
  onNotify,
}: {
  language: LanguageCode;
  onNotify: (msg: string) => void;
}) {
  const [requests, setRequests] = useState<BuyerRequestPost[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(BUYER_REQUESTS_KEY) || '[]') as BuyerRequestPost[];
    } catch {
      return [];
    }
  });
  const [item, setItem] = useState('');
  const [budget, setBudget] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [contact, setContact] = useState('');
  const [offerDraft, setOfferDraft] = useState<{ id: string; seller: string; price: string; note: string } | null>(null);

  const persist = (next: BuyerRequestPost[]) => {
    setRequests(next);
    try {
      window.localStorage.setItem(BUYER_REQUESTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item.trim() || !budget) return;
    const entry: BuyerRequestPost = {
      id: `req_${Date.now()}`,
      item: item.trim(),
      budgetEtb: Number(budget) || 0,
      city,
      contact: contact.trim(),
      offers: [],
      createdAt: new Date().toISOString(),
    };
    persist([entry, ...requests].slice(0, 30));
    setItem('');
    setBudget('');
    setContact('');
    onNotify(language === 'am' ? 'የገዢ ጥያቄዎ ተለጥፏል።' : 'Buyer request posted — sellers can submit offers!');
  };

  const submitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerDraft || !offerDraft.price) return;
    const next = requests.map((r) =>
      r.id === offerDraft.id
        ? {
            ...r,
            offers: [
              ...r.offers,
              {
                seller: offerDraft.seller.trim() || 'Verified Seller',
                priceEtb: Number(offerDraft.price) || 0,
                note: offerDraft.note.trim(),
                at: new Date().toISOString(),
              },
            ],
          }
        : r
    );
    persist(next);
    setOfferDraft(null);
    onNotify('Competitive offer submitted!');
  };

  return (
    <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-5 space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3] inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#C59B38]" />
          {language === 'am' ? 'የሚፈልጉትን ይለጥፉ (Buyer Requests)' : 'Reverse Marketplace — Post What You Need'}
        </h2>
        <p className="text-xs text-[#525D55] dark:text-[#A9B4AD]">
          Buyers post an item &amp; budget; sellers compete with offers directly.
        </p>
      </div>

      <form onSubmit={handlePost} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
        <input
          required
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="What do you need? (e.g. Bajaj BM150)"
          className="sm:col-span-2 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
        />
        <input
          required
          type="number"
          min="1"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          placeholder="Budget (ETB)"
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
        />
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
        >
          <option>Addis Ababa</option>
          <option>Arba Minch</option>
          <option>Hawassa</option>
          <option>Adama</option>
          <option>Bahir Dar</option>
          <option>Dire Dawa</option>
        </select>
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Phone or @telegram (optional)"
          className="sm:col-span-3 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
        />
        <button
          type="submit"
          className="py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] font-bold cursor-pointer"
        >
          Post Request
        </button>
      </form>

      {requests.length === 0 ? (
        <p className="text-xs text-[#6A736D]">No buyer requests posted yet. Post the first one above!</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {requests.map((r) => (
            <div
              key={r.id}
              className="p-3.5 rounded-xl bg-white dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[#161A18] dark:text-[#FAF8F3]">{r.item}</p>
                  <p className="text-[11px] text-[#5A635D]">{r.city}</p>
                </div>
                <span className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  {r.budgetEtb.toLocaleString()} ETB
                </span>
              </div>
              {r.offers.length > 0 && (
                <ul className="space-y-1 text-[11px] border-t border-[#ECE7DC] dark:border-[#1E2B24] pt-2">
                  {r.offers.map((o, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span>{o.seller}</span>
                      <strong className="font-mono text-emerald-700 dark:text-emerald-300">
                        {o.priceEtb.toLocaleString()} ETB
                      </strong>
                    </li>
                  ))}
                </ul>
              )}
              {offerDraft?.id === r.id ? (
                <form onSubmit={submitOffer} className="space-y-1.5 pt-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={offerDraft.seller}
                      onChange={(e) => setOfferDraft({ ...offerDraft, seller: e.target.value })}
                      placeholder="Your Shop Name"
                      className="px-2 py-1.5 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-transparent"
                    />
                    <input
                      required
                      type="number"
                      value={offerDraft.price}
                      onChange={(e) => setOfferDraft({ ...offerDraft, price: e.target.value })}
                      placeholder="Offer ETB"
                      className="px-2 py-1.5 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-transparent"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <button type="submit" className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold cursor-pointer">
                      Send Offer
                    </button>
                    <button type="button" onClick={() => setOfferDraft(null)} className="px-2 py-1 text-[#6A736D] cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setOfferDraft({ id: r.id, seller: '', price: '', note: '' })}
                  className="text-[11px] font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline cursor-pointer"
                >
                  Submit Seller Offer →
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- #12 Instant Seller Mini-Storefront (/shop/[seller-slug]) ---------------- */

export function SellerMiniStorefront({
  sellerSlug,
  products,
  currency,
  rates,
  language,
  onSelectProduct,
  onBack,
}: {
  sellerSlug: string;
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onSelectProduct: (p: Product) => void;
  onBack: () => void;
}) {
  const sellerProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          slugifySeller(p.seller_name) === sellerSlug.toLowerCase() ||
          String(p.seller_id || '') === sellerSlug
      ),
    [products, sellerSlug]
  );

  const primary = sellerProducts[0];
  const sellerName = primary?.seller_name || sellerSlug.replace(/-/g, ' ');
  const totalSales = sellerProducts.reduce((s, p) => s + (p.sales_count || 0), 0);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A635D] hover:text-[#0F291E] dark:hover:text-[#E2BC5B] cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Marketplace</span>
      </button>

      <div className="rounded-2xl bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/60 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2">
            <Store className="w-5 h-5 text-[#E2BC5B]" />
            <h1 className="font-display text-2xl font-bold capitalize">{sellerName}</h1>
            {primary?.seller_verified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                <BadgeCheck className="w-3.5 h-3.5" />
                Verified Seller
              </span>
            )}
          </div>
          <p className="text-xs text-[#C7D2CC]">
            {sellerProducts.length} active listings · {totalSales} completed sales · Replies fast ·{' '}
            {primary?.city || 'Ethiopia'}
          </p>
        </div>
        {primary && (
          <div className="min-w-[240px]">
            <ListingContactActions
              phone={primary.seller_phone}
              telegramHandle={primary.attributes?.telegram_handle}
              listingTitle={`${sellerName} Storefront`}
              language={language}
            />
          </div>
        )}
      </div>

      <MerchantTrustCreditCard
        sellerName={sellerName}
        verified={Boolean(primary?.seller_verified)}
        activeListingsCount={sellerProducts.length}
        completedSales={totalSales}
        liveProofCount={sellerProducts.filter((p) => Boolean(p.attributes?.live_proof_stamped_at)).length}
      />

      {sellerProducts.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-10 text-center space-y-2">
          <Package className="w-8 h-8 mx-auto text-[#C59B38]" />
          <p className="text-sm font-semibold">No active listings found for this shop yet.</p>
          <p className="text-xs text-[#5A635D]">Shareable URL: ethiofindit.com/shop/{sellerSlug}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sellerProducts.map((p) => {
            const img = getSafeImageUrl(p.image_url);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p)}
                className="text-left rounded-2xl bg-[#FAF8F3] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38] overflow-hidden cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#EFEAE0] dark:bg-[#0D1310]">
                  {img && <img src={img} alt={p.title} className="w-full h-full object-cover" loading="lazy" />}
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-xs font-semibold line-clamp-2">{p.title}</p>
                  <p className="text-sm font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                    {formatMoney(p.price_etb, currency, rates)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ---------------- #1 AI Snap-to-Sell Helper ---------------- */

export function generateSnapToSellDraft(
  categorySlug: string,
  fileName: string,
  city: string
): {
  title: string;
  description: string;
  suggestedPriceEtb: string;
  note: string;
} {
  const cleanName = fileName
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\d{6,}\b/g, '')
    .trim();
  const baseLabel = cleanName.length >= 3 ? cleanName : categorySlug.replace(/-/g, ' ');
  const cap = baseLabel.replace(/\b\w/g, (c) => c.toUpperCase());

  const defaultPrice =
    categorySlug.includes('car') || categorySlug.includes('vehicle')
      ? '1850000'
      : categorySlug.includes('motor')
        ? '145000'
        : categorySlug.includes('phone') || categorySlug.includes('electron')
          ? '32000'
          : categorySlug.includes('solar')
            ? '48000'
            : '12500';

  return {
    title: `${cap} — Clean Condition (${city})`,
    description:
      `• Item: ${cap}\n` +
      `• Location: ${city}\n` +
      `• Status: Available for inspection in person\n` +
      `• Contact: Call or Telegram for quick handover\n` +
      `• መግለጫ፡ ${cap} በ${city} ለእይታ እና ለሽያጭ ዝግጁ ነው።`,
    suggestedPriceEtb: defaultPrice,
    note: 'AI draft prepared from photo metadata — please verify exact specs & ETB price before publishing.',
  };
}
