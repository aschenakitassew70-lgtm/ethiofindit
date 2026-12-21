import type { Category, Product } from '../types/marketplace';

const KEYS = {
  wishlist: 'ethiofindit_wishlist_v1',
  recentlyViewed: 'ethiofindit_recent_v1',
  savedSearches: 'ethiofindit_saved_searches_v1',
  lastInquiry: 'ethiofindit_last_inquiry_v1',
  loyalty: 'ethiofindit_loyalty_v1',
  questions: 'ethiofindit_product_qa_v1',
  reports: 'ethiofindit_reports_v1',
  preferredCity: 'ethiofindit_preferred_city_v1',
  digestEmails: 'ethiofindit_digest_v1',
  exitDismissed: 'ethiofindit_exit_dismissed_v1',
} as const;

export interface WishlistedEntry {
  id: number;
  slug: string;
  title: string;
  priceEtb: number;
  initialPriceEtb: number;
  city: string;
  imageUrl: string;
  categorySlug: string;
  savedAt: string;
}

export interface RecentlyViewedEntry {
  id: number;
  slug: string;
  title: string;
  priceEtb: number;
  city: string;
  imageUrl: string;
  categorySlug: string;
  viewedAt: string;
}

export interface SavedSearchEntry {
  id: string;
  query: string;
  city: string;
  category: string;
  maxPriceEtb?: number;
  contact?: string;
  createdAt: string;
}

export interface LastInquiryProfile {
  name: string;
  phone: string;
  email: string;
  city: string;
  note?: string;
  savedAt: string;
}

export interface LoyaltyState {
  points: number;
  streakDays: number;
  lastCheckInDate: string | null;
  referralCode: string;
  referralCount: number;
}

export interface ProductQuestionItem {
  id: string;
  productId: number;
  author: string;
  question: string;
  answer?: string;
  createdAt: string;
}

export interface PredictiveSuggestion {
  type: 'product' | 'category' | 'correction';
  label: string;
  subLabel?: string;
  priceEtb?: number;
  imageUrl?: string;
  product?: Product;
  categorySlug?: string;
  queryText?: string;
}

export interface MarketPriceGuideStats {
  count: number;
  minEtb: number;
  medianEtb: number;
  avgEtb: number;
  maxEtb: number;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function emitUpdate(eventName: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(eventName));
  }
}

export const SMART_STORE_EVENTS = {
  wishlist: 'ethiofindit:wishlist-changed',
  recent: 'ethiofindit:recent-changed',
  searches: 'ethiofindit:searches-changed',
  loyalty: 'ethiofindit:loyalty-changed',
} as const;

/* ---------------- Wishlist / Price-Drop Watchlist ---------------- */

export function getWishlistEntries(): WishlistedEntry[] {
  return readJson<WishlistedEntry[]>(KEYS.wishlist, []);
}

export function isProductWishlisted(productId: number): boolean {
  return getWishlistEntries().some((item) => item.id === productId);
}

export function toggleWishlistProduct(product: Product): { saved: boolean; entries: WishlistedEntry[] } {
  const current = getWishlistEntries();
  const exists = current.some((item) => item.id === product.id);
  let next: WishlistedEntry[];
  if (exists) {
    next = current.filter((item) => item.id !== product.id);
  } else {
    next = [
      {
        id: product.id,
        slug: product.slug || String(product.id),
        title: product.title,
        priceEtb: product.price_etb,
        initialPriceEtb: product.price_etb,
        city: product.city,
        imageUrl: product.image_url,
        categorySlug: product.category_slug,
        savedAt: new Date().toISOString(),
      },
      ...current.filter((item) => item.id !== product.id),
    ].slice(0, 60);
  }
  writeJson(KEYS.wishlist, next);
  emitUpdate(SMART_STORE_EVENTS.wishlist);
  return { saved: !exists, entries: next };
}

/* ---------------- Recently Viewed Items ---------------- */

export function getRecentlyViewed(): RecentlyViewedEntry[] {
  return readJson<RecentlyViewedEntry[]>(KEYS.recentlyViewed, []);
}

export function recordRecentlyViewed(product: Product): RecentlyViewedEntry[] {
  const current = getRecentlyViewed();
  const entry: RecentlyViewedEntry = {
    id: product.id,
    slug: product.slug || String(product.id),
    title: product.title,
    priceEtb: product.price_etb,
    city: product.city,
    imageUrl: product.image_url,
    categorySlug: product.category_slug,
    viewedAt: new Date().toISOString(),
  };
  const next = [entry, ...current.filter((item) => item.id !== product.id)].slice(0, 14);
  writeJson(KEYS.recentlyViewed, next);
  emitUpdate(SMART_STORE_EVENTS.recent);
  return next;
}

