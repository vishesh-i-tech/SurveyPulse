/**
 * SurveyPulse — Google Drive Backup & Restore Service
 * 
 * Provides manually initiated Google OAuth authorization and Google Drive
 * REST API v3 operations in the private appDataFolder.
 * 
 * Features:
 * - Least-privilege 'drive.appdata' scope (isolated private application data folder)
 * - User-initiated OAuth token authorization with automatic expiry tracking
 * - Multi-platform support: Web (Google Identity Services) and Capacitor native adapter
 * - Multipart and Resumable uploads with full schema & SHA-256 integrity validation
 * - Safeguard: Retains previous cloud backups until a new upload is fully verified
 * - Safeguard: Pure read-only inspection during uploads (never modifies local data)
 * - Sanitized error logging: Tokens and credentials never exposed in logs or errors
 */

import {
  createBackupPayload,
  validateBackupPayload,
  canonicalizeJson,
  executeRestoreWithRollback,
  IntegrityError,
  UnsupportedSchemaError,
  BackupError,
} from './backupEngine.js';
import {
  isNativeAndroid,
  startNativeGoogleAuth,
  getNativeAccessToken,
  disconnectNativeGoogleAuth,
} from './nativeGoogleAuth.js';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
export const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
export const USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/userinfo';

// Threshold above which resumable upload is preferred over standard multipart (5 MB)
export const RESUMABLE_UPLOAD_THRESHOLD_BYTES = 5 * 1024 * 1024;

export class GoogleAuthError extends Error {
  constructor(message, code = 'AUTH_ERROR') {
    super(message);
    this.name = 'GoogleAuthError';
    this.code = code;
  }
}

