import React from 'react';

/**
 * SurveyPulse Brand Logo Component
 * Renders the distinctive blue-purple gradient "S" with teal survey/data bars
 * and clean "SurveyPulse - Smart Survey & Operations" typography.
 */
export default function SurveyPulseLogo({
  size = 56,
  showText = true,
  textSize = 22,
  tagline = "Smart Survey & Operations",
  badgeText = null,
  center = true,
  className = "",
  style = {},
}) {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: center ? 'center' : 'flex-start',
        textAlign: center ? 'center' : 'left',
        ...style,
      }}
    >
      {/* Brand Icon Mark */}
      <div
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          marginBottom: showText ? 10 : 0,
        }}
      >
        <img
          src="/logo.png"
          alt="SurveyPulse Logo"
          style={{
            width: size,
            height: size,
            objectFit: 'contain',
            filter: 'drop-shadow(0 4px 14px rgba(79, 70, 229, 0.16))',
          }}
          onError={(e) => {
            // Fallback vector SVG if raster image cannot be loaded
            e.currentTarget.style.display = 'none';
            const fallback = e.currentTarget.nextSibling;
            if (fallback) fallback.style.display = 'block';
          }}
        />

        {/* Scalable Fallback SVG */}
        <svg
          viewBox="0 0 100 100"
          width={size}
          height={size}
          style={{ display: 'none' }}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="spLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="50%" stopColor="#4F46E5" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
            <linearGradient id="spTealGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
          </defs>

          {/* 3 Teal Survey / Data Bars */}
          <rect x="12" y="62" width="7" height="22" rx="3.5" fill="url(#spTealGrad)" />
          <rect x="22" y="50" width="7" height="34" rx="3.5" fill="url(#spTealGrad)" />
          <rect x="32" y="38" width="7" height="46" rx="3.5" fill="url(#spTealGrad)" />

          {/* S Ribbon Curve */}
          <path
            d="M68 22 C52 14, 28 20, 32 38 C35 52, 68 48, 66 66 C64 80, 42 86, 30 78 C25 74, 28 68, 34 68 C40 68, 48 74, 56 72 C62 70, 62 64, 58 60 C52 54, 24 54, 24 36 C24 18, 52 12, 68 18 C72 20, 71 24, 68 22 Z"
            fill="url(#spLogoGrad)"
          />
        </svg>
      </div>

      {/* Brand Name & Tagline */}
      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: center ? 'center' : 'flex-start' }}>
          <div
            style={{
              fontSize: textSize,
              fontWeight: 800,
              letterSpacing: '-0.5px',
              lineHeight: 1.2,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <span style={{ color: '#0F172A' }}>Survey</span>
            <span style={{ color: '#2563EB' }}>Pulse</span>
          </div>

          {tagline && (
            <div
              style={{
                fontSize: Math.max(11, Math.round(textSize * 0.58)),
                color: '#64748B',
                fontWeight: 500,
                marginTop: 3,
                letterSpacing: '0.1px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>{tagline}</span>
              {badgeText && (
                <>
                  <span style={{ width: 4, height: 4, borderRadius: 2, background: '#2563EB' }} />
                  <span style={{ color: '#2563EB', fontWeight: 600 }}>{badgeText}</span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
