import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface EditorialImageProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  imgClassName?: string;
  loading?: 'eager' | 'lazy';
}

export function EditorialImage({
  src,
  alt,
  caption,
  className = '',
  imgClassName = '',
  loading = 'lazy',
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  return (
    <figure className={`overflow-hidden ${className}`}>
      {failed ? (
        <div className="w-full h-full min-h-[240px] bg-gradient-to-br from-[#EEE4D3] via-[#E5D7C0] to-[#D9C8AE] flex flex-col items-center justify-center p-8 text-center border border-[#D9C8AE]">
          <BookOpen className="w-8 h-8 text-[#846232] mb-3" />
          <p className="font-editorial italic text-base text-[#38271F]">{alt}</p>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-opacity duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      )}
      {caption && (
        <figcaption className="mt-2.5 text-xs font-editorial italic text-[#6B5447]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
