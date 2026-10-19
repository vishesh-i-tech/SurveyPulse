/**
 * SurveyPulse — Native Android Google Authentication Service
 *
 * Provides native Google Play Services authorization for Capacitor Android
 * using the official GoogleDriveAuth plugin (GoogleSignIn & GoogleAuthUtil).
 *
 * Acquires short-lived OAuth 2.0 access tokens for the isolated
 * 'https://www.googleapis.com/auth/drive.appdata' scope without relying on
 * embedded WebViews, external browser redirects, or custom scheme deep links.
 *
 * Tokens remain strictly in-memory and are never written to disk or storage.
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';

export const ANDROID_PACKAGE_NAME = 'com.surveypulse.app';
export const ANDROID_OAUTH_REDIRECT_URI = 'com.surveypulse.app://oauth2callback';
export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const PKCE_STORAGE_KEY = 'surveypulse_native_oauth_pkce';
export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

/**
 * Native plugin registration for Google Play Services authorization
 */
export const GoogleDriveAuth = registerPlugin('GoogleDriveAuth');

/**
 * Error class for native Android Google authorization failures
 */
export class NativeAuthError extends Error {
  constructor(message, code = 'AUTH_FAILED') {
    super(message);
    this.name = 'NativeAuthError';
    this.code = code;
  }
}

// In-memory mock/bridge override for testing without physical Android device
let customAuthBridge = null;

export function setNativeAuthBridge(bridge) {
  customAuthBridge = bridge;
}

export function getNativeAuthBridge() {
  if (customAuthBridge) return customAuthBridge;
  return GoogleDriveAuth;
}

/**
 * Determine if current execution is on a native Android platform
 */
export function isNativeAndroid() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * Normalize native errors to standard NativeAuthError codes
 */
export function normalizeNativeError(err) {
  if (err instanceof NativeAuthError) return err;
  const message = err?.message || String(err || 'Native Google authentication failed');
  const rawCode = err?.code || '';

  if (rawCode === 'CANCELLED' || /cancel/i.test(message)) {
    return new NativeAuthError('Google sign in was cancelled by user', 'CANCELLED');
  }
  if (rawCode === 'PERMISSION_DENIED' || /denied/i.test(message)) {
    return new NativeAuthError('Permission to access Google Drive appDataFolder was denied', 'PERMISSION_DENIED');
  }
  if (rawCode === 'NETWORK_ERROR' || /network/i.test(message)) {
    return new NativeAuthError('Network error during Google sign in. Please check your internet connection.', 'NETWORK_ERROR');
  }
  if (rawCode === 'NOT_SIGNED_IN') {
    return new NativeAuthError('No signed-in Google account found on device.', 'NOT_SIGNED_IN');
  }
  if (/not implemented|unavailable|not found/i.test(message)) {
    return new NativeAuthError('Google Drive native auth plugin is unavailable on this device.', 'PLUGIN_UNAVAILABLE');
  }
  return new NativeAuthError(message, rawCode || 'AUTH_FAILED');
}

/**
 * Initiate native Android Google OAuth authorization via Google Play Services
 */
export async function startNativeGoogleAuth({
  clientId,
  scope = DRIVE_APPDATA_SCOPE,
} = {}) {
  const bridge = getNativeAuthBridge();
  if (!bridge || typeof bridge.signIn !== 'function') {
    throw new NativeAuthError(
      'Google Drive native authentication plugin is not available.',
      'PLUGIN_UNAVAILABLE'
    );
  }

  try {
    const result = await bridge.signIn({
      serverClientId: clientId || '',
      scope: scope || DRIVE_APPDATA_SCOPE,
    });

    if (!result || !result.accessToken) {
      throw new NativeAuthError('No access token returned from Google sign-in bridge.', 'NO_TOKEN');
    }

    return {
      accessToken: result.accessToken,
      expiresIn: Number(result.expiresIn) || 3600,
      account: {
        email: result.email || '',
        name: result.name || result.email || 'Google User',
        picture: result.picture || '',
        id: result.id || '',
      },
    };
  } catch (err) {
    throw normalizeNativeError(err);
  }
}

/**
 * Silently refresh / retrieve a valid access token via Google Play Services
 */
export async function getNativeAccessToken() {
  const bridge = getNativeAuthBridge();
  if (!bridge || typeof bridge.getAccessToken !== 'function') {
    throw new NativeAuthError(
      'Google Drive native authentication plugin is not available.',
      'PLUGIN_UNAVAILABLE'
    );
  }

  try {
    const result = await bridge.getAccessToken();
    if (!result || !result.accessToken) {
      throw new NativeAuthError('No access token returned from Google Play Services.', 'NO_TOKEN');
    }
    return {
      accessToken: result.accessToken,
      expiresIn: Number(result.expiresIn) || 3600,
    };
  } catch (err) {
    throw normalizeNativeError(err);
  }
}

/**
 * Disconnect native Google account and invalidate token in Google Play Services
 */
export async function disconnectNativeGoogleAuth(accessToken) {
  const bridge = getNativeAuthBridge();
  if (!bridge || typeof bridge.signOut !== 'function') {
    return false;
  }
  try {
    await bridge.signOut({ accessToken: accessToken || '' });
    return true;
  } catch (err) {
    console.warn('Native Google sign out warning:', err);
    return false;
  }
}

// ===========================================================================
// Legacy PKCE & Deep Link Utilities (Preserved for compatibility and testing)
// ===========================================================================