export function clearRecentlyViewed(): void {
  writeJson(KEYS.recentlyViewed, []);
  emitUpdate(SMART_STORE_EVENTS.recent);
}

/* ---------------- Saved Searches & Deal Alerts ---------------- */

export function getSavedSearches(): SavedSearchEntry[] {
  return readJson<SavedSearchEntry[]>(KEYS.savedSearches, []);
}

export function saveSearchAlert(input: Omit<SavedSearchEntry, 'id' | 'createdAt'>): SavedSearchEntry[] {
  const current = getSavedSearches();
  const entry: SavedSearchEntry = {
    ...input,
    id: `srch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...current].slice(0, 20);
  writeJson(KEYS.savedSearches, next);
  emitUpdate(SMART_STORE_EVENTS.searches);
  return next;
}

export function removeSavedSearch(id: string): SavedSearchEntry[] {
  const next = getSavedSearches().filter((s) => s.id !== id);
  writeJson(KEYS.savedSearches, next);
  emitUpdate(SMART_STORE_EVENTS.searches);
  return next;
}

/* ---------------- 1-Tap Repeat Inquiry / Checkout Memory ---------------- */

export function getLastInquiryProfile(): LastInquiryProfile | null {
  return readJson<LastInquiryProfile | null>(KEYS.lastInquiry, null);
}

export function saveLastInquiryProfile(profile: Omit<LastInquiryProfile, 'savedAt'>): void {
  writeJson(KEYS.lastInquiry, { ...profile, savedAt: new Date().toISOString() });
}

/* ---------------- Daily Check-In & Loyalty Points ---------------- */

function generateReferralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'EF-';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function getLoyaltyState(): LoyaltyState {
  const existing = readJson<LoyaltyState | null>(KEYS.loyalty, null);
  if (existing && existing.referralCode) return existing;
  const fresh: LoyaltyState = {
    points: 0,
    streakDays: 0,
    lastCheckInDate: null,
    referralCode: generateReferralCode(),
    referralCount: 0,
  };
  writeJson(KEYS.loyalty, fresh);
  return fresh;
}

export function claimDailyCheckIn(): { awarded: boolean; state: LoyaltyState; rewardPoints: number } {
  const state = getLoyaltyState();
  const today = new Date().toISOString().slice(0, 10);
  if (state.lastCheckInDate === today) {
    return { awarded: false, state, rewardPoints: 0 };
  }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextStreak = state.lastCheckInDate === yesterday ? state.streakDays + 1 : 1;
  const rewardPoints = Math.min(50, 10 + (nextStreak - 1) * 5);
  const next: LoyaltyState = {
    ...state,
    points: state.points + rewardPoints,
    streakDays: nextStreak,
    lastCheckInDate: today,
  };
  writeJson(KEYS.loyalty, next);
  emitUpdate(SMART_STORE_EVENTS.loyalty);
  return { awarded: true, state: next, rewardPoints };
}

export function buildReferralShareUrl(code: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://ethiofindit.com';
  return `${base}/?ref=${encodeURIComponent(code)}`;
}

/* ---------------- Public Q&A per Product ---------------- */

export function getProductQuestions(productId: number): ProductQuestionItem[] {
  const map = readJson<Record<string, ProductQuestionItem[]>>(KEYS.questions, {});
  return map[String(productId)] || [];
}

export function addProductQuestion(
  productId: number,
  author: string,
  question: string,
  answer?: string
): ProductQuestionItem[] {
  const map = readJson<Record<string, ProductQuestionItem[]>>(KEYS.questions, {});
  const list = map[String(productId)] || [];
  const nextItem: ProductQuestionItem = {
    id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    productId,
    author: author.trim() || 'Guest Buyer',
    question: question.trim(),
    answer,
    createdAt: new Date().toISOString(),
  };
  const nextList = [nextItem, ...list].slice(0, 30);
  map[String(productId)] = nextList;
  writeJson(KEYS.questions, map);
  return nextList;
}

/* ---------------- Weekly Digest / Alert Signup ---------------- */

export function saveDigestSignup(contact: string): string[] {
  const trimmed = contact.trim();
  if (!trimmed) return readJson<string[]>(KEYS.digestEmails, []);
  const current = readJson<string[]>(KEYS.digestEmails, []);
  const next = [trimmed, ...current.filter((x) => x.toLowerCase() !== trimmed.toLowerCase())].slice(0, 10);
  writeJson(KEYS.digestEmails, next);
  return next;
}

export function recordSuspiciousReportLocal(productId: number, reason: string): void {
  const current = readJson<Array<{ productId: number; reason: string; at: string }>>(KEYS.reports, []);
  writeJson(KEYS.reports, [{ productId, reason, at: new Date().toISOString() }, ...current].slice(0, 50));
}

export function getPreferredCity(): string {
  return readJson<string>(KEYS.preferredCity, 'All');
}

export function setPreferredCity(city: string): void {
  writeJson(KEYS.preferredCity, city);
}

export function wasExitIntentDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(KEYS.exitDismissed) === '1';
  } catch {
    return false;
  }
}

export function dismissExitIntent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(KEYS.exitDismissed, '1');
  } catch {
    // ignore
  }
}

/* ---------------- Typo-Tolerant Predictive Search Engine ---------------- */

function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const v0 = new Array<number>(t.length + 1);
  const v1 = new Array<number>(t.length + 1);
  for (let i = 0; i <= t.length; i++) v0[i] = i;
  for (let i = 0; i < s.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < t.length; j++) {
      const cost = s[i] === t[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j <= t.length; j++) v0[j] = v1[j];
  }
  return v0[t.length];
}

function tokenMatchesFuzzy(queryToken: string, candidateText: string): { match: boolean; score: number } {
  const q = queryToken.toLowerCase();
  const lower = candidateText.toLowerCase();
  if (!q) return { match: false, score: 0 };
  if (lower.includes(q)) return { match: true, score: lower.startsWith(q) ? 10 : 7 };
  if (q.length < 3) return { match: false, score: 0 };

  const words = lower.split(/[\s\-_/.,]+/).filter(Boolean);
  const maxDist = q.length >= 6 ? 2 : 1;
  let bestDist = Infinity;
  for (const w of words) {
    if (Math.abs(w.length - q.length) > maxDist + 2) continue;
    const d = levenshteinDistance(q, w.slice(0, Math.max(q.length, w.length)));
    if (d < bestDist) bestDist = d;
    if (bestDist <= 1) break;
  }
  if (bestDist <= maxDist) {
    return { match: true, score: 5 - bestDist };
  }
  return { match: false, score: 0 };
}

export function getPredictiveSuggestions(
  rawQuery: string,
  products: Product[],
  categories: Category[],
  maxResults = 8
): PredictiveSuggestion[] {
  const q = rawQuery.trim();
  if (!q) {
    return categories.slice(0, 5).map((cat) => ({
      type: 'category',
      label: cat.name_en,
      subLabel: `${cat.product_count ?? 0} live items`,
      categorySlug: cat.slug,
      queryText: cat.name_en,
    }));
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const suggestions: PredictiveSuggestion[] = [];

  // Category matches
  const catMatches = categories
    .map((cat) => {
      const hay = `${cat.name_en} ${cat.name_am} ${cat.slug} ${cat.group_name}`;
      let total = 0;
      let hit = false;
      for (const tk of tokens) {
        const res = tokenMatchesFuzzy(tk, hay);
        if (res.match) {
          hit = true;
          total += res.score;
        }
      }
      return { cat, hit, total };
    })
    .filter((x) => x.hit)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);

  for (const cm of catMatches) {
    suggestions.push({
      type: 'category',
      label: cm.cat.name_en,
      subLabel: cm.cat.name_am || cm.cat.group_name,
      categorySlug: cm.cat.slug,
      queryText: cm.cat.name_en,
    });
  }

  // Product matches (with typo tolerance)
  let hadFuzzyOnly = false;
  const prodMatches = products
    .map((p) => {
      const hay = `${p.title} ${p.title_am || ''} ${p.brand} ${p.model || ''} ${p.city} ${p.subcategory} ${p.category_name || ''}`;
      let total = 0;
      let hitCount = 0;
      let fuzzyUsed = false;
      for (const tk of tokens) {
        const res = tokenMatchesFuzzy(tk, hay);
        if (res.match) {
          hitCount++;
          total += res.score;
          if (!hay.toLowerCase().includes(tk.toLowerCase())) fuzzyUsed = true;
        }
      }
      if (p.seller_verified) total += 0.5;
      return { p, hitCount, total, fuzzyUsed };
    })
    .filter((x) => x.hitCount > 0)
    .sort((a, b) => b.hitCount - a.hitCount || b.total - a.total)
    .slice(0, Math.max(3, maxResults - suggestions.length));

  if (prodMatches.length > 0 && prodMatches.every((m) => m.fuzzyUsed)) {
    hadFuzzyOnly = true;
  }

  if (hadFuzzyOnly && prodMatches[0]) {
    suggestions.unshift({
      type: 'correction',
      label: prodMatches[0].p.title.split(' ').slice(0, 3).join(' '),
      subLabel: `Did you mean "${prodMatches[0].p.brand || prodMatches[0].p.title.split(' ')[0]}"?`,
      queryText: prodMatches[0].p.brand || prodMatches[0].p.title.split(' ')[0],
    });
  }

  for (const pm of prodMatches) {
    suggestions.push({
      type: 'product',
      label: pm.p.title,
      subLabel: `${pm.p.city}${pm.p.seller_verified ? ' · Verified' : ''}`,
      priceEtb: pm.p.price_etb,
      imageUrl: pm.p.image_url,
      product: pm.p,
    });
  }

  return suggestions.slice(0, maxResults);
}

/* ---------------- Dynamic Recommendation Engines (Live Data Only) ---------------- */

export function getTrendingNearYou(products: Product[], city: string, limit = 8): Product[] {
  const normCity = (city || '').trim().toLowerCase();
  const scored = [...products].map((p) => {
    const cityMatch = normCity && normCity !== 'all' && p.city.toLowerCase().includes(normCity) ? 100 : 0;
    const verifiedBonus = p.seller_verified ? 25 : 0;
    const sponsoredBonus = p.is_sponsored || p.promotion_tier === 'top_category' ? 18 : 0;
    const engagement = (p.views || 0) * 0.2 + (p.sales_count || 0) * 6 + (p.avg_rating || 0) * 4;
    return { p, score: cityMatch + verifiedBonus + sponsoredBonus + engagement };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.p);
}

export function getSimilarItems(target: Product, products: Product[], limit = 6): Product[] {
  const targetPrice = target.price_etb || 0;
  return products
    .filter((p) => p.id !== target.id)
    .map((p) => {
      let score = 0;
      if (p.category_slug === target.category_slug) score += 50;
      if (p.subcategory && p.subcategory === target.subcategory) score += 20;
      if (p.city === target.city) score += 12;
      if (p.brand && target.brand && p.brand.toLowerCase() === target.brand.toLowerCase()) score += 15;
      if (targetPrice > 0 && p.price_etb > 0) {
        const diffRatio = Math.abs(p.price_etb - targetPrice) / targetPrice;
        if (diffRatio <= 0.35) score += 15;
        else if (diffRatio <= 0.65) score += 8;
      }
      if (p.seller_verified) score += 5;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}

export function getFrequentlyBoughtTogether(products: Product[], anchor?: Product | null, limit = 4): Product[] {
  if (!products.length) return [];
  const base = anchor || products[0];
  const sameCat = products.filter((p) => p.id !== base.id && p.category_slug === base.category_slug);
  const complementary = products.filter((p) => p.id !== base.id && p.category_slug !== base.category_slug && p.price_etb > 0);
  const picked = [
    ...sameCat.sort((a, b) => a.price_etb - b.price_etb).slice(0, 2),
    ...complementary.sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 2),
  ];
  const dedup = Array.from(new Map(picked.map((p) => [p.id, p])).values());
  return dedup.slice(0, limit);
}

export function getPriceGuideStats(products: Product[], categorySlug?: string): MarketPriceGuideStats | null {
  const pool = products
    .filter((p) => p.price_etb > 0 && (!categorySlug || categorySlug === 'all' || p.category_slug === categorySlug))
    .map((p) => p.price_etb)
    .sort((a, b) => a - b);
  if (pool.length === 0) return null;
  const minEtb = pool[0];
  const maxEtb = pool[pool.length - 1];
  const avgEtb = Math.round(pool.reduce((s, v) => s + v, 0) / pool.length);
  const mid = Math.floor(pool.length / 2);
  const medianEtb = pool.length % 2 === 0 ? Math.round((pool[mid - 1] + pool[mid]) / 2) : pool[mid];
  return { count: pool.length, minEtb, medianEtb, avgEtb, maxEtb };
}

export function formatRelativeFreshness(isoDate: string | undefined, language: 'en' | 'am' = 'en'): string {
  if (!isoDate) return language === 'am' ? 'በቅርቡ ተረጋግጧል' : 'Recently confirmed';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return language === 'am' ? 'በቅርቡ ተረጋግጧል' : 'Recently confirmed';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) {
    return language === 'am' ? `ከ${diffMin || 1} ደቂቃ በፊት ንቁ` : `Active ${diffMin || 1}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return language === 'am' ? `ከ${diffHr} ሰዓት በፊት ንቁ` : `Active ${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 30) {
    return language === 'am' ? `ከ${diffDays} ቀን በፊት ተረጋግጧል` : `Confirmed ${diffDays}d ago`;
  }
  return language === 'am' ? 'ንቁ ዝርዝር' : 'Active listing';
}
