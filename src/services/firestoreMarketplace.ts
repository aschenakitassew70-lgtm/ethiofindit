import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Category, Product, MarketplaceUser, Order, SellerProfile } from '../types/marketplace';

export const PRODUCTS_COLLECTION = 'products';
export const CATEGORIES_COLLECTION = 'categories';
export const USERS_COLLECTION = 'users';
export const SELLER_PROFILES_COLLECTION = 'seller_profiles';
export const ORDERS_COLLECTION = 'orders';

/**
 * Real-time listener for approved products matching hardened Firestore list rule
 */
export function subscribeToProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, PRODUCTS_COLLECTION), where('approval_status', '==', 'approved'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Product[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const numericId = Number(data.id);
        if (!Number.isInteger(numericId) || numericId <= 0) return;
        list.push({
          id: numericId,
          slug: data.slug || docSnap.id,
          title: data.title || 'Untitled Listing',
          title_am: data.title_am || '',
          brand: data.brand || 'FINDIT Curated',
          model: data.model || '',
          sku: data.sku || `FE-${docSnap.id}`,
          category_slug: data.category_slug || 'electronics-gadgets',
          subcategory: data.subcategory || '',
          price_etb: Number(data.price_etb) || 0,
          old_price_etb: data.old_price_etb ? Number(data.old_price_etb) : null,
          wholesale_price_etb: data.wholesale_price_etb ? Number(data.wholesale_price_etb) : null,
          moq: Number(data.moq) || 1,
          stock: Number(data.stock) || 0,
          condition: data.condition || 'Brand New',
          city: data.city || 'Addis Ababa',
          country: data.country || 'Ethiopia',
          origin_type: data.origin_type || 'global',
          image_url: data.image_url || '',
          images: Array.isArray(data.images)
            ? data.images.map((img: string, idx: number) => ({
                id: idx + 1,
                product_id: numericId,
                image_url: img,
                sort_order: idx,
                is_primary: idx === 0,
              }))
            : [],
          specs: Array.isArray(data.specs) ? data.specs : [],
          delivery_options: data.delivery_options || 'Addis Ababa Courier & Regional Bus Cargo',
          emoji: data.emoji || '📦',
          tag: data.tag || '',
          description: data.description || '',
          description_am: data.description_am || '',
          is_featured: Boolean(data.is_featured),
          is_sponsored: Boolean(data.is_sponsored),
          is_digital: Boolean(data.is_digital),
          digital_delivery_note: data.digital_delivery_note || '',
          affiliate_url: data.affiliate_url || '',
          approval_status: 'approved',
          seller_id: data.seller_id ? Number(data.seller_id) || null : null,
          seller_name: data.seller_name || 'FINDIT ETHIO Direct',
          seller_verified: Boolean(data.seller_verified),
          seller_phone: data.seller_phone || '0716904480',
          views: Number(data.views) || 0,
          sales_count: Number(data.sales_count) || 0,
          avg_rating: Number(data.avg_rating) || 0,
          review_count: Number(data.review_count) || 0,
          listing_type: data.listing_type || 'retail',
          negotiable: data.negotiable !== false,
          created_at: data.created_at || new Date().toISOString(),
        });
      });
      list.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  );
}

/**
 * Fetch all categories from Firestore
 */
export async function getCloudCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(collection(db, CATEGORIES_COLLECTION));
    const list: Category[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      list.push({
        id: Number(d.id) || list.length + 1,
        slug: d.slug || docSnap.id,
        name_en: d.name_en || docSnap.id,
        name_am: d.name_am || '',
        group_name: d.group_name || 'General',
        description: d.description || '',
        commission_rate: Number(d.commission_rate) || 0.08,
      });
    });
    return list;
  } catch (err) {
    console.warn('Firestore offline/unavailable (categories fallback to local):', err);
    return [];
  }
}

/**
 * Sync newly submitted listing to Firestore only when Firebase Auth verified session is present.
 * Never sets privileged flags (approval_status='approved', seller_verified=true, is_featured=true) from client.
 */
