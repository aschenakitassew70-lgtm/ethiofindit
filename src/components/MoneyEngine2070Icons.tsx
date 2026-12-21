import { Radar, TrendingUp, ArrowUpRight, Wallet } from 'lucide-react';
import { useState } from 'react';
import emblemImg from '../assets/images/money_engine_2070_emblem_1797761058848.jpg';
import heroImg from '../assets/images/money_engine_2070_hero_1797761059538.jpg';
import type { LanguageCode } from '../types/marketplace';

export const MONEY_ENGINE_IMAGES = {
  emblem: emblemImg,
  hero: heroImg,
};

export function MoneyEngine2070Icon({ className = 'w-6 h-6' }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md bg-[#0A0D10] border border-[#D4AF37]/70 text-[#F2CA52] ${className}`}
        aria-hidden="true"
      >
        <Radar className="w-[68%] h-[68%]" />
      </span>
    );
  }

  return (
    <img
      src={MONEY_ENGINE_IMAGES.emblem}
      alt="FINDIT MONEY ENGINE 2070 emblem"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`rounded-md object-cover border border-[#D4AF37]/60 shadow-[0_0_10px_rgba(212,175,55,0.3)] ${className}`}
    />
  );
}

export function OpportunityRadarVisual({
  active = true,
  opportunitiesCount = 0,
  buyersCount = 0,
  suppliersCount = 0,
  compact = false,
}: {
  active?: boolean;
  opportunitiesCount?: number;
  buyersCount?: number;
  suppliersCount?: number;
  compact?: boolean;
}) {
  const sizeClass = compact ? 'w-32 h-32' : 'w-52 h-52 sm:w-64 sm:h-64';

  return (
    <div
      className={`relative ${sizeClass} rounded-full bg-[#06090D] border border-[#D4AF37]/45 shadow-[0_0_40px_rgba(56,189,248,0.16),inset_0_0_32px_rgba(212,175,55,0.14)] overflow-hidden shrink-0`}
      aria-label="Opportunity radar scanner"
    >
      {/* Concentric range rings */}
      <div className="absolute inset-4 rounded-full border border-[#38BDF8]/25" />
      <div className="absolute inset-9 rounded-full border border-[#D4AF37]/25" />
      <div className="absolute inset-14 rounded-full border border-[#10B981]/25" />

      {/* Crosshair axes */}
      <div className="absolute inset-x-0 top-1/2 h-px bg-[#38BDF8]/20" />
      <div className="absolute inset-y-0 left-1/2 w-px bg-[#38BDF8]/20" />

      {/* Rotating radar sweep (respects prefers-reduced-motion) */}
      {active && (
        <div
          className="absolute inset-0 rounded-full motion-safe:animate-[spin_7s_linear_infinite]"
          style={{
            background:
              'conic-gradient(from 0deg, rgba(56,189,248,0.0) 0deg, rgba(56,189,248,0.0) 275deg, rgba(16,185,129,0.22) 332deg, rgba(242,202,82,0.52) 356deg, rgba(242,202,82,0.0) 360deg)',
          }}
        />
      )}

      {/* Real-count signal dots (only lit when real DB count > 0) */}
      <span
        title={`Opportunities: ${opportunitiesCount}`}
        className={`absolute top-[26%] right-[28%] w-2.5 h-2.5 rounded-full ${
          opportunitiesCount > 0
            ? 'bg-[#F2CA52] shadow-[0_0_12px_rgba(242,202,82,0.9)] motion-safe:animate-pulse'
            : 'bg-[#F2CA52]/25'
        }`}
      />
      <span
        title={`Buyers: ${buyersCount}`}
        className={`absolute bottom-[30%] left-[24%] w-2.5 h-2.5 rounded-full ${
          buyersCount > 0
            ? 'bg-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.9)] motion-safe:animate-pulse'
            : 'bg-[#38BDF8]/25'
        }`}
      />
      <span
        title={`Suppliers: ${suppliersCount}`}
        className={`absolute bottom-[24%] right-[32%] w-2.5 h-2.5 rounded-full ${
          suppliersCount > 0
            ? 'bg-[#10B981] shadow-[0_0_12px_rgba(16,185,129,0.9)] motion-safe:animate-pulse'
            : 'bg-[#10B981]/25'
        }`}
      />

      {/* Center hub */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-11 h-11 rounded-full bg-[#090D12] border border-[#D4AF37]/75 flex flex-col items-center justify-center text-center shadow-[0_0_18px_rgba(212,175,55,0.35)]">
          <span className="font-mono text-[9px] font-bold tracking-widest text-[#F2CA52] leading-none">
            2070
          </span>
          <span className="font-mono text-[7px] text-[#38BDF8] leading-tight mt-0.5">
            {opportunitiesCount > 0 ? `${opportunitiesCount} SIG` : 'READY'}
          </span>
        </div>
      </div>
    </div>
  );
}

export function MoneyEngine2070PromoCard({
  language = 'en',
  onOpenPortal,
}: {
  language?: LanguageCode;
  onOpenPortal: (initialTab?: 'mission' | 'revenue') => void;
}) {
  const isAm = language === 'am';

  return (
    <section
      aria-label="FINDIT MONEY ENGINE 2070"
      className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-[#05070A] text-[#F7F3E8] shadow-[0_24px_70px_-24px_rgba(0,0,0,0.65)]"
    >
      {/* Background trade corridor artwork */}
      <img
        src={MONEY_ENGINE_IMAGES.hero}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#05070A] via-[#05070A]/90 to-[#05070A]/65 pointer-events-none"
      />

      <div className="relative z-10 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 max-w-2xl">
          <MoneyEngine2070Icon className="w-14 h-14 sm:w-16 sm:h-16 shrink-0" />
          <div>
            <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#38BDF8] uppercase mb-1">
              {isAm ? 'የ15 ዘርፎች ንግድ እና ገቢ ራዳር' : '15 Sectors · Verified Revenue Architecture'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              FINDIT <span className="text-[#F2CA52]">MONEY ENGINE</span> 2070
            </h2>
            <p className="mt-1.5 text-sm sm:text-[15px] text-[#C8D4DE] leading-relaxed">
              {isAm
                ? 'ዕድሎችን ያግኙ። ሰዎችን ያገናኙ። ገቢ ያመንጩ።'
                : 'Discover opportunities. Connect people. Generate revenue.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono text-[#94A8B8]">
              <span className="text-[#F2CA52]">MISSION 001: FIRST REAL BIRR</span>
              <span className="text-[#10B981]">ZERO FAKE REVENUE</span>
              <span>10 SHARED-QUEUE WORKERS</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenPortal('mission')}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C354] text-[#05070A] font-extrabold text-xs sm:text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>{isAm ? 'ገንዘብ ማግኘት ጀምር' : 'START FINDING MONEY'}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => onOpenPortal('revenue')}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#38BDF8]/60 bg-[#0A131C]/85 hover:border-[#F2CA52] text-[#E6F4FF] font-bold text-xs sm:text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wallet className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{isAm ? 'የእኔ ገቢ' : 'MY REVENUE'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
