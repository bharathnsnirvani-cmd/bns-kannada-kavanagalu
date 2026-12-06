import fs from 'node:fs';
import path from 'node:path';

export interface PublicCategoryContext {
  id: string;
  slug: string;
  nameKannada: string;
  nameEnglish: string;
  description: string;
}

export interface PublicPoemContext {
  slug: string;
  title: string;
  englishTitle: string;
  content: string;
  englishTranslation: string;
  categoryId: string;
  categoryNameKannada: string;
  categoryNameEnglish: string;
  author: string;
  isFeatured: boolean;
  publishedDate: string;
  excerpt: string;
}

export interface ResolvedPoetryCatalog {
  poems: PublicPoemContext[];
  categories: PublicCategoryContext[];
  source: 'firestore-public' | 'client-validated' | 'empty';
}

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  nullValue?: null;
}

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

const DEFAULT_PUBLIC_CATEGORIES: PublicCategoryContext[] = [
  {
    id: 'preethi',
    slug: 'preethi',
    nameKannada: 'ಪ್ರೀತಿ',
    nameEnglish: 'Love',
    description: 'ಹೃದಯದ ಮೌನ ಭಾಷೆ, ಒಲವು ಮತ್ತು ಪ್ರೇಮದ ಕವನಗಳು.',
  },
  {
    id: 'novu',
    slug: 'novu',
    nameKannada: 'ನೋವು',
    nameEnglish: 'Pain',
    description: 'ಮನಸ್ಸಿನ ಆಳದ ವೇದನೆ ಮತ್ತು ಕಣ್ಣೀರಿನ ಮೌನ ಸಾಲುಗಳು.',
  },
  {
    id: 'nenapugalu',
    slug: 'nenapugalu',
    nameKannada: 'ನೆನಪುಗಳು',
    nameEnglish: 'Memories',
    description: 'ಕಳೆದುಹೋದ ದಿನಗಳು ಮತ್ತು ಮರೆಯಲಾಗದ ಕ್ಷಣಗಳ ಸ್ಮರಣೆ.',
  },
  {
    id: 'ontitana',
    slug: 'ontitana',
    nameKannada: 'ಒಂಟಿತನ',
    nameEnglish: 'Loneliness',
    description: 'ಏಕಾಂತದ ಸಂಜೆಗಳು ಮತ್ತು ತನಗೆ ತಾನೇ ಆಡುವ ಮಾತುಗಳು.',
  },
  {
    id: 'jeevana',
    slug: 'jeevana',
    nameKannada: 'ಜೀವನ',
    nameEnglish: 'Life',
    description: 'ಬದುಕಿನ ಪಯಣ, ಅನುಭವಗಳು ಮತ್ತು ಕಾಲದ ಸತ್ಯಗಳು.',
  },
  {
    id: 'sneha',
    slug: 'sneha',
    nameKannada: 'ಸ್ನೇಹ',
    nameEnglish: 'Friendship',
    description: 'ನಂಬಿಕೆ, ಜೊತೆಗಿರುವಿಕೆ ಮತ್ತು ನಿಸ್ವಾರ್ಥ ಗೆಳೆತನದ ಪದಗಳು.',
  },
  {
    id: 'tatvachintane',
    slug: 'tatvachintane',
    nameKannada: 'ತತ್ವಚಿಂತನೆ',
    nameEnglish: 'Philosophy',
    description: 'ಅಸ್ತಿತ್ವ, ಆತ್ಮಾವಲೋಕನ ಮತ್ತು ಬದುಕಿನ ಗೂಢ ಚಿಂತನೆಗಳು.',
  },
  {
    id: 'itare',
    slug: 'itare',
    nameKannada: 'ಇತರೆ',
    nameEnglish: 'Others',
    description: 'ವಿವಿಧ ಭಾವನೆಗಳು, ಪ್ರಕೃತಿ ಮತ್ತು ಮುಕ್ತ ಕಾವ್ಯ ಬರಹಗಳು.',
  },
];

