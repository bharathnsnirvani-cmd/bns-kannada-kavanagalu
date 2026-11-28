import { Link } from 'react-router-dom';
import {
  AUTHOR_FULL_NAME,
  SITE_TITLE,
  TAGLINE_ENGLISH,
  TAGLINE_KANNADA,
  VISION_QUOTE_KANNADA,
} from '../data/seedData';
import { useLibrary } from '../context/LibraryContext';
import { AuthorSignature } from './AuthorSignature';

interface SiteFooterProps {
  onReplayIntro: () => void;
}

export function SiteFooter({ onReplayIntro }: SiteFooterProps) {
  const { categories, publishedPoems } = useLibrary();

  return (
    <footer className="bg-[#241A16] text-[#EEE4D3] parchment-dark border-t border-[#B18A51]/25">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
        {/* Top Literary Vision Quote & Signature */}
        <div className="pb-12 mb-12 border-b border-[#D9C8AE]/15 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl">
            <p className="font-kannada text-xl sm:text-2xl text-[#F8F3E9] leading-relaxed whitespace-pre-line">
              “{VISION_QUOTE_KANNADA}”
            </p>
            <p className="mt-3 text-sm text-[#D9C8AE]/80 tracking-wide">
              — {AUTHOR_FULL_NAME}
            </p>
          </div>
          <div className="text-left lg:text-right flex flex-col items-start lg:items-end">
            <AuthorSignature tone="light" size="sm" className="mb-2" />
            <p className="font-editorial text-2xl text-[#F8F3E9] tracking-wide">{SITE_TITLE}</p>
            <p className="font-kannada text-sm text-[#D9C8AE] mt-1">{TAGLINE_KANNADA}</p>
            <p className="font-editorial italic text-sm text-[#B18A51] mt-0.5">{TAGLINE_ENGLISH}</p>
          </div>
        </div>

        {/* Footer Navigation Columns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#D9C8AE]/15">
          <div>
            <h2 className="text-xs font-medium tracking-[0.14em] uppercase text-[#B18A51] mb-4">
              Digital Library
            </h2>
            <ul className="space-y-2.5 text-sm text-[#EEE4D3]/85">
              <li>
                <Link to="/" className="hover:text-[#F8F3E9] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/kavanagalu" className="hover:text-[#F8F3E9] transition-colors">
                  Poems · ಕವನಗಳು ({publishedPoems.length})
                </Link>
              </li>
              <li>
                <Link to="/categories" className="hover:text-[#F8F3E9] transition-colors">
                  Categories
                </Link>
              </li>
              <li>
                <Link to="/featured" className="hover:text-[#F8F3E9] transition-colors">
                  Featured &amp; Favourites
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-medium tracking-[0.14em] uppercase text-[#B18A51] mb-4">
              Themes
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-[#EEE4D3]/85">
              {categories.slice(0, 8).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/kavanagalu?category=${cat.id}`}
                    className="font-kannada hover:text-[#F8F3E9] transition-colors"
                  >
                    {cat.nameKannada}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-medium tracking-[0.14em] uppercase text-[#B18A51] mb-4">
              Author
            </h2>
            <ul className="space-y-2.5 text-sm text-[#EEE4D3]/85">
              <li>
                <Link to="/about" className="hover:text-[#F8F3E9] transition-colors">
                  About BNS
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#F8F3E9] transition-colors">
                  Write to the Author
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#F8F3E9] transition-colors">
                  Author Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-medium tracking-[0.14em] uppercase text-[#B18A51] mb-4">
              Experience
            </h2>
            <p className="text-sm text-[#D9C8AE]/85 leading-relaxed mb-4">
              Every poem is preserved verbatim in original Kannada Unicode, crafted for quiet,
              distraction-free reading.
            </p>
            <button
              type="button"
              onClick={onReplayIntro}
              className="min-h-[40px] inline-flex items-center text-xs tracking-wider uppercase text-[#B18A51] hover:text-[#F8F3E9] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Replay Opening Sequence
            </button>
          </div>
        </div>

        {/* Quiet Copyright & Signature Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#D9C8AE]/80">
          <p className="tabular-nums">
            © {new Date().getFullYear()} {SITE_TITLE} · All original Kannada works preserved.
          </p>
          <p className="font-editorial italic text-base text-[#D9B982]">
            Written with emotions by BNS
          </p>
        </div>
      </div>
    </footer>
  );
}
