import { getSafeImageUrl } from './i18n';
import { compressListingImage } from './imageCompression';
import { isSupabaseConfigured, LISTING_IMAGE_FALLBACK, supabase, SUPABASE_STORAGE_BUCKET } from './supabase';

const BESTSELLER_LOCAL_PHOTOS = {
  phone: '/images/bestsellers/bestseller_samsung_a55_1797972510316.jpg',
  powerbank: '/images/bestsellers/bestseller_oraimo_powerbank_1797972526181.jpg',
  airtag: '/images/bestsellers/bestseller_airtag_pack_1797972526091.jpg',
  ps5: '/images/bestsellers/bestseller_ps5_slim_1797972525471.jpg',
  espresso: '/images/bestsellers/bestseller_breville_espresso_1797972507858.jpg',
  cookware: '/images/bestsellers/bestseller_granite_cookware_1797972507955.jpg',
  airfryer: '/images/bestsellers/bestseller_ninja_airfryer_1797972508548.jpg',
  chopper: '/images/bestsellers/bestseller_veggie_chopper_1797972541486.jpg',
  vacuum: '/images/bestsellers/bestseller_shark_vacuum_1797972540447.jpg',
  drill: '/images/bestsellers/bestseller_cordless_drill_1797972541294.jpg',
  clipper: '/images/bestsellers/bestseller_kemei_clipper_1797972527155.jpg',
  chair: '/images/bestsellers/bestseller_accent_chair_1797972541264.jpg',
} as const;

const SRC_ASSET_LOCAL_PHOTOS = {
  motorcycle: '/src/assets/images/motor_hero_2070_1797686033016.jpg',
  sportBike: '/src/assets/images/motor_sport_superbike_1797686032660.jpg',
  electricBike: '/src/assets/images/motor_electric_urban_1797686033759.jpg',
  spareParts: '/src/assets/images/spare_parts_supermarket_1797757705002.jpg',
  coffee: '/src/assets/images/market_yirgacheffe_coffee_1796055121453.jpg',
  honey: '/src/assets/images/market_arba_minch_honey_1796055121461.jpg',
  spices: '/src/assets/images/market_ethio_spices_basket_1796055122409.jpg',
  car: '/src/assets/images/prod_electric_suv_1795614472412.jpg',
  apartment: '/src/assets/images/prod_modern_apartment_1795614472254.jpg',
  solar: '/src/assets/images/start_earn_solar_power_1797065645835.jpg',
  fashion: '/src/assets/images/pinterest_fashion_habesha_1796929645578.jpg',
  beauty: '/src/assets/images/start_earn_beauty_skincare_1797065643707.jpg',
  watch: '/src/assets/images/prod_smart_watch_1795604608033.jpg',
  projector: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
  tv: '/src/assets/images/konka_smart_tv_43_1795778357132.jpg',
  sofa: '/src/assets/images/pinterest_interior_sofa_1796929646231.jpg',
  laptopStudio: '/src/assets/images/pinterest_tech_studio_1796929645953.jpg',
  services: '/src/assets/images/prod_local_services_1795614473485.jpg',
  agro: '/src/assets/images/start_earn_agriculture_agro_1797065644882.jpg',
} as const;

