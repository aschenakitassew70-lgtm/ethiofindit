import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { isMotorCategorySlug } from '../lib/marketplaceI18n';
import { isSupabaseConfigured, type ListingConditionCode } from '../lib/supabase';
import { bulkInsertSupabaseListings, type CreateSupabaseListingInput } from '../services/supabaseMarketplace';
import type { Category, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface BulkImportModalProps {
  open: boolean;
  onClose: () => void;
  user: MarketplaceUser | null;
  authToken?: string | null;
  categories: Category[];
  language: LanguageCode;
  onImported: (count: number) => void;
  onNotify: (msg: string) => void;
}

interface ParsedRowValidation {
  rowNum: number;
  rawTitle: string;
  valid: boolean;
  errors: string[];
  payload?: CreateSupabaseListingInput;
}

/** RFC-4180 compliant minimal CSV parser */
function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

function normalizeCondition(raw: string): ListingConditionCode | null {
  const s = String(raw || 'new').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!s || s === 'new' || s === 'brand_new') return 'new';
  if (s === 'locally_used' || s === 'local_used' || s === 'used' || s === 'used_good') return 'locally_used';
  if (s === 'foreign_used' || s === 'imported_used' || s === 'like_new' || s === 'refurbished') return 'foreign_used';
  return null;
}

const SAMPLE_CSV = `title,category_slug,price_etb,stock,condition,city,sub_city,seller_phone,make,model,year,mileage_km,transmission,fuel_type,plate_code,libre_status,warranty_status,images,description
Bajaj Boxer BM150 2024,automotive-motorcycle,245000,2,new,Arba Minch,Sikela,0911223344,Bajaj,Boxer BM150,2024,0,Manual,Petrol,Code 3,clean,,https://ethiofindit.com/images/placeholder-listing.svg,Brand new commuter motorcycle with clean libre ready for inspection.
iPhone 15 Pro 256GB,smartphones-accessories,138000,3,foreign_used,Addis Ababa,Bole,0911223344,,,,,,,1 Year Apple Warranty,https://ethiofindit.com/images/placeholder-listing.svg,Unlocked 256GB unit in excellent condition with box and cable.`;