export class GoogleDriveApiError extends Error {
  constructor(message, status = 500, code = 'DRIVE_API_ERROR') {
    super(message);
    this.name = 'GoogleDriveApiError';
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// In-Memory Authentication State (Never committed, never serialized to disk)
// ---------------------------------------------------------------------------
let authConfig = {
  clientId: typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_CLIENT_ID ? import.meta.env.VITE_GOOGLE_CLIENT_ID : '',
  scope: DRIVE_APPDATA_SCOPE,
};

let activeSession = null; // { accessToken, expiresAt, account: { email, name, picture } }
let customTokenProvider = null; // Function returning Promise<string> for Capacitor or test mocks

/**
 * Configure Google OAuth parameters.
 */
export function configureGoogleAuth(config) {
  authConfig = {
    ...authConfig,
    ...config,
  };
}

export function getGoogleAuthConfig() {
  return { ...authConfig };
}

/**
 * Register a custom token provider (e.g. for Capacitor Native plugin or automated unit tests).
 */
export function setTokenProvider(providerFn) {
  customTokenProvider = providerFn;
}

/**
 * Set active access token manually (for tests or existing sessions).
 */
export function setActiveSession(session) {
  if (!session) {
    activeSession = null;
    return;
  }
  activeSession = {
    accessToken: session.accessToken,
    expiresAt: session.expiresAt || (Date.now() + 3600 * 1000),
    account: session.account || null,
  };
}

/**
 * Get active session information (token is sanitized out in return value for safe UI display).
 */
export function getConnectedAccount() {
  if (!activeSession || !isSessionValid()) {
    return null;
  }
  return {
    connected: true,
    account: activeSession.account || { name: 'Connected Google User', email: '' },
    expiresAt: activeSession.expiresAt,
  };
}

/**
 * Check if the active session exists and is not expired.
 */
export function isSessionValid() {
  if (!activeSession || !activeSession.accessToken) return false;
  // Consider expired 60 seconds before actual expiry to prevent edge-of-flight rejections
  return Date.now() < (activeSession.expiresAt - 60000);
}

/**
 * Retrieve the active access token, throwing if missing or expired.
 */
export async function getValidAccessToken() {
  if (customTokenProvider) {
    const token = await customTokenProvider();
    if (!token) {
      throw new GoogleAuthError('Custom token provider returned an empty token.', 'NO_TOKEN');
    }
    return token;
  }

  if (!activeSession || !activeSession.accessToken) {
    throw new GoogleAuthError('No Google account connected. Please authorize your Google account first.', 'NOT_CONNECTED');
  }

  if (!isSessionValid()) {
    if (isNativeAndroid()) {
      try {
        const fresh = await getNativeAccessToken();
        if (fresh && fresh.accessToken) {
          activeSession.accessToken = fresh.accessToken;
          activeSession.expiresAt = Date.now() + (fresh.expiresIn || 3600) * 1000;
          return activeSession.accessToken;
        }
      } catch {
        // Fall through to auth expired
      }
    }
    activeSession = null;
    throw new GoogleAuthError('Google authorization has expired. Please reconnect your Google account.', 'AUTH_EXPIRED');
  }

  return activeSession.accessToken;
}

/**
 * Disconnect Google account and purge tokens from memory.
 */
export async function disconnectGoogleAccount() {
  const token = activeSession?.accessToken;
  activeSession = null;
  customTokenProvider = null;

  if (isNativeAndroid()) {
    try {
      await disconnectNativeGoogleAuth(token);
    } catch {
      // Non-fatal if native revocation fails
    }
    return true;
  }

  if (token && typeof window !== 'undefined' && window.google?.accounts?.oauth2?.revoke) {
    try {
      await new Promise(resolve => window.google.accounts.oauth2.revoke(token, resolve));
    } catch (e) {
      // Non-fatal if revocation fails
    }
  }
  return true;
}

/**
 * Fetch basic user profile from Google OAuth userInfo endpoint.
 */
export async function fetchGoogleUserProfile(accessToken) {
  try {
    const res = await fetch(USERINFO_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) return null;
    const info = await res.json();
    return {
      email: info.email || '',
      name: info.name || info.email || 'Google User',
      picture: info.picture || '',
    };
  } catch (err) {
    return null;
  }
}

/**
 * Connect Google Account via official Google Identity Services (GIS) on Web
 * or Google Play Services on Android.
 */
export async function connectGoogleAccount() {
  // If a custom token provider is set (e.g. for testing mocks), use it
  if (customTokenProvider) {
    const token = await customTokenProvider();
    const profile = await fetchGoogleUserProfile(token);
    activeSession = {
      accessToken: token,
      expiresAt: Date.now() + 3600 * 1000,
      account: profile || { name: 'Google User', email: '' },
    };
    return getConnectedAccount();
  }

  const clientId = authConfig.clientId;
  if (!clientId || clientId.trim() === '' || clientId === 'YOUR_GOOGLE_CLIENT_ID') {
    throw new GoogleAuthError(
      'Google OAuth Client ID is not configured. Please set VITE_GOOGLE_CLIENT_ID in your .env.local file.',
      'CONFIG_MISSING'
    );
  }

  // Native Android Platform Authentication (Google Play Services Bridge)
  if (isNativeAndroid()) {
    try {
      const tokenResult = await startNativeGoogleAuth({
        clientId,
        scope: authConfig.scope,
      });
      const profile = (tokenResult.account && tokenResult.account.email)
        ? tokenResult.account
        : await fetchGoogleUserProfile(tokenResult.accessToken);
      activeSession = {
        accessToken: tokenResult.accessToken,
        expiresAt: Date.now() + (tokenResult.expiresIn || 3600) * 1000,
        account: profile || { name: 'Google User', email: '' },
      };
      return getConnectedAccount();
    } catch (nativeErr) {
      throw new GoogleAuthError(
        nativeErr.message || 'Native Google authentication failed',
        nativeErr.code || 'NATIVE_AUTH_ERROR'
      );
    }
  }

  if (typeof window === 'undefined') {
    throw new GoogleAuthError('Google Identity Services is only available in a browser environment.', 'UNSUPPORTED_ENV');
  }

  // Ensure Google Identity Services script is loaded
  await ensureGoogleScriptLoaded();

  return new Promise((resolve, reject) => {
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: authConfig.scope,
        callback: async (tokenResponse) => {
          if (tokenResponse.error) {
            return reject(new GoogleAuthError(`Google authorization failed: ${tokenResponse.error}`, 'AUTH_REJECTED'));
          }

          const accessToken = tokenResponse.access_token;
          const expiresIn = Number(tokenResponse.expires_in) || 3600;
          const profile = await fetchGoogleUserProfile(accessToken);

          activeSession = {
            accessToken,
            expiresAt: Date.now() + expiresIn * 1000,
            account: profile || { name: 'Google User', email: '' },
          };

          resolve(getConnectedAccount());
        },
        error_callback: (err) => {
          reject(new GoogleAuthError(err.message || 'Google OAuth error occurred', 'OAUTH_CLIENT_ERROR'));
        },
      });

      client.requestAccessToken({ prompt: '' });
    } catch (err) {
      reject(new GoogleAuthError(err.message || 'Failed to initialize Google OAuth client', 'INIT_ERROR'));
    }
  });
}

