import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ADMIN_UID,
  auth,
  firebaseRuntimeConfig,
  formatAuthErrorMessage,
  getVerificationActionCodeSettings,
  googleProvider,
  isQuotaExceededError,
  verifyAdminIdentity,
} from '../lib/firebase';
import {
  checkUserIsAdmin,
  ensureAdminProfile,
  initializeLibraryIfNeeded,
  subscribeAllPoemsAdmin,
  subscribeCategories,
  subscribeLibraryBootstrapped,
  subscribePublicPoems,
} from '../services/poetryService';
import { DEFAULT_CATEGORIES, FIRST_POEM_SEED } from '../data/seedData';
import type { AdminProfile, Category, Poem } from '../types/poetry';
import { getPoemSortTime } from '../utils/poetryUtils';

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'error';
}

export interface VerificationNotice {
  tone: 'success' | 'info' | 'error';
  message: string;
  detail?: string;
}

const VERIFICATION_COOLDOWN_SECONDS = 60;

interface LibraryContextValue {
  poems: Poem[];
  publishedPoems: Poem[];
  categories: Category[];
  loadingData: boolean;
  isDatabaseInitialized: boolean;
  quotaExceeded: boolean;
  isOnline: boolean;
  connectionError: boolean;

  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  isAdmin: boolean;
  adminProfile: AdminProfile | null;
  signingIn: boolean;
  signingOut: boolean;
  sendingVerification: boolean;
  refreshingVerification: boolean;
  verificationCooldownSeconds: number;
  verificationNotice: VerificationNotice | null;
  clearVerificationNotice: () => void;
  sendAdminVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  signInAsAdmin: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  refreshAdminProfile: (profile: AdminProfile) => void;

  favouriteIds: string[];
  toggleFavourite: (poemId: string) => void;
  isFavourite: (poemId: string) => boolean;

  toasts: ToastNotice[];
  notify: (message: string, tone?: ToastNotice['tone']) => void;
  dismissToast: (id: string) => void;
}

const FAVOURITES_STORAGE_KEY = 'bns_reader_favourites_v1';

const LibraryContext = createContext<LibraryContextValue | null>(null);

