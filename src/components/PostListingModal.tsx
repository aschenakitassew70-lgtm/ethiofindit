import { Award, CheckCircle2, ImagePlus, MapPin, Phone, Plus, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ADMIN_PHONE_LOCAL, getSafeImageUrl, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import { compressListingImage, formatFileSizeKb } from '../lib/imageCompression';
import { ETHIOPIAN_DISCOVERY_CITIES, isMotorCategorySlug } from '../lib/marketplaceI18n';
import { isSupabaseConfigured, type ListingConditionCode, type LibreStatusCode } from '../lib/supabase';
import { createCloudListing } from '../services/firestoreMarketplace';
import { createSupabaseListing, uploadListingImageToSupabase } from '../services/supabaseMarketplace';
import type { Category, CurrencyCode, MarketplaceUser } from '../types/marketplace';
import { generateSnapToSellDraft } from './NextGenMarketplaceFeatures';
import { Camera, Mic, Square, Users } from 'lucide-react';

interface PostListingModalProps {
  open: boolean;
  onClose: () => void;
  user: MarketplaceUser | null;
  authToken: string | null;
  categories: Category[];
  onOpenAuth: () => void;
  onOpenSellerOnboarding: () => void;
  onListingCreated: () => void;
  onNotify: (msg: string) => void;
  onOpenPaidUpgrade?: () => void;
}

export function PostListingModal({
  open,
  onClose,
  user,
  authToken,
  categories,
  onOpenAuth,
  onOpenSellerOnboarding,
  onListingCreated,
  onNotify,
  onOpenPaidUpgrade,
}: PostListingModalProps) {
  const [title, setTitle] = useState('');
  const [titleAm, setTitleAm] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || 'electronics-gadgets');
  const [priceCurrency, setPriceCurrency] = useState<CurrencyCode>('ETB');
  const [priceAmount, setPriceAmount] = useState('');
  const [location, setLocation] = useState('Bole, Addis Ababa');
  const [originType, setOriginType] = useState<'local' | 'global'>('local');
  const [whatsappPhone, setWhatsappPhone] = useState(user?.phone || ADMIN_PHONE_LOCAL);
  const [description, setDescription] = useState('');
  const [descriptionAm, setDescriptionAm] = useState('');
  const [translatingAm, setTranslatingAm] = useState(false);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatusNote, setUploadStatusNote] = useState('');
  const [promoteFeatured, setPromoteFeatured] = useState(false);
  const [featuredRef, setFeaturedRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Structured attributes (Motors & General Goods/Electronics)
  const [cityName, setCityName] = useState(user?.city || 'Addis Ababa');
  const [subCity, setSubCity] = useState('');
  const [telegramHandle, setTelegramHandle] = useState('');
  const [condition, setCondition] = useState<ListingConditionCode>('new');
  const [warrantyStatus, setWarrantyStatus] = useState('');
  const [motorMake, setMotorMake] = useState('');
  const [motorModel, setMotorModel] = useState('');
  const [motorYear, setMotorYear] = useState('');
  const [mileageKm, setMileageKm] = useState('');
  const [transmission, setTransmission] = useState('Manual');
  const [fuelType, setFuelType] = useState('Petrol');
  const [plateCode, setPlateCode] = useState('');
  const [liveProofStampedAt, setLiveProofStampedAt] = useState('');
  const [minOfferEtb, setMinOfferEtb] = useState('');
  const [groupDealTarget, setGroupDealTarget] = useState('3');
  const [groupDealDiscountPct, setGroupDealDiscountPct] = useState('');
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceNoteUrl, setVoiceNoteUrl] = useState('');
  const [voiceRecorderRef, setVoiceRecorderRef] = useState<MediaRecorder | null>(null);
  const [lastPhotoName, setLastPhotoName] = useState('');
  const [libreStatus, setLibreStatus] = useState<LibreStatusCode>('clean');

  useEffect(() => {
    if (user?.phone) setWhatsappPhone(user.phone);
  }, [user?.phone]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.slug === categorySlug)) {
      setCategorySlug(categories[0].slug);
    }
  }, [categories, categorySlug]);

  if (!open) return null;

  const canPublish = Boolean(user && (isSupabaseConfigured || authToken));

  async function handleUploadFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setUploadStatusNote('Compressing photos for fast 3G/4G upload...');
    try {
      let lastNote = '';
      for (const file of files.slice(0, 6)) {
        try {
          if (isSupabaseConfigured) {
            const uploaded = await uploadListingImageToSupabase(file);
            setImageUrls((prev) => [...prev, uploaded.publicUrl]);
            lastNote = `${uploaded.file.name}: ${formatFileSizeKb(uploaded.originalBytes)} → ${formatFileSizeKb(uploaded.compressedBytes)} (-${uploaded.savedPct}%)`;
            setUploadStatusNote(lastNote);
            continue;
          }

          const compressed = await compressListingImage(file);
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Read failed')));
            reader.onerror = () => reject(new Error('Read failed'));
            reader.readAsDataURL(compressed.file);
          });

          const res = await fetch('/api/uploads/image', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
            },
            body: JSON.stringify({ dataUrl, filename: compressed.file.name }),
          });
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const d = await res.json();
            if (!res.ok) {
              throw new Error(d.error || `Failed uploading ${file.name}`);
            }
            setImageUrls((prev) => [...prev, d.url]);
            lastNote = `${compressed.file.name}: ${formatFileSizeKb(compressed.originalBytes)} → ${formatFileSizeKb(compressed.compressedBytes)} (-${compressed.savedPct}%)`;
            setUploadStatusNote(lastNote);
          } else {
            onNotify('Photo upload needs cloud storage or an Express session — paste an HTTPS image URL below.');
            break;
          }
        } catch (err) {
          onNotify(err instanceof Error ? err.message : `Failed uploading ${file.name}`);
        }
      }
      if (lastNote) onNotify(`Photo compressed & uploaded (${lastNote})`);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleAddPhotoUrl() {
    const clean = getSafeImageUrl(photoUrlInput);
    if (!clean) {
      onNotify('Enter a valid https:// photo URL.');
      return;
    }
    if (!imageUrls.includes(clean)) {
      setImageUrls((prev) => [...prev, clean]);
    }
    setPhotoUrlInput('');
  }

  async function handleTranslateToAmharic() {
    if (!authToken || (!title.trim() && !description.trim())) {
      onNotify('Enter an English title or description first.');
      return;
    }
    setTranslatingAm(true);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ title: title.trim(), description: description.trim(), targetLang: 'am' }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'AI Amharic translation unavailable.');
        return;
      }
      if (data.translatedTitle || data.title) setTitleAm(data.translatedTitle || data.title);
      if (data.translatedDescription || data.description) setDescriptionAm(data.translatedDescription || data.description);
      onNotify('Amharic listing translation applied.');
    } finally {
      setTranslatingAm(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canPublish) return;
    const numericPrice = Number(priceAmount);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      onNotify('Enter an upfront price greater than 0.');
      return;
    }
    const isMotor = isMotorCategorySlug(categorySlug);
    const priceEtb = priceCurrency === 'USD' ? Math.round(numericPrice * 125) : numericPrice;
    const builtAttributes = {
      ...(isMotor
        ? {
            make: motorMake,
            model: motorModel,
            year: motorYear ? Number(motorYear) : '',
            mileage_km: mileageKm ? Number(mileageKm) : '',
            transmission,
            fuel_type: fuelType,
            plate_code: plateCode,
            libre_status: libreStatus,
          }
        : {
            warranty_status: warrantyStatus,
          }),
      ...(liveProofStampedAt ? { live_proof_stamped_at: liveProofStampedAt } : {}),
      ...(minOfferEtb ? { min_offer_etb: Number(minOfferEtb) } : {}),
      ...(groupDealDiscountPct
        ? {
            group_deal_target: Math.max(2, Number(groupDealTarget) || 3),
            group_deal_discount_pct: Number(groupDealDiscountPct),
          }
        : {}),
      ...(voiceNoteUrl ? { voice_note_attached: 'yes' } : {}),
    };

    setSubmitting(true);
    try {
      if (isSupabaseConfigured) {
        await createSupabaseListing({
          title,
          titleAm,
          categorySlug,
          description,
          descriptionAm,
          priceEtb,
          stock: 1,
          condition,
          city: cityName || location || 'Addis Ababa',
          subCity,
          originType,
          listingType: isMotor || categorySlug === 'real-estate' ? 'classified' : 'retail',
          sellerPhone: whatsappPhone,
          telegramHandle,
          images: imageUrls,
          attributes: builtAttributes,
        });
      } else {
        const res = await fetch('/api/products', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({
            title,
            title_am: titleAm,
            category_slug: categorySlug,
            description,
            description_am: descriptionAm,
            price_etb: priceEtb,
            currency: 'ETB',
            stock: 1,
            condition:
              condition === 'new' ? 'Brand New' : condition === 'locally_used' ? 'Locally Used' : 'Foreign Used',
            city: cityName || location || 'Addis Ababa',
            origin_type: originType,
            listing_type: isMotor || categorySlug === 'real-estate' ? 'classified' : 'retail',
            images: imageUrls,
            attributes: builtAttributes,
            promote_featured: promoteFeatured,
            featured_payment_ref: featuredRef,
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const d = await res.json();
          if (!res.ok) {
            throw new Error(d.error || 'Could not publish listing.');
          }
        } else {
          await createCloudListing({
            title,
            title_am: titleAm,
            category_slug: categorySlug,
            price_etb: priceEtb,
            condition:
              condition === 'new' ? 'Brand New' : condition === 'locally_used' ? 'Locally Used' : 'Foreign Used',
            city: cityName || location || 'Addis Ababa',
            origin_type: originType,
            images: imageUrls,
            description,
            description_am: descriptionAm,
            seller_id: user?.id,
            seller_name: user?.name,
            seller_phone: whatsappPhone,
            listing_type: isMotor || categorySlug === 'real-estate' ? 'classified' : 'retail',
          });
        }
      }

      setTitle('');
      setTitleAm('');
      setPriceAmount('');
      setDescription('');
      setDescriptionAm('');
      setImageUrls([]);
      setUploadStatusNote('');
      setPromoteFeatured(false);
      setFeaturedRef('');
      setMotorMake('');
      setMotorModel('');
      setMotorYear('');
      setMileageKm('');
      setPlateCode('');
      setWarrantyStatus('');
      onListingCreated();
      onClose();
      onNotify(
        isSupabaseConfigured
          ? 'Listing published live to cloud database!'
          : 'Listing submitted successfully!'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish listing.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#141D18]/95 backdrop-blur-md border-b border-[#E4E6DF] dark:border-[#24322A] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <h2 className="font-display text-lg font-semibold text-[#121A15] dark:text-white">
              Post a Listing on FINDIT ETHIO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Post a Listing"
            className="p-1.5 rounded-lg text-[#525D55] dark:text-[#A3B1A8] hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!user ? (
            <div className="p-6 bg-[#F7F7F4] dark:bg-[#1A241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl text-center space-y-4">
              <ShieldCheck className="w-8 h-8 mx-auto text-[#275A39] dark:text-[#D8FF3E]" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                  Sign in or Register Your Seller Storefront
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] max-w-md mx-auto">
                  Independent sellers and local businesses sign in or apply once so buyers see verified badges and delivery settlement protection.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSellerOnboarding();
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#D8FF3E] dark:bg-[#24322A] text-[#121A15] dark:text-white rounded-lg"
                >
                  Register as Seller
                </button>
              </div>
            </div>
          ) : !canPublish ? (
            <div className="p-6 bg-[#FFF8E6] dark:bg-[#242014] border border-[#F0D58C] dark:border-[#5C4B1D] rounded-xl space-y-3 text-xs">
              <p className="font-semibold text-[#121A15] dark:text-[#FDE68A]">
                {user.role === 'seller'
                  ? `Storefront Approval Status: ${(user.seller_profile?.application_status || 'pending').toUpperCase()}`
                  : 'Switch to a Seller Storefront to Publish Listings'}
              </p>
              <p className="text-[#424B45] dark:text-[#D1D5DB]">
                {user.role === 'seller'
                  ? `Your seller application is awaiting Admin review. Reach support at ${ADMIN_PHONE_LOCAL} to expedite verification.`
                  : 'Open Seller Onboarding to set up your store profile and upload unlimited inventory.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSellerOnboarding();
                }}
                className="px-4 py-2 font-semibold bg-[#121A15] text-white rounded-lg"
              >
                Open Seller Portal
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8]">
                      Item or Service Title *
                    </label>
                    <button
                      type="button"
                      disabled={translatingAm}
                      onClick={handleTranslateToAmharic}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#EFEAE0] dark:bg-[#1E2A23] text-[#0F291E] dark:text-[#E2BC5B] rounded-md hover:opacity-90 disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{translatingAm ? 'Translating...' : 'AI Translate EN → አማ'}</span>
                    </button>
                  </div>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Yirgacheffe Washed Coffee 5kg or iPhone 15 Pro Max"
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none focus:border-[#121A15] dark:focus:border-[#D8FF3E]"
                  />
                  <input
                    value={titleAm}
                    onChange={(e) => setTitleAm(e.target.value)}
                    placeholder="Amharic Title / የአማርኛ ርዕስ (optional)"
                    className="mt-2 w-full px-3.5 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Category *
                  </label>
                  <select
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Price ({priceCurrency}) *
                  </label>
                  <div className="flex gap-1.5">
                    <div className="flex border border-[#DCE0D5] dark:border-[#24322A] rounded-lg overflow-hidden shrink-0">
                      {(['ETB', 'USD'] as CurrencyCode[]).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => setPriceCurrency(cur)}
                          className={`px-2.5 py-2 font-mono font-semibold ${
                            priceCurrency === cur
                              ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15]'
                              : 'bg-[#F7F7F4] dark:bg-[#0D1310] text-[#525D55] dark:text-[#A3B1A8]'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                    <input
                      required
                      type="number"
                      min="1"
                      step="any"
                      value={priceAmount}
                      onChange={(e) => setPriceAmount(e.target.value)}
                      placeholder={priceCurrency === 'ETB' ? '4500' : '36'}
                      className="flex-1 min-w-0 px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                    100% upfront price required (no &ldquo;Call for Price&rdquo;). Ads stay active 21 days &amp; can be renewed 1-tap.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      Location / Delivery Scope *
                    </span>
                  </label>
                  <input
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Bole, Addis Ababa or International Shipping"
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      WhatsApp / Phone Contact *
                    </span>
                  </label>
                  <input
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="0716904480"
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                  Shipping Scope
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOriginType('local')}
                    className={`flex-1 py-2 px-3 rounded-lg border font-medium ${
                      originType === 'local'
                        ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] border-[#121A15] dark:border-[#D8FF3E]'
                        : 'bg-[#F7F7F4] dark:bg-[#0D1310] border-[#DCE0D5] dark:border-[#24322A] text-[#525D55] dark:text-[#A3B1A8]'
                    }`}
                  >
                    Ethiopian Local Delivery (COD / Telebirr)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginType('global')}
                    className={`flex-1 py-2 px-3 rounded-lg border font-medium ${
                      originType === 'global'
                        ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] border-[#121A15] dark:border-[#D8FF3E]'
                        : 'bg-[#F7F7F4] dark:bg-[#0D1310] border-[#DCE0D5] dark:border-[#24322A] text-[#525D55] dark:text-[#A3B1A8]'
                    }`}
                  >
                    International Shipping &amp; Import
                  </button>
                </div>
              </div>

              {/* Structured City, Condition & Category-Specific Attributes */}
              <div className="p-3.5 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F291E] dark:text-[#E2BC5B]">
                  {isMotorCategorySlug(categorySlug)
                    ? 'Vehicle / Motor Specifications'
                    : 'Condition, Warranty & Location Details'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    aria-label="City"
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                  >
                    {ETHIOPIAN_DISCOVERY_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    value={subCity}
                    onChange={(e) => setSubCity(e.target.value)}
                    placeholder="Sub-city / Woreda (e.g. Bole)"
                    className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                  />
                  <select
                    aria-label="Condition"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ListingConditionCode)}
                    className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                  >
                    <option value="new">Brand New</option>
                    <option value="locally_used">Locally Used</option>
                    <option value="foreign_used">Foreign Used</option>
                  </select>
                </div>

                {isMotorCategorySlug(categorySlug) ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <input value={motorMake} onChange={(e) => setMotorMake(e.target.value)} placeholder="Make (Bajaj/Toyota)" className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg" />
                    <input value={motorModel} onChange={(e) => setMotorModel(e.target.value)} placeholder="Model (BM150)" className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg" />
                    <input type="number" value={motorYear} onChange={(e) => setMotorYear(e.target.value)} placeholder="Year (2024)" className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg" />
                    <input type="number" value={mileageKm} onChange={(e) => setMileageKm(e.target.value)} placeholder="Mileage (km)" className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg" />
                    <select aria-label="Transmission" value={transmission} onChange={(e) => setTransmission(e.target.value)} className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg">
                      <option value="Manual">Manual</option>
                      <option value="Automatic">Automatic</option>
                      <option value="CVT">CVT</option>
                    </select>
                    <select aria-label="Fuel type" value={fuelType} onChange={(e) => setFuelType(e.target.value)} className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg">
                      <option value="Petrol">Petrol</option>
                      <option value="Diesel">Diesel</option>
                      <option value="Electric">Electric</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                    <input value={plateCode} onChange={(e) => setPlateCode(e.target.value)} placeholder="Plate Code (Code 3)" className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg" />
                    <select aria-label="Libre status" value={libreStatus} onChange={(e) => setLibreStatus(e.target.value as LibreStatusCode)} className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg">
                      <option value="clean">Libre: Clean</option>
                      <option value="in-progress">Libre: In Progress</option>
                      <option value="pending">Libre: Pending</option>
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    <input value={warrantyStatus} onChange={(e) => setWarrantyStatus(e.target.value)} placeholder="Warranty Status (e.g. 6 Months Shop Warranty)" className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg" />
                  </div>
                )}

                <input
                  value={telegramHandle}
                  onChange={(e) => setTelegramHandle(e.target.value)}
                  placeholder="Telegram @handle for direct buyer chat (optional)"
                  className="w-full px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                />
              </div>

              {/* Photo Upload (3G/4G Compressed to Supabase Storage) */}
              <div className="space-y-2 p-3.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-[#121A15] dark:text-white inline-flex items-center gap-1.5">
                      <ImagePlus className="w-4 h-4" />
                      Product Photos (Auto-compressed for 3G/4G)
                    </span>
                    {uploadStatusNote && (
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono mt-0.5">
                        {uploadStatusNote}
                      </p>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#1A241E] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg cursor-pointer hover:bg-[#EFF1EA] dark:hover:bg-[#24322A] font-medium text-[#121A15] dark:text-white">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Compressing & Uploading...' : 'Upload Photos'}</span>
                    <input type="file" accept="image/*" multiple onChange={handleUploadFiles} className="hidden" />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="Or paste HTTPS image URL..."
                    className="flex-1 px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    className="px-3 py-2 bg-[#121A15] dark:bg-[#24322A] text-white rounded-lg font-medium"
                  >
                    Add Photo
                  </button>
                </div>
                {imageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {imageUrls.map((url) => (
                      <div key={url} className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#DCE0D5] dark:border-[#24322A]">
                        <img src={url} alt="Listing preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImageUrls((prev) => prev.filter((u) => u !== url))}
                          className="absolute top-0.5 right-0.5 bg-black/75 text-white rounded-full p-0.5"
                          aria-label="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Next-Gen Seller Power Bar: AI Snap-to-Sell, Live Proof-of-Life, 10s Voice Note, Group-Buy & Hidden Min Offer */}
                <div className="pt-2 border-t border-[#E4E6DF] dark:border-[#24322A] space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const draft = generateSnapToSellDraft(
                          categorySlug,
                          lastPhotoName || title || categorySlug,
                          cityName || 'Addis Ababa'
                        );
                        if (!title) setTitle(draft.title);
                        if (!description) setDescription(draft.description);
                        if (!priceAmount) setPriceAmount(draft.suggestedPriceEtb);
                        onNotify(draft.note);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-[11px] font-bold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Auto-Fill from Photo</span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{liveProofStampedAt ? `Verified ${liveProofStampedAt.slice(0, 10)}` : 'Live Proof-of-Life Shot'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setLastPhotoName(f.name);
                          setLiveProofStampedAt(new Date().toISOString());
                          handleUploadFiles(e);
                          onNotify('Live Proof-of-Life timestamp attached to listing!');
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={async () => {
                        if (recordingVoice && voiceRecorderRef) {
                          voiceRecorderRef.stop();
                          setRecordingVoice(false);
                          return;
                        }
                        try {
                          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                          const rec = new MediaRecorder(stream);
                          const chunks: BlobPart[] = [];
                          rec.ondataavailable = (ev) => chunks.push(ev.data);
                          rec.onstop = () => {
                            stream.getTracks().forEach((t) => t.stop());
                            const blob = new Blob(chunks, { type: 'audio/webm' });
                            setVoiceNoteUrl(URL.createObjectURL(blob));
                            onNotify('10s voice note recorded!');
                          };
                          rec.start();
                          setVoiceRecorderRef(rec);
                          setRecordingVoice(true);
                          setTimeout(() => {
                            if (rec.state === 'recording') {
                              rec.stop();
                              setRecordingVoice(false);
                            }
                          }, 10000);
                        } catch {
                          onNotify('Microphone permission unavailable in this browser.');
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        recordingVoice
                          ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                          : 'bg-white dark:bg-[#1A241E] border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white'
                      }`}
                    >
                      {recordingVoice ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      <span>{recordingVoice ? 'Stop (10s max)' : voiceNoteUrl ? 'Voice Note Ready' : 'Record 10s Audio'}</span>
                    </button>
                  </div>

                  {voiceNoteUrl && (
                    <audio controls src={voiceNoteUrl} className="w-full h-8" />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      min="0"
                      value={minOfferEtb}
                      onChange={(e) => setMinOfferEtb(e.target.value)}
                      placeholder="Hidden Min Offer ETB (Bargain Bot)"
                      className="px-2.5 py-1.5 text-[11px] bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                    />
                    <input
                      type="number"
                      min="2"
                      value={groupDealTarget}
                      onChange={(e) => setGroupDealTarget(e.target.value)}
                      placeholder="Group-Buy Target (e.g. 3)"
                      className="px-2.5 py-1.5 text-[11px] bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                    />
                    <div className="relative flex items-center">
                      <Users className="w-3.5 h-3.5 text-[#C59B38] absolute left-2 pointer-events-none" />
                      <input
                        type="number"
                        min="0"
                        max="35"
                        value={groupDealDiscountPct}
                        onChange={(e) => setGroupDealDiscountPct(e.target.value)}
                        placeholder="Group Discount % (optional)"
                        className="w-full pl-7 pr-2.5 py-1.5 text-[11px] bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                  Description &amp; Specifications *
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition, dimensions, warranty, pickup / shipping details..."
                  className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                />
                <textarea
                  rows={2}
                  value={descriptionAm}
                  onChange={(e) => setDescriptionAm(e.target.value)}
                  placeholder="Amharic Description / የአማርኛ መግለጫ (optional — auto-filled via AI Translate)"
                  className="w-full px-3.5 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                />
              </div>

              {/* Monetized Featured Placement Checkbox */}
              <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25 space-y-2.5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoteFeatured}
                    onChange={(e) => setPromoteFeatured(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-amber-500"
                  />
                  <div className="space-y-0.5">
                    <span className="font-semibold text-[#121A15] dark:text-amber-200 inline-flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500" />
                      Promote as Featured Listing (Gold Badge &amp; Top Placement · 950 ETB / 14 days)
                    </span>
                    <p className="text-[11px] text-[#525D55] dark:text-[#C2CCC5]">
                      Pin your item above standard ads with a gold Featured badge. Pay via Telebirr ({TELEBIRR_PAYMENT_PHONE}) / CBE Birr and enter your reference below.
                    </p>
                    {onOpenPaidUpgrade && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPaidUpgrade();
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 underline hover:no-underline pt-0.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>View All Paid Monetization Tiers (Spotlight &amp; Pro Seller Plans) →</span>
                      </button>
                    )}
                  </div>
                </label>
                {promoteFeatured && (
                  <input
                    required={user?.role !== 'admin'}
                    value={featuredRef}
                    onChange={(e) => setFeaturedRef(e.target.value)}
                    placeholder={`Telebirr (${TELEBIRR_PAYMENT_PHONE}) / CBE Reference *`}
                    className="w-full px-3 py-2 bg-white dark:bg-[#141D18] border border-amber-300 dark:border-amber-700/60 rounded-lg text-[#121A15] dark:text-white font-mono outline-none"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-medium bg-[#EFF1EA] dark:bg-[#1E2A23] text-[#121A15] dark:text-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:opacity-95 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? 'Submitting...' : 'Submit Listing'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