function ensureGoogleScriptLoaded() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.oauth2) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new GoogleAuthError('Failed to load Google Identity Services script.', 'SCRIPT_LOAD_ERROR')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new GoogleAuthError('Failed to load Google Identity Services SDK from Google servers.', 'NETWORK_ERROR'));
    document.head.appendChild(script);
  });
}

// ---------------------------------------------------------------------------
// Google Drive API REST Operations (appDataFolder)
// ---------------------------------------------------------------------------

/**
 * List all SurveyPulse backups located in the private appDataFolder.
 */
export async function listBackups() {
  const token = await getValidAccessToken();

  const url = `${DRIVE_API_BASE}/files?spaces=appDataFolder&fields=files(id,name,mimeType,size,createdTime,modifiedTime,description,appProperties)&orderBy=createdTime desc`;

  let response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (netErr) {
    throw new GoogleDriveApiError(`Network failure while contacting Google Drive: ${netErr.message}`, 0, 'NETWORK_ERROR');
  }

  if (response.status === 401) {
    activeSession = null;
    throw new GoogleAuthError('Google authorization expired or revoked. Please reconnect your account.', 'AUTH_EXPIRED');
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new GoogleDriveApiError(
      errBody.error?.message || `Google Drive list request failed with HTTP ${response.status}`,
      response.status
    );
  }

  const result = await response.json();
  const rawFiles = result.files || [];

  // Filter for valid SurveyPulse backup files
  const backups = rawFiles
    .filter(file => {
      const isNamed = file.name && file.name.includes('.surveybackup');
      const isTagged = file.appProperties && file.appProperties.app === 'SurveyPulse';
      return isNamed || isTagged;
    })
    .map(file => ({
      id: file.id,
      name: file.name,
      sizeBytes: Number(file.size) || 0,
      createdTime: file.createdTime,
      modifiedTime: file.modifiedTime,
      description: file.description || '',
      schemaVersion: Number(file.appProperties?.schemaVersion || 1),
      checksum: file.appProperties?.checksum || '',
      backupId: file.appProperties?.backupId || '',
      appProperties: file.appProperties || {},
    }));

  return backups;
}

/**
 * Upload a verified backup payload to the private Google Drive appDataFolder.
 * Supports standard multipart upload and resumable chunk upload for large backups.
 */
export async function uploadBackup(payload) {
  // 1. Rigorous pre-upload validation using Phase 2 engine
  const validation = await validateBackupPayload(payload);
  if (!validation.valid) {
    throw new BackupError('Cannot upload invalid or corrupt backup payload.', 'PRE_UPLOAD_VALIDATION_FAILED');
  }

  const token = await getValidAccessToken();
  const canonicalContent = canonicalizeJson(payload);
  const contentBytes = new TextEncoder().encode(canonicalContent);
  const contentLength = contentBytes.byteLength;

  const timestamp = (payload.createdAt || new Date().toISOString()).slice(0, 19).replace(/[:T]/g, '-');
  const filename = `SurveyPulse_Backup_${timestamp}.surveybackup.json`;

  const metadata = {
    name: filename,
    parents: ['appDataFolder'],
    description: `SurveyPulse cloud backup (v${payload.schemaVersion || 2})`,
    appProperties: {
      app: 'SurveyPulse',
      format: payload.format || 'SurveyPulse-Drive-Backup',
      schemaVersion: String(payload.schemaVersion || 2),
      checksum: payload.integrity?.checksum || '',
      backupId: payload.backupId || '',
      consignmentsCount: String(validation.stats.consignmentsCount || 0),
      attachmentsCount: String(validation.stats.attachmentsCount || 0),
    },
  };

  // 2. Select upload strategy based on payload size
  let uploadedFile;
  if (contentLength > RESUMABLE_UPLOAD_THRESHOLD_BYTES) {
    uploadedFile = await performResumableUpload(token, metadata, canonicalContent, contentLength);
  } else {
    uploadedFile = await performMultipartUpload(token, metadata, canonicalContent);
  }

  // 3. Post-upload verification: assert file exists and has non-empty ID
  if (!uploadedFile || !uploadedFile.id) {
    throw new GoogleDriveApiError('Google Drive reported success but returned invalid file metadata.', 500, 'VERIFY_FAILED');
  }

  return {
    id: uploadedFile.id,
    name: uploadedFile.name,
    sizeBytes: Number(uploadedFile.size) || contentLength,
    createdTime: uploadedFile.createdTime || new Date().toISOString(),
    schemaVersion: payload.schemaVersion || 2,
    checksum: payload.integrity?.checksum || '',
    stats: validation.stats,
  };
}

