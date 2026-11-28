import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SITE_TITLE, TAGLINE_ENGLISH, TAGLINE_KANNADA } from '../data/seedData';

interface CinematicIntroProps {
  visible: boolean;
  onComplete: () => void;
}

const INTRO_PARTICLES = [
  { left: '12%', top: '78%', size: 3, duration: '9s', delay: '0s', mobile: true },
  { left: '24%', top: '86%', size: 2.5, duration: '11s', delay: '1.1s', mobile: false },
  { left: '38%', top: '72%', size: 3.5, duration: '10s', delay: '0.6s', mobile: true },
  { left: '52%', top: '84%', size: 2.5, duration: '12s', delay: '2.0s', mobile: false },
  { left: '66%', top: '76%', size: 3, duration: '9.5s', delay: '0.4s', mobile: true },
  { left: '78%', top: '82%', size: 3.5, duration: '11.5s', delay: '1.5s', mobile: false },
  { left: '88%', top: '70%', size: 2.5, duration: '10.5s', delay: '0.9s', mobile: true },
];

export function CinematicIntro({ visible, onComplete }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!visible) return;
    if (prefersReducedMotion) {
      onComplete();
      return;
    }

    const timer = window.setTimeout(() => {
      onComplete();
    }, 4200);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, prefersReducedMotion, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.02,
            transition: { duration: 0.75, ease: [0.16, 1, 0.3, 1] },
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1C1411] text-[#F8F3E9] parchment-dark px-6 select-none overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Opening presentation for BNS Kannada Kavanagalu"
        >
          {/* Warm candlelit golden radial glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 46%, rgba(177, 138, 81, 0.22) 0%, rgba(56, 39, 31, 0.42) 38%, rgba(28, 20, 17, 0.94) 76%)',
            }}
            aria-hidden="true"
          />

          {/* Subtle golden floating particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {INTRO_PARTICLES.map((p, idx) => (
              <span
                key={idx}
                className={`animate-dust absolute rounded-full bg-[#D9B982]/75 ${
                  p.mobile ? 'block' : 'hidden md:block'
                }`}
                style={
                  {
                    left: p.left,
                    top: p.top,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    '--dust-duration': p.duration,
                    '--dust-delay': p.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Subtle archival border frame */}
          <div
            className="pointer-events-none fixed inset-4 sm:inset-7 border border-[#B18A51]/20"
            aria-hidden="true"
          />

          {/* Visible Skip Intro button */}
          <button
            type="button"
            onClick={onComplete}
            className="fixed top-6 right-6 sm:top-9 sm:right-9 z-20 min-h-[44px] px-5 py-2 border border-[#B18A51]/55 bg-[#241A16]/85 text-xs font-medium tracking-[0.14em] uppercase text-[#F8F3E9] hover:border-[#D9B982] hover:bg-[#38271F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9B982] cursor-pointer whitespace-nowrap"
          >
            Skip Intro
          </button>

          <div className="relative z-10 flex flex-col items-center text-center max-w-2xl">
            {/* Animated BNS Gold Crest Logo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="mb-7 relative w-24 h-24 flex items-center justify-center"
            >
              <svg
                width="96"
                height="96"
                viewBox="0 0 96 96"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="absolute inset-0"
                aria-hidden="true"
              >
                <motion.circle
                  cx="48"
                  cy="48"
                  r="45"
                  stroke="#B18A51"
                  strokeOpacity="0.85"
                  strokeWidth="1.2"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r="38"
                  stroke="#B18A51"
                  strokeOpacity="0.35"
                  strokeWidth="0.9"
                  strokeDasharray="3 4"
                  initial={{ opacity: 0, rotate: -18 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  transition={{ duration: 1.3, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <motion.span
                initial={{ opacity: 0, letterSpacing: '0.28em' }}
                animate={{ opacity: 1, letterSpacing: '0.16em' }}
                transition={{ duration: 0.9, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="font-editorial text-2xl font-semibold text-[#F8F3E9] pl-[0.16em]"
              >
                BNS
              </motion.span>
            </motion.div>

            {/* Gentle Book-Opening Literary Animation */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.95, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="mb-8"
              style={{ perspective: 700 }}
              aria-hidden="true"
            >
              <svg
                width="176"
                height="86"
                viewBox="0 0 176 86"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Left open page unfolding from spine */}
                <motion.path
                  d="M88 68C68 59 42 58 16 64V18C42 12 68 15 88 25V68Z"
                  fill="#2C201B"
                  stroke="#B18A51"
                  strokeWidth="1.25"
                  initial={{ scaleX: 0.15, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  style={{ transformOrigin: '88px 44px' }}
                  transition={{ duration: 1.05, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
                />
                {/* Right open page unfolding from spine */}
                <motion.path
                  d="M88 68C108 59 134 58 160 64V18C134 12 108 15 88 25V68Z"
                  fill="#2C201B"
                  stroke="#B18A51"
                  strokeWidth="1.25"
                  initial={{ scaleX: 0.15, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  style={{ transformOrigin: '88px 44px' }}
                  transition={{ duration: 1.05, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                />
                {/* Turning translucent parchment leaf */}
                <motion.path
                  d="M88 68C104 55 122 50 142 53V12C122 9 104 15 88 25V68Z"
                  fill="#B18A51"
                  fillOpacity="0.18"
                  stroke="#D9B982"
                  strokeWidth="0.95"
                  initial={{ opacity: 0, scaleX: 0.9 }}
                  animate={{ opacity: [0, 0.95, 0.45], scaleX: [0.95, 0.35, -0.82] }}
                  style={{ transformOrigin: '88px 44px' }}
                  transition={{ duration: 2.0, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
                {/* Delicate golden poetry verse lines */}
                <motion.g
                  stroke="#D9B982"
                  strokeOpacity="0.65"
                  strokeWidth="1"
                  strokeLinecap="round"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.85, delay: 0.95 }}
                >
                  <line x1="30" y1="30" x2="70" y2="33" />
                  <line x1="30" y1="39" x2="66" y2="41" />
                  <line x1="30" y1="48" x2="58" y2="49" />
                  <line x1="104" y1="33" x2="144" y2="30" />
                  <line x1="106" y1="41" x2="140" y2="39" />
                  <line x1="108" y1="49" x2="132" y2="48" />
                </motion.g>
                {/* Book spine & cradle */}
                <path
                  d="M12 69C46 63 70 65 88 74C106 65 130 63 164 69"
                  stroke="#B18A51"
                  strokeOpacity="0.85"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </motion.div>

            {/* Brand Title Typography Reveal */}
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.58, ease: [0.16, 1, 0.3, 1] }}
              className="font-editorial text-3xl sm:text-5xl font-semibold tracking-[0.09em] uppercase text-[#F8F3E9] mb-4 text-balance"
            >
              {SITE_TITLE}
            </motion.h1>

            {/* Hairline gold ornament with diamond */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.82, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center justify-center gap-3 mb-6 origin-center"
              aria-hidden="true"
            >
              <span className="h-px w-14 bg-[#B18A51]/75" />
              <span className="w-1.5 h-1.5 rotate-45 bg-[#D9B982]" />
              <span className="h-px w-14 bg-[#B18A51]/75" />
            </motion.div>

            {/* Kannada Tagline */}
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 1.05, ease: [0.16, 1, 0.3, 1] }}
              className="font-kannada text-xl sm:text-2xl text-[#F8F3E9]/95 leading-relaxed mb-2.5"
            >
              “{TAGLINE_KANNADA}”
            </motion.p>

            {/* English Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, delay: 1.4 }}
              className="font-editorial italic text-lg text-[#D9C8AE]"
            >
              {TAGLINE_ENGLISH}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
