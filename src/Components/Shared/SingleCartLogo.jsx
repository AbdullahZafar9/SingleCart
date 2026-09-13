import React, { useId } from 'react';

/**
 * SingleCart Official Brand Logo
 * High-contrast, iconic rounded squircle with warm amber-to-orange gradient
 * and crisp white shopping tote silhouette matching favicon.svg.
 * 100% vector SVG - ultra-crisp at any size.
 */
const SingleCartLogo = ({
  size = 36,
  className = '',
  style = {},
  glow = true,
  ...props
}) => {
  const rawId = useId();
  const id = rawId.replace(/:/g, '');
  const gradId = `scGrad_${id}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={`singlecart-brand-logo ${className}`}
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        flexShrink: 0,
        borderRadius: `${size * 0.25}px`,
        overflow: 'visible',
        filter: glow ? 'drop-shadow(0 4px 12px rgba(234, 88, 12, 0.28))' : undefined,
        ...style
      }}
      aria-label="SingleCart Brand Logo"
      {...props}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${gradId})`} />
      <path
        d="M10 11V9a6 6 0 0 1 12 0v2h2a2 2 0 0 1 2 2l-1.5 11A2 2 0 0 1 22.5 26h-13a2 2 0 0 1-2-1.73L6 13a2 2 0 0 1 2-2h2zm2 0h8V9a4 4 0 0 0-8 0v2z"
        fill="#ffffff"
      />
    </svg>
  );
};

export default SingleCartLogo;