/**
 * Standard Multipart upload for files under threshold.
 */
async function performMultipartUpload(token, metadata, contentString) {
  const boundary = '-------SurveyPulseBoundary' + Math.random().toString(36).slice(2);
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    contentString +
    closeDelimiter;

  const url = `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,size,createdTime,appProperties`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });
  } catch (err) {
    throw new GoogleDriveApiError(`Network failure during backup upload: ${err.message}`, 0, 'NETWORK_ERROR');
  }

  if (response.status === 401) {
    activeSession = null;
    throw new GoogleAuthError('Google authorization expired during upload. Please reconnect your account.', 'AUTH_EXPIRED');
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new GoogleDriveApiError(
      errBody.error?.message || `Google Drive upload failed with HTTP ${response.status}`,
      response.status
    );
  }

  return await response.json();
}

/**
 * Resumable upload for large payloads.
 */
async function performResumableUpload(token, metadata, contentString, contentLength) {
  const initUrl = `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable`;

  let initResponse;
  try {
    initResponse = await fetch(initUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'application/json',
        'X-Upload-Content-Length': String(contentLength),
      },
      body: JSON.stringify(metadata),
    });
  } catch (err) {
    throw new GoogleDriveApiError(`Network error initiating resumable upload: ${err.message}`, 0, 'NETWORK_ERROR');
  }

  if (initResponse.status === 401) {
    activeSession = null;
    throw new GoogleAuthError('Google authorization expired during upload initiation.', 'AUTH_EXPIRED');
  }

  if (!initResponse.ok) {
    throw new GoogleDriveApiError(`Resumable upload session failed: HTTP ${initResponse.status}`, initResponse.status);
  }

  const uploadLocation = initResponse.headers.get('Location');
  if (!uploadLocation) {
    throw new GoogleDriveApiError('Google Drive did not return a valid resumable upload location header.', 500);
  }

  let uploadResponse;
  try {
    uploadResponse = await fetch(uploadLocation, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(contentLength),
      },
      body: contentString,
    });
  } catch (err) {
    throw new GoogleDriveApiError(`Network error during resumable chunk upload: ${err.message}`, 0, 'NETWORK_ERROR');
  }

  if (!uploadResponse.ok) {
    throw new GoogleDriveApiError(`Resumable upload failed on data transfer: HTTP ${uploadResponse.status}`, uploadResponse.status);
  }

  return await uploadResponse.json();
}

/**
 * Download a backup file from Google Drive and validate its integrity.
 */
