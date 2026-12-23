import { isSupabaseConfigured, supabase, type SupabaseListingRow } from './supabase';

export interface SafeJsonResult<T = unknown> {
  ok: boolean;
  status: number;
  isJson: boolean;
  isMissingEndpoint: boolean;
  data: T | null;
  error: string | null;
}

export function isJsonContentType(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json') || ct.includes('+json');
}

export async function safeParseJsonResponse<T = unknown>(res: Response): Promise<{
  isJson: boolean;
  data: T | null;
  textSnippet: string;
}> {
  const isJson = isJsonContentType(res);
  if (isJson) {
    try {
      const data = (await res.json()) as T;
      return { isJson: true, data, textSnippet: '' };
    } catch {
      return { isJson: false, data: null, textSnippet: 'Malformed JSON payload' };
    }
  }
  let textSnippet = '';
  try {
    const raw = await res.text();
    textSnippet = raw.trim().slice(0, 140);
  } catch {
    textSnippet = '';
  }
  return { isJson: false, data: null, textSnippet };
}

/**
 * Safely calls fetch() and verifies HTTP status + application/json content-type
 * BEFORE parsing JSON, preventing SyntaxError: Unexpected token 'T', "The page c..."
 * on static hosts returning plain-text or HTML 404 pages.
 */
export async function safeFetchJson<T = unknown>(
  url: string,
  init?: RequestInit,
): Promise<SafeJsonResult<T>> {
  try {
    const res = await fetch(url, init);
    const parsed = await safeParseJsonResponse<T>(res);

    if (!parsed.isJson) {
      const missing = res.status === 404 || res.status === 405;
      return {
        ok: false,
        status: res.status,
        isJson: false,
        isMissingEndpoint: missing,
        data: null,
        error: missing
          ? 'Live worker API is offline on static cloud mode (coming soon).'
          : `Expected JSON response but received HTTP ${res.status}.`,
      };
    }

    if (!res.ok) {
      const errObj = parsed.data as { error?: string; message?: string } | null;
      return {
        ok: false,
        status: res.status,
        isJson: true,
        isMissingEndpoint: res.status === 404,
        data: parsed.data,
        error: errObj?.error || errObj?.message || `Request failed (HTTP ${res.status})`,
      };
    }

    return {
      ok: true,
      status: res.status,
      isJson: true,
      isMissingEndpoint: false,
      data: parsed.data,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      isJson: false,
      isMissingEndpoint: false,
      data: null,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export interface SupabasePortalSnapshot {
  configured: boolean;
  totalActiveListings: number;
  verifiedSellersCount: number;
  totalProfilesCount: number;
  totalOrdersCount: number;
  recentListings: SupabaseListingRow[];
  categories: Record<string, number>;
  motorcycleCount: number;
}

export async function fetchSupabasePortalSnapshot(): Promise<SupabasePortalSnapshot> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      configured: false,
      totalActiveListings: 0,
      verifiedSellersCount: 0,
      totalProfilesCount: 0,
      totalOrdersCount: 0,
      recentListings: [],
      categories: {},
      motorcycleCount: 0,
    };
  }

  try {
    const [listingsRes, profilesRes] = await Promise.all([
      supabase
        .from('listings')
        .select('*', { count: 'exact' })
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('profiles')
        .select('id, is_verified_seller', { count: 'exact' })
        .limit(200),
    ]);

    const rows = (listingsRes.data || []) as SupabaseListingRow[];
    const profiles = (profilesRes.data || []) as Array<{ id: string; is_verified_seller?: boolean }>;
    const categories: Record<string, number> = {};
    let motorcycleCount = 0;

    for (const row of rows) {
      categories[row.category_slug] = (categories[row.category_slug] || 0) + 1;
      if (
        row.category_slug === 'automotive-motorcycle' ||
        row.category_slug === 'vehicles' ||
        /motor|bajaj|tvs|apache|bike|spare/i.test(`${row.title} ${row.subcategory || ''}`)
      ) {
        motorcycleCount += 1;
      }
    }

    return {
      configured: true,
      totalActiveListings: typeof listingsRes.count === 'number' ? listingsRes.count : rows.length,
      verifiedSellersCount: profiles.filter((p) => p.is_verified_seller).length,
      totalProfilesCount: typeof profilesRes.count === 'number' ? profilesRes.count : profiles.length,
      totalOrdersCount: 0,
      recentListings: rows,
      categories,
      motorcycleCount,
    };
  } catch {
    return {
      configured: true,
      totalActiveListings: 0,
      verifiedSellersCount: 0,
      totalProfilesCount: 0,
      totalOrdersCount: 0,
      recentListings: [],
      categories: {},
      motorcycleCount: 0,
    };
  }
}

let fetchGuardInstalled = false;
let staticApiOffline = false;

export function isStaticApiOffline(): boolean {
  return staticApiOffline;
}

export function markStaticApiOffline(): void {
  staticApiOffline = true;
}

/**
 * Intercepts relative `/api/*` requests across the entire app so that if a
 * static host (e.g. Vercel SPA) returns plain text ("The page could not be found")
 * or HTML 404 instead of JSON, callers calling `.json()` never crash with
 * `SyntaxError: Unexpected token 'T'`.
 */
export function installSafeApiFetchGuard(): void {
  if (fetchGuardInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }
  fetchGuardInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  const wrappedFetch: typeof window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const isRelativeApi =
      rawUrl.startsWith('/api/') ||
      rawUrl.startsWith(`${window.location.origin}/api/`);

    if (!isRelativeApi) {
      return nativeFetch(input, init);
    }

    try {
      const response = await nativeFetch(input, init);
      if (isJsonContentType(response)) {
        return response;
      }

      if (response.status === 404 || response.status === 405) {
        staticApiOffline = true;
      }

      const fallbackBody = JSON.stringify({
        ok: false,
        comingSoon: true,
        beta: true,
        offline: true,
        status: response.status,
        error: 'Cloud worker endpoint is coming soon on static deployment.',
        message: 'Cloud worker endpoint is coming soon on static deployment.',
      });

      return new Response(fallbackBody, {
        status: response.status || 404,
        statusText: response.statusText || 'Not Found',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-Findit-Static-Fallback': '1',
        },
      });
    } catch {
      staticApiOffline = true;
      return new Response(
        JSON.stringify({
          ok: false,
          comingSoon: true,
          beta: true,
          offline: true,
          status: 503,
          error: 'Cloud worker endpoint unavailable.',
          message: 'Cloud worker endpoint unavailable.',
        }),
        {
          status: 503,
          statusText: 'Service Unavailable',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Findit-Static-Fallback': '1',
          },
        },
      );
    }
  };

  try {
    const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (desc && !desc.configurable && !desc.writable) {
      // Runtime defines fetch as non-configurable getter-only; skip global monkey-patch safely.
      return;
    }
    if (!desc || desc.configurable) {
      Object.defineProperty(window, 'fetch', {
        value: wrappedFetch,
        configurable: true,
        writable: true,
      });
    } else if (desc.writable) {
      window.fetch = wrappedFetch;
    }
  } catch {
    // Non-fatal: safeFetchJson still protects direct callers when global fetch is locked.
  }
}
