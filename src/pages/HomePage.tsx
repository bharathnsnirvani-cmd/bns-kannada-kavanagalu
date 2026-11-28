import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, BookOpen, Feather } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  AUTHOR_FULL_NAME,
  AUTHOR_INTRO_ENGLISH,
  AUTHOR_INTRO_KANNADA,
  AUTHOR_NAME,
  EDITORIAL_IMAGES,
  TAGLINE_ENGLISH,
  TAGLINE_KANNADA,
  VISION_QUOTE_KANNADA,
} from '../data/seedData';
import { formatLiteraryDate, getPoemExcerpt, selectPoemOfTheDay } from '../utils/poetryUtils';
import { PoemCard } from '../components/PoemCard';
import { CategoryCard } from '../components/CategoryCard';
import { EditorialImage } from '../components/EditorialImage';
import { AuthorSignature, LiteraryDivider } from '../components/AuthorSignature';
import { usePageSeo } from '../utils/seo';

const GOLDEN_PARTICLES = [
  { left: '8%', top: '76%', size: 3, duration: '11s', delay: '0s', mobile: true },
  { left: '22%', top: '84%', size: 4, duration: '14s', delay: '2.2s', mobile: false },
  { left: '36%', top: '70%', size: 2.5, duration: '10s', delay: '4.1s', mobile: true },
  { left: '54%', top: '82%', size: 3.5, duration: '13s', delay: '1.5s', mobile: false },
  { left: '68%', top: '74%', size: 3, duration: '12s', delay: '3.3s', mobile: true },
  { left: '82%', top: '80%', size: 4, duration: '15s', delay: '0.8s', mobile: false },
  { left: '91%', top: '68%', size: 2.5, duration: '11s', delay: '5.0s', mobile: true },
];

const JOURNEY_CHAPTERS = [
  {
    number: '01.',
    title: 'Silent Observations',
    kannada: 'ಮೌನದ ಕ್ಷಣಗಳು',
    text: 'Poetry begins where ordinary conversation stops—in unspoken memories, passing twilight, and the quiet solitude between busy days.',
  },
  {
    number: '02.',
    title: 'Handwritten Notebooks to Living Archive',
    kannada: 'ಡೈರಿಯ ಪುಟಗಳಿಂದ ಡಿಜಿಟಲ್ ಗ್ರಂಥಾಲಯಕ್ಕೆ',
    text: 'Every stanza once kept inside paper diaries now lives permanently in original Kannada Unicode—preserved word for word without alteration.',
  },
  {
    number: '03.',
    title: 'A Lifelong Literary Companion',
    kannada: 'ಜೀವನಪೂರ್ತಿಯ ಕಾವ್ಯ ಪಯಣ',
    text: 'Built as a quiet sanctuary for readers who seek honesty in love, pain, friendship, loneliness, and philosophical reflection.',
  },
];

