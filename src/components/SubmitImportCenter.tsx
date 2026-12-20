import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { reportAdminWriteError } from '../lib/adminErrorBus';
import {
  FINDIT_DEPARTMENTS,
  FINDIT_PRIMARY_CITIES,
  FINDIT_SOURCE_TYPES,
  resolveCategorySlugFromDepartment,
} from '../lib/catalogSchema';
import type { MarketplaceUser } from '../types/marketplace';

export type SubmitImportTab = 'manual' | 'batch' | 'jiji' | 'health';

interface SubmitImportCenterProps {
  open: boolean;
  initialTab?: SubmitImportTab;
  user: MarketplaceUser | null;
  authToken: string | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onCatalogUpdated: () => void;
  onNotify: (msg: string) => void;
}

interface ImportHistoryRow {
  id: number;
  batch_uid: string;
  format: string;
  total_rows: number;
  inserted_count: number;
  duplicate_count: number;
  failed_count: number;
  created_at: string;
}

interface ImportErrorRow {
  row: number;
  title?: string;
  error: string;
  raw?: Record<string, unknown>;
}

interface JijiOpportunityRow {
  id: number;
  source_url: string;
  title: string;
  department: string;
  subdepartment: string;
  city_origin: string;
  price_etb: number;
  currency: string;
  condition: string;
  status: string;
  availability_status: string;
  potential_commission_etb: number;
  last_checked_at: string | null;
  published_product_id: number | null;
}

interface JijiOverviewData {
  integrationMode: string;
  stats: {
    discovered: number;
    pending_approval: number;
    approved: number;
    rejected: number;
    duplicate: number;
    unavailable: number;
    potential_commission_etb: number;
  };
  items: JijiOpportunityRow[];
}

interface SystemHealthData {
  databaseConnected: boolean;
  databaseError: string | null;
  apiConnected: boolean;
  lastSuccessfulSync: string | null;
  lastSuccessfulSyncSummary: string | null;
  lastFailedSync: string | null;
  lastFailedSyncError: string | null;
  totalActiveListings: number;
  demoPendingCount: number;
  listingsCreatedToday: number;
  pendingImports: number;
  failedWrites: number;
  imageUploadFailures: number;
  lastSuccessfulDbWrite: string | null;
  recentErrors: Array<{
    id: number;
    operation: string;
    record_id: string;
    category: string;
    message: string;
    resolved: number;
    created_at: string;
  }>;
  checkedAt: string;
}

const CANONICAL_IMPORT_FIELDS = [
  'title',
  'department',
  'subdepartment',
  'city_origin',
  'price_etb',
  'currency',
  'condition',
  'description',
  'seller_name',
  'seller_phone',
  'source_type',
  'attributes_json',
  'image_url',
] as const;

function parseSimpleCsvPreview(text: string): { headers: string[]; rows: Array<Record<string, string>> } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = parseLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < Math.min(lines.length, 201); i++) {
    const cols = parseLine(lines[i]);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = cols[idx] ?? '';
    });
    rows.push(obj);
  }
  return { headers, rows };
}