export async function createCloudListing(productData: {
  id?: number;
  title: string;
  title_am?: string;
  category_slug: string;
  price_etb: number;
  brand?: string;
  model?: string;
  stock?: number;
  moq?: number;
  condition?: string;
  city?: string;
  country?: string;
  origin_type?: string;
  image_url?: string;
  images?: string[];
  specs?: Array<{ label: string; value: string }>;
  delivery_options?: string;
  description?: string;
  description_am?: string;
  seller_id?: string | number;
  seller_name?: string;
  seller_phone?: string;
  listing_type?: string;
  negotiable?: boolean;
}): Promise<string> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return '';
  }

  const newId = String(productData.id || Date.now());
  const slug =
    productData.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') + `-${newId.slice(-4)}`;

  const docRef = doc(db, PRODUCTS_COLLECTION, newId);
  const payload = {
    id: Number(newId),
    slug,
    title: productData.title.slice(0, 160),
    title_am: (productData.title_am || '').slice(0, 180),
    brand: (productData.brand || 'FINDIT Merchant').slice(0, 80),
    model: (productData.model || '').slice(0, 80),
    sku: `FE-${newId.slice(-6)}`,
    category_slug: productData.category_slug.slice(0, 64),
    subcategory: '',
    price_etb: Number(productData.price_etb),
    old_price_etb: null,
    wholesale_price_etb: null,
    moq: Number(productData.moq) || 1,
    stock: Number(productData.stock) || 1,
    condition: productData.condition || 'Brand New',
    city: (productData.city || 'Addis Ababa').slice(0, 80),
    country: (productData.country || 'Ethiopia').slice(0, 80),
    origin_type: productData.origin_type === 'local' ? 'local' : 'global',
    image_url: productData.image_url || productData.images?.[0] || '',
    images: (productData.images || (productData.image_url ? [productData.image_url] : [])).slice(0, 10),
    specs: (productData.specs || []).slice(0, 20),
    delivery_options: productData.delivery_options || 'Addis Ababa Same-Day Courier & Bus Cargo',
    emoji: '📦',
    tag: 'New Listing',
    description: (productData.description || '').slice(0, 4000),
    description_am: (productData.description_am || '').slice(0, 4000),
    is_featured: false,
    is_sponsored: false,
    is_digital: false,
    digital_delivery_note: '',
    affiliate_url: '',
    approval_status: 'pending',
    seller_uid: auth.currentUser.uid,
    seller_id: String(productData.seller_id || auth.currentUser.uid),
    seller_name: (productData.seller_name || 'Independent Seller').slice(0, 120),
    seller_verified: false,
    seller_phone: productData.seller_phone || '0716904480',
    views: 0,
    sales_count: 0,
    listing_type: productData.listing_type || 'retail',
    negotiable: productData.negotiable !== false,
    created_at: new Date().toISOString(),
    cloud_synced_at: new Date().toISOString(),
  };

  try {
    await setDoc(docRef, payload);
    return newId;
  } catch (err) {
    console.warn('Firestore offline/unavailable (listing cloud sync deferred):', err);
    return newId;
  }
}

/**
 * Sync pending seller onboarding application to Firestore when Firebase Auth verified session is present.
 * Never self-assigns approved or verified flags from client.
 */
export async function saveCloudSellerApplication(sellerData: {
  userId: string;
  fullName: string;
  businessName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  businessCategory: string;
  sellerDescription: string;
  logoUrl?: string;
  verificationDocs?: string[];
}): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }

  const uid = auth.currentUser.uid;
  const profileRef = doc(db, SELLER_PROFILES_COLLECTION, uid);
  const payload = {
    uid,
    user_id: String(sellerData.userId),
    business_name: sellerData.businessName.slice(0, 140),
    business_category: sellerData.businessCategory.slice(0, 80),
    seller_description: sellerData.sellerDescription.slice(0, 2000),
    city: sellerData.city.slice(0, 80),
    address: sellerData.address.slice(0, 200),
    logo_url: sellerData.logoUrl || '',
    verification_docs: (sellerData.verificationDocs || []).slice(0, 10),
    phone_verified: false,
    application_status: 'pending',
    seller_verified: false,
    created_at: new Date().toISOString(),
  };

  try {
    await setDoc(profileRef, payload, { merge: true });
  } catch (err) {
    console.warn('Firestore offline/unavailable (seller profile sync deferred):', err);
  }
}

/**
 * Sync own non-privileged user profile fields to Firestore when Firebase Auth verified session is present.
 * Respects firestore.rules create vs update field invariants.
 */
