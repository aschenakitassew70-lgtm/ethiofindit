/**
 * Vercel Edge Function for dynamic Open Graph / social share previews on public listings.
 * Deploy alongside the SPA on Vercel:
 *   /api/og?slug=<listing-slug>
 * Uses Supabase REST API with anon key (safe public SELECT policy for active listings).
 */
export const config = {
  runtime: 'edge',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const slug = (url.searchParams.get('slug') || '').trim();
  const origin = 'https://ethiofindit.com';
  const defaultImg = `${origin}/images/og-ethiofindit.svg`;

  let title = 'FINDIT ETHIO · Official Marketplace | ethiofindit.com';
  let description =
    'Shop verified motors, electronics, real estate, and wholesale goods across Ethiopia with upfront ETB pricing.';
  let image = defaultImg;
  const targetUrl = slug ? `${origin}/?item=${encodeURIComponent(slug)}` : `${origin}/`;

  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const supabaseUrl = env?.VITE_SUPABASE_URL || env?.SUPABASE_URL || '';
  const supabaseKey = env?.VITE_SUPABASE_ANON_KEY || env?.SUPABASE_ANON_KEY || '';

  if (slug && supabaseUrl && supabaseKey) {
    try {
      const apiUrl = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/listings?slug=eq.${encodeURIComponent(slug)}&status=eq.active&select=title,description,price_etb,city,images&limit=1`;
      const res = await fetch(apiUrl, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.includes('application/json') || ct.includes('+json'))) {
        const rows = (await res.json()) as Array<{
          title?: string;
          description?: string;
          price_etb?: number;
          city?: string;
          images?: string[];
        }>;
        const row = rows[0];
        if (row?.title) {
          const priceStr = Number(row.price_etb || 0).toLocaleString('en-US');
          title = `${row.title} — ${priceStr} ETB | FINDIT ETHIO`;
          description = `${row.city ? `${row.city} · ` : ''}${String(row.description || '').slice(0, 140)}`;
          if (Array.isArray(row.images) && row.images[0] && /^https?:\/\//i.test(row.images[0])) {
            image = row.images[0];
          }
        }
      }
    } catch {
      // Fall back to default brand meta tags cleanly
    }
  }

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(targetUrl)}" />
  <meta property="og:type" content="${slug ? 'product' : 'website'}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(targetUrl)}" />
  <meta property="og:image" content="${escapeHtml(image)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(image)}" />
  <meta http-equiv="refresh" content="0; url=${escapeHtml(targetUrl)}" />
</head>
<body>
  <a href="${escapeHtml(targetUrl)}">Open ${escapeHtml(title)} on FINDIT ETHIO</a>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
