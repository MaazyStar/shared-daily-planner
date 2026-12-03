import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-border shadow-sm">
        <span className="h-3.5 w-3.5 -mr-1 rounded-full bg-terracotta/90" />
        <span className="h-3.5 w-3.5 -ml-1 rounded-full bg-sage/90 mix-blend-multiply" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="block font-serif text-lg tracking-tight text-ink">
            Shared Daily Planner
          </span>
          <span className="block text-[11px] text-ink-subtle">
            A little space for our everyday moments
          </span>
        </div>
      )}
    </div>
  );
};
