import { compressListingImage, type CompressedImageResult } from '../lib/imageCompression';
import { resolveProductFallbackImage } from '../lib/listingImageFallback';
import {
  getSupabaseConfigError,
  isSupabaseConfigured,
  normalizeEthiopianPhoneE164,
  supabase,
  SUPABASE_STORAGE_BUCKET,
  type EscrowState,
  type ListingConditionCode,
  type ListingStructuredAttributes,
  type SupabaseEscrowTransactionRow,
  type SupabaseListingRow,
  type SupabaseOrderRow,
  type SupabaseProfileRow,
} from '../lib/supabase';
import type { MarketplaceUser, Order, Product } from '../types/marketplace';

/** Convert a deterministic UUID string into a positive numeric ID for legacy UI keys */
export function uuidToNumericId(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i += 1) {
    hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) || 1;
}

export function slugifyListingTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${base || 'listing'}-${Date.now().toString(36)}-${rand}`;
}

export function mapSupabaseProfileToUser(profile: SupabaseProfileRow, emailFallback = ''): MarketplaceUser {
  const isSeller = profile.account_type === 'seller';
  const numericId = uuidToNumericId(profile.id);
  const resolvedEmail = profile.email || emailFallback;
  return {
    id: numericId,
    name: profile.full_name || resolvedEmail.split('@')[0] || 'Member',
    email: resolvedEmail,
    role: isSeller ? 'seller' : 'buyer',
    phone: profile.phone || '',
    city: profile.operating_city || 'Addis Ababa',
    country: 'Ethiopia',
    subscription_tier: 'free',
    seller_verified: Boolean(profile.is_verified_seller),
    verification_status: profile.is_verified_seller ? 'verified' : isSeller ? 'pending' : 'none',
    suspended: false,
    referral_code: `EF-${profile.id.slice(0, 6).toUpperCase()}`,
    created_at: profile.created_at,
    seller_profile: isSeller
      ? {
          id: numericId,
          user_id: numericId,
          business_name: profile.business_name || profile.full_name || 'FINDIT Seller',
          business_category: profile.business_category || 'General Marketplace',
          seller_description: profile.sub_city
            ? `${profile.operating_city || 'Ethiopia'} · ${profile.sub_city}`
            : profile.operating_city || 'Ethiopia',
          city: profile.operating_city || 'Addis Ababa',
          address: profile.sub_city || '',
          logo_url: '',
          verification_docs: [],
          phone_verified: Boolean(profile.phone),
          application_status: profile.is_verified_seller ? 'approved' : 'pending',
          admin_notes: '',
          approved_at: profile.is_verified_seller ? profile.created_at : null,
          created_at: profile.created_at,
          owner_name: profile.full_name,
          owner_email: resolvedEmail,
          owner_phone: profile.phone || '',
          seller_verified: Boolean(profile.is_verified_seller),
        }
      : null,
  };
}

export function mapSupabaseListingToProduct(row: SupabaseListingRow): Product {
  const numId = Number(row.numeric_id) || uuidToNumericId(row.id);
  const imgs = Array.isArray(row.images) ? row.images.filter((u) => typeof u === 'string' && u.trim()) : [];
  const primaryImage = resolveProductFallbackImage({
    image_url: imgs[0],
    title: row.title,
    category_slug: row.category_slug,
    subcategory: row.subcategory,
  });
  const attrsObj = (row.attributes && typeof row.attributes === 'object' ? row.attributes : {}) as Record<string, unknown>;
  const attrsStringMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(attrsObj)) {
    if (v !== null && v !== undefined && String(v).trim() !== '') {
      attrsStringMap[k] = String(v);
    }
  }
  attrsStringMap.supabase_id = row.id;
  attrsStringMap.seller_uuid = row.seller_id || '';
  if (row.sub_city && !attrsStringMap.sub_city) attrsStringMap.sub_city = row.sub_city;
  if (row.telegram_handle && !attrsStringMap.telegram_handle) attrsStringMap.telegram_handle = row.telegram_handle;

  const condLabel =
    row.condition === 'locally_used'
      ? 'locally_used'
      : row.condition === 'foreign_used'
        ? 'foreign_used'
        : row.condition === 'new'
          ? 'new'
          : String(row.condition || 'new');

  return {
    id: numId,
    slug: row.slug,
    title: row.title,
    title_am: row.title_am || undefined,
    brand: String(attrsObj.make || attrsObj.brand || ''),
    model: String(attrsObj.model || ''),
    sku: `EF-${numId}`,
    category_slug: row.category_slug,
    subcategory: row.subcategory || '',
    price_etb: Number(row.price_etb || 0),
    old_price_etb: row.old_price_etb ? Number(row.old_price_etb) : null,
    wholesale_price_etb: null,
    moq: 1,
    stock: Number(row.stock ?? 1),
    condition: condLabel,
    city: row.city || 'Addis Ababa',
    city_origin: row.sub_city ? `${row.city}, ${row.sub_city}` : row.city,
    country: row.country || 'Ethiopia',
    origin_type: row.origin_type === 'global' ? 'global' : 'local',
    source_type: 'supabase_cloud',
    image_url: primaryImage,
    images: imgs.map((url, idx) => ({
      id: idx + 1,
      product_id: numId,
      image_url: url,
      sort_order: idx,
      is_primary: idx === 0,
    })),
    attributes: attrsStringMap,
    attributes_json: JSON.stringify(attrsStringMap),
    emoji: '📦',
    tag: row.is_verified_seller ? 'Verified Seller' : 'Cloud Listing',
    description: row.description || '',
    description_am: row.description_am || undefined,
    is_featured: Boolean(row.is_verified_seller),
    is_sponsored: false,
    is_digital: row.category_slug === 'digital-products',
    digital_delivery_note: '',
    affiliate_url: '',
    approval_status: row.status === 'active' ? 'approved' : row.status === 'pending' ? 'pending' : 'rejected',
    seller_id: row.seller_id ? uuidToNumericId(row.seller_id) : null,
    seller_name: row.seller_name || 'FINDIT Seller',
    seller_verified: Boolean(row.is_verified_seller),
    claims_verified: Boolean(row.is_verified_seller),
    seller_phone: row.seller_phone || '',
    listing_type: row.listing_type === 'classified' ? 'classified' : 'retail',
    views: Number(row.views || 0),
    sales_count: 0,
    avg_rating: 0,
    review_count: 0,
    created_at: row.created_at,
  };
}

export function mapSupabaseOrderToOrder(row: SupabaseOrderRow): Order {
  const numId = uuidToNumericId(row.id);
  const items = Array.isArray(row.items) ? row.items : [];
  return {
    id: numId,
    order_number: row.order_code,
    buyer_id: row.buyer_id ? uuidToNumericId(row.buyer_id) : null,
    buyer_name: row.buyer_name,
    buyer_phone: row.buyer_phone,
    buyer_email: row.buyer_email || '',
    delivery_city: row.delivery_city,
    delivery_country: row.delivery_country || 'Ethiopia',
    delivery_address: row.delivery_address || '',
    shipping_method: row.shipping_method || 'standard',
    shipping_fee_etb: Number(row.shipping_fee_etb || 0),
    tax_etb: 0,
    discount_etb: 0,
    promo_code: '',
    subtotal_etb: Number(row.subtotal_etb || 0),
    total_etb: Number(row.total_etb || 0),
    currency: (row.currency === 'USD' || row.currency === 'EUR' ? row.currency : 'ETB'),
    payment_method: row.payment_method || 'cod',
    payment_reference: row.payment_reference || '',
    payment_status: row.payment_status || 'pending',
    order_status: row.order_status || 'pending',
    escrow_status: (row.escrow_status as Order['escrow_status']) || 'pending_payment',
    telebirr_cbe_ref: row.telebirr_cbe_ref || row.payment_reference || '',
    escrow_note: row.escrow_note || '',
    created_at: row.created_at,
    items: items.map((it, idx) => ({
      id: idx + 1,
      order_id: numId,
      product_id: Number(it.product_id) || idx + 1,
      product_title: it.title || 'Item',
      quantity: Number(it.quantity || 1),
      unit_price_etb: Number(it.unit_price_etb || 0),
      is_digital: false,
      digital_delivery_note: '',
      seller_id: null,
    })),
  };
}

function assertSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(getSupabaseConfigError());
  }
  return supabase;
}

function formatSupabaseError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String((err as { message?: string })?.message || '');
  const low = raw.toLowerCase();
  if (low.includes('invalid login credentials')) {
    return 'Incorrect email or password. Double-check your credentials or use Forgot Password.';
  }
  if (low.includes('email not confirmed')) {
    return 'Please confirm your email address from the verification link we sent you before signing in.';
  }
  if (low.includes('user already registered') || low.includes('already exists')) {
    return 'An account with this email already exists. Switch to Sign In or reset your password.';
  }
  if (low.includes('password should be at least') || low.includes('weak password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (low.includes('relation') && low.includes('does not exist')) {
    return 'Supabase tables are not initialized yet. Run supabase/schema.sql in your Supabase Dashboard SQL Editor.';
  }
  if (low.includes('rate limit')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (low.includes('failed to fetch') || low.includes('network')) {
    return 'Could not reach Supabase. Check your internet connection and VITE_SUPABASE_URL.';
  }
  return raw || fallback;
}

// =============================================================================
// 1. AUTHENTICATION & PROFILES
// =============================================================================
export interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  operatingCity: string;
  subCity?: string;
  accountType: 'buyer' | 'seller';
  businessName?: string;
  businessCategory?: string;
  telegramHandle?: string;
}

export async function signUpWithSupabase(payload: SignUpPayload): Promise<{
  token: string;
  user: MarketplaceUser;
  authUserId: string;
  needsEmailConfirmation: boolean;
}> {
  const sb = assertSupabase();
  const normalizedPhone = normalizeEthiopianPhoneE164(payload.phone) || payload.phone.trim();

  const redirectOrigin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : undefined;

  const { data, error } = await sb.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      ...(redirectOrigin ? { emailRedirectTo: redirectOrigin } : {}),
      data: {
        full_name: payload.fullName.trim(),
        phone: normalizedPhone,
        operating_city: payload.operatingCity.trim() || 'Addis Ababa',
        sub_city: (payload.subCity || '').trim(),
        account_type: payload.accountType,
        business_name: (payload.businessName || '').trim(),
        business_category: (payload.businessCategory || '').trim(),
        telegram_handle: (payload.telegramHandle || '').trim(),
      },
    },
  });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Account creation failed.'));
  }
  if (!data.user) {
    throw new Error('Supabase did not return a user record. Please try again.');
  }
  // When Confirm Email is enabled, Supabase returns an obfuscated user with empty identities for duplicate emails
  if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('An account with this email already exists. Switch to Sign In or reset your password.');
  }

  const profileFallback: SupabaseProfileRow = {
    id: data.user.id,
    full_name: payload.fullName.trim(),
    email: data.user.email || payload.email.trim().toLowerCase(),
    phone: normalizedPhone,
    operating_city: payload.operatingCity.trim() || 'Addis Ababa',
    sub_city: (payload.subCity || '').trim(),
    account_type: payload.accountType,
    is_verified_seller: false,
    business_name: payload.businessName?.trim() || '',
    business_category: payload.businessCategory?.trim() || '',
    telegram_handle: payload.telegramHandle?.trim() || '',
    created_at: new Date().toISOString(),
  };

  // Upsert profile when a session exists immediately (when email confirm is disabled)
  if (data.session) {
    const { error: profileUpsertErr } = await sb
      .from('profiles')
      .upsert(profileFallback, { onConflict: 'id' });
    if (profileUpsertErr) {
      console.warn('Supabase profile upsert notice:', profileUpsertErr.message);
    }
  }

  const { data: fetchedProfile } = data.session
    ? await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
    : { data: null };

  const mappedUser = mapSupabaseProfileToUser(
    (fetchedProfile as SupabaseProfileRow) || profileFallback,
    data.user.email || payload.email,
  );

  return {
    token: data.session?.access_token || '',
    user: mappedUser,
    authUserId: data.user.id,
    needsEmailConfirmation: !data.session,
  };
}

export async function signInWithSupabase(
  email: string,
  password: string,
): Promise<{ token: string; user: MarketplaceUser; authUserId: string }> {
  const sb = assertSupabase();
  const { data, error } = await sb.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Sign in failed.'));
  }
  if (!data.session || !data.user) {
    throw new Error('No active session returned. Please try signing in again.');
  }

  const { data: profile } = await sb
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  const meta = (data.user.user_metadata || {}) as Record<string, string>;
  const resolvedProfile: SupabaseProfileRow = (profile as SupabaseProfileRow) || {
    id: data.user.id,
    full_name: meta.full_name || data.user.email?.split('@')[0] || 'Member',
    email: data.user.email || email,
    phone: meta.phone || '',
    operating_city: meta.operating_city || 'Addis Ababa',
    sub_city: meta.sub_city || '',
    account_type: meta.account_type === 'seller' ? 'seller' : 'buyer',
    is_verified_seller: false,
    business_name: meta.business_name || '',
    business_category: meta.business_category || '',
    telegram_handle: meta.telegram_handle || '',
    created_at: data.user.created_at || new Date().toISOString(),
  };

  return {
    token: data.session.access_token,
    user: mapSupabaseProfileToUser(resolvedProfile, data.user.email || email),
    authUserId: data.user.id,
  };
}

export async function signOutSupabase(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}

export async function getCurrentSupabaseSessionAndProfile(): Promise<{
  token: string;
  user: MarketplaceUser;
  authUserId: string;
} | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();

  const meta = (session.user.user_metadata || {}) as Record<string, string>;
  const resolvedProfile: SupabaseProfileRow = (profile as SupabaseProfileRow) || {
    id: session.user.id,
    full_name: meta.full_name || session.user.email?.split('@')[0] || 'Member',
    email: session.user.email || '',
    phone: meta.phone || '',
    operating_city: meta.operating_city || 'Addis Ababa',
    sub_city: meta.sub_city || '',
    account_type: meta.account_type === 'seller' ? 'seller' : 'buyer',
    is_verified_seller: false,
    business_name: meta.business_name || '',
    business_category: meta.business_category || '',
    telegram_handle: meta.telegram_handle || '',
    created_at: session.user.created_at || new Date().toISOString(),
  };

  return {
    token: session.access_token,
    user: mapSupabaseProfileToUser(resolvedProfile, session.user.email || ''),
    authUserId: session.user.id,
  };
}

export async function getCurrentSupabaseUserId(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id || null;
}

export async function sendSupabasePasswordReset(email: string): Promise<void> {
  const sb = assertSupabase();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Enter your account email address.');
  }
  const redirectTo =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/?auth=recovery`
      : undefined;
  const { error } = await sb.auth.resetPasswordForEmail(
    cleanEmail,
    redirectTo ? { redirectTo } : undefined,
  );
  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not send password reset email.'));
  }
}

