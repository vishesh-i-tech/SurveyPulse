import React, { useState, useEffect } from 'react';
import { Shield, Lock, Phone, User, KeyRound, Eye, EyeOff } from 'lucide-react';
import { useLocalAuth } from '../../context/LocalAuthContext';
import { translations } from '../../utils/i18n';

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
    securityQuestion
  } = useLocalAuth();
  const t = translations[lang] || translations.en;

  // View state: 'unlock' | 'register' | 'forgot'
  const [mode, setMode] = useState(hasAccount ? 'unlock' : 'register');
  const [showPin, setShowPin] = useState(false);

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

  const clearErrors = () => {
    setLocalErr('');
  };

  // Auto prompt biometric on unlock mode when available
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
      setLocalErr(t.enterPin);
      return;
    }
    setSubmitting(true);
    const success = await unlockWithPin(pin);
    setSubmitting(false);
    if (!success) {
      setPin('');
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
      setMode('unlock');
      setPin('');
    } else {
      setLocalErr(res.error);
    }
  };

  return (
    <div style={{
      maxWidth: 440,
      margin: '0 auto',
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      padding: '24px 20px',
      boxSizing: 'border-box',
    }}>
      {/* Top Brand Bar */}
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
          <div style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #1E293B 0%, #243352 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            boxShadow: '0 4px 12px rgba(36,51,82,0.2)',
          }}>
            <Shield size={24} />
          </div>
          <div>
            <div style={{ fontFamily: "'Roboto Slab', serif", fontSize: 22, fontWeight: 700, color: '#20283B', letterSpacing: '-0.3px' }}>
              {t.appTitle}
            </div>
            <div style={{ fontSize: 11.5, color: '#5B5A4E', fontWeight: 500 }}>
              {t.surveyRegister}
            </div>
          </div>
        </div>
      </div>

      {/* Main Auth Card */}
      <div style={{
        background: '#FFFDF7',
        border: '1px solid #DAD2BC',
        borderRadius: 18,
        padding: '26px 22px',
        boxShadow: '0 10px 30px rgba(32,40,59,0.06)',
      }}>
        {/* VIEW 1: UNLOCK SCREEN */}
        {mode === 'unlock' && (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 22 }}>
              <div style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                background: '#EDE7D8',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#243352',
                marginBottom: 10,
              }}>
                <Lock size={26} />
              </div>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: '0 0 4px', color: '#20283B' }}>
                {t.loginTitle}
              </h2>
              {user && (
                <div style={{ fontSize: 13, color: '#5B5A4E', fontWeight: 500 }}>
                  {user.name} ({user.mobile.slice(0, 2)}******{user.mobile.slice(-2)})
                </div>
              )}
            </div>

            {/* Quick Biometrics Button */}
            {biometricAvailable && (
              <button
                type="button"
                onClick={handleBiometricClick}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: 12,
                  border: '1.5px solid #243352',
                  background: '#F0F4FA',
                  color: '#243352',
                  fontSize: 14.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  marginBottom: 16,
                  transition: 'all 0.2s ease',
                }}
              >
                <FingerprintIcon size={22} color="#243352" />
                <span>Unlock with Fingerprint / Face ID</span>
              </button>
            )}

            {biometricAvailable && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0', color: '#5B5A4E', fontSize: 12 }}>
                <div style={{ flex: 1, height: 1, background: '#DAD2BC' }} />
                <span>or enter PIN</span>
                <div style={{ flex: 1, height: 1, background: '#DAD2BC' }} />
              </div>
            )}

            <form onSubmit={handleUnlock}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 6 }}>
                  {t.pin}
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
                      padding: '12px 42px 12px 14px',
                      borderRadius: 10,
                      border: '1.5px solid #DAD2BC',
                      background: '#fff',
                      fontSize: 18,
                      letterSpacing: 4,
                      textAlign: 'center',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#5B5A4E',
                      cursor: 'pointer',
                      padding: 4,
                    }}
                  >
                    {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {(localErr || authError) && (
                <div style={{ color: '#B23A34', fontSize: 12.5, fontWeight: 500, marginBottom: 14, textAlign: 'center' }}>
                  {localErr || authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#243352',
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginBottom: 16,
                }}
              >
                {t.loginBtn}
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); clearErrors(); }}
                  style={{ background: 'none', border: 'none', color: '#C08829', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                >
                  {t.forgotPin}
                </button>

                <button
                  type="button"
                  onClick={() => { setMode('register'); clearErrors(); }}
                  style={{ background: 'none', border: 'none', color: '#243352', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                >
                  {t.registerTitle}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 2: REGISTER SCREEN */}
        {mode === 'register' && (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: '0 0 4px', color: '#20283B' }}>
                {t.registerTitle}
              </h2>
              <div style={{ fontSize: 12, color: '#5B5A4E' }}>
                100% Offline & Private (Stored on this phone)
              </div>
            </div>

            <form onSubmit={handleRegister}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 5 }}>
                  {t.fullName} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  style={inputStyle}
                />
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 5 }}>
                  {t.mobileNumber} *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile number"
                  style={inputStyle}
                />
              </div>

              {/* Side-by-Side Aligned PIN and Confirm PIN */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
                marginBottom: 14,
              }}>
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: '#5B5A4E',
                    marginBottom: 5,
                    whiteSpace: 'nowrap',
                  }}>
                    {t.pin} *
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputStyle, textAlign: 'center', letterSpacing: 4 }}
                  />
                </div>
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: '#5B5A4E',
                    marginBottom: 5,
                    whiteSpace: 'nowrap',
                  }}>
                    {t.confirmPin} *
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputStyle, textAlign: 'center', letterSpacing: 4 }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 5 }}>
                  {t.securityQuestion}
                </label>
                <select
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  style={inputStyle}
                >
                  <option value="What was your first school?">What was your first school?</option>
                  <option value="What is your birthplace?">What is your birthplace?</option>
                  <option value="What is your mother's maiden name?">What is your mother's maiden name?</option>
                  <option value="What was your first vehicle number?">What was your first vehicle number?</option>
                  <option value="What is your favourite city?">What is your favourite city?</option>
                </select>
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 5 }}>
                  {t.securityAnswer} *
                </label>
                <input
                  type="text"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Secret recovery answer"
                  style={inputStyle}
                />
              </div>

              {(localErr || authError) && (
                <div style={{ color: '#B23A34', fontSize: 12.5, fontWeight: 500, marginBottom: 14 }}>
                  {localErr || authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#243352',
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginBottom: 14,
                }}
              >
                {t.registerBtn}
              </button>

              {hasAccount && (
                <div style={{ textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={() => { setMode('unlock'); clearErrors(); }}
                    style={{ background: 'none', border: 'none', color: '#243352', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                  >
                    ← Back to Login
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {/* VIEW 3: FORGOT / RESET PIN */}
        {mode === 'forgot' && (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                background: '#EDE7D8',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#C08829',
                marginBottom: 8,
              }}>
                <KeyRound size={24} />
              </div>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: '0 0 4px', color: '#20283B' }}>
                {t.resetPin}
              </h2>
              <div style={{ fontSize: 12, color: '#5B5A4E' }}>
                Answer your secret recovery question to set a new PIN
              </div>
            </div>

            <form onSubmit={handleResetPin}>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#20283B', marginBottom: 5 }}>
                  {securityQuestion}
                </div>
                <input
                  type="text"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Enter your secret answer"
                  style={inputStyle}
                />
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
                marginBottom: 18,
              }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 5 }}>
                    {t.newPin}
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputStyle, textAlign: 'center', letterSpacing: 4 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#5B5A4E', marginBottom: 5 }}>
                    {t.confirmPin}
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    style={{ ...inputStyle, textAlign: 'center', letterSpacing: 4 }}
                  />
                </div>
              </div>

              {(localErr || authError) && (
                <div style={{ color: '#B23A34', fontSize: 12.5, fontWeight: 500, marginBottom: 14 }}>
                  {localErr || authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#C08829',
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer',
                  marginBottom: 14,
                }}
              >
                {t.resetPin} & Unlock
              </button>

              <div style={{ textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => { setMode('unlock'); clearErrors(); }}
                  style={{ background: 'none', border: 'none', color: '#5B5A4E', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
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

const inputStyle = {
  width: '100%',
  padding: '11px 13px',
  borderRadius: 9,
  border: '1px solid #DAD2BC',
  background: '#fff',
  fontSize: 14,
  color: '#20283B',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
  outline: 'none',
};
