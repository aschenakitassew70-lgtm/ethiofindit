import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Minus,
  Package,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SUPPORT_PHONE } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { ArbaMinchPartsAdminErp } from './ArbaMinchPartsAdminErp';
import { ARBA_MINCH_PARTS_IMAGES, ArbaMinchPartsIcon } from './ArbaMinchPartsIcons';

export type ArbaMinchTab = 'catalog' | 'compatibility' | 'delivery' | 'wholesale' | 'admin';

interface BasketItem {
  sku: string;
  slug: string;
  title: string;
  image_url?: string;
  physical_stock: number;
  level1_wholesale_etb: number;
  level2_reseller_etb: number;
  level3_retail_etb: number;
  qty: number;
}

interface ArbaMinchPartsPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates?: Record<string, number>;
  user: MarketplaceUser | null;
  authToken: string | null;
  initialTab?: ArbaMinchTab;
  initialProductSlug?: string | null;
  initialCitySlug?: string | null;
  onOpenAuth: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onBack: () => void;
}

function fmtPrice(etb: unknown, currency: CurrencyCode, rates?: Record<string, number>): string {
  const amount = Number(etb || 0);
  if (!Number.isFinite(amount) || amount <= 0) return 'Quote Required';
  if (currency === 'ETB' || !rates || !rates[currency]) {
    return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
  }
  const converted = amount * rates[currency];
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : `${currency} `;
  return `${sym}${converted.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

function cleanWaPhone(raw: string): string {
  return String(raw || '+251911000000').replace(/[^0-9]/g, '');
}

export function ArbaMinchPartsPortal({
  language,
  currency,
  rates,
  user,
  authToken,
  initialTab = 'catalog',
  initialProductSlug = null,
  initialCitySlug = null,
  onOpenAuth,
  onNotify,
  onBack,
}: ArbaMinchPartsPortalProps) {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<ArbaMinchTab>(
    initialCitySlug ? 'delivery' : initialTab,
  );
  const [overview, setOverview] = useState<any>(null);

  // Catalog state
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [makeFilter, setMakeFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortBy, setSortBy] = useState('featured');

  // Product detail modal
  const [detailSlug, setDetailSlug] = useState<string | null>(initialProductSlug);
  const [detailData, setDetailData] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Compatibility checker
  const [compatMake, setCompatMake] = useState('bajaj');
  const [compatModel, setCompatModel] = useState('all');
  const [compatYear, setCompatYear] = useState('');
  const [compatCat, setCompatCat] = useState('all');
  const [compatItems, setCompatItems] = useState<any[]>([]);
  const [loadingCompat, setLoadingCompat] = useState(false);

  // Order basket (wholesale/retail RFQ or stock order)
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [orderForm, setOrderForm] = useState({
    buyerName: user?.name || '',
    buyerPhone: user?.phone || '',
    buyerEmail: user?.email || '',
    accountUid: '',
    deliveryCity: initialCitySlug
      ? initialCitySlug.replace(/-/g, ' ')
      : 'Arba Minch',
    deliveryAddress: '',
    fulfillmentMethod: 'pickup' as 'pickup' | 'delivery',
    paymentMethod: 'telebirr_manual',
    allowBackorderQuote: true,
  });
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<any>(null);

  // Wholesale account
  const [myAccount, setMyAccount] = useState<any>(null);
  const [accountLookupPhone, setAccountLookupPhone] = useState('');
  const [wsForm, setWsForm] = useState({
    businessName: '',
    contactName: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    city: 'Arba Minch',
    customerType: 'mechanic',
    tinNumber: '',
    notes: '',
  });
  const [submittingWs, setSubmittingWs] = useState(false);

  // Order tracking & payment proof
  const [trackNumber, setTrackNumber] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<any>(null);
  const [loadingTrack, setLoadingTrack] = useState(false);
  const [proofRef, setProofRef] = useState('');
  const [proofNote, setProofNote] = useState('');

  useEffect(() => {
    if (initialProductSlug) setDetailSlug(initialProductSlug);
  }, [initialProductSlug]);

  useEffect(() => {
    if (initialCitySlug) {
      setActiveTab('delivery');
      const matched = (overview?.deliveryZones || []).find(
        (z: any) => z.city_slug === initialCitySlug,
      );
      if (matched) {
        setOrderForm((p) => ({ ...p, deliveryCity: matched.city_name }));
      }
    }
  }, [initialCitySlug, overview]);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/arba-minch-parts/overview');
      if (!res.ok) return;
      const json = await res.json();
      setOverview(json);
    } catch {
      // silent
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '18',
        q: searchQ,
        category: categoryFilter,
        make: makeFilter,
        quality: qualityFilter,
        stockFilter,
        sort: sortBy,
      });
      const res = await fetch(`/api/arba-minch-parts/catalog?${params.toString()}`);
      const json = await res.json();
      setItems(Array.isArray(json.items) ? json.items : []);
      setTotal(Number(json.total || 0));
      setTotalPages(Number(json.totalPages || 1));
    } catch {
      onNotify('Failed to load spare parts catalog.', 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }, [page, searchQ, categoryFilter, makeFilter, qualityFilter, stockFilter, sortBy, onNotify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (!detailSlug) {
      setDetailData(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    fetch(`/api/arba-minch-parts/products/${encodeURIComponent(detailSlug)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Part not found.');
        return j;
      })
      .then((j) => {
        if (!cancelled) setDetailData(j);
      })
      .catch((err) => {
        if (!cancelled) {
          onNotify(err instanceof Error ? err.message : 'Part not found.', 'error');
          setDetailSlug(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailSlug, onNotify]);

  const runCompatibilityCheck = useCallback(async () => {
    setLoadingCompat(true);
    try {
      const params = new URLSearchParams({
        make: compatMake,
        model: compatModel,
        category: compatCat,
      });
      if (compatYear) params.set('year', compatYear);
      const res = await fetch(`/api/arba-minch-parts/compatibility?${params.toString()}`);
      const json = await res.json();
      setCompatItems(Array.isArray(json.items) ? json.items : []);
    } catch {
      onNotify('Unable to check compatibility right now.', 'error');
    } finally {
      setLoadingCompat(false);
    }
  }, [compatMake, compatModel, compatYear, compatCat, onNotify]);

  useEffect(() => {
    if (activeTab === 'compatibility') {
      runCompatibilityCheck();
    }
  }, [activeTab, runCompatibilityCheck]);

  const loadMyWholesaleAccount = useCallback(async (phoneOverride?: string) => {
    try {
      const qs = new URLSearchParams();
      if (phoneOverride) qs.set('phone', phoneOverride);
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/arba-minch-parts/wholesale-accounts/me?${qs.toString()}`, { headers });
      if (!res.ok) return;
      const json = await res.json();
      if (json.account) {
        setMyAccount(json.account);
        setOrderForm((p) => ({ ...p, accountUid: json.account.account_uid || '' }));
      }
    } catch {
      // silent
    }
  }, [authToken]);

  useEffect(() => {
    if (activeTab === 'wholesale' && user) {
      loadMyWholesaleAccount();
    }
  }, [activeTab, user, loadMyWholesaleAccount]);

  const addToBasket = (prod: any) => {
    setBasket((prev) => {
      const idx = prev.findIndex((i) => i.sku === prod.sku);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          sku: prod.sku,
          slug: prod.slug,
          title: prod.title,
          image_url: prod.image_url,
          physical_stock: Number(prod.physical_stock || 0),
          level1_wholesale_etb: Number(prod.level1_wholesale_etb || 0),
          level2_reseller_etb: Number(prod.level2_reseller_etb || 0),
          level3_retail_etb: Number(prod.level3_retail_etb || 0),
          qty: 1,
        },
      ];
    });
    onNotify(`Added ${prod.sku} to your Order / Quote Basket.`, 'success');
  };

  const bikeFamilies = useMemo(() => (Array.isArray(overview?.bikeFamilies) ? overview.bikeFamilies : []), [overview]);
  const categories = useMemo(() => (Array.isArray(overview?.categories) ? overview.categories : []), [overview]);
  const deliveryZones = useMemo(() => (Array.isArray(overview?.deliveryZones) ? overview.deliveryZones : []), [overview]);
  const metrics = overview?.metrics || {};

  const selectedFamilyModels = useMemo(() => {
    const fam = bikeFamilies.find((f: any) => f.makeSlug === compatMake);
    return Array.isArray(fam?.models) ? fam.models : [];
  }, [bikeFamilies, compatMake]);

  const activeTier = myAccount?.approval_status === 'approved' ? myAccount.pricing_tier : 'level3_retail';
  const basketUnitPrice = (it: BasketItem) => {
    if (activeTier === 'level1_wholesale') return it.level1_wholesale_etb || it.level2_reseller_etb || it.level3_retail_etb;
    if (activeTier === 'level2_reseller') return it.level2_reseller_etb || it.level3_retail_etb;
    return it.level3_retail_etb;
  };
  const basketCount = basket.reduce((s, i) => s + i.qty, 0);
  const basketSubtotal = basket.reduce((s, i) => s + basketUnitPrice(i) * i.qty, 0);

  const handleSubmitOrder = async () => {
    if (basket.length === 0) return onNotify('Add at least one spare part to your basket first.', 'error');
    if (!orderForm.buyerName.trim() || orderForm.buyerPhone.trim().length < 7) {
      return onNotify('Enter your name and valid Ethiopian phone number.', 'error');
    }
    setSubmittingOrder(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/arba-minch-parts/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...orderForm,
          items: basket.map((b) => ({ sku: b.sku, qty: b.qty })),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit order.');
      setCreatedOrder(json.order);
      setTrackNumber(json.order.order_number);
      setBasket([]);
      onNotify(`Order / RFQ ${json.order.order_number} submitted.`, 'success');
      loadCatalog();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Order submission failed.', 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleTrackOrder = async () => {
    if (!trackNumber.trim()) return onNotify('Enter an order number (e.g. AMP-20261220-XXXX).', 'error');
    setLoadingTrack(true);
    try {
      const qs = trackPhone.trim() ? `?phone=${encodeURIComponent(trackPhone.trim())}` : '';
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/arba-minch-parts/orders/track/${encodeURIComponent(trackNumber.trim())}${qs}`, { headers });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Order not found.');
      setTrackedOrder(json.order);
    } catch (err) {
      setTrackedOrder(null);
      onNotify(err instanceof Error ? err.message : 'Order not found.', 'error');
    } finally {
      setLoadingTrack(false);
    }
  };

  const handleSubmitPaymentProof = async () => {
    if (!trackedOrder?.order_number || proofRef.trim().length < 4) {
      return onNotify('Enter a valid Telebirr or CBE transaction reference.', 'error');
    }
    try {
      const res = await fetch(`/api/arba-minch-parts/orders/${encodeURIComponent(trackedOrder.order_number)}/payment-proof`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentMethod: 'telebirr_manual',
          paymentReference: proofRef.trim(),
          paymentProofNote: proofNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit payment proof.');
      setTrackedOrder(json.order);
      setProofRef('');
      setProofNote('');
      onNotify('Payment proof submitted. Admin will verify before marking Paid.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit proof.', 'error');
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-white dark:bg-[#0E1511] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] focus:outline-none focus:border-[#C59B38]';
  const btnPrimary =
    'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap';
  const btnGhost =
    'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#F4F0E7] dark:bg-[#1A241F] text-[#0F291E] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-medium hover:border-[#C59B38] disabled:opacity-50 cursor-pointer whitespace-nowrap';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Hero Header */}
      <div className="rounded-2xl overflow-hidden border border-[#DDD5C4] dark:border-[#24342C] bg-[#0F291E] text-[#FAF8F3] grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 text-xs text-[#D4DED8] hover:text-[#E2BC5B] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isAm ? 'ወደ ገበያ' : 'Marketplace'}</span>
              </button>
              <span className="text-[#4E695B]">/</span>
              <span className="text-xs font-mono text-[#E2BC5B]">/motor-exchange/parts</span>
            </div>
            <div className="flex items-center gap-3">
              <ArbaMinchPartsIcon className="w-10 h-10 rounded-lg border border-[#C59B38]" />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {isAm ? 'አርባ ምንጭ የሞተር መለዋወጫዎች ማከፋፈያ' : 'Arba Minch Motor Parts Distribution'}
                </h1>
                <p className="text-xs text-[#C7D2CC]">
                  {isAm
                    ? 'ጅምላ · ችርቻሮ · አስመጪ · የደቡብ ኢትዮጵያ የመስመር ላይ ማከፋፈያ'
                    : 'Wholesale · Retail · Importer · Southern Ethiopia Online Distribution'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-white/15 tabular-nums">
            <div>
              <p className="text-[11px] text-[#A9B9B0]">Active SKUs</p>
              <p className="font-mono text-lg font-bold">{Number(metrics.totalSkus || 0).toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#A9B9B0]">Categories</p>
              <p className="font-mono text-lg font-bold">{categories.length || 50}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#A9B9B0]">In-Stock Units</p>
              <p className="font-mono text-lg font-bold">{Number(metrics.physicalStockQty || 0).toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#A9B9B0]">Starter Plan</p>
              <p className="font-mono text-lg font-bold text-[#E2BC5B]">
                {Number(overview?.starterPlanSummary?.totalPlannedUnits || 1410).toLocaleString()} planned
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 relative min-h-[180px]">
          <img
            src={ARBA_MINCH_PARTS_IMAGES.hub}
            alt="Arba Minch Spare Parts Hub"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08120D]/80 via-transparent to-transparent" />
          <button
            type="button"
            onClick={() => setActiveTab('wholesale')}
            className="absolute bottom-4 right-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C59B38] text-[#0B110E] text-xs font-bold shadow cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Basket ({basketCount})</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E3DDD0] dark:border-[#24342C] pb-3">
        {(
          [
            { id: 'catalog', label: isAm ? 'መለዋወጫ ካታሎግ' : 'Parts Catalog', icon: Package },
            { id: 'compatibility', label: isAm ? 'ተስማሚነት' : 'Fitment Checker', icon: Wrench },
            { id: 'delivery', label: isAm ? 'መላኪያና ክትትል' : 'Delivery & Track Order', icon: Truck },
            { id: 'wholesale', label: `${isAm ? 'የጅምላ ፖርታል' : 'Wholesale & Basket'} (${basketCount})`, icon: ShoppingBag },
            { id: 'admin', label: isAm ? 'አስተዳዳሪ ERP' : 'Admin ERP', icon: ShieldCheck },
          ] as Array<{ id: ArbaMinchTab; label: string; icon: any }>
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E]'
                  : 'text-[#4D5550] dark:text-[#A9B4AD] hover:bg-[#F3EFE6] dark:hover:bg-[#1A241F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CATALOG */}
      {activeTab === 'catalog' && (
        <div className="space-y-5">
          {/* Filter Bar */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-[#78827B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQ}
                onChange={(e) => {
                  setSearchQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isAm ? 'SKU፣ ባርኮድ ወይም ስም ፈልግ...' : 'Search part name, SKU, OEM # or barcode...'}
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="all">All 50 Categories</option>
              {categories.map((c: any) => (
                <option key={c.slug} value={c.slug}>
                  {isAm ? c.name_am : c.name_en}
                </option>
              ))}
            </select>
            <select
              value={makeFilter}
              onChange={(e) => {
                setMakeFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="all">All Brands</option>
              {bikeFamilies.map((f: any) => (
                <option key={f.makeSlug} value={f.makeSlug}>
                  {f.makeName}
                </option>
              ))}
            </select>
            <select
              value={qualityFilter}
              onChange={(e) => {
                setQualityFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="all">All Qualities</option>
              <option value="oem_genuine">OEM Genuine</option>
              <option value="aftermarket_pro">Aftermarket Pro</option>
            </select>
            <select
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                setPage(1);
              }}
              className={inputCls}
            >
              <option value="all">All Availability</option>
              <option value="in_stock">In Stock (Physical)</option>
              <option value="planned">Starter Plan SKUs</option>
              <option value="low_stock">Low Stock</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
            <span className="tabular-nums">
              Showing {items.length} of {total.toLocaleString()} distinct SKUs
            </span>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs">
              <option value="featured">Featured / Stock First</option>
              <option value="fast_moving">Fastest Moving</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          {/* Product Grid */}
          {loadingCatalog ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 rounded-xl bg-[#ECE6DA] dark:bg-[#1A241F] animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">No matching spare parts found</p>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                Try clearing a filter or search by a broader part category or brand.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQ('');
                  setCategoryFilter('all');
                  setMakeFilter('all');
                  setQualityFilter('all');
                  setStockFilter('all');
                  setPage(1);
                }}
                className={btnGhost}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((p: any) => {
                const inStock = Number(p.physical_stock || 0) > 0;
                const planned = Number(p.planned_starter_qty || 0);
                return (
                  <article
                    key={p.sku}
                    className="group rounded-xl overflow-hidden bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#C59B38]"
                  >
                    <button
                      type="button"
                      onClick={() => setDetailSlug(p.slug)}
                      className="relative aspect-[4/3] w-full bg-[#F4F0E7] dark:bg-[#0E1511] overflow-hidden cursor-pointer text-left"
                    >
                      <img
                        src={p.image_url || ARBA_MINCH_PARTS_IMAGES.powertrain}
                        alt={p.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#4D5550] dark:text-[#A9B4AD]">
                          <span className="truncate">{p.make_name} · {p.category_name_en || p.category_slug}</span>
                          <span className={inStock ? 'text-emerald-700 dark:text-emerald-400 font-semibold shrink-0' : 'text-[#9E7823] dark:text-[#E2BC5B] font-semibold shrink-0'}>
                            {inStock ? `${p.physical_stock} In Stock` : planned > 0 ? 'Planned' : 'Quote'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailSlug(p.slug)}
                          className="text-left font-display text-[15px] font-semibold text-[#0F291E] dark:text-[#FAF8F3] line-clamp-2 hover:text-[#9E7823] dark:hover:text-[#E2BC5B] cursor-pointer"
                        >
                          {isAm ? p.title_am || p.title : p.title}
                        </button>
                        <p className="text-xs font-mono text-[#78827B] dark:text-[#8E9B93]">
                          {p.sku} · {p.quality_tier === 'oem_genuine' ? 'OEM Genuine' : 'Aftermarket Pro'}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#F0ECE2] dark:border-[#24342C] flex items-center justify-between gap-2">
                        <div className="tabular-nums">
                          <p className="text-[11px] text-[#78827B] dark:text-[#8E9B93]">Retail</p>
                          <p className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                            {fmtPrice(p.level3_retail_etb, currency, rates)}
                          </p>
                        </div>
                        <button type="button" onClick={() => addToBasket(p)} className={btnPrimary}>
                          <Plus className="w-3.5 h-3.5" />
                          <span>{inStock ? 'Add' : 'Quote'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2 tabular-nums">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={btnGhost}
              >
                Previous
              </button>
              <span className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className={btnGhost}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMPATIBILITY CHECKER */}
      {activeTab === 'compatibility' && (
        <div className="space-y-5">
          <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                Verified Motorcycle Compatibility Checker
              </h2>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                Only fitment-verified parts are listed. Combustion engine components are automatically excluded for electric motorcycle models.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <select
                value={compatMake}
                onChange={(e) => {
                  setCompatMake(e.target.value);
                  setCompatModel('all');
                }}
                className={inputCls}
              >
                {bikeFamilies.map((f: any) => (
                  <option key={f.makeSlug} value={f.makeSlug}>
                    {f.makeName}
                  </option>
                ))}
              </select>
              <select value={compatModel} onChange={(e) => setCompatModel(e.target.value)} className={inputCls}>
                <option value="all">All Verified Models</option>
                {selectedFamilyModels.map((m: any) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={compatYear}
                onChange={(e) => setCompatYear(e.target.value)}
                placeholder="Year (e.g. 2022)"
                className={inputCls}
              />
              <select value={compatCat} onChange={(e) => setCompatCat(e.target.value)} className={inputCls}>
                <option value="all">All Categories</option>
                {categories.map((c: any) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name_en}
                  </option>
                ))}
              </select>
              <button type="button" onClick={runCompatibilityCheck} className={btnPrimary}>
                Check Fitment
              </button>
            </div>
          </div>

          {loadingCompat ? (
            <div className="py-12 text-center text-sm text-[#4D5550] dark:text-[#A9B4AD]">Checking verified fitment database...</div>
          ) : compatItems.length === 0 ? (
            <div className="p-8 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-center text-xs text-[#4D5550] dark:text-[#A9B4AD]">
              No verified parts matched this exact make/model/year combination.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                    <th className="p-3">Part / SKU</th>
                    <th className="p-3">Verified Model</th>
                    <th className="p-3">Years</th>
                    <th className="p-3 text-right">Stock</th>
                    <th className="p-3 text-right">Retail</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {compatItems.map((it: any, idx: number) => (
                    <tr key={`${it.sku}-${it.model_code}-${idx}`} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                      <td className="p-3">
                        <button type="button" onClick={() => setDetailSlug(it.slug)} className="text-left font-semibold text-[#0F291E] dark:text-[#FAF8F3] hover:text-[#9E7823] cursor-pointer">
                          {it.title}
                        </button>
                        <p className="font-mono text-[#78827B] dark:text-[#8E9B93]">{it.sku}</p>
                      </td>
                      <td className="p-3">{it.make_name} {it.model_name}</td>
                      <td className="p-3 font-mono">{it.year_from}–{it.year_to}</td>
                      <td className="p-3 text-right font-mono">{it.physical_stock}</td>
                      <td className="p-3 text-right font-mono">{fmtPrice(it.level3_retail_etb, currency, rates)}</td>
                      <td className="p-3 text-right">
                        <button type="button" onClick={() => addToBasket(it)} className={btnGhost}>
                          Add
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REGIONAL DELIVERY & ORDER TRACKING */}
      {activeTab === 'delivery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              10 Southern Ethiopia Distribution Routes
            </h2>
            <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                    <th className="p-3">Destination</th>
                    <th className="p-3 text-right">Distance</th>
                    <th className="p-3 text-right">Fee</th>
                    <th className="p-3">ETA</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {deliveryZones.map((z: any) => (
                    <tr
                      key={z.city_slug}
                      className={`border-b border-[#F3EFE6] dark:border-[#1E2B24] ${
                        initialCitySlug === z.city_slug ? 'bg-[#FAF5E8] dark:bg-[#1E2920]' : ''
                      }`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                          <MapPin className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
                          <span>{z.city_name}</span>
                        </div>
                        <p className="text-[#4D5550] dark:text-[#A9B4AD]">{z.route_note}</p>
                      </td>
                      <td className="p-3 text-right font-mono">{z.distance_km} km</td>
                      <td className="p-3 text-right font-mono">{z.delivery_confirmed ? fmtPrice(z.base_fee_etb, currency, rates) : 'Confirm'}</td>
                      <td className="p-3">{z.est_hours}</td>
                      <td className="p-3">{z.delivery_confirmed ? 'Confirmed' : 'On Inquiry'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                Track Order & Submit Payment Proof
              </h2>
              <input
                value={trackNumber}
                onChange={(e) => setTrackNumber(e.target.value)}
                placeholder="Order Number (AMP-YYYYMMDD-XXXX)"
                className={inputCls}
              />
              <input
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="Buyer Phone (optional, unlocks full receipt)"
                className={inputCls}
              />
              <button type="button" onClick={handleTrackOrder} disabled={loadingTrack} className={`${btnPrimary} w-full`}>
                {loadingTrack ? 'Searching...' : 'Track Order'}
              </button>

              {trackedOrder && (
                <div className="pt-4 border-t border-[#ECE6DA] dark:border-[#24342C] space-y-3 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3]">{trackedOrder.order_number}</span>
                    <button type="button" onClick={() => window.print()} className={btnGhost}>
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[#4D5550] dark:text-[#A9B4AD]">
                    <div>Status: <strong className="text-[#0F291E] dark:text-[#FAF8F3]">{trackedOrder.order_status}</strong></div>
                    <div>Payment: <strong className="text-[#0F291E] dark:text-[#FAF8F3]">{trackedOrder.payment_status}</strong></div>
                    <div>City: {trackedOrder.delivery_city}</div>
                    <div>Total: <strong className="font-mono">{fmtPrice(trackedOrder.total_etb, currency, rates)}</strong></div>
                  </div>
                  {Array.isArray(trackedOrder.items) && trackedOrder.items.length > 0 && (
                    <div className="space-y-1 border-t border-[#F0ECE2] dark:border-[#24342C] pt-2">
                      {trackedOrder.items.map((it: any, i: number) => (
                        <div key={i} className="flex justify-between gap-2">
                          <span className="truncate">{it.qty}× {it.title}</span>
                          <span className="font-mono shrink-0">{fmtPrice(it.lineTotalEtb, currency, rates)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {trackedOrder.payment_status !== 'paid' && (
                    <div className="pt-3 border-t border-[#ECE6DA] dark:border-[#24342C] space-y-2">
                      <p className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                        Submit Telebirr / CBE Reference
                      </p>
                      <input value={proofRef} onChange={(e) => setProofRef(e.target.value)} placeholder="Transaction Reference #" className={inputCls} />
                      <input value={proofNote} onChange={(e) => setProofNote(e.target.value)} placeholder="Sender name or note (optional)" className={inputCls} />
                      <button type="button" onClick={handleSubmitPaymentProof} className={`${btnPrimary} w-full`}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Submit Proof for Verification</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WHOLESALE PORTAL & QUOTE / ORDER BASKET */}
      {activeTab === 'wholesale' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Basket & Checkout */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  Order / Quotation Basket ({basketCount})
                </h2>
                <span className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">
                  Tier: {activeTier}
                </span>
              </div>

              {basket.length === 0 ? (
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] py-6 text-center">
                  Your basket is empty. Add parts from the Catalog or Fitment Checker to place an order or request a wholesale quotation.
                </p>
              ) : (
                <div className="space-y-3">
                  {basket.map((it) => (
                    <div key={it.sku} className="flex items-center justify-between gap-3 py-2.5 border-b border-[#F0ECE2] dark:border-[#24342C]">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3] truncate">{it.title}</p>
                        <p className="text-[11px] font-mono text-[#78827B] dark:text-[#8E9B93]">
                          {it.sku} · {it.physical_stock > 0 ? `${it.physical_stock} in stock` : 'Pre-order / Quote'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <button
                          type="button"
                          onClick={() =>
                            setBasket((prev) =>
                              prev.map((x) => (x.sku === it.sku ? { ...x, qty: Math.max(1, x.qty - 1) } : x)),
                            )
                          }
                          className="p-1 rounded border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-mono text-xs w-6 text-center">{it.qty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setBasket((prev) =>
                              prev.map((x) => (x.sku === it.sku ? { ...x, qty: x.qty + 1 } : x)),
                            )
                          }
                          className="p-1 rounded border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBasket((prev) => prev.filter((x) => x.sku !== it.sku))}
                          className="p-1 text-red-600 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2 text-sm font-semibold tabular-nums text-[#0F291E] dark:text-[#FAF8F3]">
                    <span>Estimated Subtotal</span>
                    <span className="font-mono">{basketSubtotal > 0 ? fmtPrice(basketSubtotal, currency, rates) : 'Quoted upon review'}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <input value={orderForm.buyerName} onChange={(e) => setOrderForm((p) => ({ ...p, buyerName: e.target.value }))} placeholder="Full Name / Shop Name" className={inputCls} />
                <input value={orderForm.buyerPhone} onChange={(e) => setOrderForm((p) => ({ ...p, buyerPhone: e.target.value }))} placeholder="Phone (+251...)" className={inputCls} />
                <select value={orderForm.deliveryCity} onChange={(e) => setOrderForm((p) => ({ ...p, deliveryCity: e.target.value }))} className={inputCls}>
                  {deliveryZones.map((z: any) => (
                    <option key={z.city_slug} value={z.city_name}>{z.city_name}</option>
                  ))}
                  {deliveryZones.length === 0 && <option value="Arba Minch">Arba Minch</option>}
                </select>
                <select
                  value={orderForm.fulfillmentMethod}
                  onChange={(e) => setOrderForm((p) => ({ ...p, fulfillmentMethod: e.target.value as 'pickup' | 'delivery' }))}
                  className={inputCls}
                >
                  <option value="pickup">Arba Minch Warehouse Pickup (Free)</option>
                  <option value="delivery">Regional Courier / Dispatch</option>
                </select>
                <input
                  value={orderForm.deliveryAddress}
                  onChange={(e) => setOrderForm((p) => ({ ...p, deliveryAddress: e.target.value }))}
                  placeholder="Delivery landmark / workshop address"
                  className={`${inputCls} sm:col-span-2`}
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#4D5550] dark:text-[#A9B4AD] cursor-pointer">
                <input
                  type="checkbox"
                  checked={orderForm.allowBackorderQuote}
                  onChange={(e) => setOrderForm((p) => ({ ...p, allowBackorderQuote: e.target.checked }))}
                />
                <span>Request Quotation / Pre-Order if physical stock is not yet received in Arba Minch warehouse</span>
              </label>

              <button type="button" disabled={submittingOrder || basket.length === 0} onClick={handleSubmitOrder} className={`${btnPrimary} w-full`}>
                {submittingOrder ? 'Submitting...' : 'Submit Order / Quotation Request'}
              </button>

              {createdOrder && (
                <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1.5">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Confirmed Request: <span className="font-mono">{createdOrder.order_number}</span>
                  </p>
                  <p className="text-emerald-800 dark:text-emerald-300">
                    Status: {createdOrder.order_status} · Payment: {createdOrder.payment_status}
                  </p>
                  <button type="button" onClick={() => setActiveTab('delivery')} className="underline font-semibold text-emerald-900 dark:text-emerald-200 cursor-pointer">
                    Open Order Tracker / Submit Payment Proof
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Wholesale Account Registration */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                Wholesale Buyer Account
              </h2>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                Mechanics, retailers, dealers, and delivery fleets receive Level 1 or Level 2 pricing after Admin verification.
              </p>

              {myAccount ? (
                <div className="p-3.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0E1511] border border-[#E3DDD0] dark:border-[#24342C] text-xs space-y-1">
                  <p className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{myAccount.business_name}</p>
                  <p className="font-mono text-[#4D5550] dark:text-[#A9B4AD]">
                    {myAccount.account_uid} · {myAccount.pricing_tier}
                  </p>
                  <p>Approval Status: <strong>{myAccount.approval_status}</strong></p>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input value={accountLookupPhone} onChange={(e) => setAccountLookupPhone(e.target.value)} placeholder="Check existing phone" className={inputCls} />
                  <button type="button" onClick={() => loadMyWholesaleAccount(accountLookupPhone)} className={btnGhost}>
                    Lookup
                  </button>
                </div>
              )}

              <div className="space-y-2.5 pt-2 border-t border-[#ECE6DA] dark:border-[#24342C]">
                <input value={wsForm.businessName} onChange={(e) => setWsForm((p) => ({ ...p, businessName: e.target.value }))} placeholder="Workshop / Shop Business Name" className={inputCls} />
                <div className="grid grid-cols-2 gap-2">
                  <input value={wsForm.contactName} onChange={(e) => setWsForm((p) => ({ ...p, contactName: e.target.value }))} placeholder="Contact Person" className={inputCls} />
                  <input value={wsForm.phone} onChange={(e) => setWsForm((p) => ({ ...p, phone: e.target.value }))} placeholder="Phone (+251...)" className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={wsForm.customerType} onChange={(e) => setWsForm((p) => ({ ...p, customerType: e.target.value }))} className={inputCls}>
                    <option value="mechanic">Mechanic / Garage</option>
                    <option value="retailer">Spare Parts Shop</option>
                    <option value="dealer">Motorcycle Dealer</option>
                    <option value="delivery_fleet">Delivery Fleet</option>
                    <option value="regional_reseller">Regional Reseller</option>
                  </select>
                  <input value={wsForm.city} onChange={(e) => setWsForm((p) => ({ ...p, city: e.target.value }))} placeholder="City" className={inputCls} />
                </div>
                <input value={wsForm.tinNumber} onChange={(e) => setWsForm((p) => ({ ...p, tinNumber: e.target.value }))} placeholder="TIN Number (optional)" className={inputCls} />
                <button
                  type="button"
                  disabled={submittingWs}
                  onClick={async () => {
                    setSubmittingWs(true);
                    try {
                      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                      if (authToken) headers.Authorization = `Bearer ${authToken}`;
                      const res = await fetch('/api/arba-minch-parts/wholesale-accounts', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify(wsForm),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error || 'Could not apply.');
                      setMyAccount(json.account);
                      setOrderForm((p) => ({ ...p, accountUid: json.account.account_uid }));
                      onNotify('Wholesale account submitted for Admin verification.', 'success');
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'Application failed.', 'error');
                    } finally {
                      setSubmittingWs(false);
                    }
                  }}
                  className={`${btnPrimary} w-full`}
                >
                  {submittingWs ? 'Submitting...' : 'Apply for Wholesale Pricing'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN ERP */}
      {activeTab === 'admin' && (
        user?.role === 'admin' ? (
          <ArbaMinchPartsAdminErp
            authToken={authToken}
            language={language}
            onNotify={onNotify}
            onDataChanged={() => {
              loadOverview();
              loadCatalog();
            }}
          />
        ) : (
          <div className="p-10 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] text-center space-y-3">
            <ShieldCheck className="w-8 h-8 mx-auto text-[#9E7823] dark:text-[#E2BC5B]" />
            <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              Administrator ERP Access Required
            </h2>
            <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] max-w-md mx-auto">
              Sign in with the verified Admin account to manage SKUs, 3-level pricing, starter plan Purchase Orders, wholesale approvals, cash ledger, and scheduled AI agents.
            </p>
            <button type="button" onClick={onOpenAuth} className={btnPrimary}>
              Sign In as Admin
            </button>
          </div>
        )
      )}

      {/* PRODUCT DETAIL MODAL */}
      {detailSlug && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailSlug(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
                  {detailData?.product?.sku || detailSlug}
                </p>
                <h2 className="font-display text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {detailData?.product?.title || 'Loading spare part...'}
                </h2>
              </div>
              <button type="button" onClick={() => setDetailSlug(null)} className="p-1.5 rounded-lg hover:bg-[#F3EFE6] dark:hover:bg-[#1E2B24] cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail || !detailData?.product ? (
              <div className="py-12 text-center text-sm text-[#4D5550] dark:text-[#A9B4AD]">Loading specification sheet...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5 space-y-3">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F4F0E7] dark:bg-[#0E1511]">
                    <img
                      src={detailData.product.image_url || ARBA_MINCH_PARTS_IMAGES.powertrain}
                      alt={detailData.product.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-xs space-y-1 text-[#4D5550] dark:text-[#A9B4AD] tabular-nums">
                    <div>Barcode: <span className="font-mono">{detailData.product.barcode}</span></div>
                    <div>OEM #: <span className="font-mono">{detailData.product.oem_part_number}</span></div>
                    <div>Bin: <span className="font-mono">{detailData.product.warehouse_location}</span></div>
                    <div>Physical Stock: <strong className="font-mono text-[#0F291E] dark:text-[#FAF8F3]">{detailData.product.physical_stock}</strong></div>
                    {Number(detailData.product.planned_starter_qty || 0) > 0 && (
                      <div>Planned Starter Allocation: <span className="font-mono">{detailData.product.planned_starter_qty}</span></div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-7 space-y-4">
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] leading-relaxed">
                    {isAm ? detailData.product.description_am || detailData.product.description : detailData.product.description}
                  </p>

                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums border-y border-[#ECE6DA] dark:border-[#24342C] py-3">
                    <div>
                      <span className="text-[#78827B] dark:text-[#8E9B93]">L1 Wholesale</span>
                      <p className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3]">{fmtPrice(detailData.product.level1_wholesale_etb, currency, rates)}</p>
                    </div>
                    <div>
                      <span className="text-[#78827B] dark:text-[#8E9B93]">L2 Reseller</span>
                      <p className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3]">{fmtPrice(detailData.product.level2_reseller_etb, currency, rates)}</p>
                    </div>
                    <div>
                      <span className="text-[#78827B] dark:text-[#8E9B93]">L3 Retail</span>
                      <p className="font-mono font-bold text-[#0F291E] dark:text-[#FAF8F3]">{fmtPrice(detailData.product.level3_retail_etb, currency, rates)}</p>
                    </div>
                  </div>

                  {Array.isArray(detailData.compatibility) && detailData.compatibility.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Verified Compatibility</h3>
                      <ul className="text-xs text-[#4D5550] dark:text-[#A9B4AD] space-y-1">
                        {detailData.compatibility.slice(0, 6).map((c: any, idx: number) => (
                          <li key={idx}>• {c.make_name} {c.model_name} ({c.year_from}–{c.year_to})</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        addToBasket(detailData.product);
                        setDetailSlug(null);
                      }}
                      className={btnPrimary}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Add to Order / Quote Basket</span>
                    </button>
                    <a
                      href={`https://wa.me/${cleanWaPhone(SUPPORT_PHONE)}?text=${encodeURIComponent(`Hello FindIt Motor Parts Arba Minch, I am inquiring about ${detailData.product.title} (SKU: ${detailData.product.sku}).`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btnGhost}
                    >
                      WhatsApp Inquiry
                    </a>
                    <button type="button" onClick={() => window.print()} className={btnGhost}>
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Spec</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
