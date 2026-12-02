import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type { ArenaItem } from '../types/arena';

interface ItemImageProps {
  item: ArenaItem;
  className?: string;
  fit?: 'cover' | 'contain' | 'auto';
  eager?: boolean;
}

type ImageStage = 'direct' | 'proxy' | 'fallback' | 'empty';

export function ItemImage({
  item,
  className = '',
  fit = 'auto',
  eager = true,
}: ItemImageProps) {
  const [stage, setStage] = useState<ImageStage>(item.image ? 'direct' : 'fallback');
  const [portraitContain, setPortraitContain] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setStage(item.image ? 'direct' : 'fallback');
    setPortraitContain(false);
  }, [item.id, item.image]);

  const applyAspectFit = (img: HTMLImageElement) => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const ratio = img.naturalWidth / img.naturalHeight;
      if (
        fit === 'auto' &&
        (item.category === 'snack' ||
          ((item.category === 'character' ||
            item.category === 'cartoon' ||
            item.category === 'movie') &&
            ratio < 0.85))
      ) {
        setPortraitContain(true);
      }
    }
  };

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      applyAspectFit(img);
    }
  });

  const src =
    stage === 'direct' && item.image
      ? item.image
      : stage === 'proxy' && item.image
        ? `/api/media?url=${encodeURIComponent(item.image)}`
        : stage === 'fallback'
          ? `/api/media-fallback?q=${encodeURIComponent(item.searchQuery || item.name)}&cat=${encodeURIComponent(item.category)}`
          : '';

  const handleLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    applyAspectFit(e.currentTarget);
  };

  const useContain =
    fit === 'contain' ||
    (fit === 'auto' && (item.category === 'snack' || portraitContain));

  const initials = item.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div
      className={`relative overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#282F40_0%,#121620_82%)] ${className}`}
    >
      {stage !== 'empty' && src ? (
        <img
          ref={imgRef}
          src={src}
          alt={item.name}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={eager ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={() => {
            if (stage === 'direct') {
              setStage('proxy');
            } else if (stage === 'proxy') {
              setStage('fallback');
            } else {
              setStage('empty');
            }
          }}
          className={`w-full h-full ${
            useContain
              ? 'object-contain p-1.5'
              : item.category === 'character'
                ? 'object-cover object-[50%_18%]'
                : 'object-cover object-center'
          }`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#2C3448_0%,#12151E_85%)]">
          <span className="font-display text-xl font-bold tracking-wider text-slate-300/80 select-none">
            {initials}
          </span>
        </div>
      )}
    </div>
  );
}