export function SubmitImportCenter({
  open,
  initialTab = 'manual',
  user,
  authToken,
  onClose,
  onOpenAuth,
  onCatalogUpdated,
  onNotify,
}: SubmitImportCenterProps) {
  const [activeTab, setActiveTab] = useState<SubmitImportTab>(initialTab);
  const isAdmin = user?.role === 'admin';
  const canSubmit = user?.role === 'admin' || user?.role === 'seller';

  // Manual Listing State (All 13 Canonical Columns)
  const [mTitle, setMTitle] = useState('');
  const [mDept, setMDept] = useState(FINDIT_DEPARTMENTS[0].label);
  const [mSubdept, setMSubdept] = useState(FINDIT_DEPARTMENTS[0].subdepartments[0] || 'General');
  const [mCity, setMCity] = useState('Arba Minch');
  const [mPrice, setMPrice] = useState('');
  const [mCurrency, setMCurrency] = useState<'ETB' | 'USD' | 'EUR'>('ETB');
  const [mCondition, setMCondition] = useState('Brand New');
  const [mSellerName, setMSellerName] = useState('');
  const [mSellerPhone, setMSellerPhone] = useState('');
  const [mSourceType, setMSourceType] = useState('seller_direct');
  const [mDescription, setMDescription] = useState('');
  const [mImageUrl, setMImageUrl] = useState('');
  const [mStock, setMStock] = useState('1');
  const [mAttrs, setMAttrs] = useState<Array<{ key: string; value: string }>>([
    { key: 'Warranty', value: '' },
  ]);
  const [mUploadingImg, setMUploadingImg] = useState(false);
  const [mSubmitting, setMSubmitting] = useState(false);
  const [mError, setMError] = useState('');
  const [mSuccess, setMSuccess] = useState('');

  // Batch Import State
  const [bFormat, setBFormat] = useState<'csv' | 'json'>('csv');
  const [bRawText, setBRawText] = useState('');
  const [bColumnMap, setBColumnMap] = useState<Record<string, string>>({});
  const [bPartnerConfirmed, setBPartnerConfirmed] = useState(true);
  const [bImporting, setBImporting] = useState(false);
  const [bProgress, setBProgress] = useState(0);
  const [bResult, setBResult] = useState<{
    ok: boolean;
    batchUid?: string;
    insertedCount: number;
    duplicateCount: number;
    failedCount: number;
    errors: ImportErrorRow[];
  } | null>(null);
  const [bHistory, setBHistory] = useState<ImportHistoryRow[]>([]);

  // Jiji Sourcing State
  const [jijiData, setJijiData] = useState<JijiOverviewData | null>(null);
  const [jijiLoading, setJijiLoading] = useState(false);
  const [jUrl, setJUrl] = useState('');
  const [jTitle, setJTitle] = useState('');
  const [jDept, setJDept] = useState(FINDIT_DEPARTMENTS[3].label);
  const [jCity, setJCity] = useState('Addis Ababa');
  const [jPrice, setJPrice] = useState('');
  const [jCurrency, setJCurrency] = useState<'ETB' | 'USD' | 'EUR'>('ETB');
  const [jCondition, setJCondition] = useState('Used - Good');
  const [jDesc, setJDesc] = useState('');
  const [jSubmitting, setJSubmitting] = useState(false);
  const [jBusyId, setJBusyId] = useState<number | null>(null);

  // Admin Health State
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setMError('');
      setMSuccess('');
      if (user) {
        setMSellerName((prev) => prev || user.name || '');
        setMSellerPhone((prev) => prev || user.phone || '');
      }
    }
  }, [open, initialTab, user]);

  const deptMeta = useMemo(
    () => FINDIT_DEPARTMENTS.find((d) => d.label === mDept) || FINDIT_DEPARTMENTS[0],
    [mDept]
  );

  const authHeaders = useMemo((): HeadersInit => {
    return authToken
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` }
      : { 'Content-Type': 'application/json' };
  }, [authToken]);

  const logError = useCallback(
    (operation: string, endpoint: string, method: string, status: number | undefined, message: string, recordId?: string | number) => {
      reportAdminWriteError({
        source: operation,
        endpoint,
        method,
        status,
        message,
        details: recordId !== undefined ? `Record ID: ${recordId}` : undefined,
      });
      if (isAdmin && authToken) {
        fetch('/api/admin/error-logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({
            operation,
            recordId: recordId !== undefined ? String(recordId) : '',
            category: 'client_write',
            message,
          }),
        }).catch(() => {});
      }
    },
    [isAdmin, authToken]
  );

  const loadImportHistory = useCallback(async () => {
    if (!authToken || !canSubmit) return;
    try {
      const r = await fetch('/api/products/import-history', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (r.ok) {
        const d = (await r.json()) as { history?: ImportHistoryRow[] };
        setBHistory(Array.isArray(d.history) ? d.history : []);
      }
    } catch {
      // ignore transient history read issue
    }
  }, [authToken, canSubmit]);

  const loadJiji = useCallback(async () => {
    if (!authToken || !canSubmit) return;
    setJijiLoading(true);
    try {
      const r = await fetch('/api/sourcing/jiji/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const d = await r.json();
      if (r.ok) {
        setJijiData(d as JijiOverviewData);
      } else {
        logError('jiji_overview_fetch', '/api/sourcing/jiji/overview', 'GET', r.status, d.error || 'Failed to load Jiji queue');
      }
    } catch (err) {
      logError('jiji_overview_fetch', '/api/sourcing/jiji/overview', 'GET', 0, err instanceof Error ? err.message : 'Network error');
    } finally {
      setJijiLoading(false);
    }
  }, [authToken, canSubmit, logError]);

  const loadHealth = useCallback(async () => {
    if (!authToken || !isAdmin) return;
    setHealthLoading(true);
    try {
      const r = await fetch('/api/admin/system-health', {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
      });
      const d = await r.json();
      if (r.ok) {
        setHealth(d as SystemHealthData);
      } else {
        logError('system_health_fetch', '/api/admin/system-health', 'GET', r.status, d.error || 'Health check failed');
      }
    } catch (err) {
      logError('system_health_fetch', '/api/admin/system-health', 'GET', 0, err instanceof Error ? err.message : 'Network error');
    } finally {
      setHealthLoading(false);
    }
  }, [authToken, isAdmin, logError]);

  useEffect(() => {
    if (!open) return;
    if (activeTab === 'batch') loadImportHistory();
    if (activeTab === 'jiji') loadJiji();
    if (activeTab === 'health') loadHealth();
  }, [open, activeTab, loadImportHistory, loadJiji, loadHealth]);

  // Live Preview for CSV / JSON Batch Import
  const batchPreview = useMemo(() => {
    const raw = bRawText.trim();
    if (!raw) return { headers: [] as string[], rows: [] as Array<Record<string, unknown>>, parseError: '' };
    if (bFormat === 'csv') {
      const parsed = parseSimpleCsvPreview(raw);
      return { headers: parsed.headers, rows: parsed.rows, parseError: '' };
    }
    try {
      const json: unknown = JSON.parse(raw);
      const arr: unknown[] | null = Array.isArray(json)
        ? json
        : json && typeof json === 'object' && Array.isArray((json as { items?: unknown }).items)
          ? ((json as { items: unknown[] }).items)
          : null;
      if (!arr) return { headers: [] as string[], rows: [] as Array<Record<string, unknown>>, parseError: 'JSON must be an array of listing objects.' };
      const rows: Array<Record<string, unknown>> = arr
        .filter((x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === 'object' && !Array.isArray(x))
        .slice(0, 200);
      const headers: string[] = Array.from(new Set(rows.flatMap((r: Record<string, unknown>) => Object.keys(r))));
      return { headers, rows, parseError: '' };
    } catch {
      return { headers: [] as string[], rows: [] as Array<Record<string, unknown>>, parseError: 'Invalid JSON syntax.' };
    }
  }, [bFormat, bRawText]);

  // Initialize identity mapping when headers change
  useEffect(() => {
    if (batchPreview.headers.length === 0) return;
    setBColumnMap((prev) => {
      const next = { ...prev };
      for (const field of CANONICAL_IMPORT_FIELDS) {
        if (!next[field]) {
          const found = batchPreview.headers.find(
            (h) => h.toLowerCase() === field.toLowerCase() || h.toLowerCase().replace(/\s+/g, '_') === field
          );
          if (found) next[field] = found;
        }
      }
      return next;
    });
  }, [batchPreview.headers]);

  async function handleImageUpload(file: File | null) {
    if (!file || !authToken) return;
    if (file.size > 2.4 * 1024 * 1024) {
      const msg = `${file.name} exceeds 2.4MB limit.`;
      setMError(msg);
      logError('image_upload', '/api/uploads/image', 'POST', 400, msg);
      return;
    }
    setMUploadingImg(true);
    setMError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read selected image file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/uploads/image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        const msg = data.error || 'Image upload failed.';
        setMError(msg);
        logError('image_upload', '/api/uploads/image', 'POST', res.status, msg);
        return;
      }
      setMImageUrl(String(data.url));
      onNotify('Image uploaded and verified.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image upload network error.';
      setMError(msg);
      logError('image_upload', '/api/uploads/image', 'POST', 0, msg);
    } finally {
      setMUploadingImg(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMError('');
    setMSuccess('');
    if (!canSubmit || !authToken) {
      onOpenAuth();
      return;
    }
    const priceNum = Number(mPrice);
    if (!mTitle.trim()) {
      setMError('Listing title is required.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setMError('Enter a valid upfront price greater than 0.');
      return;
    }
    if (!mDescription.trim()) {
      setMError('A clear listing description is required.');
      return;
    }

    const attributesObj: Record<string, string> = {};
    for (const pair of mAttrs) {
      if (pair.key.trim() && pair.value.trim()) {
        attributesObj[pair.key.trim()] = pair.value.trim();
      }
    }

    setMSubmitting(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          title: mTitle.trim(),
          department: mDept,
          subdepartment: mSubdept.trim() || 'General',
          category_slug: resolveCategorySlugFromDepartment(mDept),
          subcategory: mSubdept.trim() || 'General',
          city: mCity,
          city_origin: mCity,
          price_etb: priceNum,
          price_currency: mCurrency,
          currency: mCurrency,
          condition: mCondition,
          seller_name: mSellerName.trim() || user?.name || '',
          seller_phone: mSellerPhone.trim(),
          source_type: mSourceType,
          attributes_json: JSON.stringify(attributesObj),
          attributes: attributesObj,
          description: mDescription.trim(),
          stock: Math.max(0, Number(mStock) || 1),
          image_url: mImageUrl.trim(),
          images: mImageUrl.trim() ? [mImageUrl.trim()] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Failed to save listing.';
        setMError(msg);
        logError('manual_listing_create', '/api/products', 'POST', res.status, msg);
        return;
      }
      const createdId = data.product?.id;
      const statusLabel = data.approvalStatus === 'approved' ? 'LIVE in catalog' : 'saved as PENDING REVIEW';
      setMSuccess(`Listing #${createdId} confirmed in database (${statusLabel}).`);
      setMTitle('');
      setMPrice('');
      setMDescription('');
      setMImageUrl('');
      setMAttrs([{ key: 'Warranty', value: '' }]);
      onCatalogUpdated();
      onNotify(`Listing #${createdId} created and live counts synced.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error while saving listing.';
      setMError(msg);
      logError('manual_listing_create', '/api/products', 'POST', 0, msg);
    } finally {
      setMSubmitting(false);
    }
  }

  async function handleBatchFileChange(file: File | null) {
    if (!file) return;
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.json')) {
      setBFormat('json');
    } else {
      setBFormat('csv');
    }
    setBRawText(text);
    setBResult(null);
  }

  async function runBatchImport(overrideItems?: Array<Record<string, unknown>>) {
    if (!authToken || !canSubmit) {
      onOpenAuth();
      return;
    }
    setBImporting(true);
    setBProgress(25);
    setBResult(null);
    try {
      const payload = overrideItems
        ? {
            format: 'json',
            items: overrideItems,
            partnerApprovedConfirmed: bPartnerConfirmed,
          }
        : bFormat === 'csv'
          ? {
              format: 'csv',
              csvText: bRawText,
              columnMap: bColumnMap,
              partnerApprovedConfirmed: bPartnerConfirmed,
            }
          : {
              format: 'json',
              items: batchPreview.rows,
              columnMap: bColumnMap,
              partnerApprovedConfirmed: bPartnerConfirmed,
            };

      setBProgress(60);
      const res = await fetch('/api/products/batch-import', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      setBProgress(90);
      const data = await res.json();
      if (!res.ok && res.status !== 207) {
        const msg = data.error || 'Batch import failed.';
        setBResult({
          ok: false,
          insertedCount: Number(data.insertedCount || 0),
          duplicateCount: Number(data.duplicateCount || 0),
          failedCount: Number(data.failedCount || (Array.isArray(data.errors) ? data.errors.length : 1)),
          errors: Array.isArray(data.errors) ? data.errors : [{ row: 0, error: msg }],
        });
        logError('batch_import', '/api/products/batch-import', 'POST', res.status, msg);
        return;
      }
      setBResult({
        ok: true,
        batchUid: data.batchUid,
        insertedCount: Number(data.insertedCount || 0),
        duplicateCount: Number(data.duplicateCount || 0),
        failedCount: Number(data.failedCount || 0),
        errors: Array.isArray(data.errors) ? data.errors : [],
      });
      onCatalogUpdated();
      loadImportHistory();
      onNotify(`Batch import complete: ${data.insertedCount || 0} inserted, ${data.duplicateCount || 0} duplicates, ${data.failedCount || 0} failed.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Batch import network error.';
      setBResult({
        ok: false,
        insertedCount: 0,
        duplicateCount: 0,
        failedCount: 1,
        errors: [{ row: 0, error: msg }],
      });
      logError('batch_import', '/api/products/batch-import', 'POST', 0, msg);
    } finally {
      setBProgress(100);
      setBImporting(false);
    }
  }

  async function handleJijiSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !canSubmit) {
      onOpenAuth();
      return;
    }
    setJSubmitting(true);
    try {
      const res = await fetch('/api/sourcing/jiji/submit-url', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          source_url: jUrl.trim(),
          title: jTitle.trim(),
          department: jDept,
          city_origin: jCity,
          price_etb: Number(jPrice),
          currency: jCurrency,
          condition: jCondition,
          description: jDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        logError('jiji_submit_url', '/api/sourcing/jiji/submit-url', 'POST', res.status, data.error || 'Failed to queue Jiji URL');
        onNotify(data.error || 'Could not queue Jiji listing.');
        return;
      }
      setJUrl('');
      setJTitle('');
      setJPrice('');
      setJDesc('');
      onNotify('Jiji opportunity queued for review.');
      loadJiji();
    } catch (err) {
      logError('jiji_submit_url', '/api/sourcing/jiji/submit-url', 'POST', 0, err instanceof Error ? err.message : 'Network error');
    } finally {
      setJSubmitting(false);
    }
  }

  async function handleJijiAction(id: number, action: 'check' | 'approve' | 'reject' | 'publish') {
    if (!authToken) return;
    setJBusyId(id);
    try {
      const url =
        action === 'check'
          ? `/api/sourcing/jiji/${id}/check`
          : action === 'publish'
            ? `/api/sourcing/jiji/${id}/publish`
            : `/api/sourcing/jiji/${id}/status`;
      const body =
        action === 'approve'
          ? JSON.stringify({ status: 'approved' })
          : action === 'reject'
            ? JSON.stringify({ status: 'rejected' })
            : undefined;
      const res = await fetch(url, {
        method: 'POST',
        headers: authHeaders,
        body,
      });
      const data = await res.json();
      if (!res.ok) {
        logError(`jiji_${action}`, url, 'POST', res.status, data.error || `Failed to ${action} Jiji item`, id);
        onNotify(data.error || `Action failed: ${action}`);
        return;
      }
      if (action === 'publish') {
        onCatalogUpdated();
        onNotify(`Published Jiji opportunity #${id} as live listing #${data.productId}.`);
      } else if (action === 'check') {
        onNotify(`Availability check complete: ${data.availability}`);
      } else {
        onNotify(`Jiji opportunity #${id} updated to ${data.status}.`);
      }
      loadJiji();
    } catch (err) {
      logError(`jiji_${action}`, `/api/sourcing/jiji/${id}/${action}`, 'POST', 0, err instanceof Error ? err.message : 'Network error', id);
    } finally {
      setJBusyId(null);
    }
  }

  async function handleSyncNow() {
    if (!authToken || !isAdmin) return;
    setSyncingNow(true);
    try {
      const res = await fetch('/api/admin/catalog/sync-now', {
        method: 'POST',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) {
        logError('catalog_sync_now', '/api/admin/catalog/sync-now', 'POST', res.status, data.error || 'Sync failed');
        return;
      }
      onCatalogUpdated();
      onNotify(`Catalog synchronized (${data.liveCounts?.totalApproved ?? 0} live listings).`);
      loadHealth();
    } catch (err) {
      logError('catalog_sync_now', '/api/admin/catalog/sync-now', 'POST', 0, err instanceof Error ? err.message : 'Network error');
    } finally {
      setSyncingNow(false);
    }
  }

  async function handleClearResolvedLogs() {
    if (!authToken || !isAdmin) return;
    const res = await fetch('/api/admin/error-logs/clear', {
      method: 'POST',
      headers: authHeaders,
    });
    if (res.ok) {
      onNotify('Admin error logs marked resolved.');
      loadHealth();
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="SUBMIT LISTING / PARTNER IMPORT"
    >
      <div className="bg-white dark:bg-[#111915] border border-[#DDD5C4] dark:border-[#24342C] rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-[#161A18] dark:text-[#FAF8F3]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0F291E] text-[#FAF8F3] border-b border-[#C59B38]/35 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#E2BC5B]">
              FINDIT ETHIO · Inventory &amp; Partner Pipeline
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold truncate">
              SUBMIT LISTING / PARTNER IMPORT
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close center"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 bg-[#F4EFE6] dark:bg-[#15201A] border-b border-[#DDD5C4] dark:border-[#24342C] flex items-center gap-1.5 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'manual'
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                : 'bg-white dark:bg-[#1B2621] text-[#4D5550] dark:text-[#C5D0C9] border border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Manual Listing (13 Fields)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('batch')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'batch'
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                : 'bg-white dark:bg-[#1B2621] text-[#4D5550] dark:text-[#C5D0C9] border border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>CSV / JSON Batch Import</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('jiji')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'jiji'
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                : 'bg-white dark:bg-[#1B2621] text-[#4D5550] dark:text-[#C5D0C9] border border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Jiji Sourcing Hub</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('health')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'health'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                  : 'bg-white dark:bg-[#1B2621] text-[#4D5550] dark:text-[#C5D0C9] border border-[#DDD5C4] dark:border-[#24342C]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Admin System Health</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!canSubmit ? (
            <div className="p-6 rounded-2xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#16201B] text-center space-y-3">
              <ShieldCheck className="w-10 h-10 text-[#C59B38] mx-auto" />
              <h3 className="font-display text-lg font-bold">Approved Seller, Partner, or Admin Access Required</h3>
              <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] max-w-md mx-auto">
                Manual listing submissions, CSV/JSON batch imports, and Jiji sourcing queues are restricted to authorized accounts to keep FINDIT ETHIO inventory verified and error-free.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
              >
                Sign In / Register Seller Account
              </button>
            </div>
          ) : (
            <>
              {/* TAB 1: MANUAL LISTING */}
              {activeTab === 'manual' && (
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  {mError && (
                    <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{mError}</span>
                    </div>
                  )}
                  {mSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{mSuccess}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Title *</label>
                      <input
                        required
                        value={mTitle}
                        onChange={(e) => setMTitle(e.target.value)}
                        placeholder="e.g. Gamo Highland Washed Coffee 5kg Bag"
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Source Type</label>
                      <select
                        value={mSourceType}
                        onChange={(e) => setMSourceType(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      >
                        {FINDIT_SOURCE_TYPES.filter((s) => isAdmin || s.value !== 'demo_sample').map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Department (11 Canonical)</label>
                      <select
                        value={mDept}
                        onChange={(e) => {
                          const nextDept = e.target.value;
                          setMDept(nextDept);
                          const def = FINDIT_DEPARTMENTS.find((d) => d.label === nextDept);
                          setMSubdept(def?.subdepartments[0] || 'General');
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      >
                        {FINDIT_DEPARTMENTS.map((d) => (
                          <option key={d.key} value={d.label}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Subdepartment</label>
                      <input
                        list="subdept-options"
                        value={mSubdept}
                        onChange={(e) => setMSubdept(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                      <datalist id="subdept-options">
                        {deptMeta.subdepartments.map((s) => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">City Origin</label>
                      <select
                        value={mCity}
                        onChange={(e) => setMCity(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      >
                        {FINDIT_PRIMARY_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Price *</label>
                      <input
                        required
                        type="number"
                        min={1}
                        step="any"
                        value={mPrice}
                        onChange={(e) => setMPrice(e.target.value)}
                        placeholder="e.g. 4500"
                        className="w-full px-3 py-2 font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Currency</label>
                      <select
                        value={mCurrency}
                        onChange={(e) => setMCurrency(e.target.value as 'ETB' | 'USD' | 'EUR')}
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      >
                        <option value="ETB">ETB</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Condition</label>
                      <select
                        value={mCondition}
                        onChange={(e) => setMCondition(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      >
                        <option value="Brand New">Brand New</option>
                        <option value="Like New">Like New</option>
                        <option value="Refurbished">Refurbished</option>
                        <option value="Used - Good">Used - Good</option>
                        <option value="Ready to Move">Ready to Move</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Seller Name</label>
                      <input
                        value={mSellerName}
                        onChange={(e) => setMSellerName(e.target.value)}
                        placeholder="Verified business or seller name"
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Seller Phone</label>
                      <input
                        value={mSellerPhone}
                        onChange={(e) => setMSellerPhone(e.target.value)}
                        placeholder="e.g. 09XXXXXXXX"
                        className="w-full px-3 py-2 font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Stock Quantity</label>
                      <input
                        type="number"
                        min={0}
                        value={mStock}
                        onChange={(e) => setMStock(e.target.value)}
                        className="w-full px-3 py-2 font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                    </div>
                  </div>

                  {/* Image Upload + URL */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
                    <div className="sm:col-span-2">
                      <label className="block font-semibold mb-1">Primary Image URL (or Upload)</label>
                      <input
                        value={mImageUrl}
                        onChange={(e) => setMImageUrl(e.target.value)}
                        placeholder="https://... or upload an image file"
                        className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      />
                    </div>
                    <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#C59B38]/60 bg-[#C59B38]/12 hover:bg-[#C59B38]/20 text-[#0F291E] dark:text-[#E2BC5B] font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{mUploadingImg ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={mUploadingImg}
                        onChange={(e) => handleImageUpload(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>

                  {/* Attributes JSON Builder */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold">Structured Attributes (attributes_json)</label>
                      <button
                        type="button"
                        onClick={() => setMAttrs((prev) => [...prev, { key: '', value: '' }])}
                        className="text-[11px] font-bold text-[#9E7823] dark:text-[#E2BC5B] hover:underline"
                      >
                        + Add Attribute
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {mAttrs.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2">
                          <input
                            value={row.key}
                            onChange={(e) =>
                              setMAttrs((prev) => prev.map((x, i) => (i === idx ? { ...x, key: e.target.value } : x)))
                            }
                            placeholder="Key (e.g. Brand, Capacity, Color)"
                            className="col-span-5 px-2.5 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                          />
                          <input
                            value={row.value}
                            onChange={(e) =>
                              setMAttrs((prev) => prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))
                            }
                            placeholder="Value (e.g. 2025, 3HP, Silver)"
                            className="col-span-6 px-2.5 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                          />
                          <button
                            type="button"
                            onClick={() => setMAttrs((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove attribute"
                            className="col-span-1 flex items-center justify-center rounded-lg border border-[#DDD5C4] dark:border-[#24342C] hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block font-semibold mb-1">Description *</label>
                    <textarea
                      required
                      rows={3}
                      value={mDescription}
                      onChange={(e) => setMDescription(e.target.value)}
                      placeholder="Condition details, delivery terms, origin verification, and pricing notes."
                      className="w-full px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={mSubmitting}
                      className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold disabled:opacity-50"
                    >
                      {mSubmitting ? 'Saving to Database...' : 'Publish Listing to Database'}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: CSV / JSON BATCH IMPORT */}
              {activeTab === 'batch' && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBFormat('csv')}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          bFormat === 'csv'
                            ? 'bg-[#0F291E] text-[#E2BC5B]'
                            : 'border border-[#DDD5C4] dark:border-[#24342C]'
                        }`}
                      >
                        CSV Format
                      </button>
                      <button
                        type="button"
                        onClick={() => setBFormat('json')}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          bFormat === 'json'
                            ? 'bg-[#0F291E] text-[#E2BC5B]'
                            : 'border border-[#DDD5C4] dark:border-[#24342C]'
                        }`}
                      >
                        JSON Format
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href="/api/products/import-template?format=csv"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>CSV Template</span>
                      </a>
                      <a
                        href="/api/products/import-template?format=json"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>JSON Template</span>
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#16201B] border border-dashed border-[#C59B38]/60">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#C59B38] text-[#0C120F] font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Choose CSV or JSON File</span>
                      <input
                        type="file"
                        accept=".csv,.json,text/csv,application/json"
                        className="sr-only"
                        onChange={(e) => handleBatchFileChange(e.target.files?.[0] || null)}
                      />
                    </label>
                    <span className="text-[#5A635D] dark:text-[#A9B4AD]">
                      Max 200 rows per batch. Paste data below or upload a partner feed file.
                    </span>
                  </div>

                  <textarea
                    rows={6}
                    value={bRawText}
                    onChange={(e) => {
                      setBRawText(e.target.value);
                      setBResult(null);
                    }}
                    placeholder={
                      bFormat === 'csv'
                        ? 'title,department,subdepartment,city_origin,price_etb,currency,condition,seller_name,seller_phone,source_type,description\n...'
                        : '[{"title":"...","department":"Coffee, Honey & Wine","city_origin":"Arba Minch","price_etb":3500,"currency":"ETB","condition":"Brand New","description":"..."}]'
                    }
                    className="w-full px-3 py-2 font-mono text-[11px] rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                  />

                  {batchPreview.parseError && (
                    <div role="alert" className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-800 dark:text-rose-200">
                      {batchPreview.parseError}
                    </div>
                  )}

                  {/* Column Mapping */}
                  {batchPreview.headers.length > 0 && (
                    <div className="p-3 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#15201A] space-y-2">
                      <p className="font-bold">Column Mapping ({batchPreview.rows.length} preview rows detected)</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {CANONICAL_IMPORT_FIELDS.slice(0, 8).map((field) => (
                          <label key={field} className="space-y-0.5">
                            <span className="text-[10px] font-mono text-[#5A635D] dark:text-[#A9B4AD] block">{field}</span>
                            <select
                              value={bColumnMap[field] || ''}
                              onChange={(e) => setBColumnMap((prev) => ({ ...prev, [field]: e.target.value }))}
                              className="w-full px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410] text-[11px]"
                            >
                              <option value="">(auto)</option>
                              {batchPreview.headers.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={bPartnerConfirmed}
                      onChange={(e) => setBPartnerConfirmed(e.target.checked)}
                    />
                    <span>I confirm all rows are original or authorized partner-approved listings (no unauthorized scraped data).</span>
                  </label>

                  {bImporting && (
                    <div className="w-full h-2 rounded-full bg-[#EFEAE0] dark:bg-[#1F2C25] overflow-hidden">
                      <div className="h-full bg-[#C59B38] transition-all duration-300" style={{ width: `${bProgress}%` }} />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={bImporting || batchPreview.rows.length === 0 || !bPartnerConfirmed}
                      onClick={() => runBatchImport()}
                      className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold disabled:opacity-50"
                    >
                      {bImporting ? 'Importing...' : `Run Batch Import (${batchPreview.rows.length} rows)`}
                    </button>
                    {bResult && bResult.errors.some((e) => e.raw) && (
                      <button
                        type="button"
                        onClick={() =>
                          runBatchImport(
                            bResult.errors.map((e) => e.raw).filter((r): r is Record<string, unknown> => Boolean(r))
                          )
                        }
                        className="px-4 py-2.5 rounded-xl border border-amber-500 text-amber-800 dark:text-amber-300 font-bold"
                      >
                        Retry Failed Rows ({bResult.errors.filter((e) => e.raw).length})
                      </button>
                    )}
                  </div>

                  {bResult && (
                    <div className={`p-3.5 rounded-xl border space-y-2 ${bResult.failedCount > 0 ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30' : 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'}`}>
                      <div className="flex flex-wrap gap-4 font-mono font-bold">
                        <span className="text-emerald-700 dark:text-emerald-300">Inserted: {bResult.insertedCount}</span>
                        <span className="text-amber-700 dark:text-amber-300">Duplicates: {bResult.duplicateCount}</span>
                        <span className="text-rose-700 dark:text-rose-300">Failed: {bResult.failedCount}</span>
                        {bResult.batchUid && <span className="opacity-70">Batch: {bResult.batchUid}</span>}
                      </div>
                      {bResult.errors.length > 0 && (
                        <ul className="space-y-1 max-h-36 overflow-y-auto text-[11px] text-rose-800 dark:text-rose-200">
                          {bResult.errors.map((err, i) => (
                            <li key={i}>
                              Row {err.row}: {err.error}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Persistent Import History */}
                  {bHistory.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#E3DDD0] dark:border-[#24342C]">
                      <h4 className="font-bold">Recent Import History</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="text-left border-b border-[#DDD5C4] dark:border-[#24342C] text-[#5A635D] dark:text-[#A9B4AD]">
                              <th className="py-1.5 pr-3">Batch</th>
                              <th className="py-1.5 pr-3">Format</th>
                              <th className="py-1.5 pr-3">Total</th>
                              <th className="py-1.5 pr-3">Inserted</th>
                              <th className="py-1.5 pr-3">Dup</th>
                              <th className="py-1.5 pr-3">Failed</th>
                              <th className="py-1.5">Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {bHistory.slice(0, 10).map((h) => (
                              <tr key={h.id} className="border-b border-[#EFEAE0] dark:border-[#1E2A24] font-mono">
                                <td className="py-1.5 pr-3">{h.batch_uid}</td>
                                <td className="py-1.5 pr-3 uppercase">{h.format}</td>
                                <td className="py-1.5 pr-3">{h.total_rows}</td>
                                <td className="py-1.5 pr-3 text-emerald-700 dark:text-emerald-300">{h.inserted_count}</td>
                                <td className="py-1.5 pr-3 text-amber-700 dark:text-amber-300">{h.duplicate_count}</td>
                                <td className="py-1.5 pr-3 text-rose-700 dark:text-rose-300">{h.failed_count}</td>
                                <td className="py-1.5 opacity-75">{h.created_at?.slice(0, 16)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: JIJI SOURCING HUB */}
              {activeTab === 'jiji' && (
                <div className="space-y-4 text-xs">
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Authorized Sourcing Only: Submit approved <strong>jiji.com.et / jiji.et</strong> listing URLs or partner feeds for review. Private seller contacts are never scraped. Every opportunity requires approval before publishing.
                    </span>
                  </div>

                  {jijiData && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                      {[
                        ['Discovered', jijiData.stats.discovered],
                        ['Pending', jijiData.stats.pending_approval],
                        ['Approved', jijiData.stats.approved],
                        ['Rejected', jijiData.stats.rejected],
                        ['Duplicate', jijiData.stats.duplicate],
                        ['Unavailable', jijiData.stats.unavailable],
                        ['Est. Comm (ETB)', Math.round(jijiData.stats.potential_commission_etb).toLocaleString()],
                      ].map(([label, val]) => (
                        <div key={String(label)} className="p-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#15201A]">
                          <span className="block text-[10px] text-[#5A635D] dark:text-[#A9B4AD]">{label}</span>
                          <strong className="font-mono text-sm">{val}</strong>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleJijiSubmit} className="p-3.5 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#15201A] space-y-3">
                    <h4 className="font-bold">Submit Authorized Jiji Listing URL</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      <input
                        required
                        value={jUrl}
                        onChange={(e) => setJUrl(e.target.value)}
                        placeholder="https://jiji.com.et/..."
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                      />
                      <input
                        required
                        value={jTitle}
                        onChange={(e) => setJTitle(e.target.value)}
                        placeholder="Listing Title"
                        className="px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                      />
                      <select
                        value={jDept}
                        onChange={(e) => setJDept(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                      >
                        {FINDIT_DEPARTMENTS.map((d) => (
                          <option key={d.key} value={d.label}>{d.label}</option>
                        ))}
                      </select>
                      <select
                        value={jCity}
                        onChange={(e) => setJCity(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                      >
                        {FINDIT_PRIMARY_CITIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          required
                          type="number"
                          min={1}
                          value={jPrice}
                          onChange={(e) => setJPrice(e.target.value)}
                          placeholder="Price"
                          className="col-span-2 px-2.5 py-2 font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                        />
                        <select
                          value={jCurrency}
                          onChange={(e) => setJCurrency(e.target.value as 'ETB' | 'USD' | 'EUR')}
                          className="px-2 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                        >
                          <option value="ETB">ETB</option>
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                        </select>
                      </div>
                      <select
                        value={jCondition}
                        onChange={(e) => setJCondition(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                      >
                        <option value="Brand New">Brand New</option>
                        <option value="Like New">Like New</option>
                        <option value="Used - Good">Used - Good</option>
                        <option value="Refurbished">Refurbished</option>
                      </select>
                      <input
                        value={jDesc}
                        onChange={(e) => setJDesc(e.target.value)}
                        placeholder="Short notes / specs"
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1410]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={jSubmitting}
                      className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold disabled:opacity-50"
                    >
                      {jSubmitting ? 'Submitting...' : 'Queue Jiji Opportunity'}
                    </button>
                  </form>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold">Sourcing Review Queue</h4>
                      <button
                        type="button"
                        onClick={loadJiji}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E7823] dark:text-[#E2BC5B]"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${jijiLoading ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>
                    </div>
                    {(jijiData?.items || []).length === 0 ? (
                      <p className="text-[#5A635D] dark:text-[#A9B4AD] py-4 text-center">
                        No Jiji opportunities queued yet. Submit an authorized URL above to begin.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {(jijiData?.items || []).map((it) => (
                          <div key={it.id} className="p-3 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <strong className="truncate">{it.title}</strong>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1F2C25]">
                                  {it.status}
                                </span>
                                <span className="text-[10px] font-mono opacity-75">
                                  avail: {it.availability_status}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-[#5A635D] dark:text-[#A9B4AD] flex flex-wrap gap-2">
                                <span>{it.department}</span>
                                <span>· {it.city_origin}</span>
                                <span>· {Math.round(it.price_etb).toLocaleString()} ETB</span>
                                <a href={it.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-[#229ED9] hover:underline">
                                  Source <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={jBusyId === it.id}
                                onClick={() => handleJijiAction(it.id, 'check')}
                                className="px-2.5 py-1 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] font-semibold"
                              >
                                Check
                              </button>
                              {isAdmin && it.status !== 'published' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={jBusyId === it.id}
                                    onClick={() => handleJijiAction(it.id, 'approve')}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={jBusyId === it.id}
                                    onClick={() => handleJijiAction(it.id, 'publish')}
                                    className="px-2.5 py-1 rounded-lg bg-[#0F291E] text-[#E2BC5B] font-semibold"
                                  >
                                    Publish
                                  </button>
                                  <button
                                    type="button"
                                    disabled={jBusyId === it.id}
                                    onClick={() => handleJijiAction(it.id, 'reject')}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: ADMIN SYSTEM HEALTH */}
              {activeTab === 'health' && isAdmin && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm">Live Database &amp; Catalog Synchronization Health</h4>
                      <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                        Checked: {health?.checkedAt ? new Date(health.checkedAt).toLocaleString() : '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={loadHealth}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] font-semibold"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        disabled={syncingNow}
                        onClick={handleSyncNow}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
                        <span>{syncingNow ? 'Syncing...' : 'Sync Now'}</span>
                      </button>
                    </div>
                  </div>

                  {health && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          ['Database', health.databaseConnected ? 'Connected' : 'Disconnected', health.databaseConnected],
                          ['API Server', health.apiConnected ? 'Online' : 'Offline', health.apiConnected],
                          ['Active Live Listings', health.totalActiveListings, true],
                          ['Demo Pending (Hidden)', health.demoPendingCount, true],
                          ['Created Today', health.listingsCreatedToday, true],
                          ['Pending Imports / Jiji', health.pendingImports, true],
                          ['Unresolved Failed Writes', health.failedWrites, health.failedWrites === 0],
                          ['Image Upload Failures', health.imageUploadFailures, health.imageUploadFailures === 0],
                        ].map(([label, value, ok]) => (
                          <div
                            key={String(label)}
                            className={`p-3 rounded-xl border ${
                              ok
                                ? 'border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#15201A]'
                                : 'border-rose-400 bg-rose-50 dark:bg-rose-950/40'
                            }`}
                          >
                            <span className="block text-[10px] text-[#5A635D] dark:text-[#A9B4AD]">{label}</span>
                            <strong className="font-mono text-sm">{String(value)}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] font-mono">
                        <div className="p-2.5 rounded-lg border border-[#E3DDD0] dark:border-[#24342C]">
                          <span className="block opacity-70">Last Successful Sync</span>
                          <span>{health.lastSuccessfulSync || 'None yet'}</span>
                        </div>
                        <div className="p-2.5 rounded-lg border border-[#E3DDD0] dark:border-[#24342C]">
                          <span className="block opacity-70">Last Failed Sync</span>
                          <span>{health.lastFailedSync || 'None'}</span>
                        </div>
                        <div className="p-2.5 rounded-lg border border-[#E3DDD0] dark:border-[#24342C]">
                          <span className="block opacity-70">Last DB Write</span>
                          <span>{health.lastSuccessfulDbWrite || '—'}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h5 className="font-bold">Recent Server Write / Sync Errors</h5>
                          {health.failedWrites > 0 && (
                            <button
                              type="button"
                              onClick={handleClearResolvedLogs}
                              className="text-[11px] font-bold text-[#9E7823] dark:text-[#E2BC5B] hover:underline"
                            >
                              Mark All Resolved
                            </button>
                          )}
                        </div>
                        {health.recentErrors.length === 0 ? (
                          <p className="py-3 text-emerald-700 dark:text-emerald-300 font-medium">
                            Zero failed write errors logged.
                          </p>
                        ) : (
                          <div className="space-y-1.5 max-h-52 overflow-y-auto">
                            {health.recentErrors.map((err) => (
                              <div
                                key={err.id}
                                className={`p-2.5 rounded-lg border text-[11px] ${
                                  err.resolved
                                    ? 'border-[#E3DDD0] dark:border-[#24342C] opacity-65'
                                    : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35'
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono">
                                  <strong>{err.operation}{err.record_id ? ` (#${err.record_id})` : ''}</strong>
                                  <span>{err.created_at}</span>
                                </div>
                                <p className="mt-0.5">{err.message}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
