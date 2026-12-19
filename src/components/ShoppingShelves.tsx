import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Heart,
  MapPin,
  Package,
  ShoppingCart,
} from 'lucide-react';
import { formatMoney, formatPriceOrCall, getSafeImageUrl } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

interface MarketplaceProductCardProps {
  product: Product;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  isSaved: boolean;
  onToggleWishlist: () => void;
  onSelect: () => void;
  onAddToCart: () => void;
  compact?: boolean;
}

/**
 * Clean, photo-first product card inspired by Amazon & Jiji.
 * Prioritizes real product photography, crisp price typography, quiet unboxed metadata,
 * verified availability, and a clear View Product action.
 */
export function MarketplaceProductCard({
  product,
  language,
  currency,
  rates,
  isSaved,
  onToggleWishlist,
  onSelect,
  onAddToCart,
  compact = false,
}: MarketplaceProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeImg = getSafeImageUrl(product.image_url);
  const isAm = language === 'am';
  const displayTitle = isAm && product.title_am ? product.title_am : product.title;

  const hasDiscount =
    Number(product.old_price_etb) > 0 &&
    Number(product.price_etb) > 0 &&
    Number(product.old_price_etb) > Number(product.price_etb);
  const discountPct = hasDiscount
    ? Math.round(((Number(product.old_price_etb) - Number(product.price_etb)) / Number(product.old_price_etb)) * 100)
    : 0;

  const inStock = product.is_digital || product.stock > 0;
  const metaParts = [product.city, product.seller_name].filter(Boolean);

  return (
    <article className="group bg-white dark:bg-[#131B17] border border-[#E6E0D3] dark:border-[#24342C] hover:border-[#0F291E]/45 dark:hover:border-[#C59B38]/60 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:shadow-md">
      <div
        onClick={onSelect}
        className="relative aspect-[4/3] bg-[#F5F2EB] dark:bg-[#19231E] overflow-hidden cursor-pointer"
      >
        {safeImg && !imgFailed ? (
          <img
            src={safeImg}
            alt={displayTitle}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#F3EFE6] dark:bg-[#19231E] text-[#6B736E] dark:text-[#98A69E] gap-1.5">
            <Package className="w-7 h-7 opacity-60" />
            <span className="text-[11px] font-medium">
              {isAm ? 'ፎቶ በመጫን ላይ' : 'Photo pending'}
            </span>
          </div>
        )}

        {hasDiscount && discountPct >= 3 && (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-[#0F291E] text-[#FAF8F3] text-[10px] font-mono font-bold tabular-nums">
            -{discountPct}%
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist();
          }}
          aria-label={isSaved ? 'Remove from saved' : 'Save product'}
          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-xs border transition-colors cursor-pointer ${
            isSaved
              ? 'bg-[#0F291E] dark:bg-[#C59B38] border-[#0F291E] dark:border-[#C59B38] text-[#E2BC5B] dark:text-[#0C120F]'
              : 'bg-white/90 dark:bg-[#131B17]/85 border-black/10 dark:border-white/15 text-[#4D5550] dark:text-[#D3DDD7] hover:text-[#0F291E] dark:hover:text-white'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className={`${compact ? 'p-2.5 sm:p-3 gap-1.5' : 'p-3 sm:p-3.5 gap-2'} flex flex-col flex-1`}>
        <h3
          onClick={onSelect}
          className={`${
            compact ? 'text-[13px] sm:text-sm' : 'text-sm'
          } font-semibold text-[#161A18] dark:text-[#FAF8F3] leading-snug line-clamp-2 cursor-pointer hover:text-[#0F291E] dark:hover:text-[#E2BC5B] transition-colors min-h-[2.4em]`}
        >
          {displayTitle}
        </h3>

        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span
            className={`${
              compact ? 'text-sm sm:text-base' : 'text-[15px] sm:text-[17px]'
            } font-mono font-extrabold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums leading-tight`}
          >
            {formatPriceOrCall(product.price_etb, currency, rates, language)}
          </span>
          {hasDiscount && (
            <span className="font-mono text-[11px] text-[#7D8580] line-through tabular-nums">
              {formatMoney(product.old_price_etb as number, currency, rates)}
            </span>
          )}
        </div>

        <p className="text-[11px] text-[#5A635D] dark:text-[#A2B0A8] flex items-center gap-1 truncate">
          <MapPin className="w-3 h-3 shrink-0 text-[#9E7823] dark:text-[#E2BC5B]" />
          <span className="truncate">{metaParts.join(' · ')}</span>
        </p>

        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A635D] dark:text-[#A2B0A8]">
          <span className="truncate">
            {inStock
              ? product.is_digital
                ? isAm ? 'ዲጂታል ዝግጁ' : 'Digital delivery'
                : product.moq > 1
                  ? `MOQ ${product.moq}`
                  : isAm ? 'ዝግጁ' : 'In stock'
              : isAm ? 'አልቋል' : 'Out of stock'}
          </span>
          {product.seller_verified && (
            <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
              <BadgeCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAm ? 'የተረጋገጠ' : 'Verified'}</span>
            </span>
          )}
        </div>

        <div className="mt-auto pt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSelect}
            className="flex-1 px-2.5 py-2 text-[11px] sm:text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg hover:bg-[#193F2F] dark:hover:bg-[#D5AB47] transition-colors whitespace-nowrap cursor-pointer"
          >
            {isAm ? 'ይመልከቱ' : 'View Product'}
          </button>
          {Number(product.price_etb) > 0 && inStock && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToCart();
              }}
              aria-label={isAm ? 'ወደ ቅርጫት ጨምር' : 'Add to cart'}
              title={isAm ? 'ወደ ቅርጫት ጨምር' : 'Add to cart'}
              className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#19231E] text-[#0F291E] dark:text-[#E2BC5B] hover:border-[#0F291E] dark:hover:border-[#C59B38] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export interface ShoppingShelfSpec {
  id: string;
  titleEn: string;
  titleAm: string;
  items: Product[];
  actionLabelEn: string;
  actionLabelAm: string;
  onSeeAll: () => void;
  maxItems?: number;
}

interface DynamicShoppingShelvesProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  wishlistIds: number[];
  onToggleWishlist: (id: number) => void;
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  onFilterCategory: (slug: string) => void;
  onFilterOrigin: (origin: 'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved') => void;
  onFilterSort: (sort: string) => void;
  onFilterMaxPrice: (val: string) => void;
  onScrollToCatalog: () => void;
}

