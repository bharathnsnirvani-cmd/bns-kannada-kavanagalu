import type { Timestamp } from 'firebase/firestore';

export interface Poem {
  id: string;
  slug: string;
  title: string;
  englishTitle?: string;
  content: string;
  englishTranslation: string;
  categoryId: string;
  author: string;
  ownerId: string;
  creationDate: string; // YYYY-MM-DD
  publishedDate: string; // YYYY-MM-DD or ""
  isPublished: boolean;
  isFeatured: boolean;
  createdAt: Timestamp | string | null;
  updatedAt: Timestamp | string | null;
  publishedAt: Timestamp | string | null;
}

export interface PoemInput {
  id?: string;
  slug?: string;
  title: string;
  englishTitle?: string;
  content: string;
  englishTranslation: string;
  categoryId: string;
  author: string;
  creationDate: string;
  publishedDate: string;
  isPublished: boolean;
  isFeatured: boolean;
}

export interface Category {
  id: string;
  slug: string;
  nameKannada: string;
  nameEnglish: string;
  description: string;
  order: number;
  isPublic: boolean;
  ownerId: string;
  createdAt: Timestamp | string | null;
  updatedAt: Timestamp | string | null;
}

export interface CategoryInput {
  id?: string;
  slug?: string;
  nameKannada: string;
  nameEnglish: string;
  description: string;
  order: number;
}

export interface AdminProfile {
  uid: string;
  displayName: string;
  penName: string;
  email: string;
  role: 'admin';
  bio: string;
  createdAt: Timestamp | string | null;
  updatedAt: Timestamp | string | null;
}

export interface ContactMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: Timestamp | string | null;
}

export interface LibraryBackupPayload {
  version: string;
  exportedAt: string;
  site: string;
  author: string;
  categories: Array<{
    id: string;
    slug: string;
    nameKannada: string;
    nameEnglish: string;
    description: string;
    order: number;
  }>;
  poems: Array<{
    id: string;
    slug: string;
    title: string;
    englishTitle?: string;
    content: string;
    englishTranslation: string;
    categoryId: string;
    author: string;
    creationDate: string;
    publishedDate: string;
    isPublished: boolean;
    isFeatured: boolean;
  }>;
}

export interface BackupDuplicatePoemMatch {
  backupTitle: string;
  backupId: string;
  existingPoemId: string;
  existingTitle: string;
  reason: 'id' | 'slug' | 'title-content';
}

export interface BackupDuplicateReport {
  newCategoriesCount: number;
  existingCategoriesCount: number;
  newPoemsCount: number;
  duplicatePoems: BackupDuplicatePoemMatch[];
}

export interface BackupRestoreResult {
  categoriesAdded: number;
  categoriesUpdated: number;
  categoriesSkipped: number;
  poemsAdded: number;
  poemsUpdated: number;
  poemsSkipped: number;
}

