import { ArrowRight, Cog, ShieldCheck, Truck, Wrench } from 'lucide-react';
import { useState } from 'react';
import emblemImg from '../assets/images/arba_minch_parts_emblem_1797759615239.jpg';
import hubImg from '../assets/images/arba_minch_wholesale_hub_1797759614788.jpg';
import electricalImg from '../assets/images/moto_electrical_helmets_1797759614615.jpg';
import powertrainImg from '../assets/images/moto_powertrain_spares_1797759613743.jpg';
import type { LanguageCode } from '../types/marketplace';

export const ARBA_MINCH_PARTS_IMAGES = {
  emblem: emblemImg,
  hub: hubImg,
  powertrain: powertrainImg,
  electrical: electricalImg,
};

export function ArbaMinchPartsIcon({
  className = 'w-4 h-4',
}: {
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={`${className} inline-flex items-center justify-center rounded-md bg-[#0F291E] text-[#E2BC5B] shrink-0`}
        aria-hidden="true"
      >
        <Cog className="w-3/4 h-3/4" />
      </span>
    );
  }

  return (
    <img
      src={emblemImg}
      alt="Motor Parts & Accessories"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-md object-cover border border-[#C59B38]/40 shrink-0`}
    />
  );
}

interface ArbaMinchPartsPromoCardProps {
  language: LanguageCode;
  onOpenPortal: (initialTab?: 'catalog' | 'compatibility' | 'delivery' | 'wholesale' | 'admin') => void;
}

export function ArbaMinchPartsPromoCard({
  language,
  onOpenPortal,
}: ArbaMinchPartsPromoCardProps) {
  const isAm = language === 'am';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6" aria-label="Arba Minch Motor Parts Distribution">
      <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#111915] border border-[#DDD5C4] dark:border-[#24342C] grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-[300px] bg-[#0F291E]">
          <img
            src={hubImg}
            alt="Arba Minch Motorcycle Spare Parts Distribution Hub"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08120D]/80 via-[#08120D]/20 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-center gap-3">
            <ArbaMinchPartsIcon className="w-11 h-11 rounded-lg border-2 border-[#C59B38]" />
            <div className="text-[#FAF8F3] min-w-0">
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#E2BC5B]">
                {isAm ? 'አርባ ምንጭ ማከፋፈያ ማዕከል' : 'ARBA MINCH · SOUTHERN ETHIOPIA'}
              </p>
              <p className="font-display text-sm sm:text-base font-bold truncate">
                {isAm ? 'የሞተር ሳይክል መለዋወጫዎች ጅምላ እና ችርቻሮ' : 'Wholesale · Retail · Importer Hub'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-[11px] font-mono uppercase tracking-widest text-[#9E7823] dark:text-[#E2BC5B]">
              {isAm ? 'FINDIT MOTOR PARTS · 50 ምድቦች' : 'MOTOR PARTS & ACCESSORIES · /MOTOR-EXCHANGE/PARTS'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3] leading-tight">
              {isAm
                ? 'ለባጃጅ፣ ቲቪኤስ፣ ያማሃ፣ ሆንዳ፣ ሱዙኪ፣ ሊፋን እና ኤሌክትሪክ ሞተሮች'
                : 'Arba Minch Motorcycle Spare Parts Distribution'}
            </h2>
            <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD] max-w-2xl leading-relaxed">
              {isAm
                ? '1,050+ የተረጋገጡ መለዋወጫ SKUs በ50 ምድቦች፣ የ3-ደረጃ ዋጋ (ጅምላ፣ ነጋዴ፣ ችርቻሮ)፣ የመጋዘን ቁጥጥር እና ወደ 10 የደቡብ ኢትዮጵያ ከተሞች መላኪያ።'
                : 'Search 1,050+ distinct OEM and aftermarket SKUs across 50 categories. Built for mechanics, retailers, fleets, and everyday riders with 3-tier pricing, verified model fitment, and transparent stock tracking.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#ECE6DA] dark:border-[#24342C]">
              <div className="flex items-start gap-2.5 pt-2">
                <Wrench className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {isAm ? 'የተረጋገጠ ተስማሚነት' : 'Verified Fitment'}
                  </p>
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    {isAm ? '7 የሞተር ብራንዶች' : 'Bajaj, TVS, Yamaha, Honda & EV'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 pt-2">
                <ShieldCheck className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {isAm ? '3-ደረጃ የዋጋ ስርዓት' : '3-Level Pricing'}
                  </p>
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    {isAm ? 'ጅምላ · ነጋዴ · ችርቻሮ' : 'Wholesale, reseller & retail'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 pt-2">
                <Truck className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {isAm ? '10 የክልል መዳረሻዎች' : '10 Southern Routes'}
                  </p>
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    {isAm ? 'ከአርባ ምንጭ እስከ አዲስ አበባ' : 'Arba Minch, Konso, Sodo & more'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenPortal('catalog')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs sm:text-sm font-semibold hover:bg-[#173D2D] dark:hover:bg-[#D4AA46] transition-colors cursor-pointer"
            >
              <span>{isAm ? 'መለዋወጫዎችን ይመልከቱ' : 'Browse Parts Catalog'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenPortal('compatibility')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4F0E7] dark:bg-[#1A241F] text-[#0F291E] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] text-xs sm:text-sm font-semibold hover:border-[#C59B38] transition-colors cursor-pointer"
            >
              <span>{isAm ? 'ተስማሚነት ያረጋግጡ' : 'Fitment Checker'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPortal('wholesale')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#131B17] text-[#0F291E] dark:text-[#E2BC5B] border border-[#DDD5C4] dark:border-[#24342C] text-xs sm:text-sm font-semibold hover:border-[#C59B38] transition-colors cursor-pointer"
            >
              <span>{isAm ? 'የጅምላ መለያ' : 'Wholesale Portal'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
