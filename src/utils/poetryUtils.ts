import type { Timestamp } from 'firebase/firestore';
import type {
  BackupDuplicatePoemMatch,
  BackupDuplicateReport,
  Category,
  LibraryBackupPayload,
  Poem,
} from '../types/poetry';
import { AUTHOR_FULL_NAME, SITE_TITLE } from '../data/seedData';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const ascii = raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

  if (ascii && ID_PATTERN.test(ascii)) {
    return ascii;
  }
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return `${fallbackPrefix}-${suffix}`;
}

export function generateUniquePoemId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return base ? `${base}-${stamp}` : `kavana-${stamp}-${rand}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timestampToMillis(value: Timestamp | string | null | undefined): number {
  if (!value) return 0;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  return 0;
}

export function getPoemSortTime(poem: Poem): number {
  const dateStr = poem.publishedDate || poem.creationDate;
  const fromDate = dateStr ? Date.parse(dateStr) : 0;
  const fromTs = timestampToMillis(poem.publishedAt) || timestampToMillis(poem.createdAt);
  return fromTs || (Number.isNaN(fromDate) ? 0 : fromDate);
}

export function getPoemUpdatedTime(poem: Poem): number {
  return timestampToMillis(poem.updatedAt) || getPoemSortTime(poem);
}

export function formatLiteraryDate(dateStr?: string | null): string {
  if (!dateStr) return 'Undated';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTimestampDateTime(value: Timestamp | string | null | undefined): string {
  const ms = timestampToMillis(value);
  if (!ms) return 'Not yet saved';
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getPoemExcerpt(content: string, maxLines = 4): string {
  const lines = content
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);
  return lines.slice(0, maxLines).join('\n');
}

export function analyzePoemText(content: string): {
  words: number;
  characters: number;
  lines: number;
  stanzas: number;
  readMinutes: number;
} {
  const trimmed = content.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const characters = content.length;
  const lines = content
    .split('\n')
    .filter((line) => line.trim().length > 0).length;
  const stanzas = trimmed
    ? trimmed.split(/\n\s*\n/).filter((block) => block.trim().length > 0).length
    : 0;
  const readMinutes = Math.max(1, Math.ceil(words / 95));
  return { words, characters, lines, stanzas, readMinutes };
}

/**
 * Selects an eligible published poem for Poem of the Day.
 * Never selects private drafts.
 * When multiple published poems exist, rotates daily and avoids repeating the primary
 * featured showcase poem unnecessarily so readers discover the breadth of the archive.
 */
export function selectPoemOfTheDay(publishedPoems: Poem[]): Poem | null {
  const eligible = publishedPoems.filter((p) => p.isPublished);
  if (eligible.length === 0) return null;
  if (eligible.length === 1) return eligible[0];

  const sorted = [...eligible].sort((a, b) => a.id.localeCompare(b.id));
  const now = new Date();
  const daySeed = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000
  );

  // If there are non-featured published poems as well as featured ones, interleave rotation
  // while keeping the selection deterministic for the entire calendar day.
  const nonFeatured = sorted.filter((p) => !p.isFeatured);
  const pool = nonFeatured.length > 0 && daySeed % 3 !== 0 ? nonFeatured : sorted;

  const index = Math.abs(daySeed) % pool.length;
  return pool[index];
}

export function buildBackupPayload(poems: Poem[], categories: Category[]): LibraryBackupPayload {
  return {
    version: '1.1',
    exportedAt: new Date().toISOString(),
    site: SITE_TITLE,
    author: AUTHOR_FULL_NAME,
    categories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      nameKannada: c.nameKannada,
      nameEnglish: c.nameEnglish,
      description: c.description,
      order: c.order,
    })),
    poems: poems.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      englishTitle: p.englishTitle || '',
      content: p.content,
      englishTranslation: p.englishTranslation,
      categoryId: p.categoryId,
      author: p.author,
      creationDate: p.creationDate,
      publishedDate: p.publishedDate,
      isPublished: p.isPublished,
      isFeatured: p.isFeatured,
    })),
  };
}

export function validateBackupPayload(raw: unknown): LibraryBackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file must be a valid JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.categories) || !Array.isArray(obj.poems)) {
    throw new Error('Selected JSON does not contain valid "categories" and "poems" arrays.');
  }

  for (let i = 0; i < obj.categories.length; i += 1) {
    const cat = obj.categories[i] as Record<string, unknown> | null;
    if (!cat || typeof cat !== 'object' || typeof cat.nameKannada !== 'string' || !cat.nameKannada.trim()) {
      throw new Error(`Category entry #${i + 1} is missing a valid Kannada name.`);
    }
  }

  for (let i = 0; i < obj.poems.length; i += 1) {
    const poem = obj.poems[i] as Record<string, unknown> | null;
    if (
      !poem ||
      typeof poem !== 'object' ||
      typeof poem.title !== 'string' ||
      !poem.title.trim() ||
      typeof poem.content !== 'string' ||
      !poem.content.trim()
    ) {
      throw new Error(`Poem entry #${i + 1} is missing a valid title or Kannada poem content.`);
    }
  }

  return raw as LibraryBackupPayload;
}

