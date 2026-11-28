import { useMemo } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { CategoryCard } from '../components/CategoryCard';
import { usePageSeo } from '../utils/seo';

export function CategoriesPage() {
  usePageSeo({
    title: 'Categories · ಕವನ ವಿಭಾಗಗಳು',
    description:
      'Explore all eight Kannada poetry categories by BNS — ಪ್ರೀತಿ, ನೋವು, ನೆನಪುಗಳು, ಒಂಟಿತನ, ಜೀವನ, ಸ್ನೇಹ, ತತ್ವಚಿಂತನೆ, and ಇತರೆ.',
  });

  const { categories, publishedPoems } = useLibrary();

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const poem of publishedPoems) {
      map.set(poem.categoryId, (map.get(poem.categoryId) || 0) + 1);
    }
    return map;
  }, [publishedPoems]);

  return (
    <div className="min-h-[80vh] bg-[#F8F3E9] text-[#38271F] parchment-grain">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <header className="pb-10 mb-12 border-b border-[#D9C8AE] max-w-2xl">
          <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#846232] mb-3">
            Literary Index
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#241A16] mb-3">
            Categories · ಕವನ ವಿಭಾಗಗಳು
          </h1>
          <p className="text-base text-[#5C463B] leading-relaxed">
            Explore Kannada poetry organized by emotion and human experience—from love and memory
            to solitude and philosophical reflection.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {categories.map((cat, idx) => (
            <CategoryCard
              key={cat.id}
              category={cat}
              poemCount={counts.get(cat.id) || 0}
              index={idx}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
