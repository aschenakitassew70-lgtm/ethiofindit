import {
  Bot,
  CheckCircle2,
  CloudUpload,
  Download,
  Package,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  Upload,
  Warehouse,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchArbaMinchPartsCloudStatus,
  syncArbaMinchPartsToFirestore,
  type ArbaMinchPartsCloudStatus,
  type ArbaMinchPartsFirestoreBundle,
} from '../services/firestoreArbaMinchParts';
import { connectFirebaseGooglePopup } from '../services/firestoreMotorExchange';
import type { LanguageCode } from '../types/marketplace';

interface AdminErpProps {
  authToken: string | null;
  language: LanguageCode;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onDataChanged?: () => void;
}

type AdminSection =
  | 'overview'
  | 'starter'
  | 'catalog'
  | 'procurement'
  | 'wholesale'
  | 'orders'
  | 'delivery'
  | 'cash'
  | 'agents';

const fmtEtb = (val: unknown) => {
  const n = Number(val || 0);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
};

const fmtEtbZero = (val: unknown) => {
  const n = Number(val || 0);
  return `${(Number.isFinite(n) ? n : 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ETB`;
};

export function ArbaMinchPartsAdminErp({
  authToken,
  language,
  onNotify,
  onDataChanged,
}: AdminErpProps) {
  const isAm = language === 'am';
  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [cloudStatus, setCloudStatus] = useState<ArbaMinchPartsCloudStatus | null>(null);

  // Forms
  const [newSku, setNewSku] = useState({
    sku: '',
    title: '',
    titleAm: '',
    categorySlug: 'spark-plugs',
    makeSlug: 'bajaj',
    makeName: 'Bajaj',
    primaryModel: 'Boxer BM 150',
    oemPartNumber: '',
    qualityTier: 'oem_genuine',
    purchaseCostEtb: '',
  });
  const [priceEdit, setPriceEdit] = useState({
    sku: '',
    purchaseCostEtb: '',
    customsImportEtb: '',
    level1WholesaleEtb: '',
    level2ResellerEtb: '',
    level3RetailEtb: '',
    warehouseLocation: '',
  });
  const [csvText, setCsvText] = useState('');
  const [stockMove, setStockMove] = useState({
    skuOrBarcode: '',
    movementType: 'stock_in',
    quantity: '10',
    unitCostEtb: '',
    warehouseLocation: 'AM-SIKELA',
    note: '',
  });
  const [newSupplier, setNewSupplier] = useState({
    supplierName: '',
    city: 'Addis Ababa',
    contactPhone: '',
    whatsappNumber: '',
    specialty: 'Bajaj & TVS wholesale parts',
    deliveryAvailable: true,
  });
  const [newQuote, setNewQuote] = useState({
    supplierUid: '',
    productSku: '',
    quotedUnitPriceEtb: '',
    moq: '20',
    deliveryCostEtb: '0',
    notes: '',
  });
  const [newPo, setNewPo] = useState({
    supplierUid: '',
    sku: '',
    qty: '100',
    unitCostEtb: '',
    planLineNo: '',
    freightEtb: '0',
    customsEtb: '0',
    handlingEtb: '0',
    notes: '',
  });
  const [cashForm, setCashForm] = useState({
    entryType: 'capital_deposit' as 'capital_deposit' | 'operating_expense',
    amountEtb: '',
    description: '',
  });
  const [payRefByOrder, setPayRefByOrder] = useState<Record<string, string>>({});

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/arba-minch-parts/admin/command-overview', {
        headers: authHeaders(),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load admin overview.');
      setData(json);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load ERP data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, onNotify]);

  const refreshCloud = useCallback(async () => {
    const status = await fetchArbaMinchPartsCloudStatus();
    setCloudStatus(status);
  }, []);

  useEffect(() => {
    loadOverview();
    refreshCloud();
  }, [loadOverview, refreshCloud]);

  const postJson = async (url: string, body: unknown, method: 'POST' | 'PUT' = 'POST', successMsg?: string) => {
    setBusy(url);
    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Request failed.');
      if (successMsg) onNotify(successMsg, 'success');
      await loadOverview();
      onDataChanged?.();
      return json;
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Operation failed.', 'error');
      return null;
    } finally {
      setBusy(null);
    }
  };

  const handleExportCsv = async () => {
    setBusy('export-csv');
    try {
      const res = await fetch('/api/arba-minch-parts/admin/products-export.csv', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'arba-minch-motor-parts-catalog.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Catalog CSV exported.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'CSV export failed.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleSyncFirestore = async () => {
    if (!data?.firestoreSyncBundle) return;
    setBusy('firestore-sync');
    try {
      let result = await syncArbaMinchPartsToFirestore(data.firestoreSyncBundle as ArbaMinchPartsFirestoreBundle);
      if (result.skippedReason) {
        await connectFirebaseGooglePopup();
        result = await syncArbaMinchPartsToFirestore(data.firestoreSyncBundle as ArbaMinchPartsFirestoreBundle);
      }
      if (result.skippedReason) {
        onNotify(result.skippedReason, 'info');
      } else {
        onNotify(`Synced ${result.synced} Arba Minch Motor Parts records to Firestore.`, 'success');
      }
      await refreshCloud();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Firestore sync failed.', 'error');
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="py-16 text-center text-sm text-[#4D5550] dark:text-[#A9B4AD]">
        Loading Arba Minch ERP Command Center...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-8 text-center space-y-3">
        <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">
          Unable to load ERP data. Verify your Admin session and retry.
        </p>
        <button
          type="button"
          onClick={loadOverview}
          className="px-4 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const m = data.metrics || {};
  const starter = data.starterPlan || { lines: [], discrepancies: [] };
  const suppliers = Array.isArray(data.suppliers) ? data.suppliers : [];
  const quotes = Array.isArray(data.quotes) ? data.quotes : [];
  const purchaseOrders = Array.isArray(data.purchaseOrders) ? data.purchaseOrders : [];
  const stockMovements = Array.isArray(data.stockMovements) ? data.stockMovements : [];
  const wholesaleAccounts = Array.isArray(data.wholesaleAccounts) ? data.wholesaleAccounts : [];
  const recentOrders = Array.isArray(data.recentOrders) ? data.recentOrders : [];
  const deliveryZones = Array.isArray(data.deliveryZones) ? data.deliveryZones : [];
  const cashLedger = Array.isArray(data.cashLedger) ? data.cashLedger : [];
  const agents = Array.isArray(data.agents) ? data.agents : [];
  const recentJobs = Array.isArray(data.recentJobs) ? data.recentJobs : [];

  const navItems: Array<{ id: AdminSection; label: string }> = [
    { id: 'overview', label: isAm ? 'አጠቃላይ እይታ' : 'Overview & Cloud' },
    { id: 'starter', label: `Starter Plan (${starter.totalPlannedUnits || 0})` },
    { id: 'catalog', label: 'SKUs & Pricing' },
    { id: 'procurement', label: 'Suppliers & POs' },
    { id: 'wholesale', label: `Wholesale (${wholesaleAccounts.length})` },
    { id: 'orders', label: `Orders (${recentOrders.length})` },
    { id: 'delivery', label: 'Delivery Zones' },
    { id: 'cash', label: 'Cash Ledger' },
    { id: 'agents', label: `AI Agents (${agents.length})` },
  ];

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#0E1511] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] focus:outline-none focus:border-[#C59B38]';
  const btnPrimary =
    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap';
  const btnGhost =
    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F0E7] dark:bg-[#1A241F] text-[#0F291E] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-medium hover:border-[#C59B38] disabled:opacity-50 cursor-pointer whitespace-nowrap';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[#9E7823] dark:text-[#E2BC5B]">
            Arba Minch Warehouse & Distribution ERP
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            Admin Command Center
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadOverview} className={btnGhost} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button type="button" onClick={handleSyncFirestore} className={btnPrimary} disabled={busy === 'firestore-sync'}>
            <CloudUpload className="w-3.5 h-3.5" />
            <span>{busy === 'firestore-sync' ? 'Syncing...' : 'Sync to Firestore'}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E3DDD0] dark:border-[#24342C] pb-3">
        {navItems.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => setSection(it.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              section === it.id
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E]'
                : 'text-[#4D5550] dark:text-[#A9B4AD] hover:bg-[#F3EFE6] dark:hover:bg-[#1A241F]'
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C]">
              <p className="text-[11px] uppercase tracking-wider text-[#4D5550] dark:text-[#A9B4AD]">Catalog SKUs</p>
              <p className="font-mono text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums mt-1">
                {Number(m.totalSkus || 0).toLocaleString()}
              </p>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] mt-1 tabular-nums">
                {Number(m.pricedSkusCount || 0)} priced SKUs
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C]">
              <p className="text-[11px] uppercase tracking-wider text-[#4D5550] dark:text-[#A9B4AD]">Physical Stock</p>
              <p className="font-mono text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums mt-1">
                {Number(m.physicalStockQty || 0).toLocaleString()}
              </p>
              <p className="text-xs text-[#9E7823] dark:text-[#E2BC5B] mt-1 tabular-nums">
                {Number(starter.totalPlannedUnits || 0).toLocaleString()} planned starter units
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C]">
              <p className="text-[11px] uppercase tracking-wider text-[#4D5550] dark:text-[#A9B4AD]">Stock Valuation</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums mt-1">
                {fmtEtbZero(m.totalInventoryInvestmentEtb)}
              </p>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] mt-1 tabular-nums">
                Net profit: {fmtEtbZero(m.netProfitEtb)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C]">
              <p className="text-[11px] uppercase tracking-wider text-[#4D5550] dark:text-[#A9B4AD]">Orders & POs</p>
              <p className="font-mono text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums mt-1">
                {Number(m.totalOrders || 0)}
              </p>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] mt-1 tabular-nums">
                {Number(m.pendingPoCount || 0)} POs awaiting approval
              </p>
            </div>
          </div>

          {/* Firestore Cloud Status */}
          <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                  Firestore Cloud Mirror (7 motor_parts_* collections)
                </h3>
              </div>
              <button type="button" onClick={refreshCloud} className={btnGhost}>
                Check Cloud Counts
              </button>
            </div>
            {cloudStatus?.authenticated && !cloudStatus.error ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                <div>
                  <span className="text-[#4D5550] dark:text-[#A9B4AD]">Products</span>
                  <p className="font-mono text-base font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {cloudStatus.productsCount ?? '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[#4D5550] dark:text-[#A9B4AD]">Suppliers</span>
                  <p className="font-mono text-base font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {cloudStatus.suppliersCount ?? '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[#4D5550] dark:text-[#A9B4AD]">Orders</span>
                  <p className="font-mono text-base font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {cloudStatus.ordersCount ?? '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[#4D5550] dark:text-[#A9B4AD]">Purchase Orders</span>
                  <p className="font-mono text-base font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {cloudStatus.purchaseOrdersCount ?? '—'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                {cloudStatus?.error || 'Click "Sync to Firestore" to authenticate with Google Admin and mirror recent ERP snapshots.'}
              </p>
            )}
          </div>

          {/* Quick Stock Movement + Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
              <div className="flex items-center gap-2">
                <Warehouse className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                  Quick Barcode / Bin Stock Movement
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={stockMove.skuOrBarcode}
                  onChange={(e) => setStockMove((p) => ({ ...p, skuOrBarcode: e.target.value }))}
                  placeholder="SKU or Barcode"
                  className={inputCls}
                />
                <select
                  value={stockMove.movementType}
                  onChange={(e) => setStockMove((p) => ({ ...p, movementType: e.target.value }))}
                  className={inputCls}
                >
                  <option value="stock_in">Stock In</option>
                  <option value="return_in">Customer Return (+)</option>
                  <option value="adjustment_subtract">Adjust Subtract (-)</option>
                  <option value="damaged">Damaged Write-Off (-)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={stockMove.quantity}
                  onChange={(e) => setStockMove((p) => ({ ...p, quantity: e.target.value }))}
                  placeholder="Qty"
                  className={inputCls}
                />
                <input
                  value={stockMove.warehouseLocation}
                  onChange={(e) => setStockMove((p) => ({ ...p, warehouseLocation: e.target.value }))}
                  placeholder="Bin Location"
                  className={inputCls}
                />
              </div>
              <input
                value={stockMove.note}
                onChange={(e) => setStockMove((p) => ({ ...p, note: e.target.value }))}
                placeholder="Reason / reference note"
                className={inputCls}
              />
              <button
                type="button"
                disabled={busy === '/api/arba-minch-parts/admin/stock-movements'}
                onClick={async () => {
                  const ok = await postJson(
                    '/api/arba-minch-parts/admin/stock-movements',
                    {
                      skuOrBarcode: stockMove.skuOrBarcode,
                      movementType: stockMove.movementType,
                      quantity: Number(stockMove.quantity || 1),
                      unitCostEtb: stockMove.unitCostEtb ? Number(stockMove.unitCostEtb) : undefined,
                      warehouseLocation: stockMove.warehouseLocation,
                      note: stockMove.note,
                    },
                    'POST',
                    'Warehouse stock movement recorded.',
                  );
                  if (ok) setStockMove((p) => ({ ...p, skuOrBarcode: '', note: '' }));
                }}
                className={btnPrimary}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Record Movement</span>
              </button>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                Recent Bin Movements
              </h3>
              {stockMovements.length === 0 ? (
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                  No physical stock movements recorded yet. Receive an approved PO or record a bin adjustment to start.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left border-b border-[#ECE6DA] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                        <th className="py-1.5 pr-2">SKU</th>
                        <th className="py-1.5 pr-2">Type</th>
                        <th className="py-1.5 pr-2 text-right">Delta</th>
                        <th className="py-1.5 text-right">After</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {stockMovements.slice(0, 8).map((mv: any) => (
                        <tr key={mv.movement_uid} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                          <td className="py-1.5 pr-2 font-mono">{mv.product_sku}</td>
                          <td className="py-1.5 pr-2">{mv.movement_type}</td>
                          <td className="py-1.5 pr-2 text-right font-mono">
                            {Number(mv.qty_delta) > 0 ? `+${mv.qty_delta}` : mv.qty_delta}
                          </td>
                          <td className="py-1.5 text-right font-mono">{mv.stock_after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STARTER PLAN AUDIT */}
      {section === 'starter' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
              50-Line Starter Purchasing Plan Audit — {Number(starter.totalPlannedUnits || 0).toLocaleString()} Planned Units
            </h3>
            <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
              Planned quantities remain strictly separate from physical in-stock inventory until an approved Purchase Order is received.
            </p>
            {(starter.discrepancies || []).map((note: string, i: number) => (
              <p key={i} className="text-xs text-[#9E7823] dark:text-[#E2BC5B]">
                • {note}
              </p>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Item</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5 text-right">Planned</th>
                  <th className="p-2.5 text-right">Approved</th>
                  <th className="p-2.5 text-right">Received</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {(starter.lines || []).map((line: any) => (
                  <tr key={line.line_no} className="border-b border-[#F3EFE6] dark:border-[#1E2B24] hover:bg-[#FAF8F3] dark:hover:bg-[#17211C]">
                    <td className="p-2.5 font-mono">{line.line_no}</td>
                    <td className="p-2.5 font-medium text-[#0F291E] dark:text-[#FAF8F3]">{line.plan_name}</td>
                    <td className="p-2.5 font-mono text-[#4D5550] dark:text-[#A9B4AD]">{line.category_slug}</td>
                    <td className="p-2.5 text-right font-mono">{line.planned_qty}</td>
                    <td className="p-2.5 text-right font-mono">{line.approved_qty}</td>
                    <td className="p-2.5 text-right font-mono">{line.received_qty}</td>
                    <td className="p-2.5 text-[#4D5550] dark:text-[#A9B4AD]">{line.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATALOG SKUs & PRICING */}
      {section === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Create Unique Product SKU</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={newSku.sku} onChange={(e) => setNewSku((p) => ({ ...p, sku: e.target.value }))} placeholder="SKU (e.g. AMP-SP-NEW-01)" className={inputCls} />
              <input value={newSku.oemPartNumber} onChange={(e) => setNewSku((p) => ({ ...p, oemPartNumber: e.target.value }))} placeholder="OEM Part Number" className={inputCls} />
              <input value={newSku.title} onChange={(e) => setNewSku((p) => ({ ...p, title: e.target.value }))} placeholder="English Part Title" className={`${inputCls} col-span-2`} />
              <input value={newSku.titleAm} onChange={(e) => setNewSku((p) => ({ ...p, titleAm: e.target.value }))} placeholder="Amharic Title (optional)" className={`${inputCls} col-span-2`} />
              <input value={newSku.categorySlug} onChange={(e) => setNewSku((p) => ({ ...p, categorySlug: e.target.value }))} placeholder="Category slug" className={inputCls} />
              <select value={newSku.qualityTier} onChange={(e) => setNewSku((p) => ({ ...p, qualityTier: e.target.value }))} className={inputCls}>
                <option value="oem_genuine">OEM Genuine</option>
                <option value="aftermarket_pro">Aftermarket Pro</option>
              </select>
              <input value={newSku.makeSlug} onChange={(e) => setNewSku((p) => ({ ...p, makeSlug: e.target.value, makeName: e.target.value }))} placeholder="Make slug (bajaj)" className={inputCls} />
              <input value={newSku.primaryModel} onChange={(e) => setNewSku((p) => ({ ...p, primaryModel: e.target.value }))} placeholder="Primary Model" className={inputCls} />
              <input type="number" value={newSku.purchaseCostEtb} onChange={(e) => setNewSku((p) => ({ ...p, purchaseCostEtb: e.target.value }))} placeholder="Purchase Cost (ETB)" className={`${inputCls} col-span-2`} />
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await postJson(
                  '/api/arba-minch-parts/admin/products',
                  { ...newSku, purchaseCostEtb: Number(newSku.purchaseCostEtb || 0) },
                  'POST',
                  'New spare part SKU created.',
                );
                if (ok) setNewSku((p) => ({ ...p, sku: '', title: '', titleAm: '', oemPartNumber: '' }));
              }}
              className={btnPrimary}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create SKU</span>
            </button>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Update Landed Cost & 3-Level Pricing</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={priceEdit.sku} onChange={(e) => setPriceEdit((p) => ({ ...p, sku: e.target.value }))} placeholder="Existing SKU" className={`${inputCls} col-span-2`} />
              <input type="number" value={priceEdit.purchaseCostEtb} onChange={(e) => setPriceEdit((p) => ({ ...p, purchaseCostEtb: e.target.value }))} placeholder="Purchase Cost ETB" className={inputCls} />
              <input type="number" value={priceEdit.customsImportEtb} onChange={(e) => setPriceEdit((p) => ({ ...p, customsImportEtb: e.target.value }))} placeholder="Customs/Import ETB" className={inputCls} />
              <input type="number" value={priceEdit.level1WholesaleEtb} onChange={(e) => setPriceEdit((p) => ({ ...p, level1WholesaleEtb: e.target.value }))} placeholder="L1 Wholesale (auto if blank)" className={inputCls} />
              <input type="number" value={priceEdit.level2ResellerEtb} onChange={(e) => setPriceEdit((p) => ({ ...p, level2ResellerEtb: e.target.value }))} placeholder="L2 Reseller (auto if blank)" className={inputCls} />
              <input type="number" value={priceEdit.level3RetailEtb} onChange={(e) => setPriceEdit((p) => ({ ...p, level3RetailEtb: e.target.value }))} placeholder="L3 Retail (auto if blank)" className={inputCls} />
              <input value={priceEdit.warehouseLocation} onChange={(e) => setPriceEdit((p) => ({ ...p, warehouseLocation: e.target.value }))} placeholder="Bin Location" className={inputCls} />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!priceEdit.sku.trim()) return onNotify('Enter a valid SKU.', 'error');
                await postJson(
                  `/api/arba-minch-parts/admin/products/${encodeURIComponent(priceEdit.sku.trim())}/pricing`,
                  {
                    purchaseCostEtb: priceEdit.purchaseCostEtb ? Number(priceEdit.purchaseCostEtb) : undefined,
                    customsImportEtb: priceEdit.customsImportEtb ? Number(priceEdit.customsImportEtb) : undefined,
                    level1WholesaleEtb: priceEdit.level1WholesaleEtb ? Number(priceEdit.level1WholesaleEtb) : undefined,
                    level2ResellerEtb: priceEdit.level2ResellerEtb ? Number(priceEdit.level2ResellerEtb) : undefined,
                    level3RetailEtb: priceEdit.level3RetailEtb ? Number(priceEdit.level3RetailEtb) : undefined,
                    warehouseLocation: priceEdit.warehouseLocation || undefined,
                  },
                  'PUT',
                  'Pricing & landed cost updated.',
                );
              }}
              className={btnPrimary}
            >
              Update Pricing
            </button>
          </div>

          <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Bulk CSV Catalog Import / Export</h3>
              <button type="button" onClick={handleExportCsv} className={btnGhost} disabled={busy === 'export-csv'}>
                <Download className="w-3.5 h-3.5" />
                <span>Export Full CSV</span>
              </button>
            </div>
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="sku,title,category_slug,make_slug,make_name,primary_model,purchase_cost_etb"
              className={`${inputCls} font-mono`}
            />
            <button
              type="button"
              onClick={async () => {
                const res = await postJson('/api/arba-minch-parts/admin/products-import-csv', { csv: csvText }, 'POST');
                if (res) {
                  onNotify(`Imported ${res.imported} SKUs (skipped ${res.skipped}).`, 'success');
                  setCsvText('');
                }
              }}
              className={btnPrimary}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV Rows</span>
            </button>
          </div>
        </div>
      )}

      {/* SUPPLIERS, QUOTES & PURCHASE ORDERS */}
      {section === 'procurement' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-2.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Add / Verify Supplier</h3>
              <input value={newSupplier.supplierName} onChange={(e) => setNewSupplier((p) => ({ ...p, supplierName: e.target.value }))} placeholder="Supplier Name" className={inputCls} />
              <input value={newSupplier.city} onChange={(e) => setNewSupplier((p) => ({ ...p, city: e.target.value }))} placeholder="City" className={inputCls} />
              <input value={newSupplier.contactPhone} onChange={(e) => setNewSupplier((p) => ({ ...p, contactPhone: e.target.value }))} placeholder="Phone (+251...)" className={inputCls} />
              <input value={newSupplier.specialty} onChange={(e) => setNewSupplier((p) => ({ ...p, specialty: e.target.value }))} placeholder="Specialty" className={inputCls} />
              <button
                type="button"
                onClick={async () => {
                  const ok = await postJson('/api/arba-minch-parts/admin/suppliers', newSupplier, 'POST', 'Supplier saved.');
                  if (ok) setNewSupplier((p) => ({ ...p, supplierName: '', contactPhone: '' }));
                }}
                className={btnPrimary}
              >
                Save Supplier
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-2.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Record Supplier Quotation</h3>
              <select value={newQuote.supplierUid} onChange={(e) => setNewQuote((p) => ({ ...p, supplierUid: e.target.value }))} className={inputCls}>
                <option value="">Select Supplier</option>
                {suppliers.map((s: any) => (
                  <option key={s.supplier_uid} value={s.supplier_uid}>{s.supplier_name}</option>
                ))}
              </select>
              <input value={newQuote.productSku} onChange={(e) => setNewQuote((p) => ({ ...p, productSku: e.target.value }))} placeholder="Product SKU" className={inputCls} />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={newQuote.quotedUnitPriceEtb} onChange={(e) => setNewQuote((p) => ({ ...p, quotedUnitPriceEtb: e.target.value }))} placeholder="Unit ETB" className={inputCls} />
                <input type="number" value={newQuote.moq} onChange={(e) => setNewQuote((p) => ({ ...p, moq: e.target.value }))} placeholder="MOQ" className={inputCls} />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await postJson(
                    '/api/arba-minch-parts/admin/supplier-quotes',
                    {
                      supplierUid: newQuote.supplierUid,
                      productSku: newQuote.productSku,
                      quotedUnitPriceEtb: Number(newQuote.quotedUnitPriceEtb || 0),
                      moq: Number(newQuote.moq || 10),
                      deliveryCostEtb: Number(newQuote.deliveryCostEtb || 0),
                      notes: newQuote.notes,
                    },
                    'POST',
                    'Verified supplier quote recorded.',
                  );
                  if (ok) setNewQuote((p) => ({ ...p, productSku: '', quotedUnitPriceEtb: '' }));
                }}
                className={btnPrimary}
              >
                Save Quote
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-2.5">
              <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Draft Purchase Order</h3>
              <select value={newPo.supplierUid} onChange={(e) => setNewPo((p) => ({ ...p, supplierUid: e.target.value }))} className={inputCls}>
                <option value="">Select Supplier</option>
                {suppliers.map((s: any) => (
                  <option key={s.supplier_uid} value={s.supplier_uid}>{s.supplier_name}</option>
                ))}
              </select>
              <input value={newPo.sku} onChange={(e) => setNewPo((p) => ({ ...p, sku: e.target.value }))} placeholder="SKU" className={inputCls} />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={newPo.qty} onChange={(e) => setNewPo((p) => ({ ...p, qty: e.target.value }))} placeholder="Qty" className={inputCls} />
                <input type="number" value={newPo.unitCostEtb} onChange={(e) => setNewPo((p) => ({ ...p, unitCostEtb: e.target.value }))} placeholder="Cost ETB" className={inputCls} />
                <input type="number" value={newPo.planLineNo} onChange={(e) => setNewPo((p) => ({ ...p, planLineNo: e.target.value }))} placeholder="Plan #" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={newPo.freightEtb} onChange={(e) => setNewPo((p) => ({ ...p, freightEtb: e.target.value }))} placeholder="Freight ETB" className={inputCls} />
                <input type="number" value={newPo.customsEtb} onChange={(e) => setNewPo((p) => ({ ...p, customsEtb: e.target.value }))} placeholder="Customs ETB" className={inputCls} />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await postJson(
                    '/api/arba-minch-parts/admin/purchase-orders',
                    {
                      supplierUid: newPo.supplierUid,
                      items: [{
                        sku: newPo.sku.trim(),
                        qty: Number(newPo.qty || 1),
                        unitCostEtb: Number(newPo.unitCostEtb || 0),
                        planLineNo: newPo.planLineNo ? Number(newPo.planLineNo) : undefined,
                      }],
                      freightEtb: Number(newPo.freightEtb || 0),
                      customsEtb: Number(newPo.customsEtb || 0),
                      handlingEtb: Number(newPo.handlingEtb || 0),
                      notes: newPo.notes,
                    },
                    'POST',
                    'Purchase Order drafted (awaiting approval).',
                  );
                  if (ok) setNewPo((p) => ({ ...p, sku: '', unitCostEtb: '', planLineNo: '' }));
                }}
                className={btnPrimary}
              >
                Draft PO
              </button>
            </div>
          </div>

          {/* Purchase Orders Approval & Receipt */}
          <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                  <th className="p-2.5">PO UID</th>
                  <th className="p-2.5">Supplier</th>
                  <th className="p-2.5 text-right">Units</th>
                  <th className="p-2.5 text-right">Total Landed</th>
                  <th className="p-2.5">Approval</th>
                  <th className="p-2.5">Receipt</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {purchaseOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-4 text-center text-[#4D5550] dark:text-[#A9B4AD]">
                      No Purchase Orders drafted yet. Use the form above to draft one from verified quotes.
                    </td>
                  </tr>
                ) : (
                  purchaseOrders.map((po: any) => (
                    <tr key={po.po_uid} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                      <td className="p-2.5 font-mono">{po.po_uid}</td>
                      <td className="p-2.5">{po.supplier_name}</td>
                      <td className="p-2.5 text-right font-mono">{po.total_units}</td>
                      <td className="p-2.5 text-right font-mono">{fmtEtbZero(po.total_landed_etb)}</td>
                      <td className="p-2.5">{po.approval_status}</td>
                      <td className="p-2.5">{po.receipt_status}</td>
                      <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                        {po.approval_status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => postJson(`/api/arba-minch-parts/admin/purchase-orders/${po.po_uid}/approve`, {}, 'POST', 'PO approved.')}
                            className={btnGhost}
                          >
                            Approve
                          </button>
                        )}
                        {po.approval_status === 'approved' && po.receipt_status !== 'received' && (
                          <button
                            type="button"
                            onClick={() => postJson(`/api/arba-minch-parts/admin/purchase-orders/${po.po_uid}/receive`, {}, 'POST', 'PO received into stock.')}
                            className={btnPrimary}
                          >
                            Receive Stock
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {quotes.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Supplier</th>
                    <th className="p-2.5 text-right">Quoted Unit</th>
                    <th className="p-2.5 text-right">MOQ</th>
                    <th className="p-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {quotes.slice(0, 15).map((q: any) => (
                    <tr key={q.quote_uid} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                      <td className="p-2.5 font-mono">{q.product_sku}</td>
                      <td className="p-2.5">{q.supplier_name}</td>
                      <td className="p-2.5 text-right font-mono">{fmtEtb(q.quoted_unit_price_etb)}</td>
                      <td className="p-2.5 text-right font-mono">{q.moq}</td>
                      <td className="p-2.5">{q.quotation_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* WHOLESALE ACCOUNTS */}
      {section === 'wholesale' && (
        <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                <th className="p-2.5">Business</th>
                <th className="p-2.5">Type</th>
                <th className="p-2.5">City</th>
                <th className="p-2.5">Tier</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {wholesaleAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-[#4D5550] dark:text-[#A9B4AD]">
                    No wholesale account applications yet.
                  </td>
                </tr>
              ) : (
                wholesaleAccounts.map((a: any) => (
                  <tr key={a.account_uid} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                    <td className="p-2.5">
                      <p className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{a.business_name}</p>
                      <p className="text-[#4D5550] dark:text-[#A9B4AD]">{a.contact_name} · {a.phone}</p>
                    </td>
                    <td className="p-2.5">{a.customer_type}</td>
                    <td className="p-2.5">{a.city}</td>
                    <td className="p-2.5 font-mono">{a.pricing_tier}</td>
                    <td className="p-2.5">{a.approval_status}</td>
                    <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => postJson(`/api/arba-minch-parts/admin/wholesale-accounts/${a.account_uid}/review`, { action: 'approve' }, 'POST', 'Account approved.')}
                        className={btnPrimary}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => postJson(`/api/arba-minch-parts/admin/wholesale-accounts/${a.account_uid}/review`, { action: 'reject' }, 'POST', 'Account rejected.')}
                        className={btnGhost}
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS & PAYMENT VERIFICATION */}
      {section === 'orders' && (
        <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                <th className="p-2.5">Order #</th>
                <th className="p-2.5">Buyer / City</th>
                <th className="p-2.5 text-right">Total</th>
                <th className="p-2.5">Payment</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-[#4D5550] dark:text-[#A9B4AD]">
                    No retail or wholesale orders placed yet.
                  </td>
                </tr>
              ) : (
                recentOrders.map((o: any) => (
                  <tr key={o.order_number} className="border-b border-[#F3EFE6] dark:border-[#1E2B24] align-top">
                    <td className="p-2.5 font-mono">{o.order_number}</td>
                    <td className="p-2.5">
                      <p className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{o.buyer_name}</p>
                      <p className="text-[#4D5550] dark:text-[#A9B4AD]">{o.delivery_city} · {o.fulfillment_method}</p>
                    </td>
                    <td className="p-2.5 text-right font-mono">{fmtEtbZero(o.total_etb)}</td>
                    <td className="p-2.5">
                      <p>{o.payment_status}</p>
                      {o.payment_reference && <p className="font-mono text-[#4D5550] dark:text-[#A9B4AD]">{o.payment_reference}</p>}
                    </td>
                    <td className="p-2.5">
                      <select
                        value={o.order_status}
                        onChange={(e) => postJson(`/api/arba-minch-parts/admin/orders/${o.order_number}/fulfillment`, { orderStatus: e.target.value }, 'POST', 'Fulfillment updated.')}
                        className={inputCls}
                      >
                        <option value="placed">placed</option>
                        <option value="quotation_pending">quotation_pending</option>
                        <option value="processing">processing</option>
                        <option value="shipped">shipped</option>
                        <option value="delivered">delivered</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                    <td className="p-2.5 text-right space-y-1.5">
                      {o.payment_status !== 'paid' && (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            value={payRefByOrder[o.order_number] ?? o.payment_reference ?? ''}
                            onChange={(e) => setPayRefByOrder((p) => ({ ...p, [o.order_number]: e.target.value }))}
                            placeholder="Ref #"
                            className="w-24 px-2 py-1 text-xs rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0E1511]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              postJson(
                                `/api/arba-minch-parts/admin/orders/${o.order_number}/verify-payment`,
                                { approve: true, paymentReference: payRefByOrder[o.order_number] ?? o.payment_reference ?? '' },
                                'POST',
                                'Payment verified & credited to cash ledger.',
                              )
                            }
                            className={btnPrimary}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Mark Paid</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* DELIVERY ZONES */}
      {section === 'delivery' && (
        <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                <th className="p-2.5">City</th>
                <th className="p-2.5">Region</th>
                <th className="p-2.5 text-right">Distance</th>
                <th className="p-2.5 text-right">Base Fee</th>
                <th className="p-2.5">ETA</th>
                <th className="p-2.5 text-right">Confirmed</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {deliveryZones.map((z: any) => (
                <tr key={z.city_slug} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                  <td className="p-2.5 font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{z.city_name}</td>
                  <td className="p-2.5">{z.region}</td>
                  <td className="p-2.5 text-right font-mono">{z.distance_km} km</td>
                  <td className="p-2.5 text-right font-mono">{fmtEtbZero(z.base_fee_etb)}</td>
                  <td className="p-2.5">{z.est_hours}</td>
                  <td className="p-2.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        postJson(
                          `/api/arba-minch-parts/admin/delivery-zones/${z.city_slug}`,
                          { deliveryConfirmed: !z.delivery_confirmed },
                          'PUT',
                          `${z.city_name} route confirmation updated.`,
                        )
                      }
                      className={z.delivery_confirmed ? btnPrimary : btnGhost}
                    >
                      <Truck className="w-3 h-3" />
                      <span>{z.delivery_confirmed ? 'Confirmed' : 'Pending'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CASH LEDGER */}
      {section === 'cash' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] text-[#4D5550] dark:text-[#A9B4AD] mb-1">Entry Type</label>
              <select
                value={cashForm.entryType}
                onChange={(e) => setCashForm((p) => ({ ...p, entryType: e.target.value as 'capital_deposit' | 'operating_expense' }))}
                className={inputCls}
              >
                <option value="capital_deposit">Capital Deposit (+)</option>
                <option value="operating_expense">Operating Expense (-)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#4D5550] dark:text-[#A9B4AD] mb-1">Amount (ETB)</label>
              <input type="number" value={cashForm.amountEtb} onChange={(e) => setCashForm((p) => ({ ...p, amountEtb: e.target.value }))} placeholder="50000" className={inputCls} />
            </div>
            <div>
              <label className="block text-[11px] text-[#4D5550] dark:text-[#A9B4AD] mb-1">Description</label>
              <input value={cashForm.description} onChange={(e) => setCashForm((p) => ({ ...p, description: e.target.value }))} placeholder="Seed capital / rent / transport" className={inputCls} />
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await postJson(
                  '/api/arba-minch-parts/admin/cash-entry',
                  { ...cashForm, amountEtb: Number(cashForm.amountEtb || 0) },
                  'POST',
                  'Cash ledger entry posted.',
                );
                if (ok) setCashForm((p) => ({ ...p, amountEtb: '', description: '' }));
              }}
              className={btnPrimary}
            >
              Record Entry
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5 text-right">Amount</th>
                  <th className="p-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {cashLedger.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-[#4D5550] dark:text-[#A9B4AD]">
                      No cash ledger entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  cashLedger.map((c: any) => (
                    <tr key={c.entry_uid} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                      <td className="p-2.5 font-mono">{c.entry_type}</td>
                      <td className="p-2.5">{c.description}</td>
                      <td className="p-2.5 text-right font-mono">
                        {c.direction === 'in' ? '+' : '-'}{fmtEtbZero(c.amount_etb)}
                      </td>
                      <td className="p-2.5">{String(c.created_at || '').slice(0, 16)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 10 AI AGENTS & CADENCE SCHEDULER */}
      {section === 'agents' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-2.5">
            <h3 className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">Run Scheduled Agent Cadence Now</h3>
            <div className="flex flex-wrap gap-2">
              {[
                { key: '15m_supplier_catalog', label: '15m Supplier & Catalog' },
                { key: '1h_quote_stock', label: '1h Quotes & Stock' },
                { key: '6h_demand_analysis', label: '6h Demand Analysis' },
                { key: '24h_purchase_financial', label: '24h Purchase & Finance' },
                { key: '7d_weekly_audit', label: '7d Weekly Audit' },
              ].map((cad) => (
                <button
                  key={cad.key}
                  type="button"
                  disabled={busy === '/api/arba-minch-parts/admin/agents/run-cadence'}
                  onClick={() =>
                    postJson(
                      '/api/arba-minch-parts/admin/agents/run-cadence',
                      { cadence: cad.key },
                      'POST',
                      `Executed ${cad.label} cadence.`,
                    )
                  }
                  className={btnGhost}
                >
                  <Play className="w-3 h-3" />
                  <span>{cad.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {agents.map((ag: any) => (
              <div
                key={ag.agent_key}
                className="p-4 rounded-xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B] shrink-0" />
                    <p className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3] truncate">
                      {ag.display_name}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#4D5550] dark:text-[#A9B4AD]">{ag.mission}</p>
                  <p className="text-[11px] font-mono text-[#4D5550] dark:text-[#A9B4AD]">
                    Cadence: {ag.cadence_label} · Status: {ag.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    postJson(
                      `/api/arba-minch-parts/admin/agents/${ag.agent_key}/toggle`,
                      { enabled: !ag.enabled },
                      'POST',
                      `${ag.display_name} ${ag.enabled ? 'paused' : 'enabled'}.`,
                    )
                  }
                  className={ag.enabled ? btnPrimary : btnGhost}
                >
                  {ag.enabled ? 'Enabled' : 'Paused'}
                </button>
              </div>
            ))}
          </div>

          {recentJobs.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-[#E3DDD0] dark:border-[#24342C] text-[#4D5550] dark:text-[#A9B4AD]">
                    <th className="p-2.5">Cadence</th>
                    <th className="p-2.5">Agent</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5 text-right">Writes</th>
                    <th className="p-2.5">Started</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {recentJobs.slice(0, 12).map((j: any) => (
                    <tr key={j.job_uid} className="border-b border-[#F3EFE6] dark:border-[#1E2B24]">
                      <td className="p-2.5 font-mono">{j.cadence}</td>
                      <td className="p-2.5 font-mono">{j.agent_key}</td>
                      <td className="p-2.5">{j.status}</td>
                      <td className="p-2.5 text-right font-mono">{j.db_writes}</td>
                      <td className="p-2.5">{String(j.started_at || '').slice(0, 16)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