const MAX_POEMS_IN_CONTEXT = 40;
const MAX_CONTENT_CHARS = 1800;
const MAX_TRANSLATION_CHARS = 1200;
const MAX_TITLE_CHARS = 160;
const SAFE_SLUG_PATTERN = /^[a-zA-Z0-9_-]{1,120}$/;
const CATALOG_CACHE_TTL_MS = 60_000;

interface CachedFirestoreCatalog {
  fetchedAt: number;
  poems: PublicPoemContext[];
  categories: PublicCategoryContext[];
}

let firestoreCache: CachedFirestoreCatalog | null = null;

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  // Strip non-printable ASCII control chars except newline and tab while preserving Kannada Unicode
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}…` : cleaned;
}

function sanitizeSlug(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return SAFE_SLUG_PATTERN.test(trimmed) ? trimmed : '';
}

export function buildPoemExcerpt(content: string, maxLines = 2): string {
  const lines = content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^by\s+bns$/i.test(line));
  const selected = lines.slice(0, maxLines).join(' / ');
  return selected.length > 160 ? `${selected.slice(0, 159)}…` : selected;
}

function readFirebaseProjectConfig(): { projectId: string; databaseId: string } | null {
  const envProjectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const envDatabaseId = (
    process.env.FIREBASE_DATABASE_ID ||
    process.env.VITE_FIREBASE_DATABASE_ID ||
    '(default)'
  ).trim();

  if (envProjectId) {
    return {
      projectId: envProjectId,
      databaseId: envDatabaseId || '(default)',
    };
  }

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') return null;
    return {
      projectId: parsed.projectId,
      databaseId: parsed.firestoreDatabaseId || '(default)',
    };
  } catch {
    return null;
  }
}

function getStringField(fields: Record<string, FirestoreFieldValue> | undefined, key: string): string {
  const field = fields?.[key];
  return typeof field?.stringValue === 'string' ? field.stringValue : '';
}

function getBoolField(fields: Record<string, FirestoreFieldValue> | undefined, key: string): boolean {
  const field = fields?.[key];
  return field?.booleanValue === true;
}

function getDocId(docName?: string): string {
  if (!docName) return '';
  const parts = docName.split('/');
  return parts[parts.length - 1] || '';
}

async function queryPublicFirestorePoems(
  projectId: string,
  databaseId: string,
  publishedField: 'isPublished' | 'published'
): Promise<FirestoreDocument[]> {
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents:runQuery`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'poems' }],
          where: {
            fieldFilter: {
              field: { fieldPath: publishedField },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: MAX_POEMS_IN_CONTEXT,
        },
      }),
    });

    if (!res.ok) {
      return [];
    }

    const payload = (await res.json()) as Array<{ document?: FirestoreDocument }>;
    if (!Array.isArray(payload)) return [];
    return payload
      .map((entry) => entry.document)
      .filter((doc): doc is FirestoreDocument => Boolean(doc && doc.fields));
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchPublicFirestoreCategories(
  projectId: string,
  databaseId: string
): Promise<PublicCategoryContext[]> {
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/categories?pageSize=30`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) return [];
    const payload = (await res.json()) as { documents?: FirestoreDocument[] };
    const docs = Array.isArray(payload.documents) ? payload.documents : [];
    const parsed: PublicCategoryContext[] = [];

    for (const doc of docs) {
      const fields = doc.fields;
      if (!fields) continue;
      if (fields.isPublic && fields.isPublic.booleanValue === false) continue;
      const id = sanitizeSlug(getDocId(doc.name));
      const slug = sanitizeSlug(getStringField(fields, 'slug') || id);
      const nameKannada = sanitizeText(
        getStringField(fields, 'nameKannada') || getStringField(fields, 'name'),
        80
      );
      const nameEnglish = sanitizeText(getStringField(fields, 'nameEnglish'), 80);
      const description = sanitizeText(getStringField(fields, 'description'), 240);
      if (!slug || (!nameKannada && !nameEnglish)) continue;
      parsed.push({
        id: id || slug,
        slug,
        nameKannada: nameKannada || nameEnglish,
        nameEnglish: nameEnglish || nameKannada,
        description,
      });
    }

    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function loadPublicFirestoreCatalog(): Promise<CachedFirestoreCatalog | null> {
  if (firestoreCache && Date.now() - firestoreCache.fetchedAt < CATALOG_CACHE_TTL_MS) {
    return firestoreCache;
  }

  const config = readFirebaseProjectConfig();
  if (!config) return null;

  const [categoriesFromDb, poemsByIsPublished] = await Promise.all([
    fetchPublicFirestoreCategories(config.projectId, config.databaseId),
    queryPublicFirestorePoems(config.projectId, config.databaseId, 'isPublished'),
  ]);

  const rawPoemDocs =
    poemsByIsPublished.length > 0
      ? poemsByIsPublished
      : await queryPublicFirestorePoems(config.projectId, config.databaseId, 'published');

  const categories = categoriesFromDb.length > 0 ? categoriesFromDb : DEFAULT_PUBLIC_CATEGORIES;
  const categoryMap = new Map<string, PublicCategoryContext>();
  for (const cat of categories) {
    categoryMap.set(cat.id.toLowerCase(), cat);
    categoryMap.set(cat.slug.toLowerCase(), cat);
    categoryMap.set(cat.nameKannada.toLowerCase(), cat);
    categoryMap.set(cat.nameEnglish.toLowerCase(), cat);
  }

  const poems: PublicPoemContext[] = [];
  for (const doc of rawPoemDocs) {
    const fields = doc.fields;
    if (!fields) continue;

    // Double-check publication status explicitly: never allow drafts or unpublished poems
    const isPublishedFlag =
      getBoolField(fields, 'isPublished') || getBoolField(fields, 'published');
    if (!isPublishedFlag) continue;

    const docId = sanitizeSlug(getDocId(doc.name));
    const slug = sanitizeSlug(getStringField(fields, 'slug') || docId);
    const title = sanitizeText(getStringField(fields, 'title'), MAX_TITLE_CHARS);
    const content = sanitizeText(getStringField(fields, 'content'), MAX_CONTENT_CHARS);

    if (!slug || !title || !content) continue;

    const rawCategory =
      getStringField(fields, 'categoryId') || getStringField(fields, 'category') || 'itare';
    const matchedCat = categoryMap.get(rawCategory.toLowerCase());

    poems.push({
      slug,
      title,
      englishTitle: sanitizeText(getStringField(fields, 'englishTitle'), MAX_TITLE_CHARS),
      content,
      englishTranslation: sanitizeText(
        getStringField(fields, 'englishTranslation'),
        MAX_TRANSLATION_CHARS
      ),
      categoryId: matchedCat?.id || sanitizeSlug(rawCategory) || 'itare',
      categoryNameKannada: matchedCat?.nameKannada || 'ಇತರೆ',
      categoryNameEnglish: matchedCat?.nameEnglish || 'Others',
      author: sanitizeText(getStringField(fields, 'author'), 80) || 'BNS',
      isFeatured: getBoolField(fields, 'isFeatured') || getBoolField(fields, 'featured'),
      publishedDate: sanitizeText(getStringField(fields, 'publishedDate'), 24),
      excerpt: buildPoemExcerpt(content),
    });
  }

  if (poems.length > 0) {
    firestoreCache = {
      fetchedAt: Date.now(),
      poems,
      categories,
    };
    return firestoreCache;
  }

  return null;
}

export function sanitizeClientCategories(rawCategories: unknown): PublicCategoryContext[] {
  if (!Array.isArray(rawCategories) || rawCategories.length === 0) {
    return DEFAULT_PUBLIC_CATEGORIES;
  }

  const sanitized: PublicCategoryContext[] = [];
  const seen = new Set<string>();

  for (const item of rawCategories.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const slug = sanitizeSlug(record.slug || record.id);
    const nameKannada = sanitizeText(record.nameKannada, 80);
    const nameEnglish = sanitizeText(record.nameEnglish, 80);
    if (!slug || seen.has(slug) || (!nameKannada && !nameEnglish)) continue;
    seen.add(slug);
    sanitized.push({
      id: sanitizeSlug(record.id) || slug,
      slug,
      nameKannada: nameKannada || nameEnglish,
      nameEnglish: nameEnglish || nameKannada,
      description: sanitizeText(record.description, 240),
    });
  }

  return sanitized.length > 0 ? sanitized : DEFAULT_PUBLIC_CATEGORIES;
}

export function sanitizeClientPublishedPoems(
  rawPoems: unknown,
  categories: PublicCategoryContext[]
): PublicPoemContext[] {
  if (!Array.isArray(rawPoems) || rawPoems.length === 0) {
    return [];
  }

  const categoryMap = new Map<string, PublicCategoryContext>();
  for (const cat of categories) {
    categoryMap.set(cat.id.toLowerCase(), cat);
    categoryMap.set(cat.slug.toLowerCase(), cat);
  }

  const sanitized: PublicPoemContext[] = [];
  const seenSlugs = new Set<string>();
  let totalChars = 0;
  const MAX_TOTAL_CONTEXT_CHARS = 28_000;

  for (const item of rawPoems.slice(0, MAX_POEMS_IN_CONTEXT)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    // Strictly reject any draft or unpublished poem if the flag is explicitly false
    if (record.isPublished === false || record.published === false) {
      continue;
    }

    const slug = sanitizeSlug(record.slug);
    const title = sanitizeText(record.title, MAX_TITLE_CHARS);
    const content = sanitizeText(record.content, MAX_CONTENT_CHARS);

    if (!slug || !title || !content || seenSlugs.has(slug)) continue;

    const englishTitle = sanitizeText(record.englishTitle, MAX_TITLE_CHARS);
    const englishTranslation = sanitizeText(record.englishTranslation, MAX_TRANSLATION_CHARS);
    const entrySize = title.length + content.length + englishTitle.length + englishTranslation.length;
    if (totalChars + entrySize > MAX_TOTAL_CONTEXT_CHARS && sanitized.length > 0) {
      break;
    }

    seenSlugs.add(slug);
    totalChars += entrySize;

    const rawCategoryId = typeof record.categoryId === 'string' ? record.categoryId.trim() : 'itare';
    const matchedCat = categoryMap.get(rawCategoryId.toLowerCase());

    sanitized.push({
      slug,
      title,
      englishTitle,
      content,
      englishTranslation,
      categoryId: matchedCat?.id || sanitizeSlug(rawCategoryId) || 'itare',
      categoryNameKannada:
        sanitizeText(record.categoryNameKannada, 80) || matchedCat?.nameKannada || 'ಇತರೆ',
      categoryNameEnglish:
        sanitizeText(record.categoryNameEnglish, 80) || matchedCat?.nameEnglish || 'Others',
      author: sanitizeText(record.author, 80) || 'BNS',
      isFeatured: record.isFeatured === true,
      publishedDate: sanitizeText(record.publishedDate, 24),
      excerpt: buildPoemExcerpt(content),
    });
  }

  return sanitized;
}

/**
 * Resolves the published poetry catalog for BhavaSpandana.
 * 1. Prefers live server-side unauthenticated public Cloud Firestore reads (strictly respects rules).
 * 2. Falls back cleanly to strictly validated, public-fields-only client publishedPoems when
 *    Firestore has not yet been seeded or cannot be reached from the server runtime.
 */
export async function resolvePublishedCatalog(
  rawClientPoems: unknown,
  rawClientCategories: unknown
): Promise<ResolvedPoetryCatalog> {
  const firestoreCatalog = await loadPublicFirestoreCatalog();
  if (firestoreCatalog && firestoreCatalog.poems.length > 0) {
    return {
      poems: firestoreCatalog.poems,
      categories: firestoreCatalog.categories,
      source: 'firestore-public',
    };
  }

  const categories = sanitizeClientCategories(rawClientCategories);
  const clientPoems = sanitizeClientPublishedPoems(rawClientPoems, categories);
  if (clientPoems.length > 0) {
    return {
      poems: clientPoems,
      categories,
      source: 'client-validated',
    };
  }

  return {
    poems: [],
    categories,
    source: 'empty',
  };
}
