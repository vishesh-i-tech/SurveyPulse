import React, { createContext, useContext, useState, useEffect } from 'react';
import { loadLocalAuth, saveLocalAuth, loadSettings } from '../services/localDb';
import { hashPin, verifyPin } from '../utils/crypto';
import { checkBiometricsAvailable, authenticateWithBiometrics } from '../utils/biometrics';

const LocalAuthContext = createContext(null);

export function LocalAuthProvider({ children }) {
  const [authData, setAuthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  // Initialize auth state from local storage on launch
  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      try {
        const stored = await loadLocalAuth();
        if (mounted) {
          if (stored && stored.user && (stored.hashedPin || stored.pin)) {
            // Auto-upgrade legacy unhashed PIN if needed
            if (!stored.hashedPin && stored.pin) {
              try {
                stored.hashedPin = await hashPin(stored.pin);
                await saveLocalAuth(stored);
              } catch (e) {
                console.warn('Could not auto-hash legacy PIN:', e);
              }
            }
            setAuthData(stored);
            // If user account exists, start in locked state for security
            setIsLocked(true);
          } else {
            setAuthData(null);
            setIsLocked(false);
          }
        }
      } catch (err) {
        console.error('Failed to load local auth:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initAuth();
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-lock on app minimize / visibilitychange
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.hidden && authData?.user) {
        setIsLocked(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authData]);

  // 1. REGISTER (Offline Account Creation)
  const register = async ({ name, mobile, pin, confirmPin, securityQuestion, securityAnswer }) => {
    setAuthError(null);

    const cleanMobile = String(mobile || '').trim().replace(/\D/g, '');
    if (cleanMobile.length < 10) {
      const err = 'Please enter a valid 10-digit mobile number.';
      setAuthError(err);
      return { success: false, error: err };
    }

    if (!pin || pin.length < 4 || pin.length > 6 || !/^\d+$/.test(pin)) {
      const err = 'PIN must be 4 to 6 numbers.';
      setAuthError(err);
      return { success: false, error: err };
    }

    if (pin !== confirmPin) {
      const err = 'PINs do not match.';
      setAuthError(err);
      return { success: false, error: err };
    }

    if (!securityAnswer || !securityAnswer.trim()) {
      const err = 'Please enter a security answer for recovery.';
      setAuthError(err);
      return { success: false, error: err };
    }

    try {
      const hashedPin = await hashPin(pin);
      const newAuth = {
        user: {
          name: (name || 'Surveyor').trim(),
          mobile: cleanMobile,
          registeredAt: new Date().toISOString(),
        },
        hashedPin,
        securityQuestion: securityQuestion || 'What is your birthplace?',
        securityAnswer: securityAnswer.trim().toLowerCase(),
      };

      await saveLocalAuth(newAuth);
      setAuthData(newAuth);
      setIsLocked(false);
      return { success: true, user: newAuth.user };
    } catch (err) {
      setAuthError(err.message || 'Registration failed');
      return { success: false, error: err.message };
    }
  };

  // 2. LOGIN (Unlock with PIN)
  const login = async ({ mobile, pin }) => {
    setAuthError(null);
    if (!authData || (!authData.hashedPin && !authData.pin)) {
      return { success: false, error: 'No account found. Please register first.' };
    }

    const cleanMobile = String(mobile || '').trim().replace(/\D/g, '');
    const userMobile = String(authData.user?.mobile || '').trim().replace(/\D/g, '');
    if (cleanMobile && userMobile && cleanMobile !== userMobile) {
      const err = 'Mobile number does not match registered account.';
      setAuthError(err);
      return { success: false, error: err };
    }

    let isMatch = false;
    if (authData.hashedPin) {
      isMatch = await verifyPin(pin, authData.hashedPin);
    }
    if (!isMatch && authData.pin) {
      isMatch = (String(pin).trim() === String(authData.pin).trim());
      if (isMatch) {
        try {
          const hashedPin = await hashPin(pin);
          const upgraded = { ...authData, hashedPin };
          await saveLocalAuth(upgraded);
          setAuthData(upgraded);
        } catch {}
      }
    }

    if (!isMatch) {
      const err = 'Incorrect PIN. Please try again.';
      setAuthError(err);
      return { success: false, error: err };
    }

    setIsLocked(false);
    return { success: true, user: authData.user };
  };

  // Check biometric availability
  useEffect(() => {
    checkBiometricsAvailable().then((res) => {
      setBiometricAvailable(!!res.isAvailable);
    }).catch(() => {
      setBiometricAvailable(false);
    });
  }, []);

  // 3. UNLOCK with PIN
  const unlockWithPin = async (pin) => {
    setAuthError(null);
    if (!authData?.hashedPin && !authData?.pin) return false;

    let isMatch = false;
    if (authData.hashedPin) {
      isMatch = await verifyPin(pin, authData.hashedPin);
    }
    if (!isMatch && authData.pin) {
      isMatch = (String(pin).trim() === String(authData.pin).trim());
      if (isMatch) {
        try {
          const hashedPin = await hashPin(pin);
          const upgraded = { ...authData, hashedPin };
          await saveLocalAuth(upgraded);
          setAuthData(upgraded);
        } catch {}
      }
    }

    if (isMatch) {
      setIsLocked(false);
      return true;
    }
    setAuthError('Incorrect PIN');
    return false;
  };

  // 3b. UNLOCK with Biometrics (Fingerprint / Face ID)
  const unlockWithBiometrics = async () => {
    setAuthError(null);
    if (!authData?.hashedPin) return false;
    const res = await authenticateWithBiometrics({
      reason: 'Scan your Fingerprint or Face ID to unlock SurveyPulse',
    });
    if (res.success) {
      setIsLocked(false);
      return true;
    }
    if (res.error && !res.error.toLowerCase().includes('cancel')) {
      setAuthError(res.error);
    }
    return false;
  };

  // 4. RESET PIN (using security question)
  const resetPinWithSecurity = async ({ answer, newPin, confirmNewPin }) => {
    setAuthError(null);
    if (!authData) return { success: false, error: 'No account found.' };

    if (String(answer || '').trim().toLowerCase() !== authData.securityAnswer) {
      const err = 'Security answer does not match.';
      setAuthError(err);
      return { success: false, error: err };
    }

    if (!newPin || newPin.length < 4 || newPin.length > 6 || !/^\d+$/.test(newPin)) {
      const err = 'New PIN must be 4 to 6 numbers.';
      setAuthError(err);
      return { success: false, error: err };
    }

    if (newPin !== confirmNewPin) {
      const err = 'PINs do not match.';
      setAuthError(err);
      return { success: false, error: err };
    }

    const hashedPin = await hashPin(newPin);
    const updated = { ...authData, hashedPin };
    await saveLocalAuth(updated);
    setAuthData(updated);
    setIsLocked(false);
    return { success: true };
  };

  const lockApp = () => setIsLocked(true);

  const logout = async () => {
    try {
      const { authApi } = await import('../services/apiClient');
      if (authApi && typeof authApi.logout === 'function') {
        await authApi.logout().catch(() => {});
      }
    } catch {}
    setIsLocked(true);
  };

  return (
    <LocalAuthContext.Provider
      value={{
        user: authData?.user || null,
        hasAccount: !!(authData && (authData.hashedPin || authData.pin) && authData.user),
        isLocked,
        loading,
        authError,
        register,
        login,
        unlockWithPin,
        unlockWithBiometrics,
        biometricAvailable,
        resetPinWithSecurity,
        lockApp,
        logout,
        securityQuestion: authData?.securityQuestion || 'What is your birthplace?',
      }}
    >
      {children}
    </LocalAuthContext.Provider>
  );
}

export function useLocalAuth() {
  const ctx = useContext(LocalAuthContext);
  if (!ctx) throw new Error('useLocalAuth must be used within LocalAuthProvider');
  return ctx;
}
