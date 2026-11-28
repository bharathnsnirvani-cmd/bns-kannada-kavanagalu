import type { Category, Poem } from '../types/poetry';

export const AUTHOR_NAME = 'BNS';
export const AUTHOR_FULL_NAME = 'BNS (Bharath N S)';
export const SITE_TITLE = 'BNS Kannada Kavanagalu';
export const TAGLINE_KANNADA = 'ನನ್ನ ಭಾವನೆಗಳು, ನನ್ನ ಪದಗಳು, ನನ್ನ ಕವನಗಳು.';
export const TAGLINE_ENGLISH = 'My emotions, my words, my poetry.';
export const VISION_QUOTE_KANNADA = 'ಕೆಲವು ಭಾವನೆಗಳಿಗೆ ಮಾತುಗಳಿಲ್ಲ...\nಆದರೆ ಅವುಗಳಿಗೆ ಕವನಗಳಿವೆ.';

export const AUTHOR_INTRO_KANNADA =
  'ಭಾವನೆಗಳಿಗೆ ಪದಗಳ ರೂಪ ನೀಡಿ, ನೆನಪುಗಳಿಗೆ ಕವನಗಳ ಜೀವ ನೀಡಿ, ಬದುಕಿನ ಅನುಭವಗಳನ್ನು ಅಕ್ಷರಗಳಲ್ಲಿ ಉಳಿಸಿಕೊಳ್ಳುವ ಒಂದು ಸಣ್ಣ ಪ್ರಯತ್ನ.';

export const AUTHOR_INTRO_ENGLISH =
  'A Kannada poetry writer expressing emotions, memories, love, loneliness and philosophical thoughts through words.';

export const AUTHOR_BIO_PARAGRAPHS = [
  AUTHOR_INTRO_ENGLISH,
  'Every poem carries a feeling, a memory or a moment from life.',
  'This digital library is a collection of thoughts and emotions preserved through Kannada literature.',
];

// Generated local literary imagery assets
export const EDITORIAL_IMAGES = {
  heroDesk: '/src/assets/images/hero_literary_desk_1795846359801.jpg',
  poemOfDay: '/src/assets/images/poem_of_day_parchment_1795846360428.jpg',
  authorStudy: '/src/assets/images/author_study_portrait_1795846362504.jpg',
  literaryJourney: '/src/assets/images/literary_journey_scroll_1795846360543.jpg',
} as const;

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'preethi',
    slug: 'preethi',
    nameKannada: 'ಪ್ರೀತಿ',
    nameEnglish: 'Love',
    description: 'ಹೃದಯದ ಮೌನ ಭಾಷೆ, ಒಲವು ಮತ್ತು ಪ್ರೇಮದ ಕವನಗಳು.',
    order: 1,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'novu',
    slug: 'novu',
    nameKannada: 'ನೋವು',
    nameEnglish: 'Pain',
    description: 'ಮನಸ್ಸಿನ ಆಳದ ವೇದನೆ ಮತ್ತು ಕಣ್ಣೀರಿನ ಮೌನ ಸಾಲುಗಳು.',
    order: 2,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'nenapugalu',
    slug: 'nenapugalu',
    nameKannada: 'ನೆನಪುಗಳು',
    nameEnglish: 'Memories',
    description: 'ಕಳೆದುಹೋದ ದಿನಗಳು ಮತ್ತು ಮರೆಯಲಾಗದ ಕ್ಷಣಗಳ ಸ್ಮರಣೆ.',
    order: 3,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ontitana',
    slug: 'ontitana',
    nameKannada: 'ಒಂಟಿತನ',
    nameEnglish: 'Loneliness',
    description: 'ಏಕಾಂತದ ಸಂಜೆಗಳು ಮತ್ತು ತನಗೆ ತಾನೇ ಆಡುವ ಮಾತುಗಳು.',
    order: 4,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'jeevana',
    slug: 'jeevana',
    nameKannada: 'ಜೀವನ',
    nameEnglish: 'Life',
    description: 'ಬದುಕಿನ ಪಯಣ, ಅನುಭವಗಳು ಮತ್ತು ಕಾಲದ ಸತ್ಯಗಳು.',
    order: 5,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sneha',
    slug: 'sneha',
    nameKannada: 'ಸ್ನೇಹ',
    nameEnglish: 'Friendship',
    description: 'ನಂಬಿಕೆ, ಜೊತೆಗಿರುವಿಕೆ ಮತ್ತು ನಿಸ್ವಾರ್ಥ ಗೆಳೆತನದ ಪದಗಳು.',
    order: 6,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tatvachintane',
    slug: 'tatvachintane',
    nameKannada: 'ತತ್ವಚಿಂತನೆ',
    nameEnglish: 'Philosophy',
    description: 'ಅಸ್ತಿತ್ವ, ಆತ್ಮಾವಲೋಕನ ಮತ್ತು ಬದುಕಿನ ಗೂಢ ಚಿಂತನೆಗಳು.',
    order: 7,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'itare',
    slug: 'itare',
    nameKannada: 'ಇತರೆ',
    nameEnglish: 'Others',
    description: 'ವಿವಿಧ ಭಾವನೆಗಳು, ಪ್ರಕೃತಿ ಮತ್ತು ಮುಕ್ತ ಕಾವ್ಯ ಬರಹಗಳು.',
    order: 8,
    isPublic: true,
    ownerId: 'bns-seed',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

