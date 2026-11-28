import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Copy, Heart, Share2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { analyzePoemText, formatLiteraryDate, getPoemExcerpt } from '../utils/poetryUtils';
import { usePageSeo } from '../utils/seo';
import { LiteraryDivider } from '../components/AuthorSignature';
import { NotFoundPage } from './NotFoundPage';

type TextScale = 'normal' | 'large' | 'xlarge';

export function PoemDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const {
    publishedPoems,
    poems,
    categories,
    loadingData,
    isAdmin,
    isFavourite,
    toggleFavourite,
    notify,
  } = useLibrary();
  const prefersReducedMotion = useReducedMotion();

  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [textScale, setTextScale] = useState<TextScale>('normal');

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });

  // Visitors see published poems only; authenticated author may preview drafts directly
  const readablePool = isAdmin ? poems : publishedPoems;

  const poem = useMemo(
    () => readablePool.find((p) => p.slug === slug || p.id === slug),
    [readablePool, slug]
  );

  const category = useMemo(
    () => (poem ? categories.find((c) => c.id === poem.categoryId) : undefined),
    [categories, poem]
  );

  const poemJsonLd = useMemo(() => {
    if (!poem || !poem.isPublished) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: poem.title,
      ...(poem.englishTitle ? { alternateName: poem.englishTitle } : {}),
      author: {
        '@type': 'Person',
        name: poem.author,
      },
      inLanguage: 'kn',
      datePublished: poem.publishedDate || poem.creationDate,
      ...(category ? { genre: `${category.nameKannada} (${category.nameEnglish})` } : {}),
      text: getPoemExcerpt(poem.content, 6),
    };
  }, [poem, category]);

  usePageSeo({
    title: poem
      ? poem.englishTitle
        ? `${poem.title} (${poem.englishTitle})`
        : poem.title
      : undefined,
    description: poem
      ? `${poem.title} by ${poem.author} — ${getPoemExcerpt(poem.content, 2).replace(/\n/g, ' ')}`
      : undefined,
    ogType: 'article',
    noIndex: poem ? !poem.isPublished : false,
    jsonLd: poemJsonLd,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug]);

  if (loadingData && !poem) {
    return (
      <div className="min-h-screen bg-[#F8F3E9] text-[#38271F] parchment-grain">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20 animate-pulse">
          <div className="h-4 w-36 bg-[#E5D9C4] mb-12" />
          <div className="flex flex-col items-center mb-12">
            <div className="h-3 w-48 bg-[#E5D9C4] mb-5" />
            <div className="h-10 w-64 bg-[#DFCFAF] mb-4" />
            <div className="h-4 w-28 bg-[#E5D9C4]" />
          </div>
          <div className="bg-[#FBF8F2] border border-[#D9C8AE] px-7 sm:px-14 py-12 sm:py-16 space-y-5">
            <div className="h-4 w-4/5 bg-[#EAE0CE]" />
            <div className="h-4 w-3/4 bg-[#EAE0CE]" />
            <div className="h-4 w-5/6 bg-[#EAE0CE]" />
            <div className="h-4 w-2/3 bg-[#EAE0CE]" />
            <div className="h-4 w-4/5 bg-[#EAE0CE]" />
          </div>
        </div>
      </div>
    );
  }

  if (!poem) {
    return <NotFoundPage />;
  }

  const saved = isFavourite(poem.id);
  const stats = analyzePoemText(poem.content);

  const navIndex = publishedPoems.findIndex((p) => p.id === poem.id);
  const prevPoem = navIndex > 0 ? publishedPoems[navIndex - 1] : null;
  const nextPoem =
    navIndex >= 0 && navIndex < publishedPoems.length - 1 ? publishedPoems[navIndex + 1] : null;

  // Split verbatim into individual lines (preserving blank stanza lines faithfully)
  const rawLines = poem.content.split('\n');

  const textSizeClass =
    textScale === 'xlarge'
      ? 'text-[1.4rem] sm:text-[1.6rem] leading-[2.2]'
      : textScale === 'large'
      ? 'text-[1.22rem] sm:text-[1.38rem] leading-[2.15]'
      : 'text-[1.08rem] sm:text-[1.22rem] leading-[2.1]';

  const handleCopyPoem = async () => {
    const shareText = `${poem.title}\n\n${poem.content}\n\n— ${poem.author} | BNS Kannada Kavanagalu`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      notify('Poem copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      notify('Unable to access clipboard in this browser.', 'error');
    }
  };

  const handleSharePoem = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: `${poem.title} — BNS Kannada Kavanagalu`,
      text: `${poem.title} — a Kannada poem by ${poem.author}`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        setShared(true);
        window.setTimeout(() => setShared(false), 2400);
        return;
      } catch {
        // User cancelled or fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShared(true);
      notify('Shareable poem link copied to clipboard.', 'success');
      window.setTimeout(() => setShared(false), 2400);
    } catch {
      notify('Copy the URL from your browser address bar to share.', 'info');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F3E9] text-[#38271F] parchment-grain">
      {/* Subtle Golden Reading Progress Indicator */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-16 left-0 right-0 h-[2.5px] bg-[#B18A51] origin-left z-30 pointer-events-none"
        aria-hidden="true"
      />

      <article className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-18 lg:py-22">
        {/* Top Utility Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 mb-10 border-b border-[#D9C8AE]">
          <Link
            to="/kavanagalu"
            className="min-h-[40px] inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#5C463B] hover:text-[#241A16] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Collection</span>
          </Link>

          {/* Comfortable Reading Scale Controls */}
          <div
            className="inline-flex items-center border border-[#D9C8AE] bg-[#FBF8F2]"
            role="group"
            aria-label="Adjust Kannada reading font size"
          >
            {(
              [
                { key: 'normal', label: 'A' },
                { key: 'large', label: 'A+' },
                { key: 'xlarge', label: 'A++' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={textScale === opt.key}
                onClick={() => setTextScale(opt.key)}
                className={`min-h-[40px] px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                  textScale === opt.key
                    ? 'bg-[#38271F] text-[#F8F3E9]'
                    : 'text-[#5C463B] hover:text-[#241A16]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Poem Header */}
        <header className="text-center mb-12">
          {!poem.isPublished && (
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#846232] mb-3">
              Private Author Draft Preview
            </p>
          )}

          <div className="flex items-center justify-center flex-wrap gap-2 text-xs text-[#735A4C] mb-5">
            {category && (
              <>
                <Link
                  to={`/kavanagalu?category=${category.id}`}
                  className="font-kannada font-medium text-[#846232] hover:underline"
                >
                  {category.nameKannada}
                </Link>
                <span aria-hidden="true">·</span>
                <span>{category.nameEnglish}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="tabular-nums">
              {formatLiteraryDate(poem.publishedDate || poem.creationDate)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{stats.readMinutes} min read</span>
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="font-kannada text-3xl sm:text-5xl font-semibold text-[#241A16] leading-snug mb-3"
          >
            {poem.title}
          </motion.h1>

          {poem.englishTitle && poem.englishTitle.trim().length > 0 && (
            <p className="font-editorial text-2xl sm:text-3xl text-[#5C463B] mb-3">
              {poem.englishTitle}
            </p>
          )}

          <p className="font-editorial italic text-xl text-[#6B5447]">By {poem.author}</p>

          <LiteraryDivider className="mt-7" />
        </header>

        {/* Immersive Parchment Reading Sheet — Original Kannada Preserved Verbatim */}
        <div className="relative bg-[#FBF8F2] border border-[#D9C8AE] ring-1 ring-inset ring-[#EFE5D5] px-6 sm:px-14 py-12 sm:py-16 shadow-[0_16px_44px_rgba(56,39,31,0.06)]">
          {/* Delicate archival corner hairlines */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t border-l border-[#C9A875]/75"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t border-r border-[#C9A875]/75"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b border-l border-[#C9A875]/75"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b border-r border-[#C9A875]/75"
          />

          <div className={`max-w-[40rem] mx-auto font-kannada text-[#241A16] ${textSizeClass}`}>
            {rawLines.map((line, index) =>
              line.trim() === '' ? (
                <div key={index} className="h-6" aria-hidden="true" />
              ) : (
                <motion.p
                  key={index}
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.45,
                    delay: prefersReducedMotion ? 0 : Math.min(index * 0.055, 0.9),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="whitespace-pre-wrap"
                >
                  {line}
                </motion.p>
              )
            )}
          </div>

          <LiteraryDivider className="mt-12" />

          {/* Optional Author-Provided English Translation */}
          {poem.englishTranslation.trim().length > 0 && (
            <div className="mt-10 pt-8 border-t border-[#E5D9C4] max-w-[40rem] mx-auto">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="text-xs font-medium tracking-[0.16em] uppercase text-[#846232]">
                  Author&apos;s English Rendering
                </h2>
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className="min-h-[36px] text-xs text-[#6B5447] hover:text-[#241A16] underline underline-offset-4 cursor-pointer"
                >
                  {showTranslation ? 'Hide' : 'Show'}
                </button>
              </div>
              {showTranslation && (
                <div className="font-editorial text-lg sm:text-xl leading-relaxed text-[#4B382E] whitespace-pre-wrap italic">
                  {poem.englishTranslation}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interactive Reader Controls */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 py-6 border-y border-[#D9C8AE]">
          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.93 }}
              onClick={() => toggleFavourite(poem.id)}
              aria-pressed={saved}
              className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                saved
                  ? 'bg-[#38271F] text-[#F8F3E9] border-[#38271F]'
                  : 'bg-[#FBF8F2] text-[#38271F] border-[#D9C8AE] hover:border-[#846232]'
              }`}
            >
              <motion.span
                key={saved ? 'saved' : 'unsaved'}
                initial={prefersReducedMotion ? false : { scale: 0.7 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                className="inline-flex"
              >
                <Heart
                  className={`w-4 h-4 ${saved ? 'fill-[#D9B982] text-[#D9B982]' : ''}`}
                />
              </motion.span>
              <span>{saved ? 'Favourited' : 'Favourite'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={handleCopyPoem}
              className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                copied
                  ? 'border-[#B18A51] bg-[#F5ECDC] text-[#241A16]'
                  : 'border-[#D9C8AE] bg-[#FBF8F2] text-[#38271F] hover:border-[#846232]'
              }`}
            >
              {copied ? <Check className="w-4 h-4 text-[#846232]" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied!' : 'Copy Poem'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={handleSharePoem}
              className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                shared
                  ? 'border-[#B18A51] bg-[#F5ECDC] text-[#241A16]'
                  : 'border-[#D9C8AE] bg-[#FBF8F2] text-[#38271F] hover:border-[#846232]'
              }`}
            >
              {shared ? (
                <Check className="w-4 h-4 text-[#846232]" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              <span>{shared ? 'Link Ready' : 'Share'}</span>
            </motion.button>
          </div>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `${poem.title}\n\n${poem.content}\n\nRead on BNS Kannada Kavanagalu: ${window.location.href}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#846232] hover:text-[#241A16] underline underline-offset-4"
          >
            Share on WhatsApp
          </a>
        </div>

        {/* Previous / Next Poem Navigation */}
        <nav
          aria-label="Adjacent poems"
          className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div>
            {prevPoem && (
              <Link
                to={`/kavana/${prevPoem.slug}`}
                className="group block h-full border border-[#D9C8AE] bg-[#FBF8F2] p-5 hover:border-[#B18A51] transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-xs text-[#735A4C] mb-2">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous Poem
                </span>
                <p className="font-kannada text-lg font-semibold text-[#241A16] group-hover:text-[#846232] transition-colors">
                  {prevPoem.title}
                </p>
              </Link>
            )}
          </div>

          <div>
            {nextPoem && (
              <Link
                to={`/kavana/${nextPoem.slug}`}
                className="group block h-full border border-[#D9C8AE] bg-[#FBF8F2] p-5 text-left sm:text-right hover:border-[#B18A51] transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 text-xs text-[#735A4C] mb-2">
                  Next Poem
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
                <p className="font-kannada text-lg font-semibold text-[#241A16] group-hover:text-[#846232] transition-colors">
                  {nextPoem.title}
                </p>
              </Link>
            )}
          </div>
        </nav>
      </article>
    </div>
  );
}
