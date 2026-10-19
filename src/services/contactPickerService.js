import { registerPlugin, Capacitor } from '@capacitor/core';

/**
 * Register native ContactPicker plugin for Android.
 * Built with standard Intent.ACTION_PICK on ContactsContract.CommonDataKinds.Phone.CONTENT_URI.
 */
export const NativeContactPicker = registerPlugin('ContactPicker');

/**
 * Clean raw phone number by removing spaces, hyphens, and parentheses
 * while preserving international prefix '+' and valid digits.
 *
 * @param {string} raw
 * @returns {string}
 */
export function cleanPhoneNumber(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  // Remove spaces, parentheses, hyphens, and tabs
  return trimmed.replace(/[\s\-\(\)\.]/g, '');
}

/**
 * Check whether Contact Picker is supported in current runtime environment.
 * Supported on Android via native bridge, and on mobile browsers supporting Web Contact Picker API.
 *
 * @returns {boolean}
 */
export function isContactPickerSupported() {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    return true;
  }
  if (typeof navigator !== 'undefined' && 'contacts' in navigator && typeof navigator.contacts.select === 'function') {
    return true;
  }
  return false;
}

/**
 * Opens native system contact picker and returns selected contact name and phone number.
 *
 * Privacy & Security Guarantees:
 * - Uses system Intent.ACTION_PICK — never requests or dumps entire address book.
 * - Receives only the single contact explicitly selected by the user.
 * - Handles cancellation cleanly without throwing unhandled exceptions.
 * - Provides graceful web fallback for laptop/browser previews.
 *
 * @returns {Promise<{ name: string, phoneNumber: string, cancelled: boolean, supported: boolean, message?: string }>}
 */
export async function pickContact() {
  // 1. Android Native Platform
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      const res = await NativeContactPicker.pickContact();
      if (!res || res.cancelled) {
        return { name: '', phoneNumber: '', cancelled: true, supported: true };
      }
      return {
        name: (res.name || '').trim(),
        phoneNumber: cleanPhoneNumber(res.phoneNumber || ''),
        cancelled: false,
        supported: true,
      };
    } catch (err) {
      if (err?.code === 'PERMISSION_DENIED') {
        return {
          name: '',
          phoneNumber: '',
          cancelled: false,
          supported: true,
          error: 'PERMISSION_DENIED',
          message: 'Permission to access the selected contact was denied. You can enter details manually.',
        };
      }
      return {
        name: '',
        phoneNumber: '',
        cancelled: false,
        supported: true,
        error: err?.message || 'FAILED_TO_PICK_CONTACT',
        message: 'Could not access contacts. Please enter details manually.',
      };
    }
  }

  // 2. Web Contact Picker API (Chrome on Android)
  if (typeof navigator !== 'undefined' && 'contacts' in navigator && typeof navigator.contacts.select === 'function') {
    try {
      const contacts = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      if (!contacts || contacts.length === 0) {
        return { name: '', phoneNumber: '', cancelled: true, supported: true };
      }
      const c = contacts[0];
      const name = (c.name && c.name[0]) || '';
      const rawTel = (c.tel && c.tel[0]) || '';
      return {
        name: name.trim(),
        phoneNumber: cleanPhoneNumber(rawTel),
        cancelled: false,
        supported: true,
      };
    } catch (err) {
      if (err.name === 'AbortError' || err.name === 'SecurityError') {
        return { name: '', phoneNumber: '', cancelled: true, supported: true };
      }
      return {
        name: '',
        phoneNumber: '',
        cancelled: false,
        supported: true,
        error: err.message,
        message: 'Contact selection was cancelled or unsupported on this browser.',
      };
    }
  }

  // 3. Desktop / Laptop browser fallback (development preview)
  return {
    name: '',
    phoneNumber: '',
    cancelled: false,
    supported: false,
    message: 'Contact picker is available on Android mobile devices. You can enter details manually here.',
  };
}