export async function saveCloudUser(user: Partial<MarketplaceUser> & { id?: string | number }): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }
  const uid = auth.currentUser.uid;
  const userRef = doc(db, USERS_COLLECTION, uid);
  const path = `${USERS_COLLECTION}/${uid}`;
  const nowIso = new Date().toISOString();
  const cleanName = String(user.name || auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'FINDIT Member').slice(0, 120);
  const cleanPhone = String(user.phone || auth.currentUser.phoneNumber || '').slice(0, 40);
  const cleanCity = String(user.city || 'Addis Ababa').slice(0, 80);
  const cleanCountry = String(user.country || 'Ethiopia').slice(0, 80);

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid,
        id: String(user.id || uid),
        name: cleanName,
        email: String(user.email || auth.currentUser.email || '').slice(0, 160),
        phone: cleanPhone,
        city: cleanCity,
        country: cleanCountry,
        role: 'buyer',
        seller_verified: false,
        verification_status: 'none',
        created_at: nowIso,
        updated_at: nowIso,
      });
    } else {
      await updateDoc(userRef, {
        name: cleanName,
        phone: cleanPhone,
        city: cleanCity,
        country: cleanCountry,
        updated_at: nowIso,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission') || msg.includes('insufficient')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Firestore offline/unavailable (user sync deferred):', err);
  }
}

/**
 * Load authenticated Firebase user's profile and optional seller profile from Firestore.
 */
export async function getCloudUserAndSellerProfile(uid: string): Promise<MarketplaceUser | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    return null;
  }
  const userPath = `${USERS_COLLECTION}/${uid}`;
  let userData: Record<string, unknown> | null = null;
  try {
    const userSnap = await getDoc(doc(db, USERS_COLLECTION, uid));
    if (userSnap.exists()) {
      userData = userSnap.data();
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission') || msg.includes('insufficient')) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }
  }

  let sellerProfile: SellerProfile | null = null;
  const sellerPath = `${SELLER_PROFILES_COLLECTION}/${uid}`;
  try {
    const sellerSnap = await getDoc(doc(db, SELLER_PROFILES_COLLECTION, uid));
    if (sellerSnap.exists()) {
      const sd = sellerSnap.data();
      sellerProfile = {
        id: Number(sd.user_id) || 0,
        user_id: Number(sd.user_id) || 0,
        business_name: String(sd.business_name || ''),
        business_category: String(sd.business_category || ''),
        seller_description: String(sd.seller_description || ''),
        city: String(sd.city || 'Addis Ababa'),
        address: String(sd.address || ''),
        logo_url: String(sd.logo_url || ''),
        verification_docs: Array.isArray(sd.verification_docs) ? sd.verification_docs.map(String) : [],
        phone_verified: Boolean(sd.phone_verified),
        application_status: (sd.application_status as SellerProfile['application_status']) || 'pending',
        admin_notes: String(sd.admin_notes || ''),
        approved_at: sd.approved_at ? String(sd.approved_at) : null,
        created_at: String(sd.created_at || new Date().toISOString()),
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission') || msg.includes('insufficient')) {
      handleFirestoreError(err, OperationType.GET, sellerPath);
    }
  }

  const email = String(userData?.email || auth.currentUser.email || '').trim();
  const isOwnerAdmin = email.toLowerCase() === 'aschenakitassew69@gmail.com';
  const resolvedRole: MarketplaceUser['role'] = isOwnerAdmin
    ? 'admin'
    : userData?.role === 'seller' || sellerProfile
      ? 'seller'
      : 'buyer';
  const rawTier = String(userData?.subscription_tier || 'free');
  const subscriptionTier: MarketplaceUser['subscription_tier'] =
    rawTier === 'professional' || rawTier === 'business' ? rawTier : 'free';
  const rawVerif = String(userData?.verification_status || (isOwnerAdmin ? 'verified' : 'none'));
  const verificationStatus: MarketplaceUser['verification_status'] =
    rawVerif === 'pending' || rawVerif === 'verified' || rawVerif === 'rejected' ? rawVerif : 'none';

  return {
    id: Number(userData?.id) || Math.abs(uid.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) || 1,
    name: String(userData?.name || auth.currentUser.displayName || email.split('@')[0] || 'FINDIT Member'),
    email,
    role: resolvedRole,
    phone: String(userData?.phone || auth.currentUser.phoneNumber || ''),
    city: String(userData?.city || 'Addis Ababa'),
    country: String(userData?.country || 'Ethiopia'),
    subscription_tier: subscriptionTier,
    seller_verified: isOwnerAdmin || Boolean(userData?.seller_verified) || Boolean(sellerProfile?.application_status === 'approved'),
    verification_status: verificationStatus,
    suspended: Boolean(userData?.suspended),
    referral_code: String(userData?.referral_code || ''),
    created_at: String(userData?.created_at || new Date().toISOString()),
    seller_profile: sellerProfile,
  };
}

/**
 * Fetch orders belonging to the currently signed-in Firebase buyer from Firestore.
 */
export async function getCloudOrdersForCurrentUser(): Promise<Order[]> {
  if (!auth.currentUser) return [];
  const uid = auth.currentUser.uid;
  try {
    const q = query(collection(db, ORDERS_COLLECTION), where('buyer_uid', '==', uid), limit(50));
    const snap = await getDocs(q);
    const results: Order[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      results.push({
        id: Number(d.id) || results.length + 1,
        order_number: String(d.order_number || docSnap.id),
        buyer_id: null,
        buyer_name: String(d.buyer_name || ''),
        buyer_phone: String(d.buyer_phone || ''),
        buyer_email: String(d.buyer_email || ''),
        delivery_city: String(d.delivery_city || ''),
        delivery_country: String(d.delivery_country || 'Ethiopia'),
        delivery_address: String(d.delivery_address || ''),
        shipping_method: String(d.shipping_method || 'Standard Local Courier'),
        shipping_fee_etb: Number(d.shipping_fee_etb) || 0,
        tax_etb: Number(d.tax_etb) || 0,
        discount_etb: Number(d.discount_etb) || 0,
        promo_code: String(d.promo_code || ''),
        subtotal_etb: Number(d.subtotal_etb) || Number(d.total_etb) || 0,
        total_etb: Number(d.total_etb) || 0,
        currency: 'ETB',
        payment_method: String(d.payment_method || 'cod'),
        payment_reference: String(d.payment_reference || ''),
        payment_status: String(d.payment_status || 'pending_verification'),
        order_status: String(d.order_status || 'placed'),
        escrow_status: (d.settlement_status as Order['escrow_status']) || 'held',
        created_at: String(d.created_at || new Date().toISOString()),
        items: Array.isArray(d.items)
          ? d.items.map((it: Record<string, unknown>, idx: number) => ({
              id: idx + 1,
              order_id: results.length + 1,
              product_id: Number(it.product_id) || idx + 1,
              product_title: String(it.product_title || 'Item'),
              quantity: Number(it.quantity) || 1,
              unit_price_etb: Number(it.unit_price_etb) || 0,
              is_digital: Boolean(it.is_digital),
              digital_delivery_note: '',
              seller_id: it.seller_id ? Number(it.seller_id) || null : null,
            }))
          : [],
      });
    });
    results.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return results;
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission') || msg.includes('insufficient')) {
      handleFirestoreError(err, OperationType.LIST, ORDERS_COLLECTION);
    }
    return [];
  }
}

