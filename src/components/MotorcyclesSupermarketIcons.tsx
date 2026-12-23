import { ArrowRight, Bot, Cog, ShieldCheck, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { safeFetchJson } from '../lib/safeFetch';
import type { LanguageCode } from '../types/marketplace';

export const IMG_MOTOR_3D_ICON = '/src/assets/images/motorcycles_3d_icon_1797757703148.jpg';
export const IMG_SPARE_PARTS_SUPERMARKET = '/src/assets/images/spare_parts_supermarket_1797757705002.jpg';
export const IMG_MOTOR_PROMO_BANNER = '/src/assets/images/motorcycles_promo_banner_1797757705498.jpg';
export const IMG_CHATGPT_INVENTORY_EMBLEM = '/src/assets/images/chatgpt_inventory_emblem_1797757706458.jpg';

export function MotorcyclesPartsGlowingIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="mxBlueMetal" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0D1626" />
          <stop offset="50%" stopColor="#172A47" />
          <stop offset="100%" stopColor="#0A101B" />
        </linearGradient>
        <linearGradient id="mxSilver" x1="6" y1="6" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="9" fill="url(#mxBlueMetal)" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="11" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.2" strokeDasharray="3 2" />
      <path
        d="M8.5 23.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0Zm12 0a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0Z"
        stroke="url(#mxSilver)"
        strokeWidth="1.8"
      />
      <path
        d="M12 23.5h5.2l4.3-7.5h3.2M14 14.5h4.5l2 3M23.5 14l2.2 2.2M10 18.5l4.2-2.2 3.2 2.4"
        stroke="url(#mxSilver)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChatGptInventoryAgentIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="cgptBg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#07191A" />
          <stop offset="100%" stopColor="#0D2C2B" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="9" fill="url(#cgptBg)" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#2DD4BF" strokeOpacity="0.65" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="8.5" stroke="#5EEAD4" strokeWidth="1.5" />
      <path
        d="M18 6.5v3M18 26.5v3M6.5 18h3M26.5 18h3M9.9 9.9l2.1 2.1M24 24l2.1 2.1M26.1 9.9 24 12M12 24l-2.1 2.1"
        stroke="#2DD4BF"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="3.2" fill="#5EEAD4" />
    </svg>
  );
}

interface MotorcyclesHomepagePromoCardProps {
  language: LanguageCode;
  onOpenSupermarket: () => void;
  onOpenInventoryManager: () => void;
  onOpenMotorExchange: () => void;
  onOpenPartsUniverse?: () => void;
  onOpenJijiScout?: () => void;
}