export function BulkImportModal({
  open,
  onClose,
  user,
  authToken,
  categories,
  language,
  onImported,
  onNotify,
}: BulkImportModalProps) {
  const isAm = language === 'am';
  const [rawInput, setRawInput] = useState('');
  const [validatedRows, setValidatedRows] = useState<ParsedRowValidation[]>([]);
  const [parseError, setParseError] = useState('');
  const [committing, setCommitting] = useState(false);
  const [resultSummary, setResultSummary] = useState<{
    inserted: number;
    failed: Array<{ index: number; title: string; error: string }>;
  } | null>(null);

  if (!open) return null;

  const knownSlugs = new Set(categories.map((c) => c.slug));

  function validateRecord(record: Record<string, unknown>, rowNum: number): ParsedRowValidation {
    const errors: string[] = [];
    const title = String(record.title || '').trim();
    const categorySlug = String(record.category_slug || record.category || '').trim();
    const priceEtb = Number(record.price_etb ?? record.price);
    const stockRaw = record.stock === '' || record.stock === undefined ? 1 : Number(record.stock);
    const condRaw = String(record.condition || 'new');
    const cond = normalizeCondition(condRaw);
    const city = String(record.city || user?.city || 'Addis Ababa').trim();
    const subCity = String(record.sub_city || '').trim();
    const sellerPhone = String(record.seller_phone || record.phone || user?.phone || '').trim();
    const description = String(record.description || '').trim();

    if (title.length < 3) errors.push('title must be at least 3 characters');
    if (!categorySlug) errors.push('category_slug is required');
    else if (knownSlugs.size > 0 && !knownSlugs.has(categorySlug) && !isMotorCategorySlug(categorySlug)) {
      // Allow valid slug formats even if custom category isn't in initial list
      if (!/^[a-z0-9-]+$/.test(categorySlug)) errors.push(`invalid category_slug "${categorySlug}"`);
    }
    if (!Number.isFinite(priceEtb) || priceEtb <= 0) errors.push('price_etb must be a positive number');
    if (!Number.isFinite(stockRaw) || stockRaw < 0) errors.push('stock must be 0 or greater');
    if (!cond) errors.push(`invalid condition "${condRaw}" (use new, locally_used, or foreign_used)`);
    if (description.length < 5) errors.push('description must be at least 5 characters');

    const imagesRaw = record.images;
    const images: string[] = Array.isArray(imagesRaw)
      ? imagesRaw.map((u) => String(u || '').trim()).filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/'))
      : String(imagesRaw || record.image_url || '')
          .split(/[;|]/)
          .map((u) => u.trim())
          .filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/'));

    const libreRaw = String(record.libre_status || '').trim().toLowerCase();
    if (libreRaw && !['clean', 'in-progress', 'pending'].includes(libreRaw)) {
      errors.push(`libre_status "${libreRaw}" must be clean, in-progress, or pending`);
    }

    const attributes: Record<string, unknown> = {};
    if (isMotorCategorySlug(categorySlug)) {
      if (record.make) attributes.make = String(record.make).trim();
      if (record.model) attributes.model = String(record.model).trim();
      if (record.year) attributes.year = Number(record.year) || String(record.year).trim();
      if (record.mileage_km !== undefined && record.mileage_km !== '') {
        attributes.mileage_km = Number(record.mileage_km) || 0;
      }
      if (record.transmission) attributes.transmission = String(record.transmission).trim();
      if (record.fuel_type) attributes.fuel_type = String(record.fuel_type).trim();
      if (record.plate_code) attributes.plate_code = String(record.plate_code).trim();
      if (libreRaw) attributes.libre_status = libreRaw;
    } else if (record.warranty_status) {
      attributes.warranty_status = String(record.warranty_status).trim();
    }

    if (errors.length > 0) {
      return { rowNum, rawTitle: title || `(Row ${rowNum})`, valid: false, errors };
    }

    return {
      rowNum,
      rawTitle: title,
      valid: true,
      errors: [],
      payload: {
        title,
        titleAm: String(record.title_am || '').trim(),
        categorySlug,
        description,
        priceEtb,
        stock: Math.round(stockRaw),
        condition: cond || 'new',
        city,
        subCity,
        sellerPhone,
        telegramHandle: String(record.telegram_handle || '').trim(),
        originType: String(record.origin_type || 'local') === 'global' ? 'global' : 'local',
        listingType: isMotorCategorySlug(categorySlug) || categorySlug === 'real-estate' ? 'classified' : 'retail',
        images,
        attributes,
      },
    };
  }

  function handleValidate() {
    setParseError('');
    setResultSummary(null);
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setParseError('Paste CSV rows or a JSON array, or upload a .csv / .json file first.');
      setValidatedRows([]);
      return;
    }

    try {
      let records: Array<Record<string, unknown>> = [];
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        records = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        const matrix = parseCsvLines(trimmed);
        if (matrix.length < 2) {
          setParseError('CSV must include a header row plus at least 1 data row.');
          setValidatedRows([]);
          return;
        }
        const headers = matrix[0].map((h) => h.trim().toLowerCase());
        records = matrix.slice(1).map((cols) => {
          const obj: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            obj[h] = cols[idx] ?? '';
          });
          return obj;
        });
      }

      if (records.length === 0) {
        setParseError('No listing rows found.');
        setValidatedRows([]);
        return;
      }
      if (records.length > 100) {
        setParseError('Batch limit is 100 rows per import to keep uploads reliable on mobile networks.');
        setValidatedRows([]);
        return;
      }

      setValidatedRows(records.map((r, i) => validateRecord(r, i + 1)));
    } catch (err) {
      setParseError(err instanceof Error ? `Parse error: ${err.message}` : 'Invalid CSV/JSON syntax.');
      setValidatedRows([]);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setParseError('Import file must be under 1 MB.');
      e.target.value = '';
      return;
    }
    const text = await file.text();
    setRawInput(text);
    setValidatedRows([]);
    setResultSummary(null);
    e.target.value = '';
  }

  function handleDownloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ethiofindit-bulk-listings-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleCommit() {
    const validPayloads = validatedRows.filter((r) => r.valid && r.payload).map((r) => r.payload!);
    if (validPayloads.length === 0) return;

    setCommitting(true);
    setParseError('');
    try {
      if (isSupabaseConfigured) {
        const res = await bulkInsertSupabaseListings(validPayloads);
        setResultSummary({ inserted: res.inserted.length, failed: res.failed });
        if (res.inserted.length > 0) {
          onImported(res.inserted.length);
          onNotify(`Imported ${res.inserted.length} listings into Supabase cloud database.`);
        }
        if (res.failed.length > 0) {
          setParseError(`${res.failed.length} row(s) failed database insert. Review details below.`);
        }
        return;
      }

      const apiRes = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          rows: validPayloads.slice(0, 50).map((p) => ({
            title: p.title,
            category_slug: p.categorySlug,
            price_etb: p.priceEtb,
            stock: p.stock,
            condition: p.condition === 'new' ? 'Brand New' : p.condition === 'locally_used' ? 'Locally Used' : 'Foreign Used',
            city: p.city,
            origin_type: p.originType,
            image_url: p.images[0] || '',
            description: p.description,
            listing_type: p.listingType,
          })),
        }),
      });
      const ct = apiRes.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setParseError('Bulk import endpoint requires an Express backend session or Supabase configuration.');
        return;
      }
      const data = await apiRes.json();
      if (!apiRes.ok) {
        setParseError(data.error || 'Batch import failed.');
        return;
      }
      const insertedCount = Number(data.createdCount || 0);
      const skippedErrors: Array<{ index: number; title: string; error: string }> = Array.isArray(data.skippedErrors)
        ? data.skippedErrors.map((errText: string, idx: number) => ({
            index: idx + 1,
            title: 'Row',
            error: errText,
          }))
        : [];
      setResultSummary({ inserted: insertedCount, failed: skippedErrors });
      if (insertedCount > 0) {
        onImported(insertedCount);
        onNotify(`Imported ${insertedCount} listings into marketplace inventory.`);
      }
      if (skippedErrors.length > 0) {
        setParseError(`${skippedErrors.length} row(s) had warnings. Review details below.`);
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Batch insert failed.');
    } finally {
      setCommitting(false);
    }
  }

  const validCount = validatedRows.filter((r) => r.valid).length;
  const errorCount = validatedRows.length - validCount;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="CSV / JSON Bulk Import"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#0F1713]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#0F291E] dark:text-[#E2BC5B]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">
                {isAm ? 'CSV / JSON ጅምላ ጭነት' : 'CSV / JSON Bulk Listing Import'}
              </h2>
              <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                {isAm
                  ? 'መረጃዎችን አረጋግጠው፣ ቅድመ እይታ አድርገው ወደ Supabase ይላኩ።'
                  : 'Validate schema, inspect row-by-row errors, preview, and batch-insert into Supabase listings.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk import modal"
            className="p-1.5 rounded-lg text-[#5A635D] hover:bg-[#EFEAE0] dark:hover:bg-[#1E2A23]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1310] text-xs font-semibold cursor-pointer hover:border-[#C59B38]">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose .CSV / .JSON</span>
              <input type="file" accept=".csv,.json,text/csv,application/json" onChange={handleFileSelect} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setRawInput(SAMPLE_CSV);
                setValidatedRows([]);
                setParseError('');
                setResultSummary(null);
              }}
              className="px-3 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1310] text-xs font-semibold hover:border-[#C59B38]"
            >
              Load Sample CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1310] text-xs font-semibold hover:border-[#C59B38]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Template</span>
            </button>
          </div>

          <textarea
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setValidatedRows([]);
            }}
            rows={7}
            placeholder="Paste CSV (header row + rows) or a JSON array of listings..."
            className="w-full rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#0D1310] p-3 font-mono text-[11px] outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleValidate}
              className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold hover:opacity-95"
            >
              Validate &amp; Preview Rows
            </button>
            {validatedRows.length > 0 && (
              <div className="text-xs font-semibold flex items-center gap-3 tabular-nums">
                <span className="text-emerald-700 dark:text-emerald-400">
                  {validCount} valid
                </span>
                <span className={errorCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-[#5A635D]'}>
                  {errorCount} error{errorCount === 1 ? '' : 's'}
                </span>
              </div>
            )}
          </div>

          {parseError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {resultSummary && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400/40 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Inserted {resultSummary.inserted} listing(s) into Supabase.</span>
              </p>
              {resultSummary.failed.map((f) => (
                <p key={`${f.index}-${f.title}`} className="text-red-600 dark:text-red-300">
                  Row #{f.index} ({f.title}): {f.error}
                </p>
              ))}
            </div>
          )}

          {validatedRows.length > 0 && (
            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] overflow-x-auto bg-white dark:bg-[#0D1310]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E3DDD0] dark:border-[#24342C] bg-[#F4EFE6] dark:bg-[#17211C] text-[10px] uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD]">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Price (ETB)</th>
                    <th className="px-3 py-2">City</th>
                    <th className="px-3 py-2">Details / Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#1E2A23]">
                  {validatedRows.map((row) => (
                    <tr key={row.rowNum} className={row.valid ? '' : 'bg-red-50/70 dark:bg-red-950/20'}>
                      <td className="px-3 py-2 font-mono">{row.rowNum}</td>
                      <td className="px-3 py-2">
                        {row.valid ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Valid</span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400 font-semibold">Error</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-medium max-w-[180px] truncate">{row.rawTitle}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{row.payload?.categorySlug || '—'}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {row.payload ? row.payload.priceEtb.toLocaleString() : '—'}
                      </td>
                      <td className="px-3 py-2">{row.payload?.city || '—'}</td>
                      <td className="px-3 py-2 text-[11px]">
                        {row.valid
                          ? `${row.payload?.condition} · ${row.payload?.images.length || 0} photo(s)`
                          : row.errors.join('; ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#0F1713]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
          >
            Close
          </button>
          <button
            type="button"
            disabled={validCount === 0 || committing}
            onClick={() => void handleCommit()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {committing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {committing
                ? 'Inserting Batch...'
                : `Commit ${validCount} Valid Listing${validCount === 1 ? '' : 's'} to Supabase`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
