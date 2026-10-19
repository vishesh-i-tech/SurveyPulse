import React from 'react';

/**
 * WelcomeIllustration Component
 * Renders the modern, lightweight survey & operations illustration
 * matching the visual reference: clipboard with checklist, map pin,
 * and soft teal/purple data elements.
 */
export default function WelcomeIllustration({ width = 240, height = 170 }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 16px',
        width,
        height,
        position: 'relative',
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 240 170"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ maxWidth: '100%', height: 'auto', overflow: 'visible' }}
      >
        <defs>
          {/* Ambient Glow Gradient */}
          <radialGradient id="illGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#EEF2FF" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#F0FDFA" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>

          {/* Clipboard Gradient */}
          <linearGradient id="illBoard" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F8FAFC" />
          </linearGradient>

          {/* Pin Gradient */}
          <linearGradient id="illPin" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>

          {/* Teal Leaves / Bars Gradient */}
          <linearGradient id="illTeal" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#0D9488" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>

          {/* Soft Shadow */}
          <filter id="illShadow" x="-10%" y="-10%" width="120%" height="125%" filterUnits="userSpaceOnUse">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#4F46E5" floodOpacity="0.12" />
          </filter>
        </defs>

        {/* Ambient Backdrop */}
        <circle cx="120" cy="85" r="75" fill="url(#illGlow)" />

        {/* Background Foliage / Field Waves (Teal & Cyan) */}
        <path
          d="M70 145 C65 110, 85 90, 95 145 Z"
          fill="#5EEAD4"
          opacity="0.85"
        />
        <path
          d="M80 145 C75 95, 105 80, 115 145 Z"
          fill="#2DD4BF"
          opacity="0.9"
        />
        <path
          d="M135 145 C145 95, 175 90, 185 145 Z"
          fill="#38BDF8"
          opacity="0.8"
        />
        <path
          d="M150 145 C160 110, 185 105, 195 145 Z"
          fill="#06B6D4"
          opacity="0.75"
        />

        {/* Survey Clipboard (Card) */}
        <g filter="url(#illShadow)">
          {/* Main Board */}
          <rect
            x="60"
            y="35"
            width="88"
            height="115"
            rx="16"
            fill="url(#illBoard)"
            stroke="#E2E8F0"
            strokeWidth="2"
          />

          {/* Clip on top */}
          <rect x="86" y="27" width="36" height="15" rx="6" fill="#3B82F6" />
          <rect x="94" y="32" width="20" height="5" rx="2.5" fill="#FFFFFF" opacity="0.9" />

          {/* Checklist Items */}
          {/* Item 1 */}
          <circle cx="78" cy="58" r="6.5" fill="#EEF2FF" stroke="#3B82F6" strokeWidth="1.5" />
          <path d="M75 58 L77 60 L81 55.5" stroke="#3B82F6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="90" y="55" width="46" height="5.5" rx="2.75" fill="#CBD5E1" />

          {/* Item 2 */}
          <circle cx="78" cy="78" r="6.5" fill="#EEF2FF" stroke="#3B82F6" strokeWidth="1.5" />
          <path d="M75 78 L77 80 L81 75.5" stroke="#3B82F6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="90" y="75" width="40" height="5.5" rx="2.75" fill="#CBD5E1" />

          {/* Item 3 */}
          <circle cx="78" cy="98" r="6.5" fill="#EEF2FF" stroke="#3B82F6" strokeWidth="1.5" />
          <path d="M75 98 L77 100 L81 95.5" stroke="#3B82F6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="90" y="95" width="48" height="5.5" rx="2.75" fill="#CBD5E1" />

          {/* Item 4 (light summary bar) */}
          <rect x="74" y="116" width="60" height="5" rx="2.5" fill="#E2E8F0" />
          <rect x="74" y="127" width="38" height="5" rx="2.5" fill="#E2E8F0" />
        </g>

        {/* Location Pin Marker (Right Side) */}
        <g filter="url(#illShadow)">
          <path
            d="M172 45 C158 45, 148 55, 148 68 C148 84, 172 108, 172 108 C172 108, 196 84, 196 68 C196 55, 186 45, 172 45 Z"
            fill="url(#illPin)"
          />
          <circle cx="172" cy="66" r="7.5" fill="#FFFFFF" />
        </g>

        {/* Small sparkling data accent dots */}
        <circle cx="50" cy="50" r="3" fill="#6366F1" opacity="0.6" />
        <circle cx="198" cy="38" r="2.5" fill="#06B6D4" opacity="0.7" />
        <circle cx="45" cy="115" r="2" fill="#3B82F6" opacity="0.5" />
      </svg>
    </div>
  );
}
