import React, { useState, useEffect } from 'react';
import {
  Shield,
  Lock,
  Phone,
  User,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Globe,
  CheckCircle2,
} from 'lucide-react';
import { useLocalAuth } from '../../context/LocalAuthContext';
import { translations } from '../../utils/i18n';
import SurveyPulseLogo from '../common/SurveyPulseLogo';
import WelcomeIllustration from '../common/WelcomeIllustration';

function FingerprintIcon({ size = 22, color = "currentColor", style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 3" />
      <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
      <path d="M2 12a10 10 0 0 1 18-6" />
      <path d="M2 16h.01" />
      <path d="M21.8 16c.2-2 .131-5.354 0-6" />
      <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
      <path d="M8.65 22c.21-.66.45-1.32.57-2" />
      <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
    </svg>
  );
}

export default function LocalAuthScreen({ lang = 'en', onToggleLang }) {
  const {
    user,
    hasAccount,
    register,
    login,
    unlockWithPin,
    unlockWithBiometrics,
    biometricAvailable,
    resetPinWithSecurity,
    authError,
    securityQuestion,
  } = useLocalAuth();
  const t = translations[lang] || translations.en;

  // Development-only safe preview without altering real stored accounts
  const hasPreviewParam = typeof window !== 'undefined' && (
    new URLSearchParams(window.location.search).get('preview') === 'welcome' ||
    new URLSearchParams(window.location.search).get('view') === 'welcome'
  );

  const [isDevPreview, setIsDevPreview] = useState(hasPreviewParam);
  // View mode: 'welcome' | 'unlock' | 'login' | 'register' | 'forgot'
  const [mode, setMode] = useState(hasPreviewParam ? 'welcome' : (hasAccount ? 'unlock' : 'welcome'));
  const [showPin, setShowPin] = useState(false);

  // Synchronize view mode with account state on mount or change
  useEffect(() => {
    if (isDevPreview) {
      setMode('welcome');
    } else if (hasAccount) {
      setMode((prev) => (prev === 'welcome' ? 'unlock' : prev));
    } else {
      setMode((prev) => (prev === 'unlock' ? 'welcome' : prev));
    }
  }, [hasAccount, isDevPreview]);

  // Form states
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [name, setName] = useState('');
  const [question, setQuestion] = useState('What was your first school?');
  const [answer, setAnswer] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [localErr, setLocalErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.mobile) {
      setMobile(user.mobile);
    }
  }, [user]);

  const clearErrors = () => {
    setLocalErr('');
  };

  // Auto prompt biometric in unlock mode when available on device
  useEffect(() => {
    if (mode === 'unlock' && biometricAvailable && hasAccount) {
      const timer = setTimeout(() => {
        unlockWithBiometrics();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [mode, biometricAvailable, hasAccount]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    clearErrors();
    if (!pin) {
      setLocalErr(t.enterPin || 'Please enter your PIN.');
      return;
    }
    setSubmitting(true);
    const success = await unlockWithPin(pin);
    setSubmitting(false);
    if (!success) {
      setPin('');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    clearErrors();
    const cleanMobile = String(mobile || '').trim().replace(/\D/g, '');
    if (cleanMobile.length < 10) {
      setLocalErr(t.enterMobile || 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!pin) {
      setLocalErr(t.enterPin || 'Please enter your PIN.');
      return;
    }
    setSubmitting(true);
    const res = await login({ mobile: cleanMobile, pin });
    setSubmitting(false);
    if (!res.success) {
      setLocalErr(res.error);
    }
  };

  const handleBiometricClick = async () => {
    clearErrors();
    const success = await unlockWithBiometrics();
    if (!success && authError) {
      setLocalErr(authError);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    clearErrors();
    setSubmitting(true);
    const res = await register({
      name,
      mobile,
      pin,
      confirmPin,
      securityQuestion: question,
      securityAnswer: answer,
    });
    setSubmitting(false);
    if (!res.success) {
      setLocalErr(res.error);
    }
  };

  const handleResetPin = async (e) => {
    e.preventDefault();
    clearErrors();
    setSubmitting(true);
    const res = await resetPinWithSecurity({
      answer,
      newPin,
      confirmNewPin,
    });
    setSubmitting(false);
    if (res.success) {
      setMode(hasAccount ? 'unlock' : 'login');
      setPin('');
    } else {
      setLocalErr(res.error);
    }
  };

  // Mask user mobile: 98*******23
  const maskedMobile = user?.mobile
    ? `${user.mobile.slice(0, 2)}*******${user.mobile.slice(-2)}`
    : '';

  return (
    <div
      style={{
        maxWidth: 420,
        margin: '0 auto',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '24px 20px',
        boxSizing: 'border-box',
        background: '#F8F9FD',
        color: '#1E293B',
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background ambient soft blue/purple glow */}
      <div
        style={{
          position: 'absolute',
          top: -100,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 380,
          height: 380,
          borderRadius: 9999,
          background: 'radial-gradient(circle, rgba(37, 99, 235, 0.08) 0%, rgba(124, 58, 237, 0.04) 50%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Header Bar: Back navigation (when applicable) & Language Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: (mode === 'login' || mode === 'register' || mode === 'forgot') ? 'space-between' : 'flex-end',
          alignItems: 'center',
          width: '100%',
          marginBottom: 16,
          position: 'relative',
          zIndex: 3,
        }}
      >
        {/* Back button for secondary auth screens */}
        {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
          <button
            type="button"
            id="auth-back-btn"
            onClick={() => {
              clearErrors();
              if (mode === 'forgot') {
                setMode(hasAccount ? 'unlock' : 'login');
              } else if (mode === 'login') {
                setMode(hasAccount ? 'unlock' : 'welcome');
              } else if (mode === 'register') {
                setMode(hasAccount ? 'unlock' : 'welcome');
              }
            }}
            title="Go back"
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: 9999,
              width: 36,
              height: 36,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#334155',
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
            }}
          >
            <ArrowLeft size={18} strokeWidth={2.4} />
          </button>
        )}

        {/* Development preview badge & language toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isDevPreview && (import.meta.env?.DEV || (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))) && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: '#F1F5F9',
                border: '1px solid #E2E8F0',
                borderRadius: 9999,
                padding: '3px 8px',
                fontSize: 11,
                color: '#475569',
                fontWeight: 600,
              }}
            >
              <span>Dev Preview</span>
              {hasAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDevPreview(false);
                    setMode('unlock');
                    try {
                      const url = new URL(window.location.href);
                      url.searchParams.delete('preview');
                      url.searchParams.delete('view');
                      window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
                    } catch {}
                  }}
                  style={{
                    background: '#2563EB',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 9999,
                    padding: '1px 6px',
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Exit
                </button>
              )}
            </div>
          )}

          {onToggleLang && (
            <button
              id="auth-lang-toggle-btn"
              type="button"
              onClick={onToggleLang}
              title="Switch Language / भाषा बदलें"
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: 9999,
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: 700,
                color: '#334155',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
              }}
            >
              <Globe size={13} color="#2563EB" />
              <span>{lang === 'hi' ? 'English' : 'हिंदी'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Container Card */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E9EDF5',
          borderRadius: 24,
          padding: mode === 'welcome' ? '28px 22px 24px' : '26px 22px',
          boxShadow: '0 4px 20px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(0, 0, 0, 0.02)',
          position: 'relative',
          zIndex: 2,
          boxSizing: 'border-box',
          width: '100%',
        }}
      >
        {/* ======================================================== */}
        {/* 1. WELCOME SCREEN (Only for New Users / Clean Install)   */}
        {/* ======================================================== */}
        {mode === 'welcome' && (
          <div style={{ textAlign: 'center' }}>
            {/* SurveyPulse Logo & Typography */}
            <SurveyPulseLogo
              size={54}
              showText={true}
              textSize={22}
              tagline={t.welcomeTagline || "Smart Survey & Operations"}
              center={true}
              style={{ marginBottom: 12 }}
            />

            {/* Visual Survey/Operations Illustration */}
            <WelcomeIllustration width={210} height={145} />

            {/* Headline & Description */}
            <h1
              style={{
                fontSize: 19,
                fontWeight: 800,
                color: '#0F172A',
                letterSpacing: '-0.4px',
                margin: '0 0 8px',
                lineHeight: 1.3,
              }}
            >
              {t.welcomeHeadline || "Manage Surveys Anytime, Anywhere"}
            </h1>

            <p
              style={{
                fontSize: 13,
                color: '#64748B',
                lineHeight: 1.48,
                margin: '0 auto 16px',
                maxWidth: 320,
                fontWeight: 500,
              }}
            >
              {t.welcomeDescription || "Collect data, manage operations and keep everything in sync — even offline."}
            </p>

            {/* Pagination Indicator Dots */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                marginBottom: 22,
              }}
            >
              <div style={{ width: 18, height: 6, borderRadius: 3, background: '#2563EB' }} />
              <div style={{ width: 6, height: 6, borderRadius: 3, background: '#E2E8F0' }} />
              <div style={{ width: 6, height: 6, borderRadius: 3, background: '#E2E8F0' }} />
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Primary: Create Account */}
              <button
                id="welcome-get-started-btn"
                type="button"
                onClick={() => {
                  setIsDevPreview(false);
                  setMode('register');
                  clearErrors();
                }}
                style={{
                  width: '100%',
                  padding: '14px 20px',
                  borderRadius: 9999,
                  border: 'none',
                  background: 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 0.2,
                  boxShadow: '0 4px 16px rgba(37, 99, 235, 0.28)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <span>{t.createAccount || "Create Account"}</span>
              </button>

              {/* Secondary: I Already Have an Account (Sign In) */}
              <button
                id="welcome-sign-in-btn"
                type="button"
                onClick={() => {
                  setIsDevPreview(false);
                  setMode('login');
                  clearErrors();
                }}
                style={{
                  width: '100%',
                  padding: '13px 20px',
                  borderRadius: 9999,
                  border: '1.5px solid #2563EB',
                  background: '#FFFFFF',
                  color: '#2563EB',
                  fontSize: 14,
                  fontWeight: 700,
                  letterSpacing: 0.1,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span>{t.alreadyHaveAccountSignIn || "I Already Have an Account (Sign In)"}</span>
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 2. EXISTING USER LOGIN / PIN UNLOCK (Direct on App Start)*/}
        {/* ======================================================== */}
        {mode === 'unlock' && (
          <div>
            {/* SurveyPulse Logo */}
            <SurveyPulseLogo
              size={48}
              showText={true}
              textSize={20}
              tagline={t.welcomeTagline || "Smart Survey & Operations"}
              center={true}
              style={{ marginBottom: 18 }}
            />

            {/* Lock Badge & Heading */}
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  background: '#EEF2FF',
                  border: '1px solid #E0E7FF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#2563EB',
                  marginBottom: 10,
                }}
              >
                <Lock size={22} strokeWidth={2.4} />
              </div>

              <h2 style={{ fontSize: 19, fontWeight: 800, margin: '0 0 5px', color: '#0F172A' }}>
                {t.loginToSurveyPulse || t.loginTitle || "Login to SurveyPulse"}
              </h2>

              {user && (
                <div style={{ fontSize: 13, color: '#64748B', fontWeight: 500 }}>
                  <span>{t.welcomeBack || "Welcome back,"} </span>
                  <b style={{ color: '#0F172A' }}>{user.name}</b>
                  {maskedMobile && (
                    <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>
                      ({maskedMobile})
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Biometrics Button (if available) */}
            {biometricAvailable && (
              <button
                type="button"
                onClick={handleBiometricClick}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: 14,
                  border: '1px solid #C7D2FE',
                  background: '#EEF2FF',
                  color: '#2563EB',
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  marginBottom: 16,
                }}
              >
                <FingerprintIcon size={20} color="#2563EB" />
                <span>Unlock with Fingerprint / Face ID</span>
              </button>
            )}

            <form onSubmit={handleUnlock}>
              <div style={{ marginBottom: 16 }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#475569',
                    marginBottom: 6,
                    letterSpacing: 0.3,
                  }}
                >
                  {t.pin || "PIN"}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPin ? 'text' : 'password'}
                    maxLength={6}
                    autoFocus={!biometricAvailable}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • • • •"
                    style={{
                      width: '100%',
                      padding: '13px 44px 13px 16px',
                      borderRadius: 14,
                      border: '1.5px solid #E2E8F0',
                      background: '#F8FAFC',
                      color: '#0F172A',
                      fontSize: 18,
                      letterSpacing: 6,
                      textAlign: 'center',
                      boxSizing: 'border-box',
                      fontWeight: 700,
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    title={showPin ? "Hide PIN" : "Show PIN"}
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94A3B8',
                      cursor: 'pointer',
                      padding: 4,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {(localErr || authError) && (
                <div
                  style={{
                    color: '#DC2626',
                    background: '#FEF2F2',
                    border: '1px solid #FECDD3',
                    borderRadius: 12,
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 14,
                    textAlign: 'center',
                  }}
                >
                  {localErr || authError}
                </div>
              )}

              {/* Primary Unlock & Login Button */}
              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: 9999,
                  border: 'none',
                  background: submitting
                    ? '#CBD5E1'
                    : 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 0.3,
                  boxShadow: '0 4px 16px rgba(37, 99, 235, 0.28)',
                  cursor: submitting ? 'default' : 'pointer',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span>{submitting ? 'Verifying PIN…' : (t.unlockAndLogin || t.loginBtn || 'Unlock & Login')}</span>
              </button>

              {/* Bottom Navigation Links: Forgot PIN? on left, + New Account on right */}
              {/* Back to Welcome is explicitly removed as required */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 13,
                  paddingTop: 4,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    clearErrors();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563EB',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {t.forgotPin || "Forgot PIN?"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    clearErrors();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563EB',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {t.newAccount || "+ New Account"}
                </button>
              </div>

              {/* Dev preview switcher for laptop browser test */}
              {(import.meta.env?.DEV || (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))) && (
                <div style={{ textAlign: 'center', marginTop: 16, paddingTop: 12, borderTop: '1px dashed #E2E8F0' }}>
                  <button
                    id="dev-preview-welcome-btn"
                    type="button"
                    onClick={() => {
                      setIsDevPreview(true);
                      setMode('welcome');
                      clearErrors();
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#6366F1',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '4px 8px',
                    }}
                  >
                    🖥️ {t.previewWelcomeDev || "Preview Welcome Screen (Dev Preview)"}
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {/* ======================================================== */}
        {/* 3. DEDICATED MOBILE SIGN IN (For Existing Accounts)      */}
        {/* ======================================================== */}
        {mode === 'login' && (
          <div>
            {/* SurveyPulse Logo */}
            <SurveyPulseLogo
              size={48}
              showText={true}
              textSize={20}
              tagline={t.welcomeTagline || "Smart Survey & Operations"}
              center={true}
              style={{ marginBottom: 18 }}
            />

            <h2
              style={{
                fontSize: 18,
                fontWeight: 800,
                color: '#0F172A',
                textAlign: 'center',
                margin: '0 0 18px',
              }}
            >
              {t.signInWithMobile || "Sign In with Mobile"}
            </h2>

            <form onSubmit={handleLogin}>
              {/* Mobile Number Field */}
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#475569',
                    marginBottom: 6,
                  }}
                >
                  {t.mobileNumber || "Mobile Number"}
                </label>
                <div style={{ position: 'relative' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#94A3B8',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Phone size={17} />
                  </div>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    inputMode="numeric"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.enterMobilePlaceholder || "Enter your mobile number"}
                    style={{
                      ...inputFieldStyle,
                      paddingLeft: 42,
                    }}
                  />
                </div>
              </div>

              {/* PIN Field */}
              <div style={{ marginBottom: 18 }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#475569',
                    marginBottom: 6,
                  }}
                >
                  {t.pin || "PIN"}
                </label>
                <div style={{ position: 'relative' }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#94A3B8',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Lock size={17} />
                  </div>
                  <input
                    type={showPin ? 'text' : 'password'}
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.enterPinPlaceholder || "Enter your PIN"}
                    style={{
                      ...inputFieldStyle,
                      paddingLeft: 42,
                      paddingRight: 42,
                      letterSpacing: showPin ? 0 : 3,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    title={showPin ? "Hide PIN" : "Show PIN"}
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94A3B8',
                      cursor: 'pointer',
                      padding: 4,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {(localErr || authError) && (
                <div
                  style={{
                    color: '#DC2626',
                    background: '#FEF2F2',
                    border: '1px solid #FECDD3',
                    borderRadius: 12,
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 14,
                    textAlign: 'center',
                  }}
                >
                  {localErr || authError}
                </div>
              )}

              {/* Primary Sign In Button */}
              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: 9999,
                  border: 'none',
                  background: submitting
                    ? '#CBD5E1'
                    : 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 0.3,
                  boxShadow: '0 4px 16px rgba(37, 99, 235, 0.28)',
                  cursor: submitting ? 'default' : 'pointer',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span>{submitting ? 'Signing In…' : (t.signIn || 'Sign In')}</span>
              </button>

              {/* Bottom Navigation Links */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 13,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    clearErrors();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563EB',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {t.forgotPin || "Forgot PIN?"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    clearErrors();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563EB',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {t.newAccount || "+ New Account"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ======================================================== */}
        {/* 4. REGISTER SCREEN (Create Offline Profile)              */}
        {/* ======================================================== */}
        {mode === 'register' && (
          <div>
            <SurveyPulseLogo
              size={44}
              showText={true}
              textSize={19}
              tagline={t.welcomeTagline || "Smart Survey & Operations"}
              center={true}
              style={{ marginBottom: 16 }}
            />

            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 4px', color: '#0F172A' }}>
                {t.registerTitle || "Create Account"}
              </h2>
              <div style={{ fontSize: 12, color: '#64748B' }}>
                Secure offline profile for survey logs & fees
              </div>
            </div>

            <form onSubmit={handleRegister}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                  {t.fullName} *
                </label>
                <div style={{ position: 'relative' }}>
                  <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}>
                    <User size={16} />
                  </div>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Vipin Sharma"
                    style={{ ...inputFieldStyle, paddingLeft: 40 }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                  {t.mobileNumber} *
                </label>
                <div style={{ position: 'relative' }}>
                  <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}>
                    <Phone size={16} />
                  </div>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit mobile number"
                    style={{ ...inputFieldStyle, paddingLeft: 40 }}
                  />
                </div>
              </div>

              {/* Side-by-Side PIN & Confirm PIN */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                    {t.pin} (4-6 digits) *
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputFieldStyle, textAlign: 'center', letterSpacing: 3 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                    {t.confirmPin} *
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputFieldStyle, textAlign: 'center', letterSpacing: 3 }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                  Security Question (for recovery)
                </label>
                <select
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  style={{ ...inputFieldStyle, cursor: 'pointer' }}
                >
                  <option value="What was your first school?">What was your first school?</option>
                  <option value="What is your birthplace?">What is your birthplace?</option>
                  <option value="What is your mother's maiden name?">What is your mother's maiden name?</option>
                  <option value="What was your first vehicle number?">What was your first vehicle number?</option>
                  <option value="What is your favourite city?">What is your favourite city?</option>
                </select>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                  Security Answer *
                </label>
                <input
                  type="text"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Your answer"
                  style={inputFieldStyle}
                />
              </div>

              {(localErr || authError) && (
                <div
                  style={{
                    color: '#DC2626',
                    background: '#FEF2F2',
                    border: '1px solid #FECDD3',
                    borderRadius: 12,
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 14,
                    textAlign: 'center',
                  }}
                >
                  {localErr || authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: 9999,
                  border: 'none',
                  background: submitting
                    ? '#CBD5E1'
                    : 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 0.3,
                  boxShadow: '0 4px 16px rgba(37, 99, 235, 0.28)',
                  cursor: submitting ? 'default' : 'pointer',
                  marginBottom: 14,
                }}
              >
                {submitting ? 'Creating Profile…' : 'Create Account & Get Started'}
              </button>

              <div style={{ textAlign: 'center' }}>
                <button
                  type="button"
                  id="register-sign-in-btn"
                  onClick={() => {
                    setMode(hasAccount ? 'unlock' : 'login');
                    clearErrors();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563EB',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t.alreadyHaveAccount || "Already have an account? Sign In"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ======================================================== */}
        {/* 5. FORGOT PIN SCREEN                                     */}
        {/* ======================================================== */}
        {mode === 'forgot' && (
          <div>
            <SurveyPulseLogo
              size={44}
              showText={true}
              textSize={19}
              tagline={t.welcomeTagline || "Smart Survey & Operations"}
              center={true}
              style={{ marginBottom: 16 }}
            />

            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  background: '#FFFBEB',
                  border: '1px solid #FEF3C7',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#D97706',
                  marginBottom: 8,
                }}
              >
                <KeyRound size={22} />
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 4px', color: '#0F172A' }}>
                {t.forgotPin || "Forgot PIN?"}
              </h2>
              <div style={{ fontSize: 12, color: '#64748B' }}>
                Verify your security question to set a new PIN
              </div>
            </div>

            <form onSubmit={handleResetPin}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                  Security Question
                </label>
                <div
                  style={{
                    padding: '11px 13px',
                    borderRadius: 14,
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    fontSize: 13,
                    color: '#0F172A',
                    fontWeight: 600,
                  }}
                >
                  {securityQuestion}
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                  Security Answer *
                </label>
                <input
                  type="text"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Your answer"
                  style={inputFieldStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                    {t.newPin} *
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputFieldStyle, textAlign: 'center', letterSpacing: 3 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 5 }}>
                    {t.confirmPin} *
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    inputMode="numeric"
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputFieldStyle, textAlign: 'center', letterSpacing: 3 }}
                  />
                </div>
              </div>

              {(localErr || authError) && (
                <div
                  style={{
                    color: '#DC2626',
                    background: '#FEF2F2',
                    border: '1px solid #FECDD3',
                    borderRadius: 12,
                    padding: '9px 12px',
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 14,
                    textAlign: 'center',
                  }}
                >
                  {localErr || authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '14px',
                  borderRadius: 9999,
                  border: 'none',
                  background: 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  boxShadow: '0 4px 16px rgba(37, 99, 235, 0.28)',
                  cursor: submitting ? 'default' : 'pointer',
                  marginBottom: 12,
                }}
              >
                {t.resetPin || "Reset PIN"} & Unlock
              </button>

              <div style={{ textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMode(hasAccount ? 'unlock' : 'login');
                    clearErrors();
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748B',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  ← Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

const inputFieldStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: 14,
  border: '1.5px solid #E2E8F0',
  background: '#F8FAFC',
  fontSize: 14,
  color: '#0F172A',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
  outline: 'none',
};
