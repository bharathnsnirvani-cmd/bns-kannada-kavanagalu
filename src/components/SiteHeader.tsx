import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

const DESKTOP_NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Poems', to: '/kavanagalu' },
  { label: 'Categories', to: '/categories' },
  { label: 'Featured', to: '/featured' },
  { label: 'About', to: '/about' },
];

const MOBILE_NAV_ITEMS = [
  ...DESKTOP_NAV_ITEMS,
  { label: 'Contact', to: '/contact' },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAdmin } = useLibrary();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 bg-[#F8F3E9]/95 backdrop-blur-sm border-b border-[#D9C8AE]">
      {/* Accessible Skip-to-Content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#241A16] focus:text-[#F8F3E9] focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Logo & Wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#846232]"
        >
          <span
            className="w-8 h-8 rounded-full border border-[#B18A51]/80 bg-[#241A16] text-[#F8F3E9] flex items-center justify-center font-editorial text-xs font-semibold tracking-[0.12em] transition-transform duration-200 group-hover:scale-105"
            aria-hidden="true"
          >
            BNS
          </span>
          <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-[0.03em] text-[#241A16] group-hover:text-[#846232] transition-colors">
            BNS Kavanagalu
          </span>
        </Link>

        {/* Zone 2: Clean single-line typography navigation with active indicator */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#543E33]"
        >
          {DESKTOP_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `group relative py-1.5 whitespace-nowrap shrink-0 transition-colors duration-200 hover:text-[#241A16] ${
                  isActive ? 'text-[#241A16]' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  {/* Subtle hover underline */}
                  {!isActive && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#B18A51]/60 scale-x-0 origin-left transition-transform duration-200 group-hover:scale-x-100"
                    />
                  )}
                  {/* Animated active page indicator */}
                  {isActive && (
                    <motion.span
                      layoutId="primary-nav-active-underline"
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 right-0 -bottom-0.5 h-[2px] bg-[#B18A51]"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Single primary action + Mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/admin"
            className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-xs font-medium tracking-wide bg-[#38271F] text-[#F8F3E9] hover:bg-[#241A16] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#846232]"
          >
            {isAdmin ? 'Author Dashboard' : 'Author Desk'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-[#38271F] hover:text-[#241A16] hover:border-[#B18A51] border border-[#D9C8AE] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Smooth Animated Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden border-t border-[#D9C8AE] bg-[#F8F3E9] px-5 py-4 shadow-[0_14px_30px_rgba(36,26,22,0.1)]"
          >
            <div className="flex flex-col space-y-0.5">
              {MOBILE_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `min-h-[46px] flex items-center justify-between px-2 text-base font-medium border-b border-[#EEE4D3] transition-colors ${
                      isActive ? 'text-[#846232]' : 'text-[#38271F] hover:text-[#846232]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && (
                        <span
                          className="w-1.5 h-1.5 rotate-45 bg-[#B18A51]"
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
              <div className="pt-4">
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[46px] w-full flex items-center justify-center px-4 py-2.5 text-sm font-medium bg-[#38271F] text-[#F8F3E9] hover:bg-[#241A16] transition-colors"
                >
                  {isAdmin ? 'Author Dashboard' : 'Author Desk'}
                </Link>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