export async function updateSupabasePassword(
  newPassword: string,
  currentPassword?: string,
): Promise<void> {
  const sb = assertSupabase();
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  if (currentPassword) {
    const { data: userRes } = await sb.auth.getUser();
    const userEmail = userRes.user?.email;
    if (userEmail) {
      const { error: verifyErr } = await sb.auth.signInWithPassword({
        email: userEmail,
        password: currentPassword,
      });
      if (verifyErr) {
        throw new Error('Current password is incorrect.');
      }
    }
  }
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not update password.'));
  }
}

export async function fetchSupabaseSellerListings(sellerAuthId: string): Promise<Product[]> {
  if (!isSupabaseConfigured || !supabase || !sellerAuthId) return [];
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('seller_id', sellerAuthId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) {
    console.warn('Supabase seller listings query warning:', error.message);
    return [];
  }
  return ((data || []) as SupabaseListingRow[]).map(mapSupabaseListingToProduct);
}

// =============================================================================
// 2. LISTING IMAGE COMPRESSION & SUPABASE STORAGE UPLOAD
// =============================================================================
export interface UploadedImageInfo extends CompressedImageResult {
  publicUrl: string;
  storagePath: string;
}

export async function uploadListingImageToSupabase(
  file: File,
  ownerAuthId?: string,
): Promise<UploadedImageInfo> {
  const sb = assertSupabase();
  const compressed = await compressListingImage(file);

  let folder = ownerAuthId || '';
  if (!folder) {
    const { data } = await sb.auth.getUser();
    folder = data.user?.id || '';
  }
  if (!folder) {
    throw new Error('Please sign in before uploading listing photos to cloud storage.');
  }

  const ext = compressed.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const rand = Math.random().toString(36).slice(2, 8);
  const storagePath = `${folder}/${Date.now()}-${rand}.${ext}`;

  const { error: uploadError } = await sb.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, compressed.file, {
      contentType: compressed.mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(formatSupabaseError(uploadError, 'Failed to upload image to Supabase Storage.'));
  }

  const { data: pubData } = sb.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(storagePath);
  return {
    ...compressed,
    publicUrl: pubData.publicUrl,
    storagePath,
  };
}

