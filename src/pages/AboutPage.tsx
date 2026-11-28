import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Feather } from 'lucide-react';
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
import { EditorialImage } from '../components/EditorialImage';
import { AuthorSignature, LiteraryDivider } from '../components/AuthorSignature';
import { useLibrary } from '../context/LibraryContext';
import { usePageSeo } from '../utils/seo';

export function AboutPage() {
  usePageSeo({
    title: 'About BNS',
    description:
      'About BNS (Bharath N S) — A Kannada poetry writer expressing emotions, memories, love, loneliness and philosophical thoughts through words.',
  });

  const { publishedPoems, categories } = useLibrary();

  return (
    <div className="min-h-[80vh] bg-[#F8F3E9] text-[#38271F] parchment-grain">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <header className="pb-10 mb-12 border-b border-[#D9C8AE]">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
            About the Author
          </p>
          <h1 className="font-editorial text-4xl sm:text-6xl font-semibold text-[#241A16] mb-3">
            {AUTHOR_NAME}{' '}
            <span className="font-normal text-2xl sm:text-3xl text-[#6B5447]">
              ({AUTHOR_FULL_NAME.replace('BNS (', '').replace(')', '')})
            </span>
          </h1>
          <p className="font-kannada text-lg text-[#5C463B]">
            “{TAGLINE_KANNADA}” — <span className="font-editorial italic">{TAGLINE_ENGLISH}</span>
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-3">
              <EditorialImage
                src={EDITORIAL_IMAGES.authorStudy}
                alt="Quiet wooden literary study with books and parchment notebook"
                caption="A quiet space where thoughts and memories become Kannada poetry."
                className="w-full"
                imgClassName="aspect-[3/4] w-full object-cover"
              />
            </div>

            <div className="mt-6 border border-[#D9C8AE] bg-[#FBF8F2] p-6 grid grid-cols-2 gap-4 text-center tabular-nums">
              <div>
                <p className="font-editorial text-3xl font-semibold text-[#241A16]">
                  {publishedPoems.length}
                </p>
                <p className="text-xs text-[#6B5447] mt-1">Published Poems</p>
              </div>
              <div className="border-l border-[#EEE4D3]">
                <p className="font-editorial text-3xl font-semibold text-[#241A16]">
                  {categories.length}
                </p>
                <p className="text-xs text-[#6B5447] mt-1">Poetic Themes</p>
              </div>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-8"
          >
            <div className="bg-[#FBF8F2] border border-[#D9C8AE] p-8 sm:p-11">
              {/* Exact Kannada Introduction */}
              <p className="font-kannada text-xl sm:text-2xl leading-[1.95] text-[#241A16] mb-7">
                “{AUTHOR_INTRO_KANNADA}”
              </p>

              {/* Exact English Introduction */}
              <div className="space-y-5 text-base sm:text-lg leading-relaxed text-[#38271F]">
                <p>{AUTHOR_INTRO_ENGLISH}</p>
                <p>
                  Every poem carries a feeling, a memory or a moment from life—preserved in original
                  Kannada Unicode exactly as written, without alteration.
                </p>
              </div>

              <LiteraryDivider className="my-9" />

              <div className="text-center mb-9">
                <p className="font-kannada text-xl sm:text-2xl text-[#241A16] leading-relaxed whitespace-pre-line">
                  “{VISION_QUOTE_KANNADA}”
                </p>
              </div>

              {/* Calligraphic BNS Signature Block */}
              <div className="pt-7 border-t border-[#E5D9C4] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <AuthorSignature tone="dark" size="lg" />
                  <p className="text-xs tracking-[0.14em] uppercase text-[#846232] mt-1">
                    {AUTHOR_FULL_NAME}
                  </p>
                </div>
                <p className="font-editorial italic text-base text-[#6B5447]">
                  Written with emotions by {AUTHOR_NAME}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/kavanagalu"
                className="group min-h-[46px] inline-flex items-center gap-2.5 px-7 py-3 bg-[#38271F] text-[#F8F3E9] text-sm font-medium hover:bg-[#241A16] transition-colors"
              >
                <Feather className="w-4 h-4 text-[#B18A51]" />
                <span>Explore Poems</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact"
                className="min-h-[46px] inline-flex items-center px-7 py-3 border border-[#38271F]/35 text-sm font-medium text-[#38271F] hover:border-[#B18A51] transition-colors"
              >
                Write to BNS
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
