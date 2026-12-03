import React from 'react';

interface AvatarProps {
  name?: string | null;
  url?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  ringColor?: 'terracotta' | 'sage' | 'none';
  className?: string;
}

const sizeMap = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
};

const ringMap = {
  terracotta: 'ring-2 ring-terracotta/40 ring-offset-2 ring-offset-canvas',
  sage: 'ring-2 ring-sage/50 ring-offset-2 ring-offset-canvas',
  none: '',
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  url,
  size = 'md',
  isOnline,
  ringColor = 'none',
  className = '',
}) => {
  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {url ? (
        <img
          src={url}
          alt={name || 'Profile avatar'}
          className={`${sizeMap[size]} ${ringMap[ringColor]} rounded-full object-cover bg-muted border border-border`}
        />
      ) : (
        <div
          className={`${sizeMap[size]} ${ringMap[ringColor]} flex items-center justify-center rounded-full bg-blush-soft font-semibold text-terracotta-dark border border-blush`}
        >
          {initials}
        </div>
      )}
      {typeof isOnline === 'boolean' && (
        <span
          title={isOnline ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
            isOnline ? 'bg-sage-dark' : 'bg-stone-300'
          }`}
        />
      )}
    </div>
  );
};
