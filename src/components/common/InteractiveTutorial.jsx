import React, { useEffect } from 'react';
import {
  TrendingUp,
  FileText,
  Users,
  Building2,
  Cloud,
  ChevronRight,
  ChevronLeft,
  X,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

import { TUTORIAL_STEPS } from '../../utils/tutorialData.js';

export { TUTORIAL_STEPS };

const STEP_ICONS = {
  dashboard: TrendingUp,
  consignments: FileText,
  surveyors: Users,
  headSurveyors: Building2,
  more: Cloud,
};

export default function InteractiveTutorial({
  active,
  step = 0,
  onStepChange,
  onComplete,
  onSkip,
  C,
  lang = 'en',
}) {
  if (!active) return null;

  const current = TUTORIAL_STEPS[step] || TUTORIAL_STEPS[0];
  const isLast = step === TUTORIAL_STEPS.length - 1;
  const isFirst = step === 0;
  const StepIcon = STEP_ICONS[current.id] || Sparkles;

  const isHindi = lang === 'hi';
  const title = isHindi ? current.titleHi : current.titleEn;
  const badge = isHindi ? current.badgeHi : current.badgeEn;
  const desc = isHindi ? current.descHi : current.descEn;

  // Highlight effect on target bottom-tab element
  useEffect(() => {
    const el = document.querySelector(current.targetSelector);
    if (el) {
      el.style.transition = 'all 0.3s ease';
      el.style.transform = 'translateY(-4px) scale(1.05)';
      el.style.boxShadow = `0 4px 14px ${current.accentColor}55`;
      return () => {
        el.style.transform = '';
        el.style.boxShadow = '';
      };
    }
  }, [step, current.targetSelector, current.accentColor]);

  const handleNext = () => {
    if (isLast) {
      onComplete?.();
    } else {
      const nextStep = step + 1;
      onStepChange?.(nextStep, TUTORIAL_STEPS[nextStep].tab);
    }
  };

  const handleBack = () => {
    if (!isFirst) {
      const prevStep = step - 1;
      onStepChange?.(prevStep, TUTORIAL_STEPS[prevStep].tab);
    }
  };

  return (
    <>
      {/* Non-blocking semi-transparent spotlight backdrop */}
      <div
        id="tutorial-backdrop"
        onClick={onSkip}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.45)',
          backdropFilter: 'blur(2.5px)',
          WebkitBackdropFilter: 'blur(2.5px)',
          zIndex: 35,
          transition: 'opacity 0.25s ease',
        }}
      />

      {/* Floating Tutorial Card */}
      <div
        id="tutorial-card"
        style={{
          position: 'fixed',
          bottom: 78,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'calc(100% - 32px)',
          maxWidth: 468,
          background: C?.isDark ? 'rgba(30, 41, 59, 0.98)' : 'rgba(255, 255, 255, 0.98)',
          border: `1.5px solid ${current.accentColor}55`,
          borderRadius: 22,
          padding: '20px 20px 18px',
          boxShadow: `0 14px 40px rgba(0, 0, 0, 0.25), 0 0 0 1px ${current.accentColor}25`,
          zIndex: 40,
          boxSizing: 'border-box',
          animation: 'fadeInUp 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Header: Step Badge & Close/Skip Button */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              id="tutorial-step-indicator"
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 0.4,
                color: '#ffffff',
                background: current.accentColor,
                padding: '3px 9px',
                borderRadius: 9999,
                textTransform: 'uppercase',
              }}
            >
              {isHindi ? `कदम ${step + 1} / ${TUTORIAL_STEPS.length}` : `Step ${step + 1} of ${TUTORIAL_STEPS.length}`}
            </span>

            <span
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                color: current.accentColor,
              }}
            >
              {badge}
            </span>
          </div>

          <button
            id="tutorial-close-btn"
            type="button"
            onClick={onSkip}
            title={isHindi ? 'ट्यूटोरियल बंद करें' : 'Skip Tutorial'}
            style={{
              background: 'none',
              border: 'none',
              color: C?.inkSoft || '#64748B',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content: Icon & Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: `${current.accentColor}18`,
              color: current.accentColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <StepIcon size={20} strokeWidth={2.4} />
          </div>

          <div
            id="tutorial-title"
            style={{
              fontSize: 16.5,
              fontWeight: 800,
              color: C?.ink || '#1E293B',
              letterSpacing: -0.3,
            }}
          >
            {title}
          </div>
        </div>

        {/* Description Text */}
        <p
          id="tutorial-description"
          style={{
            fontSize: 13,
            color: C?.inkSoft || '#64748B',
            lineHeight: 1.5,
            margin: '0 0 16px',
            paddingLeft: 2,
          }}
        >
          {desc}
        </p>

        {/* Footer: Progress Dots & Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
          {/* Step Dots */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {TUTORIAL_STEPS.map((s, idx) => (
              <span
                key={s.id}
                style={{
                  width: idx === step ? 18 : 6,
                  height: 6,
                  borderRadius: 9999,
                  background: idx === step ? current.accentColor : (C?.isDark ? '#475569' : '#CBD5E1'),
                  transition: 'all 0.22s ease',
                  display: 'inline-block',
                }}
              />
            ))}
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              id="tutorial-skip-btn"
              type="button"
              onClick={onSkip}
              style={{
                background: 'none',
                border: 'none',
                color: C?.inkSoft || '#64748B',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                padding: '6px 8px',
              }}
            >
              {isHindi ? 'छोड़ें' : 'Skip'}
            </button>

            {!isFirst && (
              <button
                id="tutorial-back-btn"
                type="button"
                onClick={handleBack}
                style={{
                  background: C?.isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                  border: `1px solid ${C?.line || '#E2E8F0'}`,
                  borderRadius: 9999,
                  color: C?.ink || '#1E293B',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: '7px 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ChevronLeft size={14} strokeWidth={2.4} />
                <span>{isHindi ? 'पीछे' : 'Back'}</span>
              </button>
            )}

            <button
              id="tutorial-next-btn"
              type="button"
              onClick={handleNext}
              style={{
                background: current.accentColor,
                border: 'none',
                borderRadius: 9999,
                color: '#ffffff',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                padding: '7px 15px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                boxShadow: `0 4px 12px ${current.accentColor}44`,
                transition: 'transform 0.15s ease',
              }}
            >
              <span>{isLast ? (isHindi ? 'समझ गए! 🎉' : 'Got it! 🎉') : (isHindi ? 'आगे बढ़ें' : 'Next')}</span>
              {!isLast && <ChevronRight size={14} strokeWidth={2.4} />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
