import { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle,
  Bike,
  Camera,
  Search,
  MapPin,
  Phone,
  MessageCircle,
  Plus,
  CheckCircle2,
  ShoppingCart,
  Wrench,
  Zap,
  X,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface MotorsPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken?: string | null;
  onOpenAuth: () => void;
  onOpenPostListing: () => void;
  onSelectProduct: (p: Product) => void;
  onOpenChat: (p: Product) => void;
  onAddToCart?: (p: Product, qty?: number) => void;
  onBuyNow?: (p: Product, qty?: number) => void;
  onLockDeal: (p: Product) => void;
  onSmartBargain?: (p: Product) => void;
  notify: (msg: string) => void;
}

interface MotorItem {
  id: string;
  title: string;
  titleAm: string;
  brand: string;
  model: string;
  cc?: number;
  priceEtb: number;
  oldPriceEtb?: number;
  condition: string;
  city: string;
  location: string;
  sellerName: string;
  sellerPhone: string;
  imageUrl: string;
  source: string;
  verified: boolean;
  claimsVerified?: boolean;
  featured: boolean;
  description: string;
  descriptionAm: string;
  itemType: 'motorcycle' | 'spare_part';
  spareCategory?: string;
  fuelEconomy?: string;
  oemPartNumber?: string;
  compatibleModels?: string;
  stock: number;
  rawProduct: Product;
}

const CITIES = ['Addis Ababa', 'Adama', 'Hawassa', 'Bahir Dar', 'Dire Dawa', 'Mekelle', 'Jimma', 'Arba Minch'];
const SPARE_CATEGORIES = [
  'Engine & Exhaust',
  'Brakes & Suspension',
  'Transmission & Drive',
  'Oils & Fluids',
  'Tyres & Wheels',
  'Electricals & Ignition',
  'Riding Gear & Helmets',
  'Body & Guards',
];