export function HomePage() {
  usePageSeo({
    description:
      'Explore original Kannada poetry by BNS (Bharath N S) — ನನ್ನ ಭಾವನೆಗಳು, ನನ್ನ ಪದಗಳು, ನನ್ನ ಕವನಗಳು. Read love, memories, solitude, and philosophical poems.',
  });

  const { publishedPoems, categories, loadingData } = useLibrary();
  const prefersReducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const imageParallaxY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : 42]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const poem of publishedPoems) {
      counts.set(poem.categoryId, (counts.get(poem.categoryId) || 0) + 1);
    }
    return counts;
  }, [publishedPoems]);

  const poemOfTheDay = useMemo(() => selectPoemOfTheDay(publishedPoems), [publishedPoems]);
  const featuredPoems = useMemo(
    () => publishedPoems.filter((p) => p.isFeatured).slice(0, 3),
    [publishedPoems]
  );
  const recentPoems = useMemo(() => publishedPoems.slice(0, 6), [publishedPoems]);

  return (
    <div className="bg-[#F8F3E9] text-[#38271F] parchment-grain">
      {/* 1. HERO SECTION */}
      <section
        ref={heroRef}
        className="relative overflow-hidden border-b border-[#D9C8AE]"
      >
        {/* Subtle animated parchment light drift texture (compositor-only, reduced-motion safe) */}
        <div
          className="pointer-events-none absolute -inset-12 animate-parchment-drift hidden sm:block"
          style={{
            background:
              'radial-gradient(ellipse at 26% 32%, rgba(177, 138, 81, 0.14) 0%, transparent 56%), radial-gradient(ellipse at 78% 72%, rgba(217, 200, 174, 0.25) 0%, transparent 52%)',
          }}
          aria-hidden="true"
        />

        {/* Subtle floating golden dust particles */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {GOLDEN_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className={`animate-dust absolute rounded-full bg-[#B18A51]/55 ${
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

        <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Hero Text Column */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 flex flex-col justify-center"
            >
              <div className="flex items-center gap-3 mb-5">
                <span className="w-7 h-px bg-[#B18A51]" aria-hidden="true" />
                <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232]">
                  BNS Kannada Kavanagalu · Digital Literary Archive
                </p>
              </div>

              <h1 className="font-kannada text-3xl sm:text-4xl lg:text-[2.95rem] font-semibold text-[#241A16] leading-[1.45] tracking-normal mb-6 text-balance">
                ಪ್ರತಿಯೊಂದು ಭಾವನೆಗೂ ಒಂದು ಕಥೆಯಿದೆ,
                <br />
                ಪ್ರತಿಯೊಂದು ಕಥೆಗೂ ಒಂದು ಕವನವಿದೆ.
              </h1>

              <p className="font-editorial text-xl sm:text-2xl italic text-[#5C463B] mb-3 max-w-xl">
                Welcome to the world of BNS Kannada Kavanagalu.
              </p>

              <p className="font-kannada text-base text-[#6E5649] mb-9">
                “{TAGLINE_KANNADA}” — <span className="font-editorial italic">{TAGLINE_ENGLISH}</span>
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to="/kavanagalu"
                  className="group min-h-[48px] inline-flex items-center justify-center gap-2.5 px-7 py-3 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(36,26,22,0.18)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#846232] whitespace-nowrap"
                >
                  <span>Explore Poems</span>
                  <span className="font-kannada text-xs text-[#D9B982] hidden sm:inline">
                    · ಕವನಗಳನ್ನು ಓದಿ
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#D9B982] transition-transform duration-200 group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/about"
                  className="min-h-[48px] inline-flex items-center justify-center px-7 py-3 border border-[#38271F]/35 text-[#38271F] text-sm font-medium hover:border-[#B18A51] hover:bg-[#EEE4D3]/60 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#846232] whitespace-nowrap"
                >
                  <span>About the Author</span>
                </Link>
              </div>

              {/* Quiet Literary Metadata Strip */}
              <div className="mt-10 pt-6 border-t border-[#D9C8AE] flex flex-wrap items-center gap-x-8 gap-y-3 text-xs text-[#6B5447] tabular-nums">
                <div>
                  <span className="block text-[#241A16] font-editorial text-2xl font-semibold">
                    {publishedPoems.length}
                  </span>
                  <span>Published Kavanagalu</span>
                </div>
                <div>
                  <span className="block text-[#241A16] font-editorial text-2xl font-semibold">
                    {categories.length}
                  </span>
                  <span>Poetic Themes</span>
                </div>
                <div>
                  <span className="block text-[#241A16] font-editorial text-2xl font-semibold">
                    BNS
                  </span>
                  <span>Bharath N S · Original Kannada</span>
                </div>
              </div>
            </motion.div>

            {/* Hero Archival Photography Plate */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 flex"
            >
              <div className="relative w-full border border-[#C9A875]/75 bg-[#241A16] p-3 shadow-[0_22px_50px_rgba(36,26,22,0.16)] overflow-hidden flex flex-col">
                {/* Delicate golden corner ornaments */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.5 left-1.5 w-4 h-4 border-t border-l border-[#D9B982]/70 z-20"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-1.5 right-1.5 w-4 h-4 border-b border-r border-[#D9B982]/70 z-20"
                />
                <motion.div
                  style={{ y: imageParallaxY }}
                  className="relative flex-1 min-h-[280px] sm:min-h-[360px] lg:min-h-full overflow-hidden"
                >
                  <EditorialImage
                    src={EDITORIAL_IMAGES.heroDesk}
                    alt="Antique open cotton parchment poetry diary with brass pen and warm oil lamp"
                    loading="eager"
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#241A16]/85 via-[#241A16]/15 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 text-[#F8F3E9]">
                    <p className="font-kannada text-sm sm:text-base leading-relaxed whitespace-pre-line">
                      “{VISION_QUOTE_KANNADA}”
                    </p>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. POEM OF THE DAY */}
      <section className="border-b border-[#D9C8AE] bg-[#EEE4D3]/55">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-22">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#846232] mb-2">
                Daily Curated Selection
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#241A16]">
                Poem of the Day · ದಿನದ ಕವನ
              </h2>
            </div>
            <p className="text-xs text-[#6B5447] tabular-nums">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>

          {poemOfTheDay ? (
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 border border-[#D9C8AE] bg-[#FBF8F2] shadow-[0_16px_44px_rgba(56,39,31,0.07)] items-stretch"
            >
              <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full overflow-hidden">
                <EditorialImage
                  src={EDITORIAL_IMAGES.poemOfDay}
                  alt="Handmade ivory parchment sheets with white jasmine blossoms and antique brass inkwell"
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-7 p-8 sm:p-11 lg:p-14 flex flex-col justify-between">
                <div>
                  <div className="flex items-center flex-wrap gap-2 text-xs text-[#735A4C] mb-5">
                    {categoryMap.get(poemOfTheDay.categoryId) && (
                      <>
                        <span className="font-kannada font-medium text-[#846232]">
                          {categoryMap.get(poemOfTheDay.categoryId)?.nameKannada}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryMap.get(poemOfTheDay.categoryId)?.nameEnglish}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>{poemOfTheDay.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatLiteraryDate(poemOfTheDay.publishedDate || poemOfTheDay.creationDate)}
                    </span>
                  </div>

                  <h3 className="font-kannada text-3xl sm:text-4xl font-semibold text-[#241A16] mb-2">
                    {poemOfTheDay.title}
                  </h3>
                  {poemOfTheDay.englishTitle && poemOfTheDay.englishTitle.trim().length > 0 && (
                    <p className="font-editorial italic text-xl text-[#6A5246] mb-5">
                      {poemOfTheDay.englishTitle}
                    </p>
                  )}

                  <blockquote className="font-kannada text-lg sm:text-[1.18rem] leading-[2.05] text-[#38271F] whitespace-pre-line mt-4 mb-8">
                    {getPoemExcerpt(poemOfTheDay.content, 6)}
                  </blockquote>
                </div>

                <div className="pt-6 border-t border-[#EEE4D3] flex flex-wrap items-center justify-between gap-4">
                  <span className="font-editorial italic text-base text-[#6B5447]">
                    By {poemOfTheDay.author}
                  </span>
                  <Link
                    to={`/kavana/${poemOfTheDay.slug}`}
                    className="min-h-[44px] inline-flex items-center gap-2.5 px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4 text-[#B18A51]" />
                    <span>Read Full Poem</span>
                  </Link>
                </div>
              </div>
            </motion.div>
          ) : loadingData ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#D9C8AE] bg-[#FBF8F2] animate-pulse">
              <div className="lg:col-span-5 min-h-[240px] bg-[#EAE0CE]" />
              <div className="lg:col-span-7 p-8 sm:p-11 lg:p-14 space-y-5">
                <div className="h-3 w-44 bg-[#E5D9C4]" />
                <div className="h-9 w-56 bg-[#DFCFAF]" />
                <div className="space-y-3 pt-2">
                  <div className="h-4 w-4/5 bg-[#EAE0CE]" />
                  <div className="h-4 w-3/4 bg-[#EAE0CE]" />
                  <div className="h-4 w-5/6 bg-[#EAE0CE]" />
                  <div className="h-4 w-2/3 bg-[#EAE0CE]" />
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-10 text-center">
              <p className="font-kannada text-lg text-[#5C463B]">
                No published poems available yet.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 3. FEATURED KAVANAGALU */}
      {featuredPoems.length > 0 && (
        <section className="border-b border-[#D9C8AE]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-22">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#846232] mb-2">
                  Curated Works
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#241A16]">
                  Featured Kavanagalu
                </h2>
              </div>
              <Link
                to="/featured"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#38271F] hover:text-[#846232] transition-colors whitespace-nowrap"
              >
                <span>View all featured</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredPoems.map((poem, index) => (
                <PoemCard
                  key={poem.id}
                  poem={poem}
                  category={categoryMap.get(poem.categoryId)}
                  index={index}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. RECENTLY PUBLISHED KAVANAGALU */}
      <section className="border-b border-[#D9C8AE] bg-[#EEE4D3]/35">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-22">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#846232] mb-2">
                Latest Entries
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#241A16]">
                Recently Published Kavanagalu
              </h2>
            </div>
            <Link
              to="/kavanagalu"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#38271F] hover:text-[#846232] transition-colors whitespace-nowrap"
            >
              <span>Browse full library</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingData && recentPoems.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="border border-[#D9C8AE] bg-[#FBF8F2] p-7 animate-pulse flex flex-col justify-between min-h-[250px]"
                >
                  <div>
                    <div className="h-3 w-28 bg-[#E5D9C4] mb-5" />
                    <div className="h-7 w-40 bg-[#DFCFAF] mb-5" />
                    <div className="space-y-3 mb-6">
                      <div className="h-3.5 w-full bg-[#EAE0CE]" />
                      <div className="h-3.5 w-5/6 bg-[#EAE0CE]" />
                      <div className="h-3.5 w-2/3 bg-[#EAE0CE]" />
                    </div>
                  </div>
                  <div className="pt-4 border-t border-[#EEE4D3] flex items-center justify-between">
                    <div className="h-3 w-24 bg-[#E5D9C4]" />
                    <div className="h-3 w-12 bg-[#E5D9C4]" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentPoems.map((poem, index) => (
                <PoemCard
                  key={poem.id}
                  poem={poem}
                  category={categoryMap.get(poem.categoryId)}
                  index={index}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. EXPLORE CATEGORIES */}
      <section className="border-b border-[#D9C8AE]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-22">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-[#846232] mb-2">
                Kavana Themes
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#241A16]">
                Explore Categories · ವಿಭಾಗಗಳು
              </h2>
            </div>
            <Link
              to="/categories"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#38271F] hover:text-[#846232] transition-colors whitespace-nowrap"
            >
              <span>All categories</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {categories.map((cat, idx) => (
              <CategoryCard
                key={cat.id}
                category={cat}
                poemCount={categoryCounts.get(cat.id) || 0}
                index={idx}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 6. MY LITERARY JOURNEY */}
      <section className="border-b border-[#D9C8AE] bg-[#241A16] text-[#EEE4D3] parchment-dark">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#B18A51] mb-3">
                My Literary Journey
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#F8F3E9] leading-tight mb-6 text-balance">
                Preserving a lifetime of Kannada emotion in ink and verse.
              </h2>

              <div className="space-y-7 mt-8">
                {JOURNEY_CHAPTERS.map((chapter) => (
                  <div
                    key={chapter.number}
                    className="pt-6 border-t border-[#D9C8AE]/15"
                  >
                    <div className="flex items-baseline gap-3 mb-2">
                      <span className="font-editorial text-xl text-[#B18A51] tabular-nums">
                        {chapter.number}
                      </span>
                      <h3 className="font-editorial text-2xl text-[#F8F3E9]">
                        {chapter.title}
                      </h3>
                    </div>
                    <p className="font-kannada text-sm text-[#B18A51] mb-2">{chapter.kannada}</p>
                    <p className="text-sm text-[#D9C8AE]/90 leading-relaxed max-w-xl">
                      {chapter.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="border border-[#B18A51]/30 p-3 bg-[#1B1310]">
                <EditorialImage
                  src={EDITORIAL_IMAGES.literaryJourney}
                  alt="Overhead archival photograph of handmade cotton folios, vintage gold-nib fountain pen, and silk ribbon bookmark"
                  caption="Handmade folios and fountain pen — the timeless rhythm of Kannada poetry."
                  className="w-full"
                  imgClassName="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. ABOUT THE AUTHOR */}
      <section className="border-b border-[#D9C8AE]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-3 max-w-md mx-auto lg:mx-0">
                <EditorialImage
                  src={EDITORIAL_IMAGES.authorStudy}
                  alt="Warm sunlit writer's library with teak bookshelves, open parchment notebook, and brass spectacles"
                  className="w-full"
                  imgClassName="aspect-[3/4] w-full object-cover"
                />
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
                About the Author
              </p>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-6">
                <h2 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#241A16]">
                  {AUTHOR_NAME}
                </h2>
                <span className="font-editorial italic text-xl text-[#735A4C]">
                  ({AUTHOR_FULL_NAME.replace('BNS (', '').replace(')', '')})
                </span>
              </div>

              <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-7 sm:p-9 mb-7">
                <p className="font-kannada text-lg sm:text-[1.22rem] leading-[2] text-[#241A16] mb-5">
                  “{AUTHOR_INTRO_KANNADA}”
                </p>
                <div className="h-px w-16 bg-[#B18A51]/70 mb-5" aria-hidden="true" />
                <p className="text-base sm:text-lg leading-relaxed text-[#4B382E] max-w-2xl">
                  {AUTHOR_INTRO_ENGLISH}
                </p>

                {/* Calligraphic Author Signature */}
                <div className="mt-7 pt-5 border-t border-[#EEE4D3] flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <AuthorSignature tone="dark" size="md" />
                    <p className="text-xs tracking-[0.14em] uppercase text-[#735A4C] mt-1">
                      Author · Kannada Poetry
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 text-xs font-kannada text-[#846232]">
                    <Feather className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{TAGLINE_KANNADA}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <Link
                  to="/about"
                  className="group min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#38271F] hover:text-[#846232] transition-colors whitespace-nowrap"
                >
                  <span>Read more about the author</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 8. VIEW ALL POEMS — CLOSING ARCHIVAL INVITATION */}
      <section className="bg-[#EEE4D3]/60">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 lg:py-22 text-center">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
            Complete Digital Library
          </p>
          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#241A16] mb-4">
            Step Inside the Full Poetry Archive
          </h2>
          <LiteraryDivider className="my-5" />
          <p className="font-kannada text-base sm:text-lg text-[#5C463B] max-w-2xl mx-auto leading-relaxed mb-8">
            ಎಲ್ಲಾ ಪ್ರಕಟಿತ ಕನ್ನಡ ಕವನಗಳನ್ನು ವಿಭಾಗವಾರು ಹುಡುಕಿ, ಓದಿ ಮತ್ತು ನಿಮ್ಮ ಮೆಚ್ಚಿನ ಸಾಲುಗಳನ್ನು ಸಂಗ್ರಹಿಸಿ.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 mb-9">
            <Link
              to="/kavanagalu"
              className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-8 py-3 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#B18A51]" />
              <span>
                View All Poems ({publishedPoems.length})
              </span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/featured"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 border border-[#38271F]/35 bg-[#FBF8F2] text-[#38271F] text-sm font-medium hover:border-[#846232] hover:text-[#241A16] transition-colors whitespace-nowrap"
            >
              <span>Explore Featured Works</span>
            </Link>
          </div>

          {categories.length > 0 && (
            <div className="pt-6 border-t border-[#D9C8AE] flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#6B5447]">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/kavanagalu?category=${cat.id}`}
                  className="font-kannada hover:text-[#846232] transition-colors"
                >
                  {cat.nameKannada}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
