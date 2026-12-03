import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded-xl bg-muted ${className}`} />
);

export const CardSkeleton: React.FC = () => (
  <div className="surface-card p-5 space-y-3">
    <div className="flex items-center gap-3">
      <SkeletonBlock className="h-10 w-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <SkeletonBlock className="h-4 w-1/3" />
        <SkeletonBlock className="h-3 w-1/2" />
      </div>
    </div>
    <SkeletonBlock className="h-16 w-full" />
  </div>
);
