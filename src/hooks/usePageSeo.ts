import { useEffect } from 'react';
import { SITE_TITLE } from '../data/seedData';

export interface PageSeoOptions {
  title: string;
  description: string;
  ogType?: 'website' | 'article';
  noIndex?: boolean;
  canonicalPath?: string;
  structuredData?: Record<string, unknown> | null;
}

const STRUCTURED_DATA_ID = 'bns-structured-data';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const PRODUCTION_SITE_URL = 'https://bns-kannada-kavanagalu.vercel.app';

export function resolveCanonicalUrl(canonicalPath?: string): string {
  const configuredSiteUrl = (
    (import.meta.env as Record<string, string | undefined>).VITE_SITE_URL || ''
  )
    .trim()
    .replace(/\/+$/, '');

  let origin = configuredSiteUrl;
  if (!origin && typeof window !== 'undefined') {
    const hostname = window.location.hostname.toLowerCase();
    origin = hostname.endsWith('.vercel.app')
      ? PRODUCTION_SITE_URL
      : window.location.origin;
  }

  const path =
    canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');

  if (!origin) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${origin}${normalizedPath}`;
}

export function usePageSeo({
  title,
  description,
  ogType = 'website',
  noIndex = false,
  canonicalPath,
  structuredData = null,
}: PageSeoOptions): void {
  const structuredJson = structuredData ? JSON.stringify(structuredData) : '';

  useEffect(() => {
    document.title = title;

    const canonicalUrl = resolveCanonicalUrl(canonicalPath);

    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    // Open Graph metadata
    upsertMeta('property', 'og:site_name', SITE_TITLE);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:locale', 'kn_IN');

    // Twitter / X card metadata
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);

    if (!noIndex && canonicalUrl) {
      upsertCanonical(canonicalUrl);
    }

    // Schema.org JSON-LD structured data
    const existingScript = document.getElementById(STRUCTURED_DATA_ID);
    if (structuredJson) {
      const script = existingScript || document.createElement('script');
      script.id = STRUCTURED_DATA_ID;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = structuredJson;
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, ogType, noIndex, canonicalPath, structuredJson]);
}