export function analyzeBackupDuplicates(
  backup: LibraryBackupPayload,
  existingPoems: Poem[],
  existingCategories: Category[]
): BackupDuplicateReport {
  const existingCategoryIds = new Set(existingCategories.map((c) => c.id));
  let newCategoriesCount = 0;
  let existingCategoriesCount = 0;

  for (const cat of backup.categories) {
    const id = sanitizeId(cat.id || cat.nameEnglish || cat.nameKannada, 'cat');
    if (existingCategoryIds.has(id)) {
      existingCategoriesCount += 1;
    } else {
      newCategoriesCount += 1;
    }
  }

  const byId = new Map(existingPoems.map((p) => [p.id, p]));
  const bySlug = new Map(existingPoems.map((p) => [p.slug, p]));
  const bySignature = new Map(
    existingPoems.map((p) => [`${p.title.trim()}::${p.content.trim()}`, p])
  );

  const duplicatePoems: BackupDuplicatePoemMatch[] = [];
  let newPoemsCount = 0;

  for (const bp of backup.poems) {
    const id = sanitizeId(bp.id || bp.slug || bp.title, 'kavana');
    const slug = sanitizeId(bp.slug || id, 'kavana');
    const sig = `${bp.title.trim()}::${bp.content.trim()}`;

    const matchedById = byId.get(id);
    const matchedBySlug = bySlug.get(slug);
    const matchedByContent = bySignature.get(sig);

    if (matchedById) {
      duplicatePoems.push({
        backupTitle: bp.title,
        backupId: id,
        existingPoemId: matchedById.id,
        existingTitle: matchedById.title,
        reason: 'id',
      });
    } else if (matchedBySlug) {
      duplicatePoems.push({
        backupTitle: bp.title,
        backupId: id,
        existingPoemId: matchedBySlug.id,
        existingTitle: matchedBySlug.title,
        reason: 'slug',
      });
    } else if (matchedByContent) {
      duplicatePoems.push({
        backupTitle: bp.title,
        backupId: id,
        existingPoemId: matchedByContent.id,
        existingTitle: matchedByContent.title,
        reason: 'title-content',
      });
    } else {
      newPoemsCount += 1;
    }
  }

  return {
    newCategoriesCount,
    existingCategoriesCount,
    newPoemsCount,
    duplicatePoems,
  };
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportLibraryAsJson(poems: Poem[], categories: Category[]): void {
  const payload = buildBackupPayload(poems, categories);
  const stamp = getTodayIsoDate();
  triggerFileDownload(
    `bns-kannada-kavanagalu-backup-${stamp}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function exportPoemsAsCsv(poems: Poem[], categories: Category[]): void {
  const categoryMap = new Map(categories.map((c) => [c.id, `${c.nameKannada} (${c.nameEnglish})`]));
  const headers = [
    'ID',
    'Slug',
    'Title (Kannada)',
    'English Title',
    'Category',
    'Author',
    'Status',
    'Featured',
    'Creation Date',
    'Published Date',
    'Kannada Poem Content',
    'English Translation',
  ];

  const rows = poems.map((p) => [
    p.id,
    p.slug,
    p.title,
    p.englishTitle || '',
    categoryMap.get(p.categoryId) || p.categoryId,
    p.author,
    p.isPublished ? 'Published' : 'Draft',
    p.isFeatured ? 'Yes' : 'No',
    p.creationDate,
    p.publishedDate,
    p.content,
    p.englishTranslation,
  ]);

  const csvBody = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map((cell) => escapeCsvCell(String(cell ?? ''))).join(',')),
  ].join('\r\n');

  // Prefix UTF-8 BOM so Kannada Unicode opens flawlessly in Excel and Google Sheets
  const stamp = getTodayIsoDate();
  triggerFileDownload(
    `bns-kannada-kavanagalu-poems-${stamp}.csv`,
    `\uFEFF${csvBody}`,
    'text/csv;charset=utf-8'
  );
}

