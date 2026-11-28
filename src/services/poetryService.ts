import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  usingCustomEnvFirebase,
  verifyAdminIdentity,
} from '../lib/firebase';
import {
  AUTHOR_BIO_PARAGRAPHS,
  AUTHOR_NAME,
  DEFAULT_CATEGORIES,
  FIRST_POEM_SEED,
} from '../data/seedData';
import type {
  AdminProfile,
  BackupRestoreResult,
  Category,
  CategoryInput,
  ContactMessage,
  LibraryBackupPayload,
  Poem,
  PoemInput,
} from '../types/poetry';
import {
  EMAIL_PATTERN,
  generateUniquePoemId,
  getTodayIsoDate,
  ID_PATTERN,
  sanitizeId,
} from '../utils/poetryUtils';

function normalizePoem(docId: string, raw: DocumentData): Poem {
  const publishedFlag =
    typeof raw.isPublished === 'boolean'
      ? raw.isPublished
      : typeof raw.published === 'boolean'
      ? raw.published
      : false;
  const featuredFlag =
    typeof raw.isFeatured === 'boolean'
      ? raw.isFeatured
      : typeof raw.featured === 'boolean'
      ? raw.featured
      : false;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    slug: typeof raw.slug === 'string' && raw.slug ? raw.slug : docId,
    title: typeof raw.title === 'string' ? raw.title : '',
    englishTitle: typeof raw.englishTitle === 'string' ? raw.englishTitle : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    englishTranslation:
      typeof raw.englishTranslation === 'string' ? raw.englishTranslation : '',
    categoryId:
      typeof raw.categoryId === 'string' && raw.categoryId
        ? raw.categoryId
        : typeof raw.category === 'string' && raw.category
        ? raw.category
        : 'itare',
    author: typeof raw.author === 'string' && raw.author ? raw.author : AUTHOR_NAME,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    creationDate:
      typeof raw.creationDate === 'string' && raw.creationDate
        ? raw.creationDate
        : getTodayIsoDate(),
    publishedDate: typeof raw.publishedDate === 'string' ? raw.publishedDate : '',
    isPublished: publishedFlag,
    isFeatured: featuredFlag,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
    publishedAt: raw.publishedAt ?? null,
  };
}

