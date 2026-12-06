import type { Category, Poem } from '../types/poetry';
import type { PublicCategoryPayload, PublicPoemPayload } from '../types/chat';

export const BHAVASPANDANA_IDENTITY = {
  nameKannada: 'ಭಾವಸ್ಪಂದನ',
  nameEnglish: 'BhavaSpandana',
  brand: 'BNS Kannada Kavanagalu',
  taglineKannada: 'ಭಾವನೆಗಳಿಗೆ ಅಕ್ಷರಗಳ ಸ್ಪಂದನ...',
  taglineEnglish: 'Where Every Emotion Finds Its Words.',
  welcomeMessage:
    'ನಮಸ್ಕಾರ! ನಾನು ಭಾವಸ್ಪಂದನ. ನಿಮ್ಮ ಭಾವನೆಗಳಿಗೆ ಅಕ್ಷರಗಳ ಮೂಲಕ ಸ್ಪಂದಿಸಲು ಮತ್ತು ನಿಮ್ಮ ಮನಸ್ಸಿಗೆ ಹತ್ತಿರವಾದ ಕವನಗಳನ್ನು ಹುಡುಕಲು ನಾನು ಇಲ್ಲಿದ್ದೇನೆ.',
} as const;

export const KANNADA_SUGGESTIONS: readonly string[] = [
  'ನನಗೆ ಒಂದು ಕವನ ಸೂಚಿಸು',
  'ಪ್ರೀತಿಯ ಕವನಗಳನ್ನು ತೋರಿಸು',
  'ನೋವಿನ ಬಗ್ಗೆ ಕವನ ಬೇಕು',
  'ನನ್ನ ಮನಸ್ಸಿನ ಭಾವನೆಗೆ ಕವನ ಹುಡುಕು',
  'ಒಂದು ಕವನದ ಅರ್ಥ ವಿವರಿಸು',
  'BNS ಕವನಗಳ ಬಗ್ಗೆ ತಿಳಿಸು',
];

export const ENGLISH_SUGGESTIONS: readonly string[] = [
  'Recommend a poem for me',
  'Show me poems about love',
  'Find poems about memories',
  'Explain a Kannada poem',
  'Help me explore poetry',
];

export const MAX_CHAT_INPUT_CHARS = 1200;

/**
 * Adapts LibraryContext publishedPoems into minimal public-only payloads.
 * Strictly excludes drafts, unpublished poems, and any admin/internal metadata.
 */
export function buildPublicPoemContext(
  publishedPoems: Poem[],
  categories: Category[]
): PublicPoemPayload[] {
  const categoryById = new Map<string, Category>();
  for (const cat of categories) {
    categoryById.set(cat.id, cat);
    categoryById.set(cat.slug, cat);
  }

  return publishedPoems
    .filter((poem) => poem.isPublished === true && Boolean(poem.slug) && Boolean(poem.title))
    .slice(0, 40)
    .map((poem) => {
      const cat = categoryById.get(poem.categoryId);
      return {
        slug: poem.slug,
        title: poem.title,
        englishTitle: poem.englishTitle || '',
        content: poem.content.slice(0, 1800),
        englishTranslation: (poem.englishTranslation || '').slice(0, 1200),
        categoryId: poem.categoryId,
        categoryNameKannada: cat?.nameKannada || 'ಇತರೆ',
        categoryNameEnglish: cat?.nameEnglish || 'Others',
        author: poem.author || 'BNS',
        isFeatured: Boolean(poem.isFeatured),
        publishedDate: poem.publishedDate || '',
        isPublished: true as const,
      };
    });
}

export function buildPublicCategoryContext(categories: Category[]): PublicCategoryPayload[] {
  return categories
    .filter((cat) => cat.isPublic !== false)
    .slice(0, 20)
    .map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      nameKannada: cat.nameKannada,
      nameEnglish: cat.nameEnglish,
      description: cat.description,
    }));
}

export function formatChatTimestamp(isoTimestamp: string): string {
  try {
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