function loadStoredFavourites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVOURITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [refreshingVerification, setRefreshingVerification] = useState(false);
  const [verificationCooldownSeconds, setVerificationCooldownSeconds] = useState(0);
  const [verificationNotice, setVerificationNotice] = useState<VerificationNotice | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [firestorePoems, setFirestorePoems] = useState<Poem[]>([]);
  const [firestoreCategories, setFirestoreCategories] = useState<Category[]>([]);
  const [poemsLoaded, setPoemsLoaded] = useState(false);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [isDatabaseInitialized, setIsDatabaseInitialized] = useState<boolean>(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [connectionError, setConnectionError] = useState(false);

  const [favouriteIds, setFavouriteIds] = useState<string[]>(() => loadStoredFavourites());
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const notify = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Track browser online / offline network status for graceful reader feedback
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setConnectionError(false);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Countdown timer for Resend Verification Email cooldown
  useEffect(() => {
    if (verificationCooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setVerificationCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verificationCooldownSeconds]);

  useEffect(() => {
    const unsub = subscribeLibraryBootstrapped(
      (initialized) => {
        setIsDatabaseInitialized(initialized);
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          setQuotaExceeded(true);
        }
      }
    );
    return () => unsub();
  }, []);

  const evaluateAdminUser = useCallback(
    async (activeUser: User, forceReloadFromServer: boolean): Promise<boolean> => {
      if (forceReloadFromServer) {
        await reload(activeUser);
      }

      const freshUser = auth.currentUser ?? activeUser;
      const isVerifiedNow = Boolean(freshUser.emailVerified);
      setUser(freshUser);
      setEmailVerified(isVerifiedNow);

      const verifiedAdmin = await checkUserIsAdmin(freshUser);
      if (verifiedAdmin) {
        // Force-refresh ID token so Cloud Firestore Security Rules immediately receive
        // request.auth.token.email_verified == true after email verification.
        await freshUser.getIdToken(true);
        setIsAdmin(true);
        setVerificationNotice(null);

        try {
          const profile = await ensureAdminProfile(freshUser);
          setAdminProfile(profile);
        } catch (profileErr) {
          if (isQuotaExceededError(profileErr)) {
            setQuotaExceeded(true);
          }
          console.warn('Admin profile sync skipped:', profileErr);
        }

        const didSeed = await initializeLibraryIfNeeded(freshUser);
        setIsDatabaseInitialized(true);
        if (didSeed) {
          notify('First poem "ಓ ಮನವೇ" and all 8 categories saved to Cloud Firestore.', 'success');
        }
        return true;
      }

      setIsAdmin(false);
      setAdminProfile(null);
      return false;
    },
    [notify]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setEmailVerified(false);
        setIsAdmin(false);
        setAdminProfile(null);
        setVerificationNotice(null);
        setAuthReady(true);
        return;
      }

      try {
        // If this is the configured admin UID and the local session still reports unverified,
        // refresh once from Firebase Auth servers in case the user just returned from clicking
        // the verification link in their inbox.
        const shouldReloadOnLoad = !nextUser.emailVerified && nextUser.uid === ADMIN_UID;
        await evaluateAdminUser(nextUser, shouldReloadOnLoad);
      } catch (err) {
        if (isQuotaExceededError(err)) {
          setQuotaExceeded(true);
        }
        console.error('Admin verification error:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [evaluateAdminUser]);

  useEffect(() => {
    const unsub = subscribeCategories(
      (cats) => {
        setFirestoreCategories(cats);
        if (cats.length > 0) setIsDatabaseInitialized(true);
        setConnectionError(false);
        setCategoriesLoaded(true);
      },
      (err) => {
        if (isQuotaExceededError(err)) setQuotaExceeded(true);
        else setConnectionError(true);
        setCategoriesLoaded(true);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    setPoemsLoaded(false);

    const handleError = (err: Error) => {
      if (isQuotaExceededError(err)) setQuotaExceeded(true);
      else setConnectionError(true);
      setPoemsLoaded(true);
    };

    const unsub = isAdmin
      ? subscribeAllPoemsAdmin((items) => {
          setFirestorePoems(items);
          if (items.length > 0) setIsDatabaseInitialized(true);
          setConnectionError(false);
          setPoemsLoaded(true);
        }, handleError)
      : subscribePublicPoems((items) => {
          setFirestorePoems(items);
          if (items.length > 0) setIsDatabaseInitialized(true);
          setConnectionError(false);
          setPoemsLoaded(true);
        }, handleError);

    return () => unsub();
  }, [authReady, isAdmin]);

  const categories = useMemo(() => {
    if (firestoreCategories.length > 0 || isDatabaseInitialized) {
      return [...firestoreCategories].sort((a, b) => a.order - b.order);
    }
    return DEFAULT_CATEGORIES;
  }, [firestoreCategories, isDatabaseInitialized]);

  const poems = useMemo(() => {
    const source =
      firestorePoems.length > 0 || isDatabaseInitialized ? firestorePoems : [FIRST_POEM_SEED];
    return [...source].sort((a, b) => getPoemSortTime(b) - getPoemSortTime(a));
  }, [firestorePoems, isDatabaseInitialized]);

  const publishedPoems = useMemo(() => poems.filter((p) => p.isPublished), [poems]);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearVerificationNotice = useCallback(() => setVerificationNotice(null), []);

  const refreshVerificationStatus = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setVerificationNotice({
        tone: 'error',
        message: 'No active Firebase authentication session found. Please sign in again.',
      });
      return;
    }

    setRefreshingVerification(true);
    setVerificationNotice(null);

    try {
      const authorizedNow = await evaluateAdminUser(current, true);
      const updatedUser = auth.currentUser ?? current;
      const check = verifyAdminIdentity(updatedUser);

      if (authorizedNow) {
        notify('Email verified. Accessing the Author Dashboard.', 'success');
      } else if (!check.emailVerified) {
        setVerificationNotice({
          tone: 'info',
          message: 'Firebase still reports this email address as unverified.',
          detail:
            'Open the verification link sent to your inbox (also check Spam, Junk, and Promotions), complete verification in the browser, then click Refresh Verification Status again.',
        });
      } else {
        setVerificationNotice({
          tone: 'error',
          message:
            check.reason ||
            'Email is verified, but administrator UID or email checks did not pass.',
        });
      }
    } catch (err) {
      const friendly = formatAuthErrorMessage(err);
      setVerificationNotice({
        tone: 'error',
        message: 'Unable to refresh verification status from Firebase.',
        detail: friendly,
      });
      notify(friendly, 'error');
    } finally {
      setRefreshingVerification(false);
    }
  }, [evaluateAdminUser, notify]);

  const sendAdminVerificationEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setVerificationNotice({
        tone: 'error',
        message: 'You must be signed in before requesting a verification email.',
      });
      return;
    }

    if (sendingVerification || verificationCooldownSeconds > 0) {
      return;
    }

    const identity = verifyAdminIdentity(current);
    if (!identity.emailMatches || !identity.uidMatches) {
      setVerificationNotice({
        tone: 'error',
        message:
          'Verification email requests are restricted to the configured administrator account.',
      });
      return;
    }

    if (current.emailVerified) {
      await refreshVerificationStatus();
      return;
    }

    setSendingVerification(true);
    setVerificationNotice(null);

    const actionCodeSettings = getVerificationActionCodeSettings();
    const currentHostname =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : firebaseRuntimeConfig.authDomain;

    try {
      await sendEmailVerification(current, actionCodeSettings);
      setVerificationCooldownSeconds(VERIFICATION_COOLDOWN_SECONDS);
      setVerificationNotice({
        tone: 'success',
        message: `Firebase accepted the verification email request for ${current.email}.`,
        detail: `Delivery depends on your email provider. Check your Inbox, Spam/Junk, and Promotions folders for a message from noreply@${firebaseRuntimeConfig.authDomain}. After clicking the verification link (returning to ${actionCodeSettings.url}), click Refresh Verification Status.`,
      });
      notify('Verification email request accepted by Firebase.', 'success');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
        try {
          // Fallback to Firebase's default hosted verification action page on the project's
          // built-in authDomain so the administrator can still verify immediately while adding
          // the current hostname to Authorized domains.
          await sendEmailVerification(current);
          setVerificationCooldownSeconds(VERIFICATION_COOLDOWN_SECONDS);
          setVerificationNotice({
            tone: 'success',
            message: `Firebase accepted the verification email request for ${current.email} using the default project handler.`,
            detail: `Custom redirect to ${actionCodeSettings.url} was skipped because "${currentHostname}" is not yet in Firebase Console → Authentication → Settings → Authorized domains. Check your Inbox and Spam/Junk folders for the link from noreply@${firebaseRuntimeConfig.authDomain}, click it, then return here and click Refresh Verification Status.`,
          });
          notify('Verification email request accepted using Firebase default link.', 'success');
          return;
        } catch (fallbackErr) {
          const fallbackCode =
            typeof fallbackErr === 'object' && fallbackErr !== null && 'code' in fallbackErr
              ? String((fallbackErr as { code?: unknown }).code)
              : '';
          if (fallbackCode === 'auth/too-many-requests') {
            setVerificationCooldownSeconds(VERIFICATION_COOLDOWN_SECONDS);
          }
          const friendlyFallback = formatAuthErrorMessage(fallbackErr);
          setVerificationNotice({
            tone: 'error',
            message: 'Firebase could not accept the verification email request.',
            detail: friendlyFallback,
          });
          notify(friendlyFallback, 'error');
          return;
        }
      }

      if (code === 'auth/too-many-requests') {
        setVerificationCooldownSeconds(VERIFICATION_COOLDOWN_SECONDS);
      }
      const friendly = formatAuthErrorMessage(err);
      setVerificationNotice({
        tone: 'error',
        message: 'Firebase could not accept the verification email request.',
        detail: friendly,
      });
      notify(friendly, 'error');
    } finally {
      setSendingVerification(false);
    }
  }, [notify, refreshVerificationStatus, sendingVerification, verificationCooldownSeconds]);

  const signInAsAdmin = useCallback(async () => {
    setAuthError(null);
    setVerificationNotice(null);
    setSigningIn(true);
    try {
      // Clear any stale mismatched session before starting a fresh Google Sign-In
      if (auth.currentUser) {
        await signOut(auth);
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const friendly = formatAuthErrorMessage(err);
      setAuthError(friendly);
      notify(friendly, 'error');
    } finally {
      setSigningIn(false);
    }
  }, [notify]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      setVerificationNotice(null);
      setSigningIn(true);
      try {
        if (auth.currentUser) {
          await signOut(auth);
        }
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (err) {
        const friendly = formatAuthErrorMessage(err);
        setAuthError(friendly);
        notify(friendly, 'error');
      } finally {
        setSigningIn(false);
      }
    },
    [notify]
  );

  const logoutAdmin = useCallback(async () => {
    setSigningOut(true);
    setAuthError(null);
    setVerificationNotice(null);
    setVerificationCooldownSeconds(0);
    try {
      await signOut(auth);
      setUser(null);
      setEmailVerified(false);
      setIsAdmin(false);
      setAdminProfile(null);
      notify('Signed out and cleared Firebase authentication session.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign out cleanly.';
      setAuthError(msg);
      notify(msg, 'error');
    } finally {
      setSigningOut(false);
    }
  }, [notify]);

  const toggleFavourite = useCallback(
    (poemId: string) => {
      setFavouriteIds((prev) => {
        const exists = prev.includes(poemId);
        const next = exists ? prev.filter((id) => id !== poemId) : [...prev, poemId];
        try {
          window.localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        notify(
          exists ? 'Removed from your favourites.' : 'Saved to your favourite Kavanagalu.',
          'success'
        );
        return next;
      });
    },
    [notify]
  );

  const isFavourite = useCallback((poemId: string) => favouriteIds.includes(poemId), [favouriteIds]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      poems,
      publishedPoems,
      categories,
      loadingData: !poemsLoaded || !categoriesLoaded,
      isDatabaseInitialized,
      quotaExceeded,
      isOnline,
      connectionError,
      user,
      emailVerified,
      authReady,
      isAdmin,
      adminProfile,
      signingIn,
      signingOut,
      sendingVerification,
      refreshingVerification,
      verificationCooldownSeconds,
      verificationNotice,
      clearVerificationNotice,
      sendAdminVerificationEmail,
      refreshVerificationStatus,
      authError,
      clearAuthError,
      signInAsAdmin,
      signInWithEmail,
      logoutAdmin,
      refreshAdminProfile: setAdminProfile,
      favouriteIds,
      toggleFavourite,
      isFavourite,
      toasts,
      notify,
      dismissToast,
    }),
    [
      poems,
      publishedPoems,
      categories,
      poemsLoaded,
      categoriesLoaded,
      isDatabaseInitialized,
      quotaExceeded,
      isOnline,
      connectionError,
      user,
      emailVerified,
      authReady,
      isAdmin,
      adminProfile,
      signingIn,
      signingOut,
      sendingVerification,
      refreshingVerification,
      verificationCooldownSeconds,
      verificationNotice,
      clearVerificationNotice,
      sendAdminVerificationEmail,
      refreshVerificationStatus,
      authError,
      clearAuthError,
      signInAsAdmin,
      signInWithEmail,
      logoutAdmin,
      favouriteIds,
      toggleFavourite,
      isFavourite,
      toasts,
      notify,
      dismissToast,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used within a LibraryProvider.');
  }
  return ctx;
}

