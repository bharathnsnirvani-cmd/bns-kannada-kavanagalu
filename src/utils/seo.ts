import { useEffect } from 'react';
import { SITE_TITLE, TAGLINE_ENGLISH, TAGLINE_KANNADA } from '../data/seedData';
import { resolveCanonicalUrl } from '../hooks/usePageSeo';

const DEFAULT_TITLE = `${SITE_TITLE} — Original Kannada Poetry Archive`;
const DEFAULT_DESCRIPTION = `Explore original Kannada poetry by BNS (Bharath N S) — ${TAGLINE_KANNADA} ${TAGLINE_ENGLISH}`;
const DYNAMIC_LD_ID = 'bns-dynamic-jsonld';

export interface PageSeoOptions {
  title?: string;
  description?: string;
  noIndex?: boolean;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | null;
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setDynamicJsonLd(payload: Record<string, unknown> | null | undefined): void {
  const existing = document.getElementById(DYNAMIC_LD_ID);
  if (!payload) {
    if (existing) existing.remove();
    return;
  }
  const script = existing ?? document.createElement('script');
  script.id = DYNAMIC_LD_ID;
  script.setAttribute('type', 'application/ld+json');
  // Use textContent (safe DOM text binding, never innerHTML)
  script.textContent = JSON.stringify(payload);
  if (!existing) {
    document.head.appendChild(script);
  }
}

/**
 * Synchronizes document title, meta description, canonical URL, robots directive,
 * OpenGraph/Twitter social tags, and optional Schema.org JSON-LD per route.
 */
export function usePageSeo(options: PageSeoOptions): void {
  const { title, description, noIndex = false, ogType = 'website', jsonLd = null } = options;
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const resolvedTitle = title ? `${title} — ${SITE_TITLE}` : DEFAULT_TITLE;
    const resolvedDesc = (description || DEFAULT_DESCRIPTION).slice(0, 160);
    const canonicalUrl = resolveCanonicalUrl();

    document.title = resolvedTitle;
    upsertMetaTag('name', 'description', resolvedDesc);
    upsertMetaTag('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:title', resolvedTitle);
    upsertMetaTag('property', 'og:description', resolvedDesc);
    upsertMetaTag('property', 'og:url', canonicalUrl);

    upsertMetaTag('name', 'twitter:title', resolvedTitle);
    upsertMetaTag('name', 'twitter:description', resolvedDesc);

    upsertCanonicalLink(canonicalUrl);
    setDynamicJsonLd(serializedJsonLd ? (JSON.parse(serializedJsonLd) as Record<string, unknown>) : null);

    return () => {
      if (serializedJsonLd) {
        setDynamicJsonLd(null);
      }
    };
  }, [title, description, noIndex, ogType, serializedJsonLd]);
}
