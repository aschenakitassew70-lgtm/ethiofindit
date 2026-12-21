const DEFAULT_ORIGIN = 'https://ethiofindit.com';
const DEFAULT_IMAGE = `${DEFAULT_ORIGIN}/images/og-ethiofindit.svg`;

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export interface DynamicSeoPayload {
  title: string;
  description: string;
  path?: string;
  image?: string;
  type?: 'website' | 'product';
}

export function applyDynamicSeo(payload: DynamicSeoPayload): void {
  if (typeof document === 'undefined') return;
  const title = payload.title.trim();
  const description = payload.description.trim().slice(0, 165);
  const path = payload.path || window.location.pathname || '/';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const canonicalUrl = `${DEFAULT_ORIGIN}${normalizedPath}`;
  const ogImage =
    payload.image && /^https?:\/\//i.test(payload.image) ? payload.image : DEFAULT_IMAGE;

  document.title = title;
  upsertCanonical(canonicalUrl);
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:type', payload.type || 'website');
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImage);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', ogImage);
}
