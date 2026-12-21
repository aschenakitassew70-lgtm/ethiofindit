import React, { useState } from 'react';
import { Briefcase, ArrowRight, PlusCircle, ShieldCheck, Globe2 } from 'lucide-react';
import emblemImg from '../assets/images/paid_tasks_emblem_1797810472347.jpg';
import bannerImg from '../assets/images/paid_tasks_banner_1797810473299.jpg';

export const PAID_TASKS_IMAGES = {
  emblem: emblemImg,
  banner: bannerImg,
} as const;

interface PaidTasksIconProps {
  size?: number;
  className?: string;
}

export const PaidTasksIcon: React.FC<PaidTasksIconProps> = ({ size = 24, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-emerald-500 to-amber-500 text-neutral-950 ${className}`}
      >
        <Briefcase size={Math.max(12, Math.round(size * 0.58))} strokeWidth={2.2} />
      </span>
    );
  }

  return (
    <img
      src={PAID_TASKS_IMAGES.emblem}
      alt="Paid Tasks & Jobs Hub"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`shrink-0 rounded-md object-cover border border-amber-400/40 ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

interface PaidTasksPromoCardProps {
  onOpenHub: () => void;
  onOpenUpload: () => void;
  compact?: boolean;
}

export const PaidTasksPromoCard: React.FC<PaidTasksPromoCardProps> = ({
  onOpenHub,
  onOpenUpload,
  compact = false,
}) => {
  const [bannerError, setBannerError] = useState(false);

  return (
    <section
      aria-label="Paid Tasks & Jobs Hub"
      className={`relative overflow-hidden rounded-xl border border-emerald-500/35 bg-[#08100d] text-white shadow-lg ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      {!bannerError && (
        <img
          src={PAID_TASKS_IMAGES.banner}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBannerError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060b09]/95 via-[#07120e]/85 to-[#060b09]/70" />

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <PaidTasksIcon size={compact ? 44 : 54} className="shadow-md shadow-emerald-950/60" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <span>Paid Tasks Hub</span>
              <span className="text-neutral-600">·</span>
              <span className="text-amber-300">Ethiopia &amp; Global Sites</span>
              <span className="text-neutral-600">·</span>
              <span className="text-neutral-300">Small Finder Fee</span>
            </div>
            <h3 className={`mt-1 font-extrabold tracking-tight text-white ${compact ? 'text-base' : 'text-lg sm:text-xl'}`}>
              Real Paid Tasks &amp; Jobs — Earn Online or Post Your Own Task
            </h3>
            <p className="mt-1 max-w-2xl text-xs sm:text-sm text-neutral-300">
              Direct links to 12 real Ethiopian &amp; global earning sites (Afriwork, BountyCore, Metbaber, Ethiojobs, Upwork, Fiverr &amp; more) plus local tasks uploaded with a small transparent commission.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-400">
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Globe2 size={12} /> 8 Ethiopia + 4 Global Platforms
              </span>
              <span className="text-neutral-700">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <ShieldCheck size={12} /> Zero Upfront Deposit Warning
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenHub}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-400 px-4 py-2.5 text-xs sm:text-sm font-bold text-neutral-950 transition hover:from-emerald-400 hover:to-emerald-300 cursor-pointer"
          >
            Browse Paid Tasks
            <ArrowRight size={15} />
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/10 px-4 py-2.5 text-xs sm:text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20 cursor-pointer"
          >
            <PlusCircle size={15} />
            Post a Task
          </button>
        </div>
      </div>
    </section>
  );
};
