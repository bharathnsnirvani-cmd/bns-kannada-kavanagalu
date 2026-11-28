import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Heart, Star } from 'lucide-react';
import type { Category, Poem } from '../types/poetry';
import { formatLiteraryDate, getPoemExcerpt } from '../utils/poetryUtils';
import { useLibrary } from '../context/LibraryContext';

interface PoemCardProps {
  poem: Poem;
  category?: Category;
  index?: number;
}

export function PoemCard({ poem, category, index = 0 }: PoemCardProps) {
  const { isFavourite, toggleFavourite } = useLibrary();
  const saved = isFavourite(poem.id);
  const excerpt = getPoemExcerpt(poem.content, 4);

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.05, 0.22), ease: [0.16, 1, 0.3, 1] }}
      className={`group relative flex flex-col justify-between bg-[#FBF8F2] border p-7 transition-all duration-200 hover:-translate-y-1 hover:border-[#B18A51] hover:shadow-[0_16px_36px_rgba(56,39,31,0.09)] ${
        poem.isFeatured
          ? 'border-[#C9A875] shadow-[0_8px_24px_rgba(177,138,81,0.08)]'
          : 'border-[#D9C8AE]'
      }`}
    >
      {/* Animated gold top border sweep on hover (static gold hairline for featured poems) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-[#B18A51] origin-left transition-transform duration-300 ease-out ${
          poem.isFeatured ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
        }`}
      />
      {/* Subtle bottom gold hairline accent on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-[#B18A51]/70 origin-right scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100"
      />

      <div>
        {/* Clean unboxed metadata header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center flex-wrap gap-2 text-xs text-[#735A4C]">
            {category && (
              <>
                <span className="font-kannada font-medium text-[#846232]">
                  {category.nameKannada}
                </span>
                <span aria-hidden="true">·</span>
                <span>{category.nameEnglish}</span>
              </>
            )}
            {poem.isFeatured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#846232] font-medium">
                  <Star className="w-3 h-3 fill-[#B18A51] text-[#B18A51]" aria-hidden="true" />
                  <span>Featured</span>
                </span>
              </>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            onClick={(e) => {
              e.preventDefault();
              toggleFavourite(poem.id);
            }}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${poem.title} from favourites` : `Save ${poem.title} to favourites`}
            className="w-10 h-10 -mr-2 inline-flex items-center justify-center text-[#735A4C] hover:text-[#846232] transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 transition-transform duration-200 ${
                saved ? 'fill-[#846232] text-[#846232] scale-110' : ''
              }`}
            />
          </motion.button>
        </div>

        {/* Kannada Poem Title & Optional English Title */}
        <div className="mb-4">
          <h3 className="font-kannada text-2xl font-semibold text-[#241A16] leading-snug group-hover:text-[#846232] transition-colors">
            <Link to={`/kavana/${poem.slug}`} className="focus-visible:outline-none">
              {poem.title}
            </Link>
          </h3>
          {poem.englishTitle && poem.englishTitle.trim().length > 0 && (
            <p className="font-editorial italic text-base text-[#6A5246] mt-1">
              {poem.englishTitle}
            </p>
          )}
        </div>

        {/* Preserved Kannada Excerpt */}
        <p className="font-kannada text-[15px] leading-[1.95] text-[#4B382E] whitespace-pre-line line-clamp-4 mb-6">
          {excerpt}
        </p>
      </div>

      {/* Footer Metadata + Read CTA */}
      <div className="pt-4 border-t border-[#EEE4D3] flex items-center justify-between gap-4">
        <div className="text-xs text-[#735A4C] tabular-nums">
          <span>{poem.author}</span>
          <span className="mx-1.5" aria-hidden="true">
            ·
          </span>
          <span>{formatLiteraryDate(poem.publishedDate || poem.creationDate)}</span>
        </div>

        <Link
          to={`/kavana/${poem.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38271F] group-hover:text-[#846232] transition-colors whitespace-nowrap shrink-0"
        >
          <span className="font-kannada">ಓದಿ</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
    </motion.article>
  );
}