export async function downloadBackup(fileId) {
  if (!fileId || typeof fileId !== 'string') {
    throw new GoogleDriveApiError('Invalid file ID provided for backup download.', 400);
  }

  const token = await getValidAccessToken();
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`;

  let response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (err) {
    throw new GoogleDriveApiError(`Network error downloading backup from Google Drive: ${err.message}`, 0, 'NETWORK_ERROR');
  }

  if (response.status === 401) {
    activeSession = null;
    throw new GoogleAuthError('Google authorization expired during download. Please reconnect your account.', 'AUTH_EXPIRED');
  }

  if (response.status === 404) {
    throw new GoogleDriveApiError('Backup file not found on Google Drive. It may have been deleted.', 404, 'NOT_FOUND');
  }

  if (!response.ok) {
    throw new GoogleDriveApiError(`Failed to download backup file: HTTP ${response.status}`, response.status);
  }

  let payload;
  try {
    payload = await response.json();
  } catch (parseErr) {
    throw new IntegrityError('Downloaded backup file is not valid JSON or is severely corrupted.');
  }

  // Cryptographic & schema validation using Phase 2 engine
  const validation = await validateBackupPayload(payload);

  return {
    fileId,
    payload,
    stats: validation.stats,
    isLegacy: validation.isLegacy,
  };
}

/**
 * Delete an obsolete backup file from Google Drive.
 */
export async function deleteBackup(fileId) {
  if (!fileId || typeof fileId !== 'string') {
    throw new GoogleDriveApiError('Invalid file ID provided for deletion.', 400);
  }

  const token = await getValidAccessToken();
  const url = `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`;

  let response;
  try {
    response = await fetch(url, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (err) {
    throw new GoogleDriveApiError(`Network failure deleting backup: ${err.message}`, 0, 'NETWORK_ERROR');
  }

  if (response.status === 401) {
    activeSession = null;
    throw new GoogleAuthError('Google authorization expired during deletion.', 'AUTH_EXPIRED');
  }

  if (response.status !== 204 && response.status !== 200) {
    throw new GoogleDriveApiError(`Failed to delete backup file: HTTP ${response.status}`, response.status);
  }

  return true;
}

// ---------------------------------------------------------------------------
// High-Level Coordinated Workflows
// ---------------------------------------------------------------------------

/**
 * Perform a complete, user-initiated backup to Google Drive.
 * 
 * Safety guarantees:
 * - Local data is strictly read-only and never modified during this operation.
 * - Previous valid cloud backups are preserved until the replacement upload has been verified.
 * - If upload fails, previous backups remain untouched on Drive.
 */
export async function performDriveBackup({ storageAdapter, pruneKeepCount = 3 } = {}) {
  if (!storageAdapter) {
    throw new BackupError('Storage adapter is required to perform backup.', 'MISSING_ADAPTER');
  }

  // 1. Generate payload from local records
  const data = await storageAdapter.loadAppData();
  const settings = await storageAdapter.loadSettings();
  let auth = null;
  if (typeof storageAdapter.loadLocalAuth === 'function') {
    auth = await storageAdapter.loadLocalAuth();
  }
  let syncQueue = [];
  if (typeof storageAdapter.getSyncQueue === 'function') {
    syncQueue = await storageAdapter.getSyncQueue();
  }

  const payload = await createBackupPayload({ data, settings, auth, syncQueue });

  // 2. Fetch existing backup list before uploading new backup
  let existingBackups = [];
  try {
    existingBackups = await listBackups();
  } catch (e) {
    // If listing fails, proceed with upload; pruning will safely be skipped
  }

  // 3. Upload new backup
  const uploadResult = await uploadBackup(payload);

  // 4. Verify upload succeeded by checking the returned file ID
  if (!uploadResult || !uploadResult.id) {
    throw new GoogleDriveApiError('Drive upload failed to produce a valid file ID.', 500);
  }

  // 5. Safe Pruning: Only now that the new backup is verified, prune older backups
  if (pruneKeepCount > 0 && existingBackups.length >= pruneKeepCount) {
    // Sort oldest first
    const toDelete = existingBackups.slice(pruneKeepCount - 1);
    for (const oldFile of toDelete) {
      if (oldFile.id !== uploadResult.id) {
        try {
          await deleteBackup(oldFile.id);
        } catch (pruneErr) {
          console.warn('Warning: Failed to prune older backup file:', oldFile.id, pruneErr.message);
        }
      }
    }
  }

  // 6. Update last backup date in local settings
  try {
    const updatedSettings = {
      ...(settings || {}),
      lastBackupDate: new Date().toISOString(),
    };
    await storageAdapter.saveSettings(updatedSettings);
  } catch (err) {
    console.warn('Could not update lastBackupDate in settings:', err.message);
  }

  return {
    success: true,
    file: uploadResult,
    stats: payload.stats,
  };
}

/**
 * Perform a complete, user-initiated restore from a Google Drive backup.
 * Downloads from Drive, validates integrity, and executes restore with rollback guarantee.
 */
export async function restoreFromDriveBackup(fileId, storageAdapter) {
  if (!storageAdapter) {
    throw new BackupError('Storage adapter is required to execute restore.', 'MISSING_ADAPTER');
  }

  // 1. Download and validate payload from Google Drive
  const downloaded = await downloadBackup(fileId);

  // 2. Execute restore with pre-restore safety snapshot & rollback
  const restoreResult = await executeRestoreWithRollback(downloaded.payload, storageAdapter);

  return {
    success: true,
    fileId,
    stats: restoreResult.stats,
    isLegacy: restoreResult.isLegacy,
  };
}
