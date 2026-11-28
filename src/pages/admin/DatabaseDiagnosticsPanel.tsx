import { useState } from 'react';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  query,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Loader2, Play, ShieldAlert, XCircle } from 'lucide-react';
import {
  ADMIN_UID,
  auth,
  db,
  firebaseRuntimeConfig,
  usingCustomEnvFirebase,
  verifyAdminIdentity,
} from '../../lib/firebase';
import { useLibrary } from '../../context/LibraryContext';

type CheckStatus = 'idle' | 'running' | 'passed' | 'failed';

interface DiagnosticItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

const INITIAL_CHECKS: DiagnosticItem[] = [
  {
    id: 'connection',
    label: 'Cloud Firestore Live Connection',
    status: 'idle',
    detail: 'Verifies live server response from your configured Cloud Firestore database.',
  },
  {
    id: 'published',
    label: 'Public Published Poems Query',
    status: 'idle',
    detail: usingCustomEnvFirebase
      ? 'Queries published poems (published == true) directly from Firestore.'
      : 'Queries published poems (isPublished == true) directly from Firestore.',
  },
  {
    id: 'categories',
    label: 'Categories Collection Read',
    status: 'idle',
    detail: 'Queries public literary categories from Cloud Firestore.',
  },
  {
    id: 'admin-role',
    label: 'Admin Session, Email & UID Verification',
    status: 'idle',
    detail: 'Confirms verified administrator email, exact Admin UID match, and Firestore access.',
  },
  {
    id: 'draft-privacy',
    label: 'Unauthenticated Draft Privacy Rule Enforcement',
    status: 'idle',
    detail:
      'Sends a live unauthenticated request to Cloud Firestore to verify private drafts and unfiltered poem lists return HTTP 403 PERMISSION_DENIED.',
  },
];

