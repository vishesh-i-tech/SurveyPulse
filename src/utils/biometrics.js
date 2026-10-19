import { Capacitor } from '@capacitor/core';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';

/**
 * Check if Biometric Authentication (Fingerprint / Face ID) is supported & enrolled on device.
 */
export async function checkBiometricsAvailable() {
  if (!Capacitor.isNativePlatform()) {
    return { isAvailable: false, biometryType: null };
  }
  try {
    const res = await NativeBiometric.isAvailable();
    return {
      isAvailable: !!res.isAvailable,
      biometryType: res.biometryType,
    };
  } catch (e) {
    return { isAvailable: false, biometryType: null };
  }
}

/**
 * Trigger Native Biometric prompt (Fingerprint / Face ID) to authenticate user.
 */
export async function authenticateWithBiometrics({
  reason = 'Verify your Fingerprint or Face ID to unlock SurveyPulse',
  title = 'Biometric Unlock',
  subtitle = 'Fingerprint or Face ID',
} = {}) {
  if (!Capacitor.isNativePlatform()) {
    return { success: false, error: 'Biometrics only available on native device.' };
  }
  try {
    await NativeBiometric.verifyIdentity({
      reason,
      title,
      subtitle,
      description: reason,
    });
    return { success: true };
  } catch (err) {
    console.warn('NativeBiometric verification error:', err);
    // Return friendly error
    const msg = err?.message || 'Authentication cancelled';
    return { success: false, error: msg };
  }
}
