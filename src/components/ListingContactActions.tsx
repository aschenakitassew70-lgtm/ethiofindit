import { BadgeCheck, MessageSquare, Phone, Send } from 'lucide-react';
import { getMarketplaceDict } from '../lib/marketplaceI18n';
import { buildCallHref, buildSmsHref, buildTelegramHref } from '../lib/supabase';
import type { LanguageCode } from '../types/marketplace';

interface VerifiedSellerBadgeProps {
  verified?: boolean;
  language: LanguageCode;
  compact?: boolean;
  className?: string;
}

export function VerifiedSellerBadge({
  verified,
  language,
  compact = false,
  className = '',
}: VerifiedSellerBadgeProps) {
  if (!verified) return null;
  const dict = getMarketplaceDict(language);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${className}`}
      title={dict.verifiedSeller}
    >
      <BadgeCheck className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      <span>{dict.verifiedSeller}</span>
    </span>
  );
}

interface ListingContactActionsProps {
  phone?: string | null;
  telegramHandle?: string | null;
  listingTitle: string;
  priceLabel?: string;
  language: LanguageCode;
  compact?: boolean;
  stopPropagation?: boolean;
  className?: string;
}

export function ListingContactActions({
  phone,
  telegramHandle,
  listingTitle,
  priceLabel,
  language,
  compact = false,
  stopPropagation = false,
  className = '',
}: ListingContactActionsProps) {
  const dict = getMarketplaceDict(language);
  const inquiryText =
    language === 'am'
      ? `ሰላም! ስለ "${listingTitle}"${priceLabel ? ` (${priceLabel})` : ''} በethiofindit.com ላይ አይቼ መጠየቅ ፈልጌ ነበር። አለ?`
      : `Selam! I saw "${listingTitle}"${priceLabel ? ` (${priceLabel})` : ''} on ethiofindit.com. Is it still available?`;

  const callHref = buildCallHref(phone);
  const smsHref = buildSmsHref(phone, inquiryText);
  const tgHref = buildTelegramHref(telegramHandle || phone, inquiryText);

  const handleClick = (e: React.MouseEvent) => {
    if (stopPropagation) e.stopPropagation();
  };

  const btnBase = compact
    ? 'inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap'
    : 'inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap';

  return (
    <div className={`flex items-center gap-1.5 ${className}`} onClick={handleClick}>
      <a
        href={callHref}
        onClick={handleClick}
        aria-label={`${dict.callSeller} ${listingTitle}`}
        className={`${btnBase} bg-[#0F291E] text-[#FAF8F3] hover:bg-[#173D2D] dark:bg-[#C59B38] dark:text-[#0C120F] dark:hover:opacity-90`}
      >
        <Phone className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
        <span>{dict.callSeller}</span>
      </a>
      <a
        href={smsHref}
        onClick={handleClick}
        aria-label={`${dict.smsSeller} ${listingTitle}`}
        className={`${btnBase} border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#EFEAE0] dark:hover:bg-[#1D2A24]`}
      >
        <MessageSquare className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
        <span>{dict.smsSeller}</span>
      </a>
      <a
        href={tgHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleClick}
        aria-label={`${dict.telegramSeller} ${listingTitle}`}
        className={`${btnBase} border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20`}
      >
        <Send className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
        <span>{dict.telegramSeller}</span>
      </a>
    </div>
  );
}
