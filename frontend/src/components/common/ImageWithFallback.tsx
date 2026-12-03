import { useState, type ReactNode } from 'react';

interface ImageWithFallbackProps {
  src: string | null;
  /** Empty for a decorative image. */
  alt: string;
  /** Shown without `src`, or when the image fails to load. */
  fallback: ReactNode;
  className?: string;
}

export const ImageWithFallback = ({ src, alt, fallback, className = '' }: ImageWithFallbackProps) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className={`object-cover ${className}`}
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={`flex items-center justify-center bg-[var(--border)] text-[var(--text)] ${className}`}
    >
      {fallback}
    </div>
  );
};
