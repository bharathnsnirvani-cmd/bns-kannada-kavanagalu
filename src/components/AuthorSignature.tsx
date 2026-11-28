import { motion, useReducedMotion } from 'motion/react';

interface AuthorSignatureProps {
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Calligraphic signature-style BNS literary mark with gentle ink-stroke reveal.
 */
export function AuthorSignature({
  tone = 'dark',
  size = 'md',
  className = '',
}: AuthorSignatureProps) {
  const prefersReducedMotion = useReducedMotion();

  const dimensions =
    size === 'sm'
      ? { width: 112, height: 42 }
      : size === 'lg'
      ? { width: 196, height: 72 }
      : { width: 152, height: 56 };

  const inkColor = tone === 'light' ? '#F8F3E9' : '#241A16';
  const flourishColor = '#B18A51';

  return (
    <div
      className={`inline-flex flex-col items-start select-none ${className}`}
      aria-label="Signature of BNS"
    >
      <svg
        width={dimensions.width}
        height={dimensions.height}
        viewBox="0 0 180 66"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        {/* Calligraphic B */}
        <motion.path
          d="M20 48C22 33 25 18 28 11C34 9 46 9 47 17C48 23 39 27 29 28C41 28 51 33 48 42C45 50 31 51 21 48"
          stroke={inkColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* Calligraphic N */}
        <motion.path
          d="M64 47C66 34 69 21 72 13C78 24 85 37 92 46C95 33 98 21 101 12"
          stroke={inkColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.75, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* Calligraphic S */}
        <motion.path
          d="M138 15C131 10 118 11 116 19C114 27 136 27 135 38C134 47 119 50 111 45"
          stroke={inkColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.75, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
        />

        {/* Subtle golden pen-nib underline flourish */}
        <motion.path
          d="M14 57C58 52 114 51 164 55"
          stroke={flourishColor}
          strokeWidth="1.35"
          strokeLinecap="round"
          initial={prefersReducedMotion ? { pathLength: 1, opacity: 0.9 } : { pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 0.9 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.85, delay: 0.58, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.circle
          cx="168"
          cy="55"
          r="1.6"
          fill={flourishColor}
          initial={prefersReducedMotion ? { opacity: 0.9 } : { opacity: 0, scale: 0.5 }}
          whileInView={{ opacity: 0.9, scale: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.35, delay: 1.05 }}
        />
      </svg>
    </div>
  );
}

interface LiteraryDividerProps {
  className?: string;
  tone?: 'gold' | 'light';
}

/**
 * Classical hairline-and-diamond literary separator for poem reading & editorial sections.
 */
export function LiteraryDivider({ className = '', tone = 'gold' }: LiteraryDividerProps) {
  const lineClass = tone === 'light' ? 'bg-[#D9C8AE]/35' : 'bg-[#D9C8AE]';
  const diamondClass = tone === 'light' ? 'border-[#B18A51]/80' : 'border-[#B18A51]';

  return (
    <div
      className={`flex items-center justify-center gap-3 ${className}`}
      aria-hidden="true"
    >
      <span className={`h-px w-12 sm:w-16 ${lineClass}`} />
      <span className={`w-2 h-2 rotate-45 border ${diamondClass}`} />
      <span className={`h-px w-12 sm:w-16 ${lineClass}`} />
    </div>
  );
}
