import { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Category, Product } from '../types/marketplace';

/**
 * Generates a deterministic positive integer ID for Firestore documents
 * that don't already carry a numeric `id` field matching the SQL catalog.
 */
function hashDocIdToNumber(docId: string): number {
  let hash = 0;
  for (let i = 0; i < docId.length; i += 1) {
    hash = (hash * 31 + docId.charCodeAt(i)) | 0;
  }
  return 9000000 + (Math.abs(hash) % 900000);
}

function normalizeFirestoreProduct(docId: string, raw: DocumentData): Product | null {
  if (!raw || raw.approval_status !== 'approved') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) return null;

  const rawId = Number(raw.id);
  const id = Number.isFinite(rawId) && rawId > 0 ? Math.round(rawId) : hashDocIdToNumber(docId);

  const createdRaw = raw.created_at;
  let createdAt = new Date().toISOString();
  if (typeof createdRaw === 'string' && createdRaw.trim()) {
    createdAt = createdRaw.trim();
  } else if (createdRaw && typeof createdRaw.toDate === 'function') {
    try {
      createdAt = createdRaw.toDate().toISOString();
    } catch {
      createdAt = new Date().toISOString();
    }
  }

  const priceEtb = Number(raw.price_etb ?? raw.price ?? 0);
  const oldPriceRaw = raw.old_price_etb != null ? Number(raw.old_price_etb) : null;
  const wholesaleRaw = raw.wholesale_price_etb != null ? Number(raw.wholesale_price_etb) : null;

  const rawImages = Array.isArray(raw.images) ? raw.images : [];
  const normalizedImages = rawImages
    .map((img, idx) => {
      if (typeof img === 'string' && img.trim()) {
        return {
          id: idx + 1,
          product_id: id,
          image_url: img.trim(),
          sort_order: idx,
          is_primary: idx === 0,
        };
      }
      if (img && typeof img === 'object' && typeof img.image_url === 'string' && img.image_url.trim()) {
        return {
          id: Number(img.id) || idx + 1,
          product_id: id,
          image_url: img.image_url.trim(),
          sort_order: Number(img.sort_order ?? idx),
          is_primary: Boolean(img.is_primary ?? idx === 0),
        };
      }
      return null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const primaryImage =
    (typeof raw.image_url === 'string' && raw.image_url.trim()) ||
    normalizedImages[0]?.image_url ||
    '';

  return {
    id,
    slug: typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : docId,
    title,
    title_am: typeof raw.title_am === 'string' ? raw.title_am : undefined,
    brand: typeof raw.brand === 'string' ? raw.brand : '',
    model: typeof raw.model === 'string' ? raw.model : undefined,
    sku: typeof raw.sku === 'string' && raw.sku.trim() ? raw.sku.trim() : `FS-${docId.slice(0, 12)}`,
    category_slug: typeof raw.category_slug === 'string' && raw.category_slug.trim() ? raw.category_slug.trim() : 'electronics-gadgets',
    category_name: typeof raw.category_name === 'string' ? raw.category_name : undefined,
    subcategory: typeof raw.subcategory === 'string' ? raw.subcategory : '',
    price_etb: Number.isFinite(priceEtb) && priceEtb >= 0 ? priceEtb : 0,
    price_currency: raw.price_currency || 'ETB',
    base_price_amount: Number.isFinite(Number(raw.base_price_amount)) ? Number(raw.base_price_amount) : undefined,
    old_price_etb: oldPriceRaw !== null && Number.isFinite(oldPriceRaw) && oldPriceRaw > 0 ? oldPriceRaw : null,
    wholesale_price_etb:
      wholesaleRaw !== null && Number.isFinite(wholesaleRaw) && wholesaleRaw > 0 ? wholesaleRaw : null,
    moq: Math.max(1, Number(raw.moq) || 1),
    stock: Math.max(0, Number(raw.stock ?? 1)),
    condition: typeof raw.condition === 'string' && raw.condition.trim() ? raw.condition.trim() : 'Brand New',
    city: typeof raw.city === 'string' && raw.city.trim() ? raw.city.trim() : 'Addis Ababa',
    country: typeof raw.country === 'string' && raw.country.trim() ? raw.country.trim() : 'Ethiopia',
    origin_type: raw.origin_type === 'global' ? 'global' : 'local',
    image_url: primaryImage,
    images: normalizedImages.length > 0 ? normalizedImages : undefined,
    specs: Array.isArray(raw.specs) ? raw.specs : undefined,
    delivery_options: typeof raw.delivery_options === 'string' ? raw.delivery_options : undefined,
    emoji: typeof raw.emoji === 'string' ? raw.emoji : '',
    tag: typeof raw.tag === 'string' ? raw.tag : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    description_am: typeof raw.description_am === 'string' ? raw.description_am : undefined,
    is_featured: Boolean(raw.is_featured),
    is_sponsored: Boolean(raw.is_sponsored),
    is_digital: Boolean(raw.is_digital),
    digital_delivery_note: typeof raw.digital_delivery_note === 'string' ? raw.digital_delivery_note : '',
    affiliate_url: typeof raw.affiliate_url === 'string' ? raw.affiliate_url : '',
    approval_status: 'approved',
    seller_id: Number.isFinite(Number(raw.seller_id)) ? Number(raw.seller_id) : null,
    seller_name: typeof raw.seller_name === 'string' && raw.seller_name.trim() ? raw.seller_name.trim() : 'Verified Seller',
    seller_verified: Boolean(raw.seller_verified),
    claims_verified: Boolean(raw.claims_verified),
    seller_phone: typeof raw.seller_phone === 'string' ? raw.seller_phone : '',
    listing_type: raw.listing_type === 'classified' ? 'classified' : 'retail',
    promotion_tier: raw.promotion_tier || 'none',
    negotiable: Boolean(raw.negotiable),
    views: Math.max(0, Number(raw.views) || 0),
    sales_count: Math.max(0, Number(raw.sales_count) || 0),
    avg_rating: Number(raw.avg_rating) || 0,
    review_count: Math.max(0, Number(raw.review_count) || 0),
    created_at: createdAt,
  };
}

export interface LiveFirestoreProductsState {
  liveProducts: Product[];
  liveConnected: boolean;
  lastUpdatedAt: string | null;
}

/**
 * Bounded real-time listener on Firestore `products` collection.
 * Queries ONLY `approval_status == 'approved'` with a strict `limit(60)` to satisfy
 * firestore.rules public-read rules and stay quota-safe.
 * Fails gracefully if Firestore is offline or unreachable in preview environments.
 */
export function useFirestoreProducts(): LiveFirestoreProductsState {
  const [state, setState] = useState<LiveFirestoreProductsState>({
    liveProducts: [],
    liveConnected: false,
    lastUpdatedAt: null,
  });

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;

    try {
      const approvedQuery = query(
        collection(db, 'products'),
        where('approval_status', '==', 'approved'),
        limit(60)
      );

      unsubscribe = onSnapshot(
        approvedQuery,
        (snapshot) => {
          if (!active) return;
          const items: Product[] = [];
          snapshot.forEach((docSnap) => {
            const normalized = normalizeFirestoreProduct(docSnap.id, docSnap.data());
            if (normalized) items.push(normalized);
          });
          setState({
            liveProducts: items,
            liveConnected: true,
            lastUpdatedAt: new Date().toISOString(),
          });
        },
        () => {
          if (!active) return;
          // Gracefully fall back to the SQL/Express API catalog without surfacing noisy errors
          setState((prev) => ({
            ...prev,
            liveConnected: false,
          }));
        }
      );
    } catch {
      // Offline or uninitialized Firestore environment — keep API catalog active
    }

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return state;
}

export interface CatalogFilterCriteria {
  searchQuery?: string;
  selectedCategory?: string;
  cityFilter?: string;
  countryFilter?: string;
  conditionFilter?: string;
  minPriceEtb?: string;
  maxPriceEtb?: string;
  verifiedOnly?: boolean;
}

function matchesCriteria(product: Product, filters: CatalogFilterCriteria): boolean {
  const q = (filters.searchQuery || '').trim().toLowerCase();
  if (q) {
    const haystack = [
      product.title,
      product.title_am,
      product.brand,
      product.category_name,
      product.category_slug,
      product.city,
      product.country,
      product.seller_name,
      product.description,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  const cat = (filters.selectedCategory || 'All').trim();
  if (cat && cat !== 'All') {
    const allowedSlugs = cat.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!allowedSlugs.includes((product.category_slug || '').toLowerCase())) return false;
  }

  const city = (filters.cityFilter || 'All').trim();
  if (city && city !== 'All' && (product.city || '').toLowerCase() !== city.toLowerCase()) {
    return false;
  }

  const country = (filters.countryFilter || 'All').trim();
  if (country && country !== 'All' && (product.country || 'Ethiopia').toLowerCase() !== country.toLowerCase()) {
    return false;
  }

  const cond = (filters.conditionFilter || 'All').trim();
  if (cond && cond !== 'All' && (product.condition || '').toLowerCase() !== cond.toLowerCase()) {
    return false;
  }

  const minP = Number(filters.minPriceEtb || '');
  if (filters.minPriceEtb && Number.isFinite(minP) && minP > 0 && product.price_etb < minP) {
    return false;
  }

  const maxP = Number(filters.maxPriceEtb || '');
  if (filters.maxPriceEtb && Number.isFinite(maxP) && maxP > 0 && product.price_etb > maxP) {
    return false;
  }

  if (filters.verifiedOnly && !product.seller_verified) {
    return false;
  }

  return true;
}

/**
 * Merges authoritative API products with real-time approved Firestore products
 * without creating duplicates (matches on sku, slug, or id).
 * Newly approved Firestore products matching the current filter appear immediately.
 */
export function mergeCatalogProducts(
  apiProducts: Product[],
  liveFirestoreProducts: Product[],
  filters: CatalogFilterCriteria = {}
): Product[] {
  if (!liveFirestoreProducts.length) return apiProducts;

  const byKey = new Map<string, number>();
  const merged = [...apiProducts];

  apiProducts.forEach((p, idx) => {
    if (p.sku) byKey.set(`sku:${p.sku.toLowerCase()}`, idx);
    if (p.slug) byKey.set(`slug:${p.slug.toLowerCase()}`, idx);
    byKey.set(`id:${p.id}`, idx);
  });

  const brandNew: Product[] = [];

  for (const fsProd of liveFirestoreProducts) {
    const skuKey = fsProd.sku ? `sku:${fsProd.sku.toLowerCase()}` : '';
    const slugKey = fsProd.slug ? `slug:${fsProd.slug.toLowerCase()}` : '';
    const idKey = `id:${fsProd.id}`;

    const existingIdx =
      (skuKey && byKey.has(skuKey) ? byKey.get(skuKey) : undefined) ??
      (slugKey && byKey.has(slugKey) ? byKey.get(slugKey) : undefined) ??
      (byKey.has(idKey) ? byKey.get(idKey) : undefined);

    if (existingIdx !== undefined) {
      const existing = merged[existingIdx];
      merged[existingIdx] = {
        ...existing,
        ...fsProd,
        // Keep reliable existing fields if Firestore doc omitted them
        id: existing.id,
        category_name: fsProd.category_name || existing.category_name,
        image_url: fsProd.image_url || existing.image_url,
        images: fsProd.images && fsProd.images.length > 0 ? fsProd.images : existing.images,
        seller_phone: fsProd.seller_phone || existing.seller_phone,
      };
    } else if (matchesCriteria(fsProd, filters)) {
      brandNew.push(fsProd);
    }
  }

  return brandNew.length > 0 ? [...brandNew, ...merged] : merged;
}

/**
 * Keeps category counts fresh when Firestore delivers newly approved products,
 * without ever under-counting categories beyond the bounded Firestore window.
 */
export function computeLiveCategoryCounts(
  categories: Category[],
  apiProducts: Product[],
  liveFirestoreProducts: Product[]
): Category[] {
  if (!liveFirestoreProducts.length) return categories;

  const knownKeys = new Set<string>();
  for (const p of apiProducts) {
    if (p.sku) knownKeys.add(`sku:${p.sku.toLowerCase()}`);
    if (p.slug) knownKeys.add(`slug:${p.slug.toLowerCase()}`);
    knownKeys.add(`id:${p.id}`);
  }

  const additionsBySlug = new Map<string, number>();
  for (const p of liveFirestoreProducts) {
    const isKnown =
      (p.sku && knownKeys.has(`sku:${p.sku.toLowerCase()}`)) ||
      (p.slug && knownKeys.has(`slug:${p.slug.toLowerCase()}`)) ||
      knownKeys.has(`id:${p.id}`);
    if (!isKnown) {
      const slug = (p.category_slug || '').toLowerCase();
      if (slug) additionsBySlug.set(slug, (additionsBySlug.get(slug) || 0) + 1);
    }
  }

  if (additionsBySlug.size === 0) return categories;

  return categories.map((cat) => {
    const delta = additionsBySlug.get(cat.slug.toLowerCase()) || 0;
    if (!delta) return cat;
    return {
      ...cat,
      product_count: (cat.product_count ?? 0) + delta,
    };
  });
}