// =============================================================================
// 3. LISTINGS CRUD, FILTERS & LIVE COUNTS
// =============================================================================
export interface ListingQueryFilters {
  search?: string;
  category?: string;
  city?: string;
  condition?: string;
  minPriceEtb?: number;
  maxPriceEtb?: number;
  verifiedOnly?: boolean;
  sellerId?: string;
  limit?: number;
}

export async function fetchSupabaseListings(filters: ListingQueryFilters = {}): Promise<Product[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  let query = supabase
    .from('listings')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(filters.limit ?? 150);

  if (filters.category && filters.category !== 'All' && filters.category !== 'all') {
    const cats = filters.category
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (cats.length === 1) {
      query = query.eq('category_slug', cats[0]);
    } else if (cats.length > 1) {
      query = query.in('category_slug', cats);
    }
  }
  if (filters.city && filters.city !== 'All' && filters.city !== 'all') {
    query = query.ilike('city', `%${filters.city.trim()}%`);
  }
  if (filters.condition && filters.condition !== 'All' && filters.condition !== 'all') {
    query = query.eq('condition', filters.condition);
  }
  if (typeof filters.minPriceEtb === 'number' && Number.isFinite(filters.minPriceEtb) && filters.minPriceEtb > 0) {
    query = query.gte('price_etb', filters.minPriceEtb);
  }
  if (typeof filters.maxPriceEtb === 'number' && Number.isFinite(filters.maxPriceEtb) && filters.maxPriceEtb > 0) {
    query = query.lte('price_etb', filters.maxPriceEtb);
  }
  if (filters.verifiedOnly) {
    query = query.eq('is_verified_seller', true);
  }
  if (filters.sellerId) {
    query = query.eq('seller_id', filters.sellerId);
  }
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().replace(/[,%()]/g, ' ');
    query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%,city.ilike.%${q}%`);
  }

  const { data, error } = await query;
  if (error) {
    console.warn('Supabase listings query warning:', error.message);
    return [];
  }
  return ((data || []) as SupabaseListingRow[]).map(mapSupabaseListingToProduct);
}

export interface LiveDatabaseCounts {
  totalActiveListings: number;
  verifiedListingsCount: number;
  categoryCounts: Record<string, number>;
  sellerInventoryCount: number;
}

export async function fetchSupabaseCatalogCounts(sellerAuthId?: string): Promise<LiveDatabaseCounts | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error, count } = await supabase
    .from('listings')
    .select('category_slug, is_verified_seller, seller_id', { count: 'exact' })
    .eq('status', 'active');

  if (error) {
    console.warn('Supabase counts query warning:', error.message);
    return null;
  }

  const rows = (data || []) as Array<{
    category_slug: string;
    is_verified_seller: boolean;
    seller_id: string | null;
  }>;
  const categoryCounts: Record<string, number> = {};
  let verifiedListingsCount = 0;
  let sellerInventoryCount = 0;

  for (const r of rows) {
    categoryCounts[r.category_slug] = (categoryCounts[r.category_slug] || 0) + 1;
    if (r.is_verified_seller) verifiedListingsCount += 1;
    if (sellerAuthId && r.seller_id === sellerAuthId) sellerInventoryCount += 1;
  }

  return {
    totalActiveListings: typeof count === 'number' ? count : rows.length,
    verifiedListingsCount,
    categoryCounts,
    sellerInventoryCount,
  };
}

export interface CreateSupabaseListingInput {
  title: string;
  titleAm?: string;
  description: string;
  descriptionAm?: string;
  categorySlug: string;
  subcategory?: string;
  priceEtb: number;
  stock?: number;
  condition: ListingConditionCode;
  city: string;
  subCity?: string;
  originType?: 'local' | 'global';
  listingType?: 'retail' | 'classified';
  sellerPhone: string;
  telegramHandle?: string;
  sellerName?: string;
  images: string[];
  attributes?: ListingStructuredAttributes;
}

export async function createSupabaseListing(input: CreateSupabaseListingInput): Promise<Product> {
  const sb = assertSupabase();
  const { data: userRes } = await sb.auth.getUser();
  const authUser = userRes.user;
  if (!authUser) {
    throw new Error('Please sign in to publish a listing.');
  }

  const { data: profile } = await sb
    .from('profiles')
    .select('full_name, business_name, phone, is_verified_seller, telegram_handle')
    .eq('id', authUser.id)
    .maybeSingle();

  const p = profile as Partial<SupabaseProfileRow> | null;
  const sellerName =
    input.sellerName?.trim() ||
    p?.business_name?.trim() ||
    p?.full_name?.trim() ||
    authUser.email?.split('@')[0] ||
    'FINDIT Seller';

  const rowPayload = {
    slug: slugifyListingTitle(input.title),
    seller_id: authUser.id,
    seller_name: sellerName,
    seller_phone: normalizeEthiopianPhoneE164(input.sellerPhone) || input.sellerPhone.trim() || p?.phone || '',
    telegram_handle: (input.telegramHandle || p?.telegram_handle || '').trim(),
    is_verified_seller: Boolean(p?.is_verified_seller),
    title: input.title.trim(),
    title_am: (input.titleAm || '').trim(),
    description: input.description.trim(),
    description_am: (input.descriptionAm || '').trim(),
    category_slug: input.categorySlug.trim(),
    subcategory: (input.subcategory || '').trim(),
    price_etb: Number(input.priceEtb),
    stock: Math.max(0, Math.round(Number(input.stock ?? 1))),
    condition: input.condition,
    city: input.city.trim() || 'Addis Ababa',
    sub_city: (input.subCity || '').trim(),
    country: 'Ethiopia',
    origin_type: input.originType || 'local',
    listing_type: input.listingType || 'retail',
    images: input.images.filter((u) => Boolean(u && u.trim())),
    attributes: {
      ...(input.attributes || {}),
      condition: input.condition,
      city: input.city.trim() || 'Addis Ababa',
      sub_city: (input.subCity || '').trim(),
    },
    status: 'active',
  };

  const { data, error } = await sb.from('listings').insert(rowPayload).select('*').single();
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to publish listing to cloud database.'));
  }
  return mapSupabaseListingToProduct(data as SupabaseListingRow);
}

export async function bulkInsertSupabaseListings(
  items: CreateSupabaseListingInput[],
): Promise<{ inserted: Product[]; failed: Array<{ index: number; title: string; error: string }> }> {
  const sb = assertSupabase();
  const { data: userRes } = await sb.auth.getUser();
  const authUser = userRes.user;
  if (!authUser) {
    throw new Error('Please sign in to run a bulk listing import.');
  }

  const { data: profile } = await sb
    .from('profiles')
    .select('full_name, business_name, phone, is_verified_seller, telegram_handle')
    .eq('id', authUser.id)
    .maybeSingle();

  const p = profile as Partial<SupabaseProfileRow> | null;
  const sellerName = p?.business_name?.trim() || p?.full_name?.trim() || authUser.email?.split('@')[0] || 'FINDIT Seller';

  const rows = items.map((input) => ({
    slug: slugifyListingTitle(input.title),
    seller_id: authUser.id,
    seller_name: sellerName,
    seller_phone: normalizeEthiopianPhoneE164(input.sellerPhone) || input.sellerPhone.trim() || p?.phone || '',
    telegram_handle: (input.telegramHandle || p?.telegram_handle || '').trim(),
    is_verified_seller: Boolean(p?.is_verified_seller),
    title: input.title.trim(),
    title_am: (input.titleAm || '').trim(),
    description: input.description.trim(),
    description_am: (input.descriptionAm || '').trim(),
    category_slug: input.categorySlug.trim(),
    subcategory: (input.subcategory || '').trim(),
    price_etb: Number(input.priceEtb),
    stock: Math.max(0, Math.round(Number(input.stock ?? 1))),
    condition: input.condition,
    city: input.city.trim() || 'Addis Ababa',
    sub_city: (input.subCity || '').trim(),
    country: 'Ethiopia',
    origin_type: input.originType || 'local',
    listing_type: input.listingType || 'retail',
    images: input.images.filter((u) => Boolean(u && u.trim())),
    attributes: {
      ...(input.attributes || {}),
      condition: input.condition,
      city: input.city.trim() || 'Addis Ababa',
      sub_city: (input.subCity || '').trim(),
    },
    status: 'active',
  }));

  // Batch insert first for speed; if a single row constraint fails, fall back row-by-row
  const { data, error } = await sb.from('listings').insert(rows).select('*');
  if (!error && data) {
    return {
      inserted: (data as SupabaseListingRow[]).map(mapSupabaseListingToProduct),
      failed: [],
    };
  }

  const inserted: Product[] = [];
  const failed: Array<{ index: number; title: string; error: string }> = [];
  for (let i = 0; i < rows.length; i += 1) {
    const r = await sb.from('listings').insert(rows[i]).select('*').single();
    if (r.error) {
      failed.push({ index: i + 1, title: rows[i].title, error: r.error.message });
    } else if (r.data) {
      inserted.push(mapSupabaseListingToProduct(r.data as SupabaseListingRow));
    }
  }
  return { inserted, failed };
}

export async function deleteSupabaseListing(listingUuid: string): Promise<void> {
  const sb = assertSupabase();
  const { error } = await sb.from('listings').delete().eq('id', listingUuid);
  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not delete listing.'));
  }
}

// =============================================================================
// 4. ORDERS & GUEST ORDER TRACKING
// =============================================================================
export function generateOrderCode(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `EF-${y}${m}${d}-${rand}`;
}

export interface CreateSupabaseOrderInput {
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  deliveryCity: string;
  deliveryCountry?: string;
  deliveryAddress: string;
  shippingMethod?: string;
  currency: 'ETB' | 'USD' | 'EUR';
  subtotalEtb: number;
  shippingFeeEtb: number;
  totalEtb: number;
  paymentMethod: string;
  paymentReference?: string;
  items: Array<{
    listing_id?: string;
    product_id?: number | string;
    title: string;
    quantity: number;
    unit_price_etb: number;
  }>;
}

export async function createSupabaseOrder(input: CreateSupabaseOrderInput): Promise<Order> {
  const sb = assertSupabase();
  const { data: userRes } = await sb.auth.getUser();
  const orderCode = generateOrderCode();
  const normalizedPhone = normalizeEthiopianPhoneE164(input.buyerPhone) || input.buyerPhone.trim();
  const paymentRef = (input.paymentReference || '').trim();
  const isPrepaidWithRef =
    Boolean(paymentRef) &&
    ['telebirr', 'cbe_birr', 'cbe', 'bank_transfer', 'chapa'].includes((input.paymentMethod || '').toLowerCase());
  const initialEscrowState: EscrowState = isPrepaidWithRef ? 'funds_held' : 'pending_payment';

  const payload = {
    order_code: orderCode,
    buyer_id: userRes.user?.id || null,
    buyer_name: input.buyerName.trim(),
    buyer_phone: normalizedPhone,
    buyer_email: (input.buyerEmail || '').trim().toLowerCase(),
    delivery_city: input.deliveryCity.trim() || 'Addis Ababa',
    delivery_country: input.deliveryCountry || 'Ethiopia',
    delivery_address: input.deliveryAddress.trim(),
    shipping_method: input.shippingMethod || 'standard',
    currency: input.currency || 'ETB',
    subtotal_etb: Number(input.subtotalEtb || 0),
    shipping_fee_etb: Number(input.shippingFeeEtb || 0),
    total_etb: Number(input.totalEtb || 0),
    payment_method: input.paymentMethod || 'cod',
    payment_reference: paymentRef,
    payment_status: input.paymentMethod === 'cod' ? 'cod_pending' : isPrepaidWithRef ? 'held_in_escrow' : 'pending_verification',
    order_status: isPrepaidWithRef ? 'processing' : 'pending',
    items: input.items,
  };

  const { data, error } = await sb.from('orders').insert(payload).select('*').single();
  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to save order. Please try again.'));
  }
  const orderRow = data as SupabaseOrderRow;

  // Record express tracking copy in guest_orders + initialize escrow_transactions state machine
  let guestOrderId: string | null = null;
  try {
    const guestInsert = await sb
      .from('guest_orders')
      .insert({
        order_id: orderRow.id,
        order_code: orderCode,
        buyer_name: payload.buyer_name,
        buyer_phone: payload.buyer_phone,
        buyer_email: payload.buyer_email,
        delivery_city: payload.delivery_city,
        delivery_country: payload.delivery_country,
        delivery_address: payload.delivery_address,
        shipping_method: payload.shipping_method,
        currency: payload.currency,
        subtotal_etb: payload.subtotal_etb,
        shipping_fee_etb: payload.shipping_fee_etb,
        total_etb: payload.total_etb,
        payment_method: payload.payment_method,
        payment_reference: paymentRef,
        escrow_status: initialEscrowState,
        items: payload.items,
      })
      .select('id')
      .single();
    if (guestInsert.data && typeof guestInsert.data.id === 'string') {
      guestOrderId = guestInsert.data.id;
    }
  } catch (err) {
    console.warn('guest_orders ledger sync skipped:', err);
  }

  try {
    await sb.from('escrow_transactions').insert({
      order_code: orderCode,
      order_id: orderRow.id,
      guest_order_id: guestOrderId,
      buyer_id: userRes.user?.id || null,
      amount_etb: payload.total_etb,
      currency: payload.currency,
      payment_method: payload.payment_method,
      telebirr_cbe_ref: paymentRef,
      status: initialEscrowState,
      status_note: isPrepaidWithRef
        ? `Funds held with ${payload.payment_method.toUpperCase()} Ref ${paymentRef}`
        : 'Awaiting Telebirr / CBE Birr deposit or COD handoff',
    });
  } catch (err) {
    console.warn('escrow_transactions sync skipped:', err);
  }

  return mapSupabaseOrderToOrder({
    ...orderRow,
    escrow_status: initialEscrowState,
    telebirr_cbe_ref: paymentRef,
  });
}

export async function updateSupabaseEscrowState(
  orderCode: string,
  nextStatus: EscrowState,
  note = '',
): Promise<SupabaseEscrowTransactionRow | null> {
  const sb = assertSupabase();
  const cleanCode = orderCode.trim().toUpperCase();
  const { data, error } = await sb
    .from('escrow_transactions')
    .update({
      status: nextStatus,
      ...(note ? { status_note: note } : {}),
    })
    .eq('order_code', cleanCode)
    .select('*')
    .maybeSingle();

  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not update escrow state.'));
  }
  return (data as SupabaseEscrowTransactionRow) || null;
}

export async function fetchSupabaseOrdersForCurrentUser(): Promise<Order[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return [];

  const [ordersRes, escrowRes] = await Promise.all([
    supabase
      .from('orders')
      .select('*')
      .eq('buyer_id', userRes.user.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('escrow_transactions')
      .select('order_code, status, telebirr_cbe_ref, status_note')
      .eq('buyer_id', userRes.user.id)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (ordersRes.error) {
    console.warn('Supabase user orders query warning:', ordersRes.error.message);
    return [];
  }

  const escrowByCode = new Map<string, { status: string; ref: string; note: string }>();
  if (!escrowRes.error && Array.isArray(escrowRes.data)) {
    for (const row of escrowRes.data as Array<{
      order_code: string;
      status: string;
      telebirr_cbe_ref?: string | null;
      status_note?: string | null;
    }>) {
      const key = String(row.order_code || '').toUpperCase();
      if (key && !escrowByCode.has(key)) {
        escrowByCode.set(key, {
          status: row.status,
          ref: row.telebirr_cbe_ref || '',
          note: row.status_note || '',
        });
      }
    }
  }

  return ((ordersRes.data || []) as SupabaseOrderRow[]).map((row) => {
    const esc = escrowByCode.get(String(row.order_code || '').toUpperCase());
    return mapSupabaseOrderToOrder({
      ...row,
      escrow_status: esc?.status || row.escrow_status,
      telebirr_cbe_ref: esc?.ref || row.payment_reference,
      escrow_note: esc?.note || '',
    });
  });
}

export async function trackSupabaseGuestOrder(
  orderCode: string,
  contactPhoneOrEmail: string,
): Promise<Order | null> {
  const sb = assertSupabase();
  const cleanCode = orderCode.trim().toUpperCase();
  const cleanContact = contactPhoneOrEmail.trim();
  if (cleanCode.length < 4 || cleanContact.length < 5) {
    throw new Error('Enter both your Order Code and the phone number or email used on the order.');
  }

  const { data, error } = await sb.rpc('track_guest_order', {
    p_order_code: cleanCode,
    p_contact: cleanContact,
  });

  if (error) {
    throw new Error(formatSupabaseError(error, 'Unable to look up order status right now.'));
  }

  const rows = Array.isArray(data) ? (data as SupabaseOrderRow[]) : [];
  if (rows.length === 0) return null;
  return mapSupabaseOrderToOrder(rows[0]);
}
