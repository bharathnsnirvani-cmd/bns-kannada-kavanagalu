import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext';
import { PoemCard } from '../components/PoemCard';
import { usePageSeo } from '../utils/seo';

export function FeaturedPage() {
  usePageSeo({
    title: 'Featured & Favourites',
    description:
      'Discover author-featured Kannada poems by BNS alongside the verses you have bookmarked during your reading journey.',
  });

  const { publishedPoems, categories, favouriteIds } = useLibrary();
  const [activeTab, setActiveTab] = useState<'featured' | 'favourites'>('featured');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const featuredPoems = useMemo(
    () => publishedPoems.filter((p) => p.isFeatured),
    [publishedPoems]
  );

  const savedPoems = useMemo(
    () => publishedPoems.filter((p) => favouriteIds.includes(p.id)),
    [publishedPoems, favouriteIds]
  );

  const displayed = activeTab === 'featured' ? featuredPoems : savedPoems;

  return (
    <div className="min-h-[80vh] bg-[#F8F3E9] text-[#38271F] parchment-grain">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <header className="pb-10 mb-10 border-b border-[#D9C8AE] flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
              Curated Anthology
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#241A16] mb-3">
              Featured &amp; Favourites
            </h1>
            <p className="text-base text-[#5C463B]">
              Poems highlighted by the author alongside verses you have bookmarked during your
              reading journey.
            </p>
          </div>

          {/* Interactive Segmented Tab Control */}
          <div className="inline-flex border border-[#D9C8AE] bg-[#FBF8F2] p-1 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('featured')}
              className={`min-h-[40px] px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                activeTab === 'featured'
                  ? 'bg-[#38271F] text-[#F8F3E9]'
                  : 'text-[#5C463B] hover:text-[#241A16]'
              }`}
            >
              Author Featured ({featuredPoems.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('favourites')}
              className={`min-h-[40px] px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                activeTab === 'favourites'
                  ? 'bg-[#38271F] text-[#F8F3E9]'
                  : 'text-[#5C463B] hover:text-[#241A16]'
              }`}
            >
              Your Favourites ({savedPoems.length})
            </button>
          </div>
        </header>

        {displayed.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayed.map((poem, index) => (
              <PoemCard
                key={poem.id}
                poem={poem}
                category={categoryMap.get(poem.categoryId)}
                index={index}
              />
            ))}
          </div>
        ) : (
          <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-12 text-center">
            <p className="font-editorial text-2xl text-[#241A16] mb-2">
              {activeTab === 'featured'
                ? 'No featured poems selected yet'
                : 'No favourite poems saved yet'}
            </p>
            <p className="text-sm text-[#6B5447] mb-6">
              {activeTab === 'featured'
                ? 'The author can mark poems as Featured from the Author Dashboard.'
                : 'Tap the heart icon on any poem while reading to save it here.'}
            </p>
            <Link
              to="/kavanagalu"
              className="min-h-[44px] inline-flex items-center px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] transition-colors"
            >
              Explore Kavanagalu
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
