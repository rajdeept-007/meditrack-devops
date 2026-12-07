import React from 'react';

export default function BrandLogo({
  size = 'md',
  showWordmark = true,
  inverted = false,
  className = '',
}) {
  const iconSizes = {
    sm: 'w-8 h-8 rounded-xl',
    md: 'w-9 h-9 rounded-xl',
    lg: 'w-10 h-10 rounded-2xl',
  };

  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${iconSizes[size] || iconSizes.md} bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center shadow-sm shrink-0 transition-colors`}
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none">
          <path
            d="M10.5 4.5C10.5 3.67157 11.1716 3 12 3C12.8284 3 13.5 3.67157 13.5 4.5V10.5H19.5C20.3284 10.5 21 11.1716 21 12C21 12.8284 20.3284 13.5 19.5 13.5H13.5V19.5C13.5 20.3284 12.8284 21 12 21C11.1716 21 10.5 20.3284 10.5 19.5V13.5H4.5C3.67157 13.5 3 12.8284 3 12C3 11.1716 3.67157 10.5 4.5 10.5H10.5V4.5Z"
            fill="currentColor"
          />
        </svg>
      </div>
      {showWordmark && (
        <span
          className={`text-lg font-bold tracking-tight whitespace-nowrap ${
            inverted ? 'text-white' : 'text-slate-900 dark:text-zinc-50'
          }`}
        >
          MediTrack
        </span>
      )}
    </div>
  );
}
