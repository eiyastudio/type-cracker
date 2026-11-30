import React from 'react';

interface GoldCoinSvgProps {
  size?: number;
  className?: string;
}

export const GoldCoinSvg: React.FC<GoldCoinSvgProps> = ({ size = 28, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="goldCoinGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#fff7ae" />
        <stop offset="35%" stopColor="#ffd43b" />
        <stop offset="78%" stopColor="#f59f00" />
        <stop offset="100%" stopColor="#b45309" />
      </radialGradient>
      <linearGradient id="goldRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
    </defs>
    {/* Outer thick rim */}
    <circle cx="32" cy="32" r="29" fill="url(#goldRimGrad)" stroke="#5c2d06" strokeWidth="2.5" />
    {/* Inner glossy face */}
    <circle cx="32" cy="32" r="23.5" fill="url(#goldCoinGrad)" stroke="#d97706" strokeWidth="1.5" />
    {/* Specular shine */}
    <ellipse cx="23" cy="20" rx="9" ry="4.5" transform="rotate(-30 23 20)" fill="rgba(255,255,255,0.5)" />
    {/* Star emblem */}
    <polygon
      points="32,16 36.2,25.5 46.5,26.6 38.8,33.6 40.9,43.8 32,38.5 23.1,43.8 25.2,33.6 17.5,26.6 27.8,25.5"
      fill="#fff3bf"
      stroke="#b45309"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

interface GemSvgProps {
  color: string;
  highlightColor?: string;
  size?: number;
  className?: string;
}

export const GemSvg: React.FC<GemSvgProps> = ({
  color,
  highlightColor = '#ffffff',
  size = 36,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={className}
    aria-hidden="true"
  >
    {/* Base silhouette */}
    <polygon
      points="18,10 46,10 58,25 32,56 6,25"
      fill={color}
      stroke="#111827"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    {/* Top crown facets */}
    <polygon points="18,10 46,10 40,25 24,25" fill={highlightColor} fillOpacity="0.55" />
    <polygon points="18,10 24,25 6,25" fill={highlightColor} fillOpacity="0.3" />
    <polygon points="46,10 58,25 40,25" fill="#000000" fillOpacity="0.18" />
    {/* Bottom pavilion facets */}
    <polygon points="6,25 24,25 32,56" fill="#000000" fillOpacity="0.15" />
    <polygon points="24,25 40,25 32,56" fill={highlightColor} fillOpacity="0.22" />
    <polygon points="40,25 58,25 32,56" fill="#000000" fillOpacity="0.32" />
    {/* Sparkle highlight */}
    <polygon points="22,14 27,14 24,21 19,21" fill="#ffffff" fillOpacity="0.75" />
  </svg>
);