/**
 * Sync order summary to Firestore when Firebase Auth verified session is present.
 */
export async function saveCloudOrder(orderData: {
  order_number: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_email?: string;
  delivery_city: string;
  delivery_country: string;
  delivery_address: string;
  total_etb: number;
  items: Array<{
    product_id: number | string;
    product_title: string;
    quantity: number;
    unit_price_etb: number;
  }>;
}): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }
  const orderRef = doc(db, ORDERS_COLLECTION, orderData.order_number);
  try {
    await setDoc(orderRef, {
      order_number: orderData.order_number.slice(0, 64),
      buyer_uid: auth.currentUser.uid,
      buyer_name: orderData.buyer_name.slice(0, 120),
      buyer_phone: orderData.buyer_phone.slice(0, 40),
      buyer_email: (orderData.buyer_email || '').slice(0, 160),
      delivery_city: orderData.delivery_city.slice(0, 80),
      delivery_country: orderData.delivery_country.slice(0, 80),
      delivery_address: orderData.delivery_address.slice(0, 300),
      total_etb: Number(orderData.total_etb) || 0,
      items: orderData.items.slice(0, 50),
      order_status: 'placed',
      payment_status: 'pending_verification',
      settlement_status: 'pending_verification',
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Firestore offline/unavailable (order sync deferred):', err);
  }
}