export function MotorcyclesHomepagePromoCard({
  language,
  onOpenSupermarket,
  onOpenInventoryManager,
  onOpenMotorExchange,
  onOpenPartsUniverse,
  onOpenJijiScout,
}: MotorcyclesHomepagePromoCardProps) {
  const isAm = language === 'am';
  const [counts, setCounts] = useState<{
    catalog: number;
    offers: number;
    categories: number;
    manufacturers: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    safeFetchJson<{
      metrics?: {
        totalCatalogProducts?: number;
        supplierOffersApproved?: number;
        categoriesCount?: number;
        manufacturersCount?: number;
      };
    }>('/api/motor-supermarket/overview').then((res) => {
      if (!active || !res.ok || !res.data?.metrics) return;
      const m = res.data.metrics;
      setCounts({
        catalog: Number(m.totalCatalogProducts || 0),
        offers: Number(m.supplierOffersApproved || 0),
        categories: Number(m.categoriesCount || 30),
        manufacturers: Number(m.manufacturersCount || 19),
      });
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="motorcycles-spare-parts-department"
      aria-label="MOTORCYCLES & SPARE PARTS Department"
      className="max-w-7xl mx-auto px-4 sm:px-6"
    >
      <div className="relative overflow-hidden rounded-3xl bg-[#070B12] border border-[#2F8EFF]/45 shadow-2xl text-[#E8EFF8]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Narrative & 3D Emblem */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 relative z-10">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenSupermarket}
                  className="w-14 h-14 rounded-2xl overflow-hidden border border-[#38BDF8]/60 shadow-lg shrink-0 hover:scale-105 transition-transform cursor-pointer bg-[#0B1220]"
                >
                  <img
                    src={IMG_MOTOR_3D_ICON}
                    alt="MOTORCYCLES & SPARE PARTS 3D Emblem"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#52A4FF]">
                    <Cog className="w-3.5 h-3.5" />
                    <span>
                      {isAm
                        ? 'የኢትዮጵያ ዋና የሞተርሳይክል እና መለዋወጫ ሱፐርማርኬት'
                        : 'PERMANENT DEPARTMENT · ETHIOPIA INFINITY INVENTORY'}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    MOTORCYCLES &amp; SPARE PARTS
                  </h2>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#B8C7DC] max-w-2xl leading-relaxed">
                {isAm
                  ? 'ለባጃጅ ቦክሰር፣ ቲቪኤስ አፓቼ፣ ሆንዳ፣ ያማሃ፣ ሱዙኪ፣ KTM፣ BMW እና ኤሌክትሪክ ሞተሮች 30 የመለዋወጫ ምድቦችን እና ከ18 በላይ አምራቾችን የያዘ የመስመር ላይ ሱፐርማርኬት።'
                  : 'Complete online motorcycle & OEM spare-parts supermarket across 30 specialized categories and 19 manufacturers — built for Bajaj Boxer, TVS Apache/HLX, Honda, Yamaha, Suzuki, KTM, BMW, Royal Enfield, Lifan & electric fleets.'}
              </p>

              {/* Separated Inventory Transparency Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                  <p className="text-[10px] font-mono uppercase text-[#88A2C6]">Catalog Specs</p>
                  <p className="text-base sm:text-lg font-bold font-mono text-white tabular-nums">
                    {counts ? counts.catalog.toLocaleString('en-US') : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                  <p className="text-[10px] font-mono uppercase text-[#88A2C6]">Part Categories</p>
                  <p className="text-base sm:text-lg font-bold font-mono text-[#52A4FF] tabular-nums">
                    {counts ? counts.categories : 30}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
                  <p className="text-[10px] font-mono uppercase text-[#88A2C6]">Manufacturers</p>
                  <p className="text-base sm:text-lg font-bold font-mono text-white tabular-nums">
                    {counts ? counts.manufacturers : 19}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-emerald-400/25 px-3 py-2">
                  <p className="text-[10px] font-mono uppercase text-emerald-300">Verified Offers</p>
                  <p className="text-base sm:text-lg font-bold font-mono text-emerald-300 tabular-nums">
                    {counts ? counts.offers.toLocaleString('en-US') : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Action Launchers */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSupermarket}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2F8EFF] hover:bg-[#52A4FF] text-[#05080D] text-xs sm:text-sm font-extrabold shadow-lg transition-all cursor-pointer"
              >
                <Wrench className="w-4 h-4" />
                <span>{isAm ? 'ሱፐርማርኬቱን ይክፈቱ (30 ምድቦች)' : 'OPEN SPARE PARTS SUPERMARKET'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenMotorExchange}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-bold transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#52A4FF]" />
                <span>{isAm ? 'ሙሉ ሞተርሳይክሎች (Motor Exchange)' : 'Motorcycles Showroom'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenInventoryManager}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0D2C2B] hover:bg-[#133E3C] border border-teal-400/45 text-teal-200 text-xs font-bold transition-all cursor-pointer"
              >
                <Bot className="w-4 h-4 text-teal-300" />
                <span>CHATGPT INVENTORY AGENT</span>
              </button>

              {onOpenPartsUniverse && (
                <button
                  type="button"
                  onClick={onOpenPartsUniverse}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#C5A059] hover:bg-[#DFC48C] text-[#0B100D] text-xs font-bold transition-all cursor-pointer"
                >
                  <Cog className="w-4 h-4" />
                  <span>{isAm ? 'ሞተር መለዋወጫ ዩኒቨርስ (12 ክፍሎች)' : 'Motor Parts Universe'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              {onOpenJijiScout && (
                <button
                  type="button"
                  onClick={onOpenJijiScout}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#101713] hover:bg-[#18251E] border border-[#6FB5AC]/45 text-[#6FB5AC] text-xs font-bold transition-all cursor-pointer"
                >
                  <span>{isAm ? 'የሞተርሳይክል ስካውት (30 ቀን)' : 'Live Motorcycle Scout'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Dual-Artwork Visual Panel */}
          <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-[340px] grid grid-rows-2 border-t lg:border-t-0 lg:border-l border-white/10">
            <button
              type="button"
              onClick={onOpenSupermarket}
              className="relative overflow-hidden group text-left cursor-pointer"
            >
              <img
                src={IMG_MOTOR_PROMO_BANNER}
                alt="Futuristic Motorcycle & OEM Parts Showroom"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B12]/90 via-[#070B12]/25 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                <span className="text-xs font-bold text-white">Motorcycles &amp; OEM Parts Showcase</span>
                <span className="text-[10px] font-mono text-[#52A4FF] uppercase">Explore →</span>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenSupermarket}
              className="relative overflow-hidden group text-left border-t border-white/10 cursor-pointer"
            >
              <img
                src={IMG_SPARE_PARTS_SUPERMARKET}
                alt="Spare Parts Supermarket Shelves"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B12]/90 via-[#070B12]/25 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                <span className="text-xs font-bold text-white">30 Spare-Parts Supermarket Aisles</span>
                <span className="text-[10px] font-mono text-emerald-300 uppercase">ETB Wholesale &amp; Retail</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
