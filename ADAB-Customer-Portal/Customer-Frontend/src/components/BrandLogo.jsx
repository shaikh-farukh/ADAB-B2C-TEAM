import { useState } from 'react';

const LOGO_SRC = '/images/adab-logo.png';
const MARK_SRC = '/images/adab-favicon.png';

/**
 * Reusable ADAB brand logo component.
 * Uses the trimmed full wordmark by default, with a high-contrast light plate
 * (`variant="onDark"`) for dark green surfaces and a square `mark` variant.
 */
export default function BrandLogo({
  variant = 'default',
  className = '',
  imgClassName = 'h-9 w-auto',
  plateClassName = 'px-2.5 py-1 rounded-xl bg-white/95 shadow-xs',
  alt = 'ADAB — Apki Dukan Apna Bazzar',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${
          variant === 'onDark' ? 'text-white' : 'text-[#064E3B]'
        } ${className}`}
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#047857] to-[#10B981] text-sm font-black text-white">
          A
        </span>
        {variant !== 'mark' && <span>ADAB</span>}
      </span>
    );
  }

  const src = variant === 'mark' ? MARK_SRC : LOGO_SRC;

  if (variant === 'onDark') {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 ${plateClassName} ${className}`}
      >
        <img
          src={src}
          alt={alt}
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`block object-contain select-none ${imgClassName}`}
        />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      decoding="async"
      onError={() => setImgFailed(true)}
      className={`block object-contain select-none shrink-0 ${imgClassName} ${className}`}
    />
  );
}