export function resolveProductFallbackImage(product: {
  image_url?: string | null;
  title?: string | null;
  category_slug?: string | null;
  subcategory?: string | null;
}): string {
  const safe = getSafeImageUrl(product.image_url);
  if (safe && safe !== LISTING_IMAGE_FALLBACK && !safe.endsWith('placeholder-listing.svg')) {
    return safe;
  }

  const haystack = `${product.title || ''} ${product.category_slug || ''} ${product.subcategory || ''}`.toLowerCase();

  if (/air\s*fryer|ninja/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.airfryer;
  if (/espresso|breville|coffee\s*maker/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.espresso;
  if (/cookware|pot|pan|granite/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.cookware;
  if (/chopper|vegetable|slicer/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.chopper;
  if (/vacuum|shark/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.vacuum;
  if (/drill|dewalt|cordless|tool/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.drill;
  if (/clipper|trimmer|kemei/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.clipper;
  if (/chair|stool|velvet/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.chair;
  if (/power\s*bank|oraimo|charger|dock/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.powerbank;
  if (/airtag|tracker/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.airtag;
  if (/playstation|ps5|console|gaming/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.ps5;
  if (/samsung|iphone|smartphone|phone|galaxy|redmi|tecno/.test(haystack)) return BESTSELLER_LOCAL_PHOTOS.phone;
  if (/watch|smartwatch/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.watch;
  if (/projector/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.projector;
  if (/tv|television|konka/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.tv;
  if (/spare|brake|clutch|chain|filter|helmet|piston|oil|tire/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.spareParts;
  if (/electric.*bike|ebike|scooter/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.electricBike;
  if (/apache|sport.*bike|superbike/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.sportBike;
  if (/motor|boxer|bajaj|tvs|yamaha|honda|suzuki|lifan/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.motorcycle;
  if (/car|suv|sedan|toyota|hilux|peugeot|ev|vehicle/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.car;
  if (/apartment|house|home|villa|real-estate|condo/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.apartment;
  if (/solar|inverter|battery|generator/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.solar;
  if (/coffee|yirgacheffe|bunna/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.coffee;
  if (/honey|mar/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.honey;
  if (/spice|berbere|mitmita|tea|food|grocery/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.spices;
  if (/sofa|furniture|living|bed/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.sofa;
  if (/fashion|dress|clothing|habesha|textile|shoes/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.fashion;
  if (/beauty|skin|cosmetic|hair/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.beauty;
  if (/agro|farm|agriculture|tractor/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.agro;
  if (/laptop|computer|electronics|digital/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.laptopStudio;
  if (/service|repair|plumb|install/.test(haystack)) return SRC_ASSET_LOCAL_PHOTOS.services;

  if (product.category_slug === 'home-kitchen') return BESTSELLER_LOCAL_PHOTOS.cookware;
  if (product.category_slug === 'smartphones-accessories' || product.category_slug === 'electronics') {
    return BESTSELLER_LOCAL_PHOTOS.phone;
  }
  if (product.category_slug === 'automotive-motorcycle') return SRC_ASSET_LOCAL_PHOTOS.motorcycle;

  return SRC_ASSET_LOCAL_PHOTOS.laptopStudio;
}

/**
 * Seeds compressed launch product images into Supabase Storage (`listing-images`)
 * for active Supabase `listings` rows that currently have empty images, when an
 * authenticated owner/seller invokes catalog image hydration.
 */
export async function hydrateMissingSupabaseListingImages(): Promise<{
  checked: number;
  updated: number;
}> {
  if (!isSupabaseConfigured || !supabase) return { checked: 0, updated: 0 };
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id;
  if (!userId) return { checked: 0, updated: 0 };

  const { data: rows, error } = await supabase
    .from('listings')
    .select('id, seller_id, title, category_slug, subcategory, images')
    .eq('seller_id', userId)
    .limit(40);

  if (error || !rows) return { checked: 0, updated: 0 };

  let updated = 0;
  for (const row of rows as Array<{
    id: string;
    seller_id: string;
    title: string;
    category_slug: string;
    subcategory?: string;
    images?: string[];
  }>) {
    const imgs = Array.isArray(row.images) ? row.images.filter((s) => Boolean(s && s.trim())) : [];
    const hasRealImg = imgs.some((u) => !u.endsWith('placeholder-listing.svg'));
    if (hasRealImg) continue;

    const fallbackLocalPath = resolveProductFallbackImage({
      title: row.title,
      category_slug: row.category_slug,
      subcategory: row.subcategory,
    });

    try {
      const resp = await fetch(fallbackLocalPath);
      if (!resp.ok) continue;
      const blob = await resp.blob();
      const file = new File([blob], `${row.id}.jpg`, { type: blob.type || 'image/jpeg' });
      const compressed = await compressListingImage(file);
      const ext = compressed.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const storagePath = `${userId}/launch-${row.id}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .upload(storagePath, compressed.file, {
          contentType: compressed.mimeType,
          cacheControl: '31536000',
          upsert: true,
        });

      let finalUrl = fallbackLocalPath;
      if (!upErr) {
        const { data: pubData } = supabase.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(storagePath);
        if (pubData?.publicUrl) finalUrl = pubData.publicUrl;
      }

      const { error: patchErr } = await supabase
        .from('listings')
        .update({ images: [finalUrl] })
        .eq('id', row.id);
      if (!patchErr) updated += 1;
    } catch {
      // Non-fatal fallback
    }
  }

  return { checked: rows.length, updated };
}
