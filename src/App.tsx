
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { CinematicIntro } from './components/CinematicIntro';
import { SiteHeader } from './components/SiteHeader';
import { SiteFooter } from './components/SiteFooter';
import { AmbientMusicControl } from './components/AmbientMusicControl';
import { ToastContainer } from './components/ToastContainer';
import { LiteraryAssistant } from './components/LiteraryAssistant';
import { HomePage } from './pages/HomePage';
import { KavanagaluPage } from './pages/KavanagaluPage';
import { PoemDetailPage } from './pages/PoemDetailPage';

// Code-split secondary public routes and the entire private Author Dashboard
// so public poetry visitors never download admin editor/backup bundles.
const CategoriesPage = lazy(() =>
  import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);

const FeaturedPage = lazy(() =>
  import('./pages/FeaturedPage').then((m) => ({ default: m.FeaturedPage }))
);

const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);

const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);

const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);

const INTRO_SESSION_KEY = 'bns_intro_seen_session_v1';

function RouteLoadingFallback() {
  return (
    <div
      className="min-h-[65vh] bg-[#F8F3E9] text-[#38271F] parchment-grain flex items-center justify-center px-6"
      role="status"
      aria-live="polite"
    >
      <div className="text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-full border border-[#B18A51]/70 flex items-center justify-center font-editorial text-xs font-semibold tracking-widest text-[#846232]">
          BNS
        </div>

        <p className="font-kannada text-sm text-[#6B5447]">
          ಪುಟವನ್ನು ತೆರೆಯಲಾಗುತ್ತಿದೆ...
        </p>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

function AppShell() {
  const location = useLocation();
  const { quotaExceeded } = useLibrary();

  const isAdminRoute = location.pathname.startsWith('/admin');

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    // Only auto-show the opening sequence on initial arrival at the homepage once per session.
    if (window.location.pathname !== '/') return false;

    try {
      return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);

    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore sessionStorage restrictions.
    }
  }, []);

  const handleReplayIntro = useCallback(() => {
    try {
      window.sessionStorage.removeItem(INTRO_SESSION_KEY);
    } catch {
      // Ignore.
    }

    setShowIntro(true);
  }, []);

  return (
    <>
      <ScrollToTop />

      {!isAdminRoute && (
        <CinematicIntro
          visible={showIntro}
          onComplete={handleCompleteIntro}
        />
      )}

      {quotaExceeded && (
        <div
          role="alert"
          className="bg-[#5B221B] text-[#F8F3E9] px-5 py-3 text-center text-xs leading-relaxed"
        >
          Daily Cloud Firestore free-tier quota has been reached. Quotas reset
          the next day. You can review Spark plan limits in the Firebase
          Console.
        </div>
      )}

      {isAdminRoute ? (
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/login" element={<AdminDashboardPage />} />
            <Route path="/admin/*" element={<AdminDashboardPage />} />
          </Routes>
        </Suspense>
      ) : (
        <div className="min-h-screen flex flex-col bg-[#F8F3E9] text-[#38271F]">
          <SiteHeader />

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 focus:outline-none"
          >
            <Suspense fallback={<RouteLoadingFallback />}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.22,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <Routes location={location}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/kavanagalu" element={<KavanagaluPage />} />
                    <Route path="/kavana/:slug" element={<PoemDetailPage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/featured" element={<FeaturedPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </main>

          <SiteFooter onReplayIntro={handleReplayIntro} />

          <AmbientMusicControl />

          {/* Public poetry assistant. Never rendered on admin routes. */}
          <LiteraryAssistant />
        </div>
      )}

      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <LibraryProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </LibraryProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
