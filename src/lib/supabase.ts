import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_STORAGE_BUCKET = 'listing-images';

const rawUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawAnonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured: boolean =
  isValidSupabaseUrl(rawUrl) && rawAnonKey.length >= 20;

export function getSupabaseConfigError(): string {
  if (!rawUrl && !rawAnonKey) {
    return 'Cloud database is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your Vercel Environment Variables (or local .env).';
  }
  if (!isValidSupabaseUrl(rawUrl)) {
    return 'VITE_SUPABASE_URL is invalid. Use your project URL (e.g. https://xxxx.supabase.co).';
  }
  return 'VITE_SUPABASE_ANON_KEY is missing or incomplete. Copy the anon public key from Supabase Project Settings -> API.';
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ethiofindit_supabase_auth',
      },
    });
  }
  return cachedClient;
}

export const supabase: SupabaseClient | null = getSupabaseClient();

/**
 * Normalizes an Ethiopian phone number into international E.164 format (+251...).
 * Accepts 0911223344, 0716904480, 911223344, 251911223344, +251 91 122 3344.
 */
export function normalizeEthiopianPhoneE164(raw?: string | null): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  if (input.startsWith('@')) return '';
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('251') && digits.length >= 11 && digits.length <= 13) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && (digits.length === 10 || digits.length === 9)) {
    return `+251${digits.slice(1)}`;
  }
  if ((digits.startsWith('9') || digits.startsWith('7')) && digits.length === 9) {
    return `+251${digits}`;
  }
  if (digits.length >= 9 && digits.length <= 15) {
    return `+${digits}`;
  }
  return '';
}

export function normalizePhoneForCompare(raw?: string | null): string {
  const e164 = normalizeEthiopianPhoneE164(raw);
  if (e164) return e164.replace(/\D/g, '');
  return String(raw || '').replace(/\D/g, '');
}

export function isValidEthiopianPhone(raw?: string | null): boolean {
  const e164 = normalizeEthiopianPhoneE164(raw);
  return /^\+251[79]\d{8}$/.test(e164);
}

/** Safe tel: URI for one-tap mobile calling */
export function buildCallHref(phone?: string | null, fallback = '+251716904480'): string {
  const e164 = normalizeEthiopianPhoneE164(phone) || normalizeEthiopianPhoneE164(fallback) || '+251716904480';
  return `tel:${e164}`;
}

/** Safe sms: URI for one-tap SMS inquiry */
export function buildSmsHref(phone?: string | null, message = '', fallback = '+251716904480'): string {
  const e164 = normalizeEthiopianPhoneE164(phone) || normalizeEthiopianPhoneE164(fallback) || '+251716904480';
  const body = message.trim();
  return body ? `sms:${e164}?body=${encodeURIComponent(body)}` : `sms:${e164}`;
}

/** Safe Telegram https://t.me/... URL supporting @handles or Ethiopian phone numbers */
export function buildTelegramHref(
  handleOrPhone?: string | null,
  message = '',
  fallback = '+251900094852',
): string {
  const raw = String(handleOrPhone || '').trim();
  const encodedText = message.trim() ? `?text=${encodeURIComponent(message.trim())}` : '';

  if (raw.startsWith('@') && /^@[a-zA-Z0-9_]{4,32}$/.test(raw)) {
    return `https://t.me/${raw.slice(1)}${encodedText}`;
  }
  if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(raw)) {
    const clean = raw.replace(/^http:\/\//i, 'https://').split('?')[0];
    return `${clean}${encodedText}`;
  }
  const e164 = normalizeEthiopianPhoneE164(raw) || normalizeEthiopianPhoneE164(fallback) || '+251900094852';
  return `https://t.me/${e164}${encodedText}`;
}

export const LISTING_IMAGE_FALLBACK = '/images/placeholder-listing.svg';