// EXACT ORIGINAL FIRST POEM — preserved verbatim with original spelling, punctuation, and line breaks.
export const FIRST_POEM_CONTENT = `ಬದುಕಿನ ಹಾದಿಯಲ್ಲಿ ಮರೆಯಾಗಿ ಹೋದದ್ದು ನನ್ನದಲ್ಲ
ಮರಳಿ ಬಂದದ್ದು ನನ್ನದು
ಜೀವನದ ಮಾತು ಮೌನಗಳು ನನ್ನವಲ್ಲ
ಅದರ ಹಿಂದಿರುವ ಆಘಾದವಾದ ನೋವು ನನ್ನದು
ಮನಸಲಿ ಮನೆ ಮಾಡುವಂತೆ ಮಾಡಿದ ವ್ಯಕ್ತಿಯ ನೆನಪುಗಳು ನನ್ನವಲ್ಲ
ನನ್ನೊಂದಿಗೆ ನಾ ಮಣ್ಣಾಗುವವರೆಗೂ ಜೊತೆ ಬಂದವರ ನೆನಪುಗಳು ನನ್ನವು
ಅಂದಹಾಗೆ ಇಲ್ಲಿರುವ ಯಾವುದೂ ನನ್ನದಲ್ಲ
ನನ್ನದೆಂದು ಹೇಳಲು ಯಾವುದೂ ನನ್ನ ಜೊತೆಗಿಲ್ಲ ಜೊತೆಗಿರುವುದಿಲ್ಲ ಹಾಗೆಯೇ ಜೊತೆ ಬರುವುದಿಲ್ಲ
ಓ ಮನವೇ

By BNS`;

export const FIRST_POEM_SEED: Poem = {
  id: 'o-manave',
  slug: 'o-manave',
  title: 'ಓ ಮನವೇ',
  englishTitle: '',
  content: FIRST_POEM_CONTENT,
  englishTranslation: '',
  categoryId: 'tatvachintane',
  author: 'BNS',
  ownerId: 'bns-seed',
  creationDate: '2026-01-15',
  publishedDate: '2026-01-15',
  isPublished: true,
  isFeatured: true,
  createdAt: '2026-01-15T00:00:00.000Z',
  updatedAt: '2026-01-15T00:00:00.000Z',
  publishedAt: '2026-01-15T00:00:00.000Z',
};