function normalizeCategory(docId: string, raw: DocumentData, fallbackIndex = 50): Category {
  const combinedName = typeof raw.name === 'string' ? raw.name : '';
  const [splitKn, splitEn] = combinedName.includes('–')
    ? combinedName.split('–').map((s) => s.trim())
    : combinedName.includes('-')
    ? combinedName.split('-').map((s) => s.trim())
    : [combinedName, combinedName];

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    slug: typeof raw.slug === 'string' && raw.slug ? raw.slug : docId,
    nameKannada:
      typeof raw.nameKannada === 'string' && raw.nameKannada
        ? raw.nameKannada
        : splitKn || docId,
    nameEnglish:
      typeof raw.nameEnglish === 'string' && raw.nameEnglish
        ? raw.nameEnglish
        : splitEn || docId,
    description: typeof raw.description === 'string' ? raw.description : '',
    order: typeof raw.order === 'number' ? raw.order : fallbackIndex,
    isPublic: typeof raw.isPublic === 'boolean' ? raw.isPublic : true,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

function validatePoemPayload(input: PoemInput): void {
  const title = input.title.trim();
  if (!title || title.length > 200) {
    throw new Error('Poem title must be between 1 and 200 characters.');
  }
  if (!input.content || input.content.trim().length === 0 || input.content.length > 25000) {
    throw new Error('Kannada poem content must be between 1 and 25,000 characters.');
  }
  if (input.englishTranslation.length > 25000) {
    throw new Error('English translation cannot exceed 25,000 characters.');
  }
  if (!ID_PATTERN.test(input.categoryId) || input.categoryId.length > 128) {
    throw new Error('Please choose a valid category.');
  }
  if (!input.author.trim() || input.author.trim().length > 100) {
    throw new Error('Author name must be between 1 and 100 characters.');
  }
}

function validateCategoryPayload(input: CategoryInput): void {
  if (!input.nameKannada.trim() || input.nameKannada.trim().length > 100) {
    throw new Error('Kannada category name must be between 1 and 100 characters.');
  }
  if (!input.nameEnglish.trim() || input.nameEnglish.trim().length > 100) {
    throw new Error('English category name must be between 1 and 100 characters.');
  }
  if (input.description.length > 500) {
    throw new Error('Category description cannot exceed 500 characters.');
  }
}

export async function checkLibraryBootstrapped(): Promise<boolean> {
  if (usingCustomEnvFirebase) {
    // External Firebase project rules may not expose librarySettings; detect initialization
    // directly from the existence of the first poem or categories in Cloud Firestore.
    try {
      const catSnap = await getDocs(collection(db, 'categories'));
      const poemSnap = await getDocs(collection(db, 'poems'));
      return !catSnap.empty && !poemSnap.empty;
    } catch {
      return false;
    }
  }

  const path = 'librarySettings/bootstrap';
  try {
    const snap = await getDoc(doc(db, 'librarySettings', 'bootstrap'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeLibraryBootstrapped(
  onData: (initialized: boolean) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (usingCustomEnvFirebase) {
    onData(false);
    return () => {};
  }

  const path = 'librarySettings/bootstrap';
  return onSnapshot(
    doc(db, 'librarySettings', 'bootstrap'),
    (snap) => {
      onData(snap.exists() && snap.data()?.initialized === true);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function checkUserIsAdmin(user: User | null): Promise<boolean> {
  const check = verifyAdminIdentity(user);
  return Boolean(check.authorized && user);
}

function isPermissionDeniedError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'permission-denied' ||
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission-denied')
  );
}

function buildFallbackAdminProfile(user: User): AdminProfile {
  return {
    uid: user.uid,
    displayName: (user.displayName || 'Bharath N S').slice(0, 120),
    penName: AUTHOR_NAME,
    email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
    role: 'admin',
    bio: AUTHOR_BIO_PARAGRAPHS.join('\n\n'),
    createdAt: null,
    updatedAt: null,
  };
}

function normalizeAdminProfile(user: User, raw: DocumentData): AdminProfile {
  const fallback = buildFallbackAdminProfile(user);
  return {
    uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : fallback.uid,
    displayName:
      typeof raw.displayName === 'string' && raw.displayName.trim()
        ? raw.displayName
        : fallback.displayName,
    penName:
      typeof raw.penName === 'string' && raw.penName.trim() ? raw.penName : fallback.penName,
    email: typeof raw.email === 'string' && raw.email.trim() ? raw.email : fallback.email,
    role: 'admin',
    bio: typeof raw.bio === 'string' ? raw.bio : fallback.bio,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

export async function getAdminProfile(uid: string): Promise<AdminProfile | null> {
  const path = `adminProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'adminProfiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as AdminProfile;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureAdminProfile(user: User): Promise<AdminProfile | null> {
  if (!verifyAdminIdentity(user).authorized) {
    return null;
  }

  const ref = doc(db, 'adminProfiles', user.uid);
  const path = `adminProfiles/${user.uid}`;
  const fallbackProfile = buildFallbackAdminProfile(user);

  // 1. Read existing admin profile if Firestore rules permit reading adminProfiles/{uid}
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return normalizeAdminProfile(user, snap.data());
    }
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      // adminProfiles is strictly locked down in Firestore rules; do not attempt a client write.
      return fallbackProfile;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  // 2. On custom Firebase projects, adminProfiles is intentionally write-protected in
  // Firestore Security Rules (`allow write: if false;`) to prevent self-assigned admin roles.
  // Never attempt a client-side write to adminProfiles there; use the verified auth profile.
  if (usingCustomEnvFirebase) {
    return fallbackProfile;
  }

  // 3. On AI Studio provisioned Firestore (where firestore.rules permits bootstrapped admin create),
  // bootstrap the profile document and fall back cleanly if write-protected.
  try {
    const payload = {
      uid: user.uid,
      displayName: fallbackProfile.displayName,
      penName: fallbackProfile.penName,
      email: fallbackProfile.email,
      role: 'admin' as const,
      bio: fallbackProfile.bio,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.exists() ? normalizeAdminProfile(user, created.data()) : fallbackProfile;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return fallbackProfile;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateAdminProfile(
  uid: string,
  updates: { displayName: string; penName: string; bio: string }
): Promise<void> {
  const path = `adminProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'adminProfiles', uid), {
      displayName: updates.displayName.trim().slice(0, 120),
      penName: updates.penName.trim().slice(0, 80),
      bio: updates.bio.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      throw new Error(
        'Your Firestore Security Rules protect adminProfiles from client-side writes to prevent role tampering. Update adminProfiles directly in the Firebase Console if needed.'
      );
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function buildCategoryDocData(
  id: string,
  slug: string,
  input: CategoryInput,
  ownerId: string,
  isCreate: boolean
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    slug,
    nameKannada: input.nameKannada.trim(),
    nameEnglish: input.nameEnglish.trim(),
    description: input.description.trim(),
    order: Math.min(999, Math.max(0, Math.round(input.order))),
    updatedAt: serverTimestamp(),
  };

  if (usingCustomEnvFirebase) {
    base.name = `${input.nameKannada.trim()} – ${input.nameEnglish.trim()}`;
  }

  if (isCreate) {
    base.id = id;
    base.isPublic = true;
    base.ownerId = ownerId;
    base.createdAt = serverTimestamp();
  }

  return base;
}

function buildPoemDocData(
  id: string,
  slug: string,
  input: PoemInput,
  ownerId: string,
  existingPoem: Poem | null
): Record<string, unknown> {
  const creationDate = input.creationDate || existingPoem?.creationDate || getTodayIsoDate();
  const publishedDate = input.isPublished
    ? input.publishedDate || existingPoem?.publishedDate || getTodayIsoDate()
    : '';
  const nextPublishedAt = input.isPublished
    ? existingPoem?.isPublished && existingPoem.publishedAt
      ? existingPoem.publishedAt
      : serverTimestamp()
    : null;

  const base: Record<string, unknown> = {
    slug,
    title: input.title.trim(),
    // Preserve original Kannada content & line breaks verbatim
    content: input.content,
    englishTranslation: input.englishTranslation,
    categoryId: input.categoryId,
    author: input.author.trim() || AUTHOR_NAME,
    creationDate,
    publishedDate,
    isPublished: Boolean(input.isPublished),
    isFeatured: Boolean(input.isFeatured),
    updatedAt: serverTimestamp(),
    publishedAt: nextPublishedAt,
  };

  // On custom external Firebase projects, also mirror Phase 2/3 field aliases (`published`, `featured`, `category`, `englishTitle`)
  // so Firestore rules checking `resource.data.published == true` work seamlessly without modifying provisioned rules.
  if (usingCustomEnvFirebase) {
    base.published = Boolean(input.isPublished);
    base.featured = Boolean(input.isFeatured);
    base.category = input.categoryId;
    base.englishTitle = (input.englishTitle || '').trim().slice(0, 200);
  }

  if (!existingPoem) {
    base.id = id;
    base.ownerId = ownerId;
    base.createdAt = serverTimestamp();
  }

  return base;
}

/**
 * Idempotently seeds the 8 Kannada-English categories and the exact original
 * first poem ("ಓ ಮನವೇ") into Cloud Firestore on the author's first login.
 */
export async function initializeLibraryIfNeeded(user: User): Promise<boolean> {
  if (!verifyAdminIdentity(user).authorized) return false;
  const alreadyBootstrapped = await checkLibraryBootstrapped();
  if (alreadyBootstrapped) return false;

  // 1. Seed all 8 default categories first
  for (const cat of DEFAULT_CATEGORIES) {
    const catRef = doc(db, 'categories', cat.id);
    const catPath = `categories/${cat.id}`;
    try {
      const existingSnap = await getDoc(catRef);
      if (!existingSnap.exists()) {
        await setDoc(
          catRef,
          buildCategoryDocData(
            cat.id,
            cat.slug,
            {
              nameKannada: cat.nameKannada,
              nameEnglish: cat.nameEnglish,
              description: cat.description,
              order: cat.order,
            },
            user.uid,
            true
          )
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, catPath);
    }
  }

  // 2. Seed exact verbatim first poem "ಓ ಮನವೇ"
  const firstPoemRef = doc(db, 'poems', FIRST_POEM_SEED.id);
  const firstPoemPath = `poems/${FIRST_POEM_SEED.id}`;
  try {
    const existingPoem = await getDoc(firstPoemRef);
    if (!existingPoem.exists()) {
      await setDoc(
        firstPoemRef,
        buildPoemDocData(
          FIRST_POEM_SEED.id,
          FIRST_POEM_SEED.slug,
          {
            title: FIRST_POEM_SEED.title,
            content: FIRST_POEM_SEED.content,
            englishTranslation: FIRST_POEM_SEED.englishTranslation,
            categoryId: FIRST_POEM_SEED.categoryId,
            author: FIRST_POEM_SEED.author,
            creationDate: FIRST_POEM_SEED.creationDate,
            publishedDate: FIRST_POEM_SEED.publishedDate,
            isPublished: true,
            isFeatured: true,
          },
          user.uid,
          null
        )
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, firstPoemPath);
  }

  // 3. Mark library bootstrap complete on provisioned AI Studio Firestore
  if (!usingCustomEnvFirebase) {
    const settingPath = 'librarySettings/bootstrap';
    try {
      await setDoc(doc(db, 'librarySettings', 'bootstrap'), {
        id: 'bootstrap',
        initialized: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, settingPath);
    }
  }

  return true;
}

export function subscribePublicPoems(
  onData: (poems: Poem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'poems';
  const publishField = usingCustomEnvFirebase ? 'published' : 'isPublished';
  const q = query(collection(db, path), where(publishField, '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => normalizePoem(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllPoemsAdmin(
  onData: (poems: Poem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'poems';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs.map((d) => normalizePoem(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'categories';
  const ref = usingCustomEnvFirebase
    ? collection(db, path)
    : query(collection(db, path), where('isPublic', '==', true));

  return onSnapshot(
    ref,
    (snapshot) => {
      const items = snapshot.docs
        .map((d, idx) => normalizeCategory(d.id, d.data(), idx + 1))
        .sort((a, b) => a.order - b.order);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createPoem(input: PoemInput, ownerId: string): Promise<string> {
  validatePoemPayload(input);
  const id = input.id ? sanitizeId(input.id, 'kavana') : generateUniquePoemId(input.title);
  const slug = input.slug ? sanitizeId(input.slug, 'kavana') : id;
  const path = `poems/${id}`;

  try {
    await setDoc(doc(db, 'poems', id), buildPoemDocData(id, slug, input, ownerId, null));
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePoem(
  poemId: string,
  existingPoem: Poem,
  input: PoemInput
): Promise<void> {
  validatePoemPayload(input);
  const path = `poems/${poemId}`;
  const slug = input.slug ? sanitizeId(input.slug, 'kavana') : existingPoem.slug;

  try {
    await updateDoc(
      doc(db, 'poems', poemId),
      buildPoemDocData(poemId, slug, input, existingPoem.ownerId, existingPoem)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePoem(poemId: string): Promise<void> {
  const path = `poems/${poemId}`;
  try {
    await deleteDoc(doc(db, 'poems', poemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCategory(input: CategoryInput, ownerId: string): Promise<string> {
  validateCategoryPayload(input);
  const id = input.id ? sanitizeId(input.id, 'cat') : sanitizeId(input.nameEnglish, 'cat');
  const slug = input.slug ? sanitizeId(input.slug, 'cat') : id;
  const path = `categories/${id}`;

  try {
    await setDoc(doc(db, 'categories', id), buildCategoryDocData(id, slug, input, ownerId, true));
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCategory(categoryId: string, input: CategoryInput): Promise<void> {
  validateCategoryPayload(input);
  const path = `categories/${categoryId}`;
  const slug = input.slug ? sanitizeId(input.slug, 'cat') : categoryId;

  try {
    await updateDoc(
      doc(db, 'categories', categoryId),
      buildCategoryDocData(categoryId, slug, input, '', false)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategorySafely(
  categoryId: string,
  reassignToCategoryId?: string
): Promise<void> {
  const poemsSnap = await getDocs(collection(db, 'poems'));
  const matching = poemsSnap.docs.filter((d) => {
    const data = d.data();
    return data.categoryId === categoryId || data.category === categoryId;
  });

  if (matching.length > 0) {
    if (!reassignToCategoryId || reassignToCategoryId === categoryId) {
      throw new Error(
        `This category still contains ${matching.length} poem(s). Please reassign them before deleting.`
      );
    }
    for (const poemDoc of matching) {
      const pPath = `poems/${poemDoc.id}`;
      try {
        const patch: Record<string, unknown> = {
          categoryId: reassignToCategoryId,
          updatedAt: serverTimestamp(),
        };
        if (usingCustomEnvFirebase) {
          patch.category = reassignToCategoryId;
        }
        await updateDoc(doc(db, 'poems', poemDoc.id), patch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, pPath);
      }
    }
  }

  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitContactMessage(payload: {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<string> {
  const senderName = payload.senderName.trim();
  const senderEmail = payload.senderEmail.trim();
  const subject = payload.subject.trim();
  const message = payload.message.trim();

  if (!senderName || senderName.length > 120) {
    throw new Error('Please enter your name (up to 120 characters).');
  }
  if (!EMAIL_PATTERN.test(senderEmail) || senderEmail.length > 200) {
    throw new Error('Please enter a valid email address.');
  }
  if (!subject || subject.length > 200) {
    throw new Error('Please enter a subject (up to 200 characters).');
  }
  if (!message || message.length > 3000) {
    throw new Error('Please enter a message (up to 3,000 characters).');
  }

  const id = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `contactMessages/${id}`;
  try {
    await setDoc(doc(db, 'contactMessages', id), {
      id,
      senderName,
      senderEmail,
      subject,
      message,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeContactMessages(
  onData: (messages: ContactMessage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'contactMessages';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as ContactMessage);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function markContactMessageRead(messageId: string, isRead: boolean): Promise<void> {
  const path = `contactMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'contactMessages', messageId), { isRead });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(messageId: string): Promise<void> {
  const path = `contactMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'contactMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function restoreLibraryBackup(
  backup: LibraryBackupPayload,
  ownerId: string,
  conflictStrategy: 'skip' | 'overwrite' = 'skip'
): Promise<BackupRestoreResult> {
  const result: BackupRestoreResult = {
    categoriesAdded: 0,
    categoriesUpdated: 0,
    categoriesSkipped: 0,
    poemsAdded: 0,
    poemsUpdated: 0,
    poemsSkipped: 0,
  };

  if (!Array.isArray(backup.categories) || !Array.isArray(backup.poems)) {
    throw new Error('Invalid backup file format. Expected categories and poems arrays.');
  }

  // Fetch current Firestore records for accurate duplicate detection by ID, slug, or title+content
  const existingPoemsSnap = await getDocs(collection(db, 'poems'));
  const existingPoems = existingPoemsSnap.docs.map((d) => normalizePoem(d.id, d.data()));
  const existingById = new Map(existingPoems.map((p) => [p.id, p]));
  const existingBySlug = new Map(existingPoems.map((p) => [p.slug, p]));
  const existingBySignature = new Map(
    existingPoems.map((p) => [`${p.title.trim()}::${p.content.trim()}`, p])
  );

  for (const cat of backup.categories) {
    const id = sanitizeId(cat.id || cat.nameEnglish || cat.nameKannada, 'cat');
    const ref = doc(db, 'categories', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      if (conflictStrategy === 'overwrite') {
        await updateCategory(id, {
          slug: sanitizeId(cat.slug || id, 'cat'),
          nameKannada: cat.nameKannada,
          nameEnglish: cat.nameEnglish || cat.nameKannada,
          description: cat.description || '',
          order: typeof cat.order === 'number' ? cat.order : 50,
        });
        result.categoriesUpdated += 1;
      } else {
        result.categoriesSkipped += 1;
      }
    } else {
      await createCategory(
        {
          id,
          slug: sanitizeId(cat.slug || id, 'cat'),
          nameKannada: cat.nameKannada,
          nameEnglish: cat.nameEnglish || cat.nameKannada,
          description: cat.description || '',
          order: typeof cat.order === 'number' ? cat.order : 50,
        },
        ownerId
      );
      result.categoriesAdded += 1;
    }
  }

  for (const poem of backup.poems) {
    const id = sanitizeId(poem.id || poem.slug || poem.title, 'kavana');
    const slug = sanitizeId(poem.slug || id, 'kavana');
    const sig = `${poem.title.trim()}::${poem.content.trim()}`;

    const matchedExisting =
      existingById.get(id) || existingBySlug.get(slug) || existingBySignature.get(sig) || null;

    const input: PoemInput = {
      id: matchedExisting ? matchedExisting.id : id,
      slug: matchedExisting ? matchedExisting.slug : slug,
      title: poem.title,
      englishTitle: poem.englishTitle || '',
      content: poem.content,
      englishTranslation: poem.englishTranslation || '',
      categoryId: sanitizeId(poem.categoryId || 'itare', 'cat'),
      author: poem.author || AUTHOR_NAME,
      creationDate: poem.creationDate || getTodayIsoDate(),
      publishedDate: poem.publishedDate || '',
      isPublished: Boolean(poem.isPublished),
      isFeatured: Boolean(poem.isFeatured),
    };

    if (matchedExisting) {
      if (conflictStrategy === 'overwrite') {
        await updatePoem(matchedExisting.id, matchedExisting, input);
        result.poemsUpdated += 1;
      } else {
        result.poemsSkipped += 1;
      }
    } else {
      await createPoem(input, ownerId);
      result.poemsAdded += 1;
    }
  }

  return result;
}