export function isSafeHttpOrLocalImage(url?: string | null): string {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/images/') || trimmed.startsWith('/uploads/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export interface SupabaseProfileRow {
  id: string;
  full_name: string;
  email?: string | null;
  phone: string | null;
  operating_city: string | null;
  sub_city: string | null;
  account_type: 'buyer' | 'seller';
  is_verified_seller: boolean;
  business_name?: string | null;
  business_category?: string | null;
  telegram_handle?: string | null;
  created_at: string;
  updated_at?: string;
}

export type ListingConditionCode = 'new' | 'locally_used' | 'foreign_used';
export type LibreStatusCode = 'clean' | 'in-progress' | 'pending';

export interface ListingStructuredAttributes {
  // Motors / Vehicles
  make?: string;
  model?: string;
  year?: number | string;
  mileage_km?: number | string;
  transmission?: string;
  fuel_type?: string;
  plate_code?: string;
  libre_status?: LibreStatusCode | string;
  // General Goods & Electronics
  condition?: ListingConditionCode | string;
  warranty_status?: string;
  city?: string;
  sub_city?: string;
  [key: string]: unknown;
}

export interface SupabaseListingRow {
  id: string;
  numeric_id?: number | null;
  slug: string;
  seller_id: string;
  seller_name: string;
  seller_phone: string;
  telegram_handle?: string | null;
  is_verified_seller: boolean;
  title: string;
  title_am?: string | null;
  description: string;
  description_am?: string | null;
  category_slug: string;
  subcategory?: string | null;
  price_etb: number;
  old_price_etb?: number | null;
  stock: number;
  condition: ListingConditionCode | string;
  city: string;
  sub_city?: string | null;
  country?: string;
  origin_type: 'local' | 'global';
  listing_type: 'retail' | 'classified';
  images: string[];
  attributes: ListingStructuredAttributes;
  status: 'active' | 'pending' | 'sold' | 'archived';
  views: number;
  created_at: string;
  updated_at?: string;
}

export type EscrowState =
  | 'pending_payment'
  | 'funds_held'
  | 'in_delivery'
  | 'released'
  | 'disputed';

export interface SupabaseOrderRow {
  id: string;
  order_code: string;
  buyer_id?: string | null;
  buyer_name: string;
  buyer_phone: string;
  buyer_email?: string | null;
  delivery_city: string;
  delivery_country?: string;
  delivery_address: string;
  shipping_method?: string;
  currency: string;
  subtotal_etb: number;
  shipping_fee_etb: number;
  total_etb: number;
  payment_method: string;
  payment_reference?: string | null;
  payment_status: string;
  order_status: string;
  escrow_status?: EscrowState | string;
  telebirr_cbe_ref?: string | null;
  escrow_note?: string | null;
  items: Array<{
    listing_id?: string;
    product_id?: number | string;
    title: string;
    quantity: number;
    unit_price_etb: number;
  }>;
  created_at: string;
  updated_at?: string;
}

export interface SupabaseGuestOrderRow {
  id: string;
  order_id?: string | null;
  order_code: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_email?: string | null;
  delivery_city: string;
  delivery_country?: string;
  delivery_address: string;
  shipping_method?: string;
  currency: string;
  subtotal_etb: number;
  shipping_fee_etb: number;
  total_etb: number;
  payment_method: string;
  payment_reference?: string | null;
  escrow_status: EscrowState;
  items: SupabaseOrderRow['items'];
  created_at: string;
  updated_at?: string;
}

export interface SupabaseEscrowTransactionRow {
  id: string;
  order_code: string;
  order_id?: string | null;
  guest_order_id?: string | null;
  buyer_id?: string | null;
  seller_id?: string | null;
  amount_etb: number;
  currency: string;
  payment_method: string;
  telebirr_cbe_ref?: string | null;
  status: EscrowState;
  status_note?: string | null;
  funds_held_at?: string | null;
  in_delivery_at?: string | null;
  released_at?: string | null;
  disputed_at?: string | null;
  created_at: string;
  updated_at?: string;
}