function createdTimestamp(p: Product): number {
  const raw = p.created_at || '';
  const parsed = new Date(raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function byCategories(products: Product[], slugs: string[]): Product[] {
  const set = new Set(slugs.map((s) => s.toLowerCase()));
  return products.filter((p) => set.has((p.category_slug || '').toLowerCase()));
}

function uniqueById(items: Product[], maxCount: number): Product[] {
  const seen = new Set<number>();
  const out: Product[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= maxCount) break;
  }
  return out;
}

function preferWithImages(items: Product[]): Product[] {
  return [...items].sort((a, b) => {
    const aHas = a.image_url && a.image_url.trim() ? 1 : 0;
    const bHas = b.image_url && b.image_url.trim() ? 1 : 0;
    if (bHas !== aHas) return bHas - aHas;
    return createdTimestamp(b) - createdTimestamp(a) || b.id - a.id;
  });
}

/**
 * Renders the 13 requested dynamic shopping shelves directly from live approved inventory.
 * Automatically hides any section that has 0 real matching products (never fabricates items).
 */
export function DynamicShoppingShelves({
  products,
  language,
  currency,
  rates,
  wishlistIds,
  onToggleWishlist,
  onSelectProduct,
  onAddToCart,
  onFilterCategory,
  onFilterOrigin,
  onFilterSort,
  onFilterMaxPrice,
  onScrollToCatalog,
}: DynamicShoppingShelvesProps) {
  const isAm = language === 'am';

  const shelves = useMemo<ShoppingShelfSpec[]>(() => {
    if (products.length === 0) return [];

    const justAdded = uniqueById(
      [...products].sort((a, b) => {
        const aImg = a.image_url?.trim() ? 1 : 0;
        const bImg = b.image_url?.trim() ? 1 : 0;
        const tDiff = createdTimestamp(b) - createdTimestamp(a);
        if (Math.abs(tDiff) > 60000) return tDiff;
        if (bImg !== aImg) return bImg - aImg;
        return b.id - a.id;
      }),
      10
    );

    const trending = uniqueById(
      [...products].sort((a, b) => {
        const scoreA =
          (a.is_featured ? 1000 : 0) +
          (a.seller_verified ? 300 : 0) +
          (a.sales_count || 0) * 5 +
          (a.views || 0) +
          (a.image_url?.trim() ? 500 : 0);
        const scoreB =
          (b.is_featured ? 1000 : 0) +
          (b.seller_verified ? 300 : 0) +
          (b.sales_count || 0) * 5 +
          (b.views || 0) +
          (b.image_url?.trim() ? 500 : 0);
        return scoreB - scoreA;
      }),
      8
    );

    const discounted = products
      .filter((p) => Number(p.old_price_etb) > Number(p.price_etb) && Number(p.price_etb) > 0)
      .sort((a, b) => {
        const pctA = ((Number(a.old_price_etb) - Number(a.price_etb)) / Number(a.old_price_etb));
        const pctB = ((Number(b.old_price_etb) - Number(b.price_etb)) / Number(b.old_price_etb));
        return pctB - pctA;
      });
    const bestDeals = uniqueById(discounted, 8);

    const electronics = uniqueById(
      preferWithImages(byCategories(products, ['electronics-gadgets', 'unique-gadgets', 'office-equipment'])),
      8
    );
    const phonesComputers = uniqueById(
      preferWithImages(byCategories(products, ['smartphones-accessories', 'computers-technology'])),
      8
    );
    const vehicles = uniqueById(
      preferWithImages(byCategories(products, ['vehicles', 'automotive-motorcycle'])),
      8
    );
    const realEstate = uniqueById(preferWithImages(byCategories(products, ['real-estate'])), 8);
    const fashionBeauty = uniqueById(
      preferWithImages(byCategories(products, ['fashion-clothing', 'shoes-accessories', 'beauty-personal-care'])),
      8
    );
    const homeFurniture = uniqueById(
      preferWithImages(byCategories(products, ['home-appliances', 'furniture-interior', 'kitchen-household'])),
      8
    );
    const agriculture = uniqueById(
      preferWithImages(byCategories(products, ['agriculture-farming', 'coffee-spices'])),
      8
    );
    const wholesale = uniqueById(
      preferWithImages(
        products.filter(
          (p) => p.category_slug === 'wholesale-bulk' || (p.wholesale_price_etb !== null && p.wholesale_price_etb > 0) || p.moq > 1
        )
      ),
      8
    );
    const usedAndBudget = uniqueById(
      preferWithImages(
        products.filter((p) => {
          const cond = (p.condition || '').toLowerCase();
          const isUsed = cond.includes('used') || cond.includes('refurb') || cond.includes('like new');
          const isBudget = Number(p.price_etb) > 0 && Number(p.price_etb) <= 6000;
          return isUsed || isBudget;
        })
      ),
      8
    );
    const servicesOpportunities = uniqueById(
      preferWithImages(
        byCategories(products, [
          'local-services',
          'digital-products',
          'art-handmade',
          'industrial-equipment',
          'construction-materials',
          'toys-entertainment',
        ])
      ),
      8
    );

    const defs: ShoppingShelfSpec[] = [
      {
        id: 'just-added',
        titleEn: 'Just Added',
        titleAm: 'አሁን የገቡ ምርቶች',
        items: justAdded,
        actionLabelEn: 'See all new',
        actionLabelAm: 'ሁሉንም ይመልከቱ',
        onSeeAll: () => {
          onFilterCategory('All');
          onFilterOrigin('all');
          onFilterSort('newest');
          onScrollToCatalog();
        },
        maxItems: 10,
      },
      {
        id: 'trending',
        titleEn: 'Trending Products',
        titleAm: 'ተወዳጅ ምርቶች',
        items: trending,
        actionLabelEn: 'See trending',
        actionLabelAm: 'ሁሉንም ይመልከቱ',
        onSeeAll: () => {
          onFilterCategory('All');
          onFilterOrigin('all');
          onFilterSort('popular');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'best-deals',
        titleEn: 'Best Deals',
        titleAm: 'ምርጥ ቅናሾች',
        items: bestDeals,
        actionLabelEn: 'Browse deals',
        actionLabelAm: 'ቅናሾችን ይዩ',
        onSeeAll: () => {
          onFilterCategory('All');
          onFilterOrigin('all');
          onFilterSort('price_asc');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'electronics',
        titleEn: 'Electronics',
        titleAm: 'ኤሌክትሮኒክስ',
        items: electronics,
        actionLabelEn: 'Shop electronics',
        actionLabelAm: 'ሁሉንም ኤሌክትሮኒክስ',
        onSeeAll: () => {
          onFilterCategory('electronics-gadgets,unique-gadgets,office-equipment');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'phones-computers',
        titleEn: 'Phones & Computers',
        titleAm: 'ስልኮች እና ኮምፒውተሮች',
        items: phonesComputers,
        actionLabelEn: 'See all',
        actionLabelAm: 'ሁሉንም ይዩ',
        onSeeAll: () => {
          onFilterCategory('smartphones-accessories,computers-technology');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'vehicles',
        titleEn: 'Vehicles & Motorcycles',
        titleAm: 'መኪኖች እና ሞተርሳይክሎች',
        items: vehicles,
        actionLabelEn: 'All vehicles',
        actionLabelAm: 'ሁሉንም ተሽከርካሪዎች',
        onSeeAll: () => {
          onFilterCategory('vehicles,automotive-motorcycle');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'real-estate',
        titleEn: 'Houses & Real Estate',
        titleAm: 'ቤቶች እና ሪል እስቴት',
        items: realEstate,
        actionLabelEn: 'All properties',
        actionLabelAm: 'ሁሉንም ቤቶች',
        onSeeAll: () => {
          onFilterCategory('real-estate');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'fashion-beauty',
        titleEn: 'Fashion & Beauty',
        titleAm: 'ፋሽን እና ውበት',
        items: fashionBeauty,
        actionLabelEn: 'Shop fashion',
        actionLabelAm: 'ሁሉንም ፋሽን',
        onSeeAll: () => {
          onFilterCategory('fashion-clothing,shoes-accessories,beauty-personal-care');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'home-furniture',
        titleEn: 'Home & Furniture',
        titleAm: 'ቤት እና የቤት እቃዎች',
        items: homeFurniture,
        actionLabelEn: 'Shop home',
        actionLabelAm: 'ሁሉንም ይዩ',
        onSeeAll: () => {
          onFilterCategory('home-appliances,furniture-interior,kitchen-household');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'agriculture',
        titleEn: 'Agriculture',
        titleAm: 'ግብርና እና ቡና',
        items: agriculture,
        actionLabelEn: 'Shop agriculture',
        actionLabelAm: 'ሁሉንም ይዩ',
        onSeeAll: () => {
          onFilterCategory('agriculture-farming,coffee-spices');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'wholesale',
        titleEn: 'Wholesale',
        titleAm: 'ጅምላ ሽያጭ',
        items: wholesale,
        actionLabelEn: 'See wholesale',
        actionLabelAm: 'ሁሉንም ጅምላ',
        onSeeAll: () => {
          onFilterCategory('All');
          onFilterOrigin('wholesale');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'used-budget',
        titleEn: 'Used & Budget Finds',
        titleAm: 'ተመጣጣኝ ዋጋ እና ያገለገሉ',
        items: usedAndBudget,
        actionLabelEn: 'Under 6,000 ETB',
        actionLabelAm: 'ከ6,000 ብር በታች',
        onSeeAll: () => {
          onFilterCategory('All');
          onFilterOrigin('all');
          onFilterMaxPrice('6000');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
      {
        id: 'services-opportunities',
        titleEn: 'Services & Opportunities',
        titleAm: 'አገልግሎቶች እና እድሎች',
        items: servicesOpportunities,
        actionLabelEn: 'Explore more',
        actionLabelAm: 'ተጨማሪ ይዩ',
        onSeeAll: () => {
          onFilterCategory('local-services,digital-products,art-handmade,industrial-equipment,construction-materials');
          onScrollToCatalog();
        },
        maxItems: 8,
      },
    ];

    // Never display empty sections — only real inventory
    return defs.filter((s) => s.items.length > 0);
  }, [
    products,
    onFilterCategory,
    onFilterOrigin,
    onFilterSort,
    onFilterMaxPrice,
    onScrollToCatalog,
  ]);

  if (shelves.length === 0) return null;

  return (
    <div className="space-y-8 sm:space-y-10">
      {shelves.map((shelf, shelfIdx) => {
        const isHeroShelf = shelfIdx === 0;
        const gridColsClass = isHeroShelf
          ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';
        const displayItems = shelf.items.slice(0, shelf.maxItems || 8);

        return (
          <section
            key={shelf.id}
            id={`shelf-${shelf.id}`}
            className="max-w-7xl mx-auto px-3 sm:px-6 space-y-3"
          >
            <div className="flex items-end justify-between gap-3 border-b border-[#EAE4D8] dark:border-[#202E27] pb-2.5">
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3] truncate">
                  {isAm ? shelf.titleAm : shelf.titleEn}
                </h2>
                <span className="text-xs font-mono text-[#6B736E] dark:text-[#98A69E] tabular-nums shrink-0">
                  {shelf.items.length}
                </span>
              </div>
              <button
                type="button"
                onClick={shelf.onSeeAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isAm ? shelf.actionLabelAm : shelf.actionLabelEn}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className={`grid ${gridColsClass} gap-2.5 sm:gap-4`}>
              {displayItems.map((product) => (
                <MarketplaceProductCard
                  key={`${shelf.id}-${product.id}`}
                  product={product}
                  language={language}
                  currency={currency}
                  rates={rates}
                  isSaved={wishlistIds.includes(product.id)}
                  onToggleWishlist={() => onToggleWishlist(product.id)}
                  onSelect={() => onSelectProduct(product)}
                  onAddToCart={() => onAddToCart(product)}
                  compact
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
