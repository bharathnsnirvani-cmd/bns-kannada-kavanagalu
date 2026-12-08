export interface RecommendedPoemItem {
  slug: string;
  title: string;
  englishTitle?: string;
  categoryNameKannada: string;
  categoryNameEnglish: string;
  author: string;
  excerpt: string;
  reason: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string; // ISO string for clean sessionStorage serialization
  recommendedPoems?: RecommendedPoemItem[];
  isError?: boolean;
  failedPrompt?: string;
}

export interface PublicPoemPayload {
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
  isPublished: true;
}

export interface PublicCategoryPayload {
  id: string;
  slug: string;
  nameKannada: string;
  nameEnglish: string;
  description: string;
}

export interface ChatRequestPayload {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  activePoemSlug?: string;
  publishedPoems: PublicPoemPayload[];
  categories: PublicCategoryPayload[];
}

export interface ChatResponsePayload {
  success: true;
  reply: string;
  recommendedPoems: RecommendedPoemItem[];
  modelUsed?: string;
  catalogCount?: number;
}

export interface ChatHealthStatus {
  success?: boolean;
  ok: boolean;
  configured: boolean;
  model: string;
  liveVoiceAvailable?: boolean;
  liveVoiceModel?: string;
}

export type LiveVoiceState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'interrupted'
  | 'error';

export type LiveVoiceConnectionPhase =
  | 'idle'
  | 'requesting-mic'
  | 'connecting'
  | 'initializing'
  | 'connected'
  | 'reconnecting';

export interface LiveTranscriptEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