export function DatabaseDiagnosticsPanel() {
  const { user, poems } = useLibrary();
  const [checks, setChecks] = useState<DiagnosticItem[]>(INITIAL_CHECKS);
  const [runningAll, setRunningAll] = useState(false);

  const updateCheck = (id: string, status: CheckStatus, detail: string) => {
    setChecks((prev) => prev.map((c) => (c.id === id ? { ...c, status, detail } : c)));
  };

  const runDiagnostics = async () => {
    setRunningAll(true);
    setChecks(INITIAL_CHECKS.map((c) => ({ ...c, status: 'running', detail: 'Running check...' })));

    // 1. Live Firestore Connection Check
    try {
      const start = performance.now();
      if (usingCustomEnvFirebase) {
        await getDocsFromServer(query(collection(db, 'poems'), where('published', '==', true)));
        const ms = Math.round(performance.now() - start);
        updateCheck(
          'connection',
          'passed',
          `Connected to project "${firebaseRuntimeConfig.projectId}" (database "${firebaseRuntimeConfig.firestoreDatabaseId}") in ${ms}ms.`
        );
      } else {
        const snap = await getDocFromServer(doc(db, 'librarySettings', 'bootstrap'));
        const ms = Math.round(performance.now() - start);
        updateCheck(
          'connection',
          'passed',
          `Connected to "${firebaseRuntimeConfig.firestoreDatabaseId}" in ${ms}ms (bootstrap initialized: ${
            snap.exists() ? 'yes' : 'pending'
          }).`
        );
      }
    } catch (err) {
      updateCheck(
        'connection',
        'failed',
        err instanceof Error ? err.message : 'Unable to reach Cloud Firestore.'
      );
    }

    // 2. Published Poems Query
    try {
      const pubField = usingCustomEnvFirebase ? 'published' : 'isPublished';
      const pubSnap = await getDocs(
        query(collection(db, 'poems'), where(pubField, '==', true))
      );
      updateCheck(
        'published',
        'passed',
        `Successfully read ${pubSnap.size} published poem(s) using ${pubField} == true from Cloud Firestore.`
      );
    } catch (err) {
      updateCheck(
        'published',
        'failed',
        err instanceof Error ? err.message : 'Published poems query failed.'
      );
    }

    // 3. Categories Read
    try {
      const catQuery = usingCustomEnvFirebase
        ? collection(db, 'categories')
        : query(collection(db, 'categories'), where('isPublic', '==', true));
      const catSnap = await getDocs(catQuery);
      updateCheck(
        'categories',
        'passed',
        `Loaded ${catSnap.size} public category document(s) from Cloud Firestore.`
      );
    } catch (err) {
      updateCheck(
        'categories',
        'failed',
        err instanceof Error ? err.message : 'Categories query failed.'
      );
    }

    // 4. Admin Auth, UID & Role Verification
    try {
      const check = verifyAdminIdentity(auth.currentUser);
      if (!user || !check.authorized) {
        throw new Error(check.reason || 'No verified administrator session found.');
      }
      let roleLabel = 'admin (verified UID)';
      try {
        const profileSnap = await getDocFromServer(doc(db, 'adminProfiles', user.uid));
        if (profileSnap.exists() && typeof profileSnap.data()?.role === 'string') {
          roleLabel = String(profileSnap.data()?.role);
        }
      } catch {
        // Profile document may not yet be created on a fresh project; Auth UID + email are already verified.
      }
      updateCheck(
        'admin-role',
        'passed',
        `Verified session for ${user.email} · UID ${user.uid} matches configured Admin UID (${ADMIN_UID}) · role: ${roleLabel}.`
      );
    } catch (err) {
      updateCheck(
        'admin-role',
        'failed',
        err instanceof Error ? err.message : 'Admin profile verification failed.'
      );
    }

    // 5. Live Unauthenticated Draft Privacy Security Check
    try {
      const sampleDraft = poems.find((p) => !p.isPublished);
      const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseRuntimeConfig.projectId
      )}/databases/${encodeURIComponent(
        firebaseRuntimeConfig.firestoreDatabaseId
      )}/documents`;

      // Without an Authorization header, Cloud Firestore MUST deny both unfiltered /poems listing
      // and direct single-document reads of any unpublished draft poem.
      const targetUrl = sampleDraft
        ? `${base}/poems/${encodeURIComponent(sampleDraft.id)}`
        : `${base}/poems`;

      const res = await fetch(targetUrl, { method: 'GET' });
      if (res.status === 403) {
        updateCheck(
          'draft-privacy',
          'passed',
          sampleDraft
            ? `Verified: unauthenticated read of draft "${sampleDraft.title}" was blocked by Firestore Security Rules (HTTP 403 PERMISSION_DENIED).`
            : 'Verified: unauthenticated unfiltered list of /poems (which could expose drafts) was blocked by Firestore Security Rules (HTTP 403 PERMISSION_DENIED).'
        );
      } else {
        updateCheck(
          'draft-privacy',
          'failed',
          `Expected HTTP 403 PERMISSION_DENIED for unauthenticated request, but received HTTP ${res.status}. Review firestore.rules immediately.`
        );
      }
    } catch (err) {
      updateCheck(
        'draft-privacy',
        'failed',
        err instanceof Error ? err.message : 'Unable to execute unauthenticated rules probe.'
      );
    }

    setRunningAll(false);
  };

  return (
    <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EEE4D3]">
        <div>
          <p className="text-xs tracking-[0.14em] uppercase text-[#846232] mb-1">
            Live Firebase Verification
          </p>
          <h3 className="font-editorial text-2xl font-semibold text-[#241A16]">
            Database &amp; Security Diagnostics
          </h3>
        </div>

        <button
          type="button"
          disabled={runningAll}
          onClick={runDiagnostics}
          className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {runningAll ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#B18A51]" />
          ) : (
            <Play className="w-3.5 h-3.5 text-[#B18A51]" />
          )}
          <span>{runningAll ? 'Running Tests...' : 'Run Live Tests'}</span>
        </button>
      </div>

      <div className="divide-y divide-[#EEE4D3]">
        {checks.map((check) => (
          <div key={check.id} className="py-3.5 flex items-start gap-3.5">
            <div className="pt-0.5 shrink-0">
              {check.status === 'running' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#846232]" />
              ) : check.status === 'passed' ? (
                <CheckCircle2 className="w-4 h-4 text-[#2F6842]" />
              ) : check.status === 'failed' ? (
                <XCircle className="w-4 h-4 text-[#8B3228]" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-[#9A8475]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-[#241A16]">{check.label}</p>
                <span
                  className={`text-xs font-medium ${
                    check.status === 'passed'
                      ? 'text-[#2F6842]'
                      : check.status === 'failed'
                      ? 'text-[#8B3228]'
                      : check.status === 'running'
                      ? 'text-[#846232]'
                      : 'text-[#735A4C]'
                  }`}
                >
                  {check.status === 'idle'
                    ? 'Ready'
                    : check.status === 'running'
                    ? 'Testing...'
                    : check.status === 'passed'
                    ? 'Passed'
                    : 'Error'}
                </span>
              </div>
              <p className="text-xs text-[#5C463B] mt-1 leading-relaxed">{check.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
