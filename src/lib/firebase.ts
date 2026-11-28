import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  type ActionCodeSettings,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import provisionedConfig from '../../firebase-applet-config.json';

function readEnv(key: string, fallback = ''): string {
  const value = (import.meta.env as Record<string, string | undefined>)[key];
  return value && value.trim().length > 0 ? value.trim() : fallback;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = readEnv(
  'VITE_ADMIN_EMAIL',
  'bharathnsnirvani@gmail.com'
);

export const ADMIN_UID = readEnv('VITE_ADMIN_UID', 'faSR19hN7qR7LzOyIC4sK5dIHm43');

// Use explicitly configured VITE_FIREBASE_* project when provided, otherwise fall back
// to the AI Studio provisioned firebase-applet-config.json.
const envApiKey = readEnv('VITE_FIREBASE_API_KEY');
const envProjectId = readEnv('VITE_FIREBASE_PROJECT_ID');
const envAppId = readEnv('VITE_FIREBASE_APP_ID');

export const usingCustomEnvFirebase = Boolean(envApiKey && envProjectId && envAppId);

export const firebaseRuntimeConfig = usingCustomEnvFirebase
  ? {
      apiKey: envApiKey,
      authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN', `${envProjectId}.firebaseapp.com`),
      projectId: envProjectId,
      storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET', `${envProjectId}.firebasestorage.app`),
      messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
      appId: envAppId,
      firestoreDatabaseId: readEnv('VITE_FIREBASE_DATABASE_ID', '(default)'),
    }
  : {
      apiKey: provisionedConfig.apiKey,
      authDomain: provisionedConfig.authDomain,
      projectId: provisionedConfig.projectId,
      storageBucket: provisionedConfig.storageBucket,
      messagingSenderId: provisionedConfig.messagingSenderId,
      appId: provisionedConfig.appId,
      firestoreDatabaseId: provisionedConfig.firestoreDatabaseId || '(default)',
    };

export const isFirebaseConfigured = Boolean(
  firebaseRuntimeConfig.apiKey &&
    firebaseRuntimeConfig.projectId &&
    firebaseRuntimeConfig.appId &&
    firebaseRuntimeConfig.projectId !== 'remixed-project-id'
);

export interface AdminIdentityCheck {
  authorized: boolean;
  emailVerified: boolean;
  emailMatches: boolean;
  uidMatches: boolean;
  reason?: string;
}

export function verifyAdminIdentity(
  user: { uid: string; email: string | null; emailVerified: boolean } | null
): AdminIdentityCheck {
  if (!user) {
    return {
      authorized: false,
      emailVerified: false,
      emailMatches: false,
      uidMatches: false,
      reason: 'Not signed in.',
    };
  }

  const emailVerified = Boolean(user.emailVerified);
  const emailMatches = Boolean(
    user.email && user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const uidMatches = user.uid === ADMIN_UID;

  if (!emailVerified) {
    return {
      authorized: false,
      emailVerified,
      emailMatches,
      uidMatches,
      reason:
        'Your email address is not verified. Verify your email in Firebase Authentication before accessing the Author Dashboard.',
    };
  }
  if (!emailMatches || !uidMatches) {
    return {
      authorized: false,
      emailVerified,
      emailMatches,
      uidMatches,
      reason:
        'This signed-in account is not authorized to access the Author Dashboard. Please sign out and sign in with the verified administrator account.',
    };
  }

  return {
    authorized: true,
    emailVerified,
    emailMatches,
    uidMatches,
  };
}

const app = initializeApp({
  apiKey: firebaseRuntimeConfig.apiKey,
  authDomain: firebaseRuntimeConfig.authDomain,
  projectId: firebaseRuntimeConfig.projectId,
  storageBucket: firebaseRuntimeConfig.storageBucket,
  messagingSenderId: firebaseRuntimeConfig.messagingSenderId,
  appId: firebaseRuntimeConfig.appId,
});

function createFirestoreClient(): Firestore {
  const databaseId = firebaseRuntimeConfig.firestoreDatabaseId || '(default)';
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);

void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Ignore persistence fallback in restricted browsing modes
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function getVerificationActionCodeSettings(): ActionCodeSettings {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : `https://${firebaseRuntimeConfig.authDomain}`;
  return {
    url: `${origin}/admin`,
    handleCodeInApp: false,
  };
}

export function formatAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid administrator email or password for this Firebase project.';
    case 'auth/invalid-email':
      return 'Please enter a valid administrator email address.';
    case 'auth/too-many-requests':
      return 'Firebase temporarily rate-limited authentication or verification email requests. Please wait a few minutes before trying again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication for this project. Enable Email/Password or Google Sign-In in the Firebase Console.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled before completing.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Please check your internet connection.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication > Settings > Authorized domains. Add this app domain in your Firebase Console.';
    case 'auth/unauthorized-continue-uri':
      return 'This website domain is not listed under Authorized domains in Firebase Console > Authentication > Settings > Authorized domains, so Firebase rejected the custom redirect link.';
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return 'The verification return URL configuration is invalid for this Firebase project.';
    case 'auth/requires-recent-login':
      return 'Your session needs a fresh sign-in before completing this security action. Please sign out and sign in again.';
    case 'auth/user-disabled':
      return 'This administrator account has been disabled in Firebase Authentication.';
    case 'auth/invalid-api-key':
      return 'Firebase API key is invalid or missing. Check your Firebase configuration.';
    default:
      return error instanceof Error
        ? error.message
        : 'Unable to complete administrator authentication.';
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isQuotaExceededError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.toLowerCase().includes('quota exceeded') || msg.includes('RESOURCE_EXHAUSTED');
}

/**
 * Ensures public visitors never see raw Firestore JSON diagnostics, internal paths,
 * or Firebase project identifiers in UI error messages.
 */
export function toPublicFriendlyError(error: unknown, fallback: string): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'You appear to be offline. Please check your internet connection and try again.';
  }
  if (isQuotaExceededError(error)) {
    return 'The poetry library is experiencing high traffic right now. Please try again later.';
  }
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.startsWith('{') ||
    trimmed.includes('"operationType"') ||
    trimmed.includes('FirebaseError') ||
    trimmed.includes('Missing or insufficient permissions') ||
    trimmed.includes('firestore') ||
    trimmed.includes('PERMISSION_DENIED')
  ) {
    return fallback;
  }
  return trimmed;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