export function MotorsPortal({
  language,
  currency,
  rates,
  user,
  authToken,
  onOpenAuth: _onOpenAuth,
  onOpenPostListing,
  onSelectProduct: _onSelectProduct,
  onOpenChat,
  onAddToCart,
  onBuyNow,
  onLockDeal: _onLockDeal,
  onSmartBargain: _onSmartBargain,
  notify,
}: MotorsPortalProps) {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<'all' | 'motorcycle' | 'spare_part'>('all');
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedSpareCat, setSelectedSpareCat] = useState('All');
  const [selectedCity, setSelectedCity] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [liveMotors, setLiveMotors] = useState<MotorItem[]>([]);
  const [loadingMotors, setLoadingMotors] = useState(true);
  const [showMissingModal, setShowMissingModal] = useState(false);
  const [missingForm, setMissingForm] = useState({
    part_name: '',
    oem_number: '',
    bike_brand: 'Bajaj',
    bike_model: '',
    bike_year: '2025',
    city: user?.city || 'Addis Ababa',
    buyer_name: user?.name || '',
    buyer_phone: user?.phone || '',
    max_budget_etb: '',
    notes: '',
  });
  const [missingBusy, setMissingBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingMotors(true);
    fetch('/api/products?category=automotive-motorcycle')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { products?: Product[] } | null) => {
        if (!active || !Array.isArray(data?.products)) return;
        const mapped: MotorItem[] = data.products
          .filter((p) => Number(p.stock || 0) > 0 && p.approval_status === 'approved')
          .map((p) => {
            const ccSpec = p.specs?.find((s) => /displacement|engine|cc/i.test(s.label))?.value;
            const ccMatch = ccSpec ? ccSpec.match(/(\d{2,4})\s*cc/i) : p.title.match(/(\d{2,4})/i);
            const parsedCc = ccMatch ? Number(ccMatch[1]) : undefined;
            const attrs = p.attributes || {};
            const oemSpec = attrs.oem_part_number || p.specs?.find((s) => /oem|part/i.test(s.label))?.value || '';
            const compatSpec = attrs.compatible_models || p.specs?.find((s) => /compat/i.test(s.label))?.value || '';
            const isSpare = Boolean(
              oemSpec ||
                /spare|part|oil|pad|tyre|helmet|chain|piston|clutch|spark|gasket|carburetor|shock|cable|bulb|tube/i.test(
                  `${p.subcategory || ''} ${p.title}`
                )
            );
            return {
              id: `db-${p.id}`,
              title: p.title,
              titleAm: p.title_am || p.title,
              brand: p.brand || 'Motorcycle',
              model: p.model || p.sku,
              cc: parsedCc && parsedCc >= 50 && parsedCc <= 2000 ? parsedCc : undefined,
              priceEtb: Number(p.price_etb || 0),
              oldPriceEtb: p.old_price_etb || undefined,
              condition: p.condition || 'Listed',
              city: p.city || 'Addis Ababa',
              location: p.city || 'Ethiopia',
              sellerName: p.seller_name || 'Seller',
              sellerPhone: p.seller_phone || '',
              imageUrl: p.image_url || '',
              source: p.seller_verified ? 'Verified Marketplace Listing' : 'Marketplace Listing',
              verified: Boolean(p.seller_verified),
              claimsVerified: p.claims_verified,
              featured: Boolean(p.is_featured),
              description: p.description,
              descriptionAm: p.description_am || p.description,
              itemType: isSpare ? 'spare_part' : 'motorcycle',
              spareCategory: isSpare ? attrs.part_category || p.subcategory || 'Spare Parts' : undefined,
              fuelEconomy: p.specs?.find((s) => /economy|km\/l|mileage/i.test(s.label))?.value,
              oemPartNumber: oemSpec || undefined,
              compatibleModels: compatSpec || undefined,
              stock: Number(p.stock || 0),
              rawProduct: p,
            };
          });
        setLiveMotors(mapped);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMotors(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const dynamicBrands = useMemo(() => {
    const s = new Set<string>(['All']);
    for (const m of liveMotors) {
      if (m.brand) s.add(m.brand);
    }
    return Array.from(s);
  }, [liveMotors]);

  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb / rates.USD).toLocaleString()}`;
    if (currency === 'EUR') return `€${Math.round(etb / rates.EUR).toLocaleString()}`;
    return `${etb.toLocaleString()} ETB`;
  };

  const filteredItems = useMemo(() => {
    return liveMotors
      .filter((m) => {
        if (activeTab !== 'all' && m.itemType !== activeTab) return false;
        if (selectedBrand !== 'All' && !m.brand.toLowerCase().includes(selectedBrand.toLowerCase())) return false;
        if (selectedCity !== 'All' && m.city !== selectedCity) return false;
        if (activeTab === 'spare_part' && selectedSpareCat !== 'All' && m.spareCategory !== selectedSpareCat) {
          return false;
        }
        if (search.trim()) {
          const q = search.toLowerCase();
          const matchText = `${m.title} ${m.titleAm} ${m.brand} ${m.model} ${m.oemPartNumber || ''} ${m.compatibleModels || ''} ${m.sellerName} ${m.city} ${m.spareCategory || ''}`.toLowerCase();
          if (!matchText.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.priceEtb - b.priceEtb;
        if (sortBy === 'price-desc') return b.priceEtb - a.priceEtb;
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      });
  }, [liveMotors, activeTab, search, selectedBrand, selectedSpareCat, selectedCity, sortBy]);

  async function handleSubmitMissingPart(e: React.FormEvent) {
    e.preventDefault();
    setMissingBusy(true);
    try {
      const res = await fetch('/api/missing-part-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          part_name: missingForm.part_name,
          oem_number: missingForm.oem_number,
          bike_brand: missingForm.bike_brand,
          bike_model: missingForm.bike_model,
          bike_year: missingForm.bike_year ? Number(missingForm.bike_year) : undefined,
          city: missingForm.city,
          buyer_name: missingForm.buyer_name,
          buyer_phone: missingForm.buyer_phone,
          max_budget_etb: missingForm.max_budget_etb ? Number(missingForm.max_budget_etb) : undefined,
          notes: missingForm.notes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        notify(d.error || 'Could not submit missing part request.');
        return;
      }
      setShowMissingModal(false);
      setMissingForm((prev) => ({ ...prev, part_name: '', oem_number: '', bike_model: '', max_budget_etb: '', notes: '' }));
      notify('Part request saved. AI supplier matching and verified dealers have been notified.');
    } finally {
      setMissingBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0C120F] text-[#161A18] dark:text-[#F4EFE6] pb-24">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#0F291E] via-[#163D2D] to-[#0F291E] text-white py-12 px-4 sm:px-6 relative overflow-hidden border-b border-[#C59B38]/30">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#C59B38_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-7xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 border border-[#C59B38]/50 text-[#F4EFE6] text-xs font-mono font-bold">
              <Bike className="w-4 h-4 text-[#C59B38]" />
              <span>
                {isAm
                  ? `የሞተርሳይክል እና መለዋወጫ ማዕከል • ${liveMotors.length} በመጋዘን ያሉ`
                  : `Ethiopia's Live Motor & Spare Parts Hub • ${liveMotors.length} In Stock`}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight">
              {isAm ? 'ሞተሮች፣ ፕልሳር እና መለዋወጫ እቃዎች' : 'Motors, Pulsar & Genuine Spare Parts'}
            </h1>
            <p className="text-sm sm:text-base text-[#EFECE4]/85 leading-relaxed">
              {isAm
                ? 'አዳዲስ ባጃጅ፣ ቲቪኤስ፣ ሊፋን ሞተርሳይክሎች እና ኦሪጅናል መለዋወጫ እቃዎች (ፒስተን፣ ብሬክ ፓድ፣ ቼን እና ዘይት) ከተረጋገጡ አከፋፋዮች በቀጥታ ይግዙ።'
                : 'Shop verified in-stock motorcycles and OEM spare parts with real-time stock tracking, Addis pickup, and Ethiopia-wide delivery.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowMissingModal(true)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-bold text-sm transition-all"
            >
              <Wrench className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? 'የጠፋ መለዋወጫ ይጠይቁ' : 'Request Missing Part'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPostListing}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C59B38] text-[#0C120F] font-bold text-sm hover:bg-[#D4AA46] transition-all shadow-lg"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{isAm ? 'ሞተር ወይም መለዋወጫ ይሽጡ' : 'Sell Motor / Spares'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Sub-Category Tabs (Motors vs Spare Parts) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 relative z-20">
        <div className="bg-white dark:bg-[#131B17] rounded-2xl p-4 sm:p-6 shadow-xl border border-[#DDD5C4] dark:border-[#24342C] space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#EAE4D7] dark:border-[#202E27] pb-4">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'all'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Bike className="w-4 h-4" />
              <span>{isAm ? 'ሁሉም (ሞተር እና መለዋወጫ)' : 'All Listings (150+)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('motorcycle')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'motorcycle'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Bike className="w-4 h-4" />
              <span>{isAm ? '🏍️ ሞተርሳይክሎች እና ፕልሳር' : '🏍️ Motorbikes & Pulsar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('spare_part')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'spare_part'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Wrench className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? '⚙️ የሞተር መለዋወጫ እቃዎች (Spare Parts)' : '⚙️ Genuine Spare Parts'}</span>
            </button>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78827C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAm ? 'ፕልሳር NS200, ፒስተን, ብሬክ ፓድ, ዘይት ይፈልጉ...' : 'Search Pulsar, piston, brake pad, tyre, oil...'}
                className="w-full pl-10 pr-4 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
              >
                {dynamicBrands.map((b) => (
                  <option key={b} value={b}>{b === 'All' ? (isAm ? 'ሁሉም ብራንዶች' : 'All Brands') : b}</option>
                ))}
              </select>

              {activeTab === 'spare_part' && (
                <select
                  value={selectedSpareCat}
                  onChange={(e) => setSelectedSpareCat(e.target.value)}
                  className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
                >
                  <option value="All">{isAm ? 'ሁሉም የመለዋወጫ ክፍሎች' : 'All Spare Categories'}</option>
                  {SPARE_CATEGORIES.map((sc) => (
                    <option key={sc} value={sc}>{sc}</option>
                  ))}
                </select>
              )}

              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
              >
                <option value="All">{isAm ? 'ሁሉም ከተሞች' : 'All Cities'}</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
              >
                <option value="featured">{isAm ? 'ቅድሚያ የሚሰጣቸው' : 'Featured First'}</option>
                <option value="price-asc">{isAm ? 'ዋጋ: ከዝቅተኛ ወደ ከፍተኛ' : 'Price: Low to High'}</option>
                <option value="price-desc">{isAm ? 'ዋጋ: ከከፍተኛ ወደ ዝቅተኛ' : 'Price: High to Low'}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#636C65] dark:text-[#9AA79E] pt-2 border-t border-[#EAE4D7] dark:border-[#202E27]">
            <span>
              {isAm ? `${filteredItems.length} እቃዎች ተገኝተዋል` : `Showing ${filteredItems.length} verified items`}
            </span>
            <span className="font-mono text-[#C59B38] font-bold">
              ⚡ Merkato & Official Showroom Verified Stock
            </span>
          </div>
        </div>
      </div>

      {/* Items Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-8">
        {loadingMotors ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-80 rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white dark:bg-[#131B17] rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] p-10 text-center space-y-4">
            <Wrench className="w-8 h-8 text-[#C59B38] mx-auto" />
            <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              {isAm ? 'ምንም የሞተር ወይም የመለዋወጫ እቃ አልተገኘም' : 'No in-stock motors or parts match your filter'}
            </h3>
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D] max-w-md mx-auto">
              Request any missing OEM spare part or motorcycle and our verified dealers in Addis Ababa Merkato and nationwide will source it for you.
            </p>
            <button
              type="button"
              onClick={() => setShowMissingModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold"
            >
              <Wrench className="w-4 h-4" />
              <span>{isAm ? 'የጠፋ መለዋወጫ ይጠይቁ' : 'Request Missing Part'}</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map((m) => {
            const p = m.rawProduct;

            return (
              <div
                key={m.id}
                onClick={() => _onSelectProduct(p)}
                className="group bg-white dark:bg-[#131B17] rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] shadow-md hover:shadow-xl transition-all duration-200 flex flex-col overflow-hidden cursor-pointer"
              >
                {/* Image Header */}
                <div className="relative aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1A2620] overflow-hidden">
                  {m.imageUrl ? (
                    <img
                      src={m.imageUrl}
                      alt={m.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#0F291E] via-[#173A2B] to-[#0A1A13] text-[#FAF8F3]">
                      <Camera className="w-8 h-8 text-[#C59B38] mb-2" />
                      <span className="text-[11px] font-semibold text-amber-200">Verified Studio Photo Pending</span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex flex-col gap-1">
                    <span className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-mono font-bold shadow ${
                      m.itemType === 'motorcycle' ? 'bg-[#0F291E]/90' : 'bg-[#C59B38]/95 text-[#0C120F]'
                    }`}>
                      {m.itemType === 'motorcycle' ? `${m.cc || 'Motor'} CC` : m.spareCategory || 'Spare Part'}
                    </span>
                    {m.featured && (
                      <span className="px-2 py-0.5 rounded-md bg-[#C59B38] text-[#0C120F] text-[10px] font-bold shadow">
                        ★ Featured
                      </span>
                    )}
                  </div>
                  <div className="absolute top-3 right-3">
                    {m.verified ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-600/90 text-white text-[10px] font-semibold flex items-center gap-1 shadow">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/95 text-[#121A15] text-[10px] font-bold flex items-center gap-1 shadow">
                        <AlertTriangle className="w-3 h-3" />
                        Seller Listed
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-black/60 text-white backdrop-blur-xs">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C59B38]" />
                      {m.city}
                    </span>
                    <span className="font-mono text-emerald-400">
                      In Stock: {m.stock}
                    </span>
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#C59B38] font-bold truncate">
                        {m.brand} • {m.condition}
                      </span>
                      <span className="text-[10px] font-mono text-[#78827C] truncate">{m.sellerName}</span>
                    </div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#0F291E] dark:text-[#FAF8F3] line-clamp-2 group-hover:text-[#C59B38] transition-colors">
                      {isAm ? m.titleAm : m.title}
                    </h3>
                    {m.oemPartNumber && (
                      <p className="text-[11px] font-mono text-[#0F291E] dark:text-[#E2BC5B]">
                        OEM: {m.oemPartNumber}
                      </p>
                    )}
                    {m.compatibleModels && (
                      <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D] line-clamp-1">
                        Fits: {m.compatibleModels}
                      </p>
                    )}
                    <p className="text-xs text-[#5A635D] dark:text-[#98A69D] line-clamp-2 leading-relaxed">
                      {isAm ? m.descriptionAm : m.description}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-[#EAE4D7] dark:border-[#202E27]">
                    <div className="flex items-baseline justify-between">
                      <span className="text-lg sm:text-xl font-mono font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                        {formatPrice(m.priceEtb)}
                      </span>
                      {m.oldPriceEtb && (
                        <span className="text-xs font-mono line-through text-[#78827C]">
                          {formatPrice(m.oldPriceEtb)}
                        </span>
                      )}
                    </div>

                    {/* Real Commerce Actions */}
                    <div className="grid grid-cols-2 gap-2">
                      {onAddToCart && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToCart(p, 1);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#0F291E] dark:bg-[#C59B38] hover:bg-[#163D2D] dark:hover:bg-[#D4AA46] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl text-xs font-bold transition-colors"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>{isAm ? 'ወደ ጋሪ' : 'Add to Cart'}</span>
                        </button>
                      )}
                      {onBuyNow ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBuyNow(p, 1);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#C59B38]/20 hover:bg-[#C59B38]/35 text-[#0F291E] dark:text-[#E2BC5B] border border-[#C59B38]/50 rounded-xl text-xs font-bold transition-colors"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>{isAm ? 'አሁን ግዛ' : 'Buy Now'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChat(p);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#EFEAE0] dark:bg-[#1A2620] text-[#0F291E] dark:text-white rounded-xl text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{isAm ? 'ውይይት' : 'Inquire'}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {m.sellerPhone ? (
                        <a
                          href={`tel:${m.sellerPhone}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            notify(`Calling ${m.sellerName} at ${m.sellerPhone}`);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-[#EFEAE0] dark:bg-[#1A2620] hover:bg-[#DDD5C4] dark:hover:bg-[#223028] text-[#0F291E] dark:text-white rounded-lg text-[11px] font-semibold transition-colors"
                        >
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{isAm ? 'ደውል' : 'Call Seller'}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            _onSelectProduct(p);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-[#EFEAE0] dark:bg-[#1A2620] text-[#0F291E] dark:text-white rounded-lg text-[11px] font-semibold"
                        >
                          <Bike className="w-3 h-3" />
                          <span>{isAm ? 'ዝርዝር' : 'Specs'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenChat(p);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-[#EFEAE0] dark:bg-[#1A2620] hover:bg-[#DDD5C4] dark:hover:bg-[#223028] text-[#0F291E] dark:text-white rounded-lg text-[11px] font-semibold transition-colors"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>{isAm ? 'ውይይት' : 'Message'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* Missing Part Request Modal */}
      {showMissingModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setShowMissingModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-2xl p-6 space-y-4 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EAE4D7] dark:border-[#202E27] pb-3">
              <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm ? 'የጠፋ የሞተር መለዋወጫ መጠየቂያ' : 'Request a Missing Motorcycle or Spare Part'}
              </h3>
              <button
                type="button"
                onClick={() => setShowMissingModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1A2620]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitMissingPart} className="space-y-3">
              <input
                required
                value={missingForm.part_name}
                onChange={(e) => setMissingForm({ ...missingForm, part_name: e.target.value })}
                placeholder="Part or Motorcycle Needed * (e.g. Bajaj Boxer BM150 Piston Kit)"
                className="w-full px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={missingForm.oem_number}
                  onChange={(e) => setMissingForm({ ...missingForm, oem_number: e.target.value })}
                  placeholder="OEM Part # (Optional)"
                  className="px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl font-mono"
                />
                <input
                  value={missingForm.bike_brand}
                  onChange={(e) => setMissingForm({ ...missingForm, bike_brand: e.target.value })}
                  placeholder="Brand (Bajaj, TVS, Lifan)"
                  className="px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl"
                />
                <input
                  value={missingForm.bike_model}
                  onChange={(e) => setMissingForm({ ...missingForm, bike_model: e.target.value })}
                  placeholder="Model (e.g. Boxer 150 / HLX 125)"
                  className="px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl"
                />
                <input
                  value={missingForm.city}
                  onChange={(e) => setMissingForm({ ...missingForm, city: e.target.value })}
                  placeholder="Your City (e.g. Addis Ababa)"
                  className="px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl"
                />
                <input
                  required
                  value={missingForm.buyer_name}
                  onChange={(e) => setMissingForm({ ...missingForm, buyer_name: e.target.value })}
                  placeholder="Your Name *"
                  className="px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl"
                />
                <input
                  required
                  value={missingForm.buyer_phone}
                  onChange={(e) => setMissingForm({ ...missingForm, buyer_phone: e.target.value })}
                  placeholder="Phone (+251...) *"
                  className="px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl font-mono"
                />
              </div>
              <input
                type="number"
                min={0}
                value={missingForm.max_budget_etb}
                onChange={(e) => setMissingForm({ ...missingForm, max_budget_etb: e.target.value })}
                placeholder="Target Budget ETB (Optional)"
                className="w-full px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl font-mono"
              />
              <textarea
                rows={2}
                value={missingForm.notes}
                onChange={(e) => setMissingForm({ ...missingForm, notes: e.target.value })}
                placeholder="Notes, quantity needed, or mechanic workshop location..."
                className="w-full px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl"
              />
              <button
                type="submit"
                disabled={missingBusy}
                className="w-full py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] font-bold"
              >
                {missingBusy ? 'Submitting...' : 'Submit Missing Part Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