export function generateRandomString(length = 64) {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  let result = '';
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(length);
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      result += charset[bytes[i] % charset.length];
    }
    return result;
  }
  for (let i = 0; i < length; i++) {
    result += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return result;
}

export function base64UrlEncode(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  let base64;
  if (typeof btoa === 'function') {
    base64 = btoa(binary);
  } else if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(binary, 'binary').toString('base64');
  } else {
    throw new Error('No base64 encoder available');
  }
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function computeCodeChallenge(verifier) {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle?.digest) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return base64UrlEncode(digest);
  }
  throw new Error('Web Crypto API is required for SHA-256 PKCE code challenge computation');
}

export async function storePkceTransaction(transaction) {
  const str = JSON.stringify(transaction);
  try {
    await Preferences.set({ key: PKCE_STORAGE_KEY, value: str });
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(PKCE_STORAGE_KEY, str);
    }
  } catch {}
}

export async function getPkceTransaction() {
  try {
    const { value } = await Preferences.get({ key: PKCE_STORAGE_KEY });
    if (value) return JSON.parse(value);
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      const s = sessionStorage.getItem(PKCE_STORAGE_KEY);
      if (s) return JSON.parse(s);
    }
  } catch {}
  return null;
}

export async function clearPkceTransaction() {
  try {
    await Preferences.remove({ key: PKCE_STORAGE_KEY });
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PKCE_STORAGE_KEY);
    }
  } catch {}
}

export function buildNativeGoogleAuthUrl({
  clientId,
  redirectUri = ANDROID_OAUTH_REDIRECT_URI,
  scope = 'https://www.googleapis.com/auth/drive.appdata email profile',
  state,
  codeChallenge,
}) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    access_type: 'offline',
    prompt: 'consent',
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export function parseOAuthCallbackUrl(callbackUrl) {
  if (!callbackUrl) {
    throw new Error('No callback URL provided for parsing');
  }

  let queryStr = '';
  const questionIdx = callbackUrl.indexOf('?');
  const hashIdx = callbackUrl.indexOf('#');

  if (questionIdx !== -1) {
    queryStr = hashIdx > questionIdx ? callbackUrl.substring(questionIdx + 1, hashIdx) : callbackUrl.substring(questionIdx + 1);
  } else if (hashIdx !== -1) {
    queryStr = callbackUrl.substring(hashIdx + 1);
  }

  const params = new URLSearchParams(queryStr);
  const code = params.get('code');
  const state = params.get('state');
  const error = params.get('error');
  const errorDescription = params.get('error_description');

  if (error) {
    return { error, errorDescription: errorDescription || error };
  }

  return { code, state };
}

export async function exchangeCodeForTokens({
  code,
  codeVerifier,
  clientId,
  redirectUri = ANDROID_OAUTH_REDIRECT_URI,
}) {
  const bodyParams = new URLSearchParams({
    code,
    client_id: clientId,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    code_verifier: codeVerifier,
  });

  let response;
  try {
    response = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.toString(),
    });
  } catch (netErr) {
    throw new Error(`Network failure contacting Google token endpoint: ${netErr.message}`);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg = data.error_description || data.error || `HTTP ${response.status} from Google Token Endpoint`;
    throw new Error(`Token exchange failed: ${msg}`);
  }

  if (!data.access_token) {
    throw new Error('Google token response did not contain a valid access_token');
  }

  return {
    accessToken: data.access_token,
    expiresIn: Number(data.expires_in) || 3600,
    refreshToken: data.refresh_token || null,
    tokenType: data.token_type || 'Bearer',
    scope: data.scope || '',
  };
}

let deepLinkListenerRegistered = false;
let pendingAuthResolver = null;
let pendingAuthRejecter = null;

export function registerDeepLinkListener(onTokenSuccess, onAuthError) {
  if (deepLinkListenerRegistered) return;
  deepLinkListenerRegistered = true;

  try {
    App.addListener('appUrlOpen', async (event) => {
      const url = event?.url;
      if (!url || (!url.startsWith('com.surveypulse.app:/') && !url.startsWith('com.surveypulse.app://'))) {
        return;
      }

      try {
        const parsed = parseOAuthCallbackUrl(url);
        if (parsed.error) {
          const err = new Error(`Google authorization was cancelled or denied: ${parsed.errorDescription || parsed.error}`);
          if (typeof onAuthError === 'function') onAuthError(err);
          if (pendingAuthRejecter) pendingAuthRejecter(err);
          return;
        }

        const transaction = await getPkceTransaction();
        if (!transaction) {
          throw new Error('No matching PKCE authorization transaction found on device');
        }

        if (parsed.state !== transaction.state) {
          throw new Error('OAuth state mismatch: possible CSRF attempt or expired transaction');
        }

        await clearPkceTransaction();

        const tokens = await exchangeCodeForTokens({
          code: parsed.code,
          codeVerifier: transaction.codeVerifier,
          clientId: transaction.clientId,
          redirectUri: transaction.redirectUri,
        });

        if (typeof onTokenSuccess === 'function') onTokenSuccess(tokens);
        if (pendingAuthResolver) pendingAuthResolver(tokens);
      } catch (err) {
        if (typeof onAuthError === 'function') onAuthError(err);
        if (pendingAuthRejecter) pendingAuthRejecter(err);
      } finally {
        pendingAuthResolver = null;
        pendingAuthRejecter = null;
      }
    });
  } catch (e) {
    console.warn('Could not register App.appUrlOpen listener:', e);
  }
}
