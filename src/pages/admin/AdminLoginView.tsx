import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useLibrary } from '../../context/LibraryContext';
import {
  firebaseRuntimeConfig,
  isFirebaseConfigured,
  verifyAdminIdentity,
} from '../../lib/firebase';
import { SITE_TITLE, TAGLINE_KANNADA } from '../../data/seedData';
import { usePageSeo } from '../../hooks/usePageSeo';

export function AdminLoginView() {
  usePageSeo({
    title: 'Author Desk | BNS Kannada Kavanagalu',
    description: 'Private administrator access for BNS Kannada Kavanagalu.',
    noIndex: true,
  });

  const {
    user,
    emailVerified,
    isAdmin,
    authReady,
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
  } = useLibrary();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Pass the reactive emailVerified state from LibraryContext so UI always reflects
  // the latest server value immediately after Firebase reload(currentUser).
  const identityCheck = verifyAdminIdentity(
    user ? { uid: user.uid, email: user.email, emailVerified } : null
  );

  const isPendingEmailVerification = Boolean(
    authReady &&
      user &&
      !isAdmin &&
      identityCheck.emailMatches &&
      identityCheck.uidMatches &&
      !identityCheck.emailVerified
  );

  const isAccountMismatch = Boolean(
    authReady && user && !isAdmin && (!identityCheck.emailMatches || !identityCheck.uidMatches)
  );

  const currentHostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : firebaseRuntimeConfig.authDomain;

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    await signInWithEmail(email, password);
    setPassword('');
  };

  return (
    <div className="min-h-screen bg-[#F8F3E9] text-[#38271F] parchment-grain flex flex-col justify-center px-5 py-14">
      <div className="max-w-xl w-full mx-auto">
        <div className="mb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#6B5447] hover:text-[#241A16] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {SITE_TITLE}</span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="border border-[#D9C8AE] bg-[#FBF8F2] p-8 sm:p-11 shadow-[0_18px_46px_rgba(56,39,31,0.08)]"
        >
          <div className="w-12 h-12 border border-[#B18A51]/60 bg-[#F8F3E9] flex items-center justify-center mb-6">
            {isPendingEmailVerification ? (
              <MailCheck className="w-5 h-5 text-[#846232]" />
            ) : (
              <Lock className="w-5 h-5 text-[#846232]" />
            )}
          </div>

          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-2">
            Private Author Sanctuary
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#241A16] mb-2">
            {isPendingEmailVerification ? 'Verify Administrator Email' : 'Author Dashboard'}
          </h1>
          <p className="font-kannada text-sm text-[#5C463B] mb-7">
            {isPendingEmailVerification
              ? 'ಇಮೇಲ್ ದೃಢೀಕರಣ ಪೂರ್ಣಗೊಳಿಸಿದ ನಂತರ ಲೇಖಕರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯುತ್ತದೆ.'
              : `“${TAGLINE_KANNADA}”`}
          </p>

          {!isFirebaseConfigured ? (
            <div className="p-4 border border-[#C2786D] bg-[#F8E7E5] text-sm text-[#5B221B] space-y-2">
              <p className="font-medium">Author Sign-In Unavailable</p>
              <p className="leading-relaxed">
                Authentication is not configured for this deployment environment yet.
              </p>
            </div>
          ) : !authReady ? (
            <div className="py-8 text-center text-sm text-[#6B5447]">
              Verifying author session...
            </div>
          ) : isPendingEmailVerification ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              {/* Verification Status Card (shown only to authenticated matched admin) */}
              <div className="border border-[#B18A51]/65 bg-[#F8F3E9] p-5 space-y-3">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5D7C0]">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#846232]">
                      Administrator Account Matched
                    </p>
                    <p className="font-mono text-sm text-[#241A16] break-all mt-0.5">
                      {user?.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#8B3228] shrink-0 pt-0.5">
                    <AlertCircle className="w-4 h-4" />
                    <span>Unverified</span>
                  </div>
                </div>

                <p className="text-sm text-[#4B382E] leading-relaxed">
                  Your account is recognized for{' '}
                  <span className="font-medium text-[#241A16]">BNS Kannada Kavanagalu</span>, but
                  Firebase Authentication still marks this email address as unverified. For
                  security, the Author Dashboard remains locked until email verification is
                  completed.
                </p>
              </div>

              {/* Action Feedback Notice */}
              {verificationNotice && (
                <div
                  role={verificationNotice.tone === 'error' ? 'alert' : 'status'}
                  className={`p-4 border text-xs leading-relaxed space-y-1.5 ${
                    verificationNotice.tone === 'success'
                      ? 'border-[#7BA182] bg-[#EDF5EE] text-[#1F4A2B]'
                      : verificationNotice.tone === 'error'
                      ? 'border-[#C2786D] bg-[#F8E7E5] text-[#5B221B]'
                      : 'border-[#B18A51] bg-[#F5ECD9] text-[#4B382E]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {verificationNotice.tone === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 space-y-1">
                      <p className="font-medium">{verificationNotice.message}</p>
                      {verificationNotice.detail && (
                        <p className="opacity-95">{verificationNotice.detail}</p>
                      )}
                      <button
                        type="button"
                        onClick={clearVerificationNotice}
                        className="mt-1 underline underline-offset-2 font-medium cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Verification Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={
                    sendingVerification || verificationCooldownSeconds > 0 || signingOut
                  }
                  onClick={sendAdminVerificationEmail}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] disabled:opacity-55 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#B18A51]" />
                  <span>
                    {sendingVerification
                      ? 'Sending Request...'
                      : verificationCooldownSeconds > 0
                      ? `Resend in ${verificationCooldownSeconds}s`
                      : 'Resend Verification Email'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={refreshingVerification || signingOut}
                  onClick={refreshVerificationStatus}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#38271F] bg-[#F8F3E9] text-[#241A16] text-sm font-medium hover:bg-[#EEE4D3] disabled:opacity-55 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 text-[#846232] ${
                      refreshingVerification ? 'animate-spin' : ''
                    }`}
                  />
                  <span>
                    {refreshingVerification ? 'Checking Status...' : 'Refresh Verification Status'}
                  </span>
                </button>
              </div>

              {/* Clear Step-by-Step Instructions */}
              <div className="border border-[#E5D7C0] bg-[#F8F3E9]/75 p-4 space-y-2 text-xs text-[#543E33] leading-relaxed">
                <p className="font-medium text-[#241A16]">How to verify your administrator email</p>
                <ol className="list-decimal pl-4 space-y-1.5">
                  <li>
                    Click <strong className="text-[#241A16]">Resend Verification Email</strong> to
                    ask Firebase Authentication to send a fresh verification link to{' '}
                    <span className="font-mono text-[#241A16]">{user?.email}</span>.
                  </li>
                  <li>
                    Check your <strong className="text-[#241A16]">Inbox</strong>,{' '}
                    <strong className="text-[#241A16]">Spam / Junk</strong>,{' '}
                    <strong className="text-[#241A16]">All Mail</strong>, and{' '}
                    <strong className="text-[#241A16]">Promotions</strong> folders for an email from{' '}
                    <span className="font-mono text-[#241A16]">
                      noreply@{firebaseRuntimeConfig.authDomain}
                    </span>
                    .
                  </li>
                  <li>Open the verification link in that email to verify your address.</li>
                  <li>
                    Return to this page and click{' '}
                    <strong className="text-[#241A16]">Refresh Verification Status</strong> to
                    unlock the Author Dashboard immediately.
                  </li>
                </ol>
                <p className="pt-2 border-t border-[#E5D7C0] text-[11px] text-[#6B5447]">
                  Note: For automatic redirect back to this site after clicking the verification
                  link, ensure{' '}
                  <span className="font-mono text-[#241A16]">{currentHostname}</span> is listed in{' '}
                  Firebase Console → Authentication → Settings → Authorized domains.
                </p>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={logoutAdmin}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 border border-[#D9C8AE] bg-[#FBF8F2] text-xs font-medium text-[#5C463B] hover:border-[#8B3228] hover:text-[#8B3228] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>
                  {signingOut ? 'Clearing Firebase Session...' : 'Sign Out & Clear Session'}
                </span>
              </button>
            </motion.div>
          ) : isAccountMismatch ? (
            <div className="space-y-5">
              <div
                role="alert"
                className="p-4 border border-[#C2786D] bg-[#F8E7E5] text-sm text-[#5B221B] space-y-2"
              >
                <p className="font-medium">Access Restricted</p>
                <p className="leading-relaxed">
                  The currently signed-in account ({user?.email || 'unknown'}) is not authorized to
                  access the Author Dashboard.
                </p>
                <p className="text-xs opacity-90">
                  Public admin registration is disabled. Sign out to clear the active session and
                  sign in with the authorized administrator account.
                </p>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={logoutAdmin}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#B18A51]" />
                <span>
                  {signingOut ? 'Clearing Firebase Session...' : 'Sign Out & Clear Session'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-sm text-[#543E33] leading-relaxed">
                Sign in with your verified administrator account to write Kannada poems, manage
                private drafts, organize categories, and export backups.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="p-4 border border-[#C2786D] bg-[#F8E7E5] text-xs text-[#5B221B] flex items-start gap-2.5 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p>{authError}</p>
                    <button
                      type="button"
                      onClick={clearAuthError}
                      className="mt-1.5 underline underline-offset-2 font-medium cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Email & Password Administrator Form */}
              <form onSubmit={handleEmailSignIn} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Administrator Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter administrator email"
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-[#4B382E] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full min-h-[44px] px-3.5 bg-[#F8F3E9] border border-[#D9C8AE] text-sm text-[#241A16] focus:outline-none focus:border-[#846232]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={signingIn || signingOut}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-[#B18A51]" />
                  <span>{signingIn ? 'Authenticating...' : 'Sign in with Email & Password'}</span>
                </button>
              </form>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-[#7D6658]">
                <span className="flex-1 h-px bg-[#E5D7C0]" />
                <span>or</span>
                <span className="flex-1 h-px bg-[#E5D7C0]" />
              </div>

              <button
                type="button"
                disabled={signingIn || signingOut}
                onClick={signInAsAdmin}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-6 py-2.5 border border-[#38271F] bg-[#F8F3E9] text-[#241A16] text-sm font-medium hover:bg-[#EEE4D3] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#846232]" />
                <span>{signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}</span>
              </button>
            </div>
          )}

          {/* Privacy-safe security footer */}
          <div className="mt-7 pt-6 border-t border-[#EEE4D3] flex items-start gap-2.5 text-xs text-[#6B5447] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#846232] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Public administrator registration is disabled. Verified email and server-side
              Firestore Security Rules protect all private drafts and author controls.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
