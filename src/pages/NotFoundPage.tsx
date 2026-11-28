import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { usePageSeo } from '../utils/seo';

export function NotFoundPage() {
  usePageSeo({
    title: 'Page Not Found',
    description: 'The requested page or poem could not be found in BNS Kannada Kavanagalu.',
    noIndex: true,
  });

  return (
    <div className="min-h-[75vh] bg-[#F8F3E9] text-[#38271F] parchment-grain flex items-center justify-center px-5 py-20">
      <div className="max-w-lg w-full border border-[#D9C8AE] bg-[#FBF8F2] p-10 text-center">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#846232] mb-3 tabular-nums">
          404 · Page Not Found
        </p>
        <h1 className="font-kannada text-3xl sm:text-4xl font-semibold text-[#241A16] mb-3">
          ಈ ಪುಟ ಕಂಡುಬಂದಿಲ್ಲ
        </h1>
        <p className="text-sm text-[#5C463B] leading-relaxed mb-8">
          The page or poem you are looking for may have moved, or it remains a private unpublished
          draft in the author&apos;s diary.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 bg-[#38271F] text-[#F8F3E9] text-xs font-medium hover:bg-[#241A16] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return Home</span>
          </Link>
          <Link
            to="/kavanagalu"
            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 border border-[#D9C8AE] text-[#38271F] text-xs font-medium hover:border-[#846232] transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Browse Kavanagalu</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
