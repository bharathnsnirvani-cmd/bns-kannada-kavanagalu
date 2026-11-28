import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { PoemCard } from '../components/PoemCard';
import { getPoemSortTime } from '../utils/poetryUtils';
import { usePageSeo } from '../utils/seo';

const PAGE_SIZE = 9;

export function KavanagaluPage() {
  usePageSeo({
    title: 'Kavanagalu · All Kannada Poems',
    description:
      'Browse, search, and filter all published Kannada poems by BNS across love, pain, memories, loneliness, life, friendship, and philosophy.',
  });

  const { publishedPoems, categories, loadingData } = useLibrary();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'all';
  const initialQuery = searchParams.get('q') || '';

  const [queryText, setQueryText] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const cat = searchParams.get('category') || 'all';
    setSelectedCategory(cat);
    setCurrentPage(1);
  }, [searchParams]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredPoems = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = publishedPoems.filter((poem) => {
      if (selectedCategory !== 'all' && poem.categoryId !== selectedCategory) return false;
      if (featuredOnly && !poem.isFeatured) return false;
      if (q) {
        const inTitle = poem.title.toLowerCase().includes(q);
        const inEnglishTitle = (poem.englishTitle || '').toLowerCase().includes(q);
        const inContent = poem.content.toLowerCase().includes(q);
        const inEnglish = poem.englishTranslation.toLowerCase().includes(q);
        const cat = categoryMap.get(poem.categoryId);
        const inCat =
          cat &&
          (cat.nameKannada.toLowerCase().includes(q) || cat.nameEnglish.toLowerCase().includes(q));
        if (!inTitle && !inEnglishTitle && !inContent && !inEnglish && !inCat) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const diff = getPoemSortTime(b) - getPoemSortTime(a);
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [publishedPoems, selectedCategory, featuredOnly, queryText, sortOrder, categoryMap]);

  const totalPages = Math.max(1, Math.ceil(filteredPoems.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPoems = filteredPoems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setCurrentPage(1);
    const next = new URLSearchParams(searchParams);
    if (catId === 'all') {
      next.delete('category');
    } else {
      next.set('category', catId);
    }
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setQueryText('');
    setFeaturedOnly(false);
    setSortOrder('newest');
    handleCategoryChange('all');
  };

  return (
    <div className="min-h-[80vh] bg-[#F8F3E9] text-[#38271F] parchment-grain">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        {/* Page Header */}
        <header className="pb-10 mb-10 border-b border-[#D9C8AE]">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
            Complete Poetry Collection
          </p>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#241A16]">
                Kavanagalu · ಕವನ ಸಂಗ್ರಹ
              </h1>
              <p className="mt-2 font-kannada text-base text-[#5C463B]">
                ಪ್ರತಿ ಕವನವೂ ಮೂಲ ಕನ್ನಡ ಪದಗಳಲ್ಲಿ ಸಂರಕ್ಷಿಸಲ್ಪಟ್ಟಿದೆ.
              </p>
            </div>
            <p className="text-sm text-[#6B5447] tabular-nums">
              Showing {filteredPoems.length} of {publishedPoems.length} published{' '}
              {publishedPoems.length === 1 ? 'poem' : 'poems'}
            </p>
          </div>
        </header>

        {/* Search & Sort Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6">
          <div className="lg:col-span-6 relative">
            <Search className="w-4 h-4 text-[#846232] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ಕನ್ನಡದಲ್ಲಿ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಹುಡುಕಿ (Search title or lines)..."
              aria-label="Search poems in Kannada or English"
              className="w-full min-h-[46px] pl-11 pr-10 py-2.5 bg-[#FBF8F2] border border-[#D9C8AE] text-sm font-kannada text-[#241A16] placeholder:text-[#8B7465] focus:outline-none focus:border-[#846232]"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#735A4C] hover:text-[#241A16] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center justify-start lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setFeaturedOnly((v) => !v);
                setCurrentPage(1);
              }}
              aria-pressed={featuredOnly}
              className={`min-h-[46px] px-4 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                featuredOnly
                  ? 'bg-[#38271F] text-[#F8F3E9] border-[#38271F]'
                  : 'bg-[#FBF8F2] text-[#38271F] border-[#D9C8AE] hover:border-[#846232]'
              }`}
            >
              Featured Only
            </button>

            <div className="inline-flex items-center gap-2 bg-[#FBF8F2] border border-[#D9C8AE] px-3.5 min-h-[46px]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#846232]" />
              <label htmlFor="poem-sort" className="sr-only">
                Sort poems
              </label>
              <select
                id="poem-sort"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                className="bg-transparent text-xs font-medium text-[#38271F] focus:outline-none cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter poems by category"
          className="flex items-center gap-2 overflow-x-auto pb-3 mb-10 border-b border-[#EEE4D3]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => handleCategoryChange('all')}
            className={`min-h-[40px] px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#38271F] text-[#F8F3E9]'
                : 'bg-[#EEE4D3]/70 text-[#4B382E] hover:bg-[#EEE4D3]'
            }`}
          >
            All ({publishedPoems.length})
          </button>

          {categories.map((cat) => {
            const count = publishedPoems.filter((p) => p.categoryId === cat.id).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategoryChange(cat.id)}
                className={`min-h-[40px] px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#38271F] text-[#F8F3E9]'
                    : 'bg-[#EEE4D3]/70 text-[#4B382E] hover:bg-[#EEE4D3]'
                }`}
              >
                <span className="font-kannada">{cat.nameKannada}</span>
                <span className="ml-1.5 opacity-75">· {cat.nameEnglish}</span>
                <span className="ml-1.5 tabular-nums opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Results Grid */}
        {loadingData ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="border border-[#D9C8AE] bg-[#FBF8F2] p-7 animate-pulse flex flex-col justify-between min-h-[260px]"
              >
                <div>
                  <div className="h-3 w-32 bg-[#E5D9C4] mb-5" />
                  <div className="h-7 w-44 bg-[#DFCFAF] mb-5" />
                  <div className="space-y-3 mb-6">
                    <div className="h-3.5 w-full bg-[#EAE0CE]" />
                    <div className="h-3.5 w-5/6 bg-[#EAE0CE]" />
                    <div className="h-3.5 w-2/3 bg-[#EAE0CE]" />
                  </div>
                </div>
                <div className="pt-4 border-t border-[#EEE4D3] flex items-center justify-between">
                  <div className="h-3 w-28 bg-[#E5D9C4]" />
                  <div className="h-3 w-12 bg-[#E5D9C4]" />
                </div>
              </div>
            ))}
          </div>
        ) : paginatedPoems.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedPoems.map((poem, index) => (
                <PoemCard
                  key={poem.id}
                  poem={poem}
                  category={categoryMap.get(poem.categoryId)}
                  index={index}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                aria-label="Library pagination"
                className="mt-12 pt-8 border-t border-[#D9C8AE] flex items-center justify-between gap-4"
              >
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] px-5 py-2 text-xs font-medium border border-[#D9C8AE] bg-[#FBF8F2] text-[#38271F] disabled:opacity-40 hover:border-[#846232] cursor-pointer disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="text-xs text-[#6B5447] tabular-nums">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[44px] px-5 py-2 text-xs font-medium border border-[#D9C8AE] bg-[#FBF8F2] text-[#38271F] disabled:opacity-40 hover:border-[#846232] cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="border border-[#D9C8AE] bg-[#FBF8F2] p-12 text-center">
            <p className="font-kannada text-xl text-[#241A16] mb-2">
              ಯಾವುದೇ ಕವನ ಕಂಡುಬಂದಿಲ್ಲ
            </p>
            <p className="text-sm text-[#6B5447] mb-6">
              No published poems match your current search or category filter.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
