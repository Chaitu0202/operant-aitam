import React from 'react';

interface NetraLogoProps {
  variant?: 'primary' | 'symbol' | 'icon';
  theme?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

/**
 * NETRA geometric brand mark — Pentagram-inspired abstract octagonal aperture.
 * Represents vigilance, structural observation, coordination, and quiet authority.
 * Deliberately avoids literal eyeballs, shields, padlocks, or circuit motifs.
 */
export const NetraSymbol: React.FC<{
  size?: number;
  theme?: 'auto' | 'light' | 'dark';
  className?: string;
}> = ({ size = 28, theme = 'auto', className = '' }) => {
  const strokeClass =
    theme === 'dark'
      ? 'stroke-[#F3F1ED]'
      : theme === 'light'
      ? 'stroke-[#161518]'
      : 'stroke-ink';

  const coreFill =
    theme === 'dark'
      ? '#3B9E6B'
      : theme === 'light'
      ? '#1F2421'
      : 'currentColor';

  const accentStroke =
    theme === 'dark' ? '#3B9E6B' : theme === 'light' ? '#1F6E47' : '#1F6E47';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Chamfered outer architectural aperture */}
      <path
        d="M14 4H26L36 14V26L26 36H14L4 26V14L14 4Z"
        className={strokeClass}
        strokeWidth="2"
        strokeLinejoin="miter"
      />
      {/* Directional calibration datum */}
      <path
        d="M9 9L14.5 14.5"
        stroke={accentStroke}
        strokeWidth="2"
        strokeLinecap="square"
        className={theme === 'auto' ? 'stroke-accent' : ''}
      />
      <path
        d="M31 31L25.5 25.5"
        className={strokeClass}
        strokeWidth="1.5"
        strokeLinecap="square"
        strokeOpacity="0.45"
      />
      {/* Inner rotated focal prism */}
      <path
        d="M20 12.5L27.5 20L20 27.5L12.5 20L20 12.5Z"
        fill={theme === 'auto' ? undefined : coreFill}
        className={theme === 'auto' ? 'fill-ink' : ''}
      />
    </svg>
  );
};

export const NetraLogo: React.FC<NetraLogoProps> = ({
  variant = 'primary',
  theme = 'auto',
  size = 'md',
  className = '',
}) => {
  const iconSizes = { sm: 22, md: 28, lg: 36, xl: 48 };
  const textSizes = {
    sm: 'text-[13px] tracking-[0.22em]',
    md: 'text-[16px] tracking-[0.24em]',
    lg: 'text-[22px] tracking-[0.24em]',
    xl: 'text-[28px] tracking-[0.26em]',
  };
  const textColor =
    theme === 'dark'
      ? 'text-[#F3F1ED]'
      : theme === 'light'
      ? 'text-[#161518]'
      : 'text-ink';

  if (variant === 'symbol') {
    return <NetraSymbol size={iconSizes[size]} theme={theme} className={className} />;
  }

  if (variant === 'icon') {
    const dim = iconSizes[size] + 14;
    const bg =
      theme === 'light'
        ? 'bg-sunken border border-line'
        : 'bg-ink border border-accent/60';
    return (
      <div
        style={{ width: dim, height: dim }}
        className={`flex items-center justify-center rounded-lg ${bg} ${className}`}
      >
        <NetraSymbol size={iconSizes[size]} theme={theme === 'light' ? 'light' : 'dark'} />
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 select-none ${className}`}>
      <NetraSymbol size={iconSizes[size]} theme={theme} />
      <span className={`font-display font-semibold uppercase ${textSizes[size]} ${textColor}`}>
        NETRA
      </span>
    </span>
  );
};
