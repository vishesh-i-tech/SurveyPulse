import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  configureGoogleAuth,
  setTokenProvider,
  setActiveSession,
  getConnectedAccount,
  disconnectGoogleAccount,
  connectGoogleAccount,
  listBackups,
  uploadBackup,
  downloadBackup,
  deleteBackup,
  performDriveBackup,
  restoreFromDriveBackup,
  GoogleAuthError,
  GoogleDriveApiError,
  DRIVE_API_BASE,
  DRIVE_UPLOAD_BASE,
} from '../src/services/googleDriveService.js';

import {
  createBackupPayload,
  IntegrityError,
  UnsupportedSchemaError,
  BackupError,
} from '../src/services/backupEngine.js';

describe('Google Drive Service (Phase 3 Hardened Cloud Subsystem)', () => {
  const originalFetch = globalThis.fetch;

  // Sample data fixture
  // Sample data fixture factory
  const getSampleData = () => ({
    headSurveyors: [{ id: 'comp_1', name: 'National Insurance Claims' }],
    consignments: [{ id: 'cons_1', refId: 'C-100', product: 'Turbine', headSurveyorId: 'comp_1' }],
    surveyors: [{ id: 'surv_1', name: 'Suresh P.' }],
    assignments: [],
    hsPayments: [],
    feedback: [],
    attachments: [{ id: 'att_1', consignmentId: 'cons_1', dataUrl: 'data:image/png;base64,mock' }],
  });

  const sampleSettings = { language: 'en', theme: 'light' };
  const sampleUser = { user: { name: 'Test Surveyor', mobile: '9820198201' } };

  // Helper to create mock storage
  function createMockStorage(data = getSampleData(), settings = sampleSettings) {
    let currentData = JSON.parse(JSON.stringify(data));
    let currentSettings = JSON.parse(JSON.stringify(settings));
    let currentQueue = [];
    let snapshot = null;

    return {
      loadAppData: async () => JSON.parse(JSON.stringify(currentData)),
      saveAppData: async (d) => { currentData = JSON.parse(JSON.stringify(d)); },
      loadSettings: async () => JSON.parse(JSON.stringify(currentSettings)),
      saveSettings: async (s) => { currentSettings = JSON.parse(JSON.stringify(s)); },
      loadLocalAuth: async () => sampleUser,
      getSyncQueue: async () => JSON.parse(JSON.stringify(currentQueue)),
      saveSyncQueue: async (q) => { currentQueue = JSON.parse(JSON.stringify(q)); },
      setSnapshot: async (k, v) => { snapshot = JSON.parse(JSON.stringify(v)); },
      removeSnapshot: async () => { snapshot = null; },
      getCurrentData: () => currentData,
      getCurrentSettings: () => currentSettings,
    };
  }

  beforeEach(() => {
    // Reset session before each test
    setActiveSession(null);
    setTokenProvider(null);
    configureGoogleAuth({ clientId: 'test-google-client-id.apps.googleusercontent.com' });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setActiveSession(null);
    setTokenProvider(null);
  });

  // 1. OAUTH CONFIGURATION MISSING
  it('connectGoogleAccount: should throw actionable error when client ID is missing', async () => {
    configureGoogleAuth({ clientId: '' });

    await assert.rejects(
      async () => {
        await connectGoogleAccount();
      },
      (err) => {
        assert.ok(err instanceof GoogleAuthError);
        assert.equal(err.code, 'CONFIG_MISSING');
        assert.ok(err.message.includes('VITE_GOOGLE_CLIENT_ID'));
        return true;
      }
    );
  });

  // 2. AUTHORIZATION HANDLING (Success & Custom Provider)
  it('connectGoogleAccount: should succeed with custom token provider', async () => {
    setTokenProvider(async () => 'mock_token_abc_123');

    // Mock userinfo fetch
    globalThis.fetch = async (url) => {
      if (url.includes('userinfo')) {
        return {
          ok: true,
          json: async () => ({ email: 'surveyor@example.com', name: 'Surveyor John' }),
        };
      }
      return { ok: false, status: 404 };
    };

    const connected = await connectGoogleAccount();
    assert.ok(connected);
    assert.equal(connected.connected, true);
    assert.equal(connected.account.email, 'surveyor@example.com');
  });

  // 3. EXPIRED AUTHORIZATION
  it('getValidAccessToken: should reject expired authorization and purge invalid session', async () => {
    setActiveSession({
      accessToken: 'expired_token',
      expiresAt: Date.now() - 5000, // Expired in the past
    });

    await assert.rejects(
      async () => {
        await listBackups();
      },
      (err) => {
        assert.ok(err instanceof GoogleAuthError);
        assert.equal(err.code, 'AUTH_EXPIRED');
        return true;
      }
    );

    assert.equal(getConnectedAccount(), null);
  });

  // 4. LISTING BACKUPS IN APPDATAFOLDER
  it('listBackups: should list and filter SurveyPulse backups from appDataFolder', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    globalThis.fetch = async (url) => {
      assert.ok(url.includes('spaces=appDataFolder'));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          files: [
            {
              id: 'file_001',
              name: 'SurveyPulse_Backup_2026-10-18.surveybackup.json',
              size: '45000',
              createdTime: '2026-10-18T03:00:00Z',
              appProperties: { app: 'SurveyPulse', schemaVersion: '2', checksum: 'abc123' },
            },
            {
              id: 'file_other',
              name: 'unrelated_file.txt', // Non-matching file
              size: '120',
            },
          ],
        }),
      };
    };

    const backups = await listBackups();
    assert.equal(backups.length, 1);
    assert.equal(backups[0].id, 'file_001');
    assert.equal(backups[0].sizeBytes, 45000);
    assert.equal(backups[0].schemaVersion, 2);
  });

  // 5. UPLOAD SUCCESS (Multipart)
  it('uploadBackup: should perform multipart upload and return verified metadata', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    const payload = await createBackupPayload({
      data: getSampleData(),
      settings: sampleSettings,
      auth: sampleUser,
      syncQueue: [],
    });

    globalThis.fetch = async (url, options) => {
      assert.ok(url.includes(DRIVE_UPLOAD_BASE));
      assert.equal(options.method, 'POST');
      assert.ok(options.headers['Content-Type'].includes('multipart/related'));
      assert.equal(options.headers.Authorization, 'Bearer valid_mock_token');

      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: 'drive_uploaded_id_999',
          name: 'SurveyPulse_Backup_test.surveybackup.json',
          size: '12500',
          createdTime: '2026-10-18T03:15:00Z',
        }),
      };
    };

    const uploaded = await uploadBackup(payload);
    assert.equal(uploaded.id, 'drive_uploaded_id_999');
    assert.equal(uploaded.sizeBytes, 12500);
  });

  // 6. DOWNLOAD SUCCESS & INTEGRITY VERIFICATION
  it('downloadBackup: should download, verify SHA-256 integrity, and return payload', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    const validPayload = await createBackupPayload({
      data: getSampleData(),
      settings: sampleSettings,
      auth: sampleUser,
      syncQueue: [],
    });

    globalThis.fetch = async (url) => {
      assert.ok(url.includes('drive/v3/files/file_target_123?alt=media'));
      return {
        ok: true,
        status: 200,
        json: async () => validPayload,
      };
    };

    const downloaded = await downloadBackup('file_target_123');
    assert.equal(downloaded.fileId, 'file_target_123');
    assert.equal(downloaded.stats.consignmentsCount, 1);
    assert.equal(downloaded.payload.data.consignments[0].refId, 'C-100');
  });

  // 7. CORRUPTED DOWNLOAD REJECTION
  it('downloadBackup: should reject tampered backup with IntegrityError', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    const corruptedPayload = await createBackupPayload({
      data: getSampleData(),
      settings: sampleSettings,
      auth: sampleUser,
      syncQueue: [],
    });

    // Tamper with data without updating checksum
    corruptedPayload.data.consignments[0].refId = 'TAMPERED-REF';

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => corruptedPayload,
    });

    await assert.rejects(
      async () => {
        await downloadBackup('corrupt_file_id');
      },
      (err) => {
        assert.ok(err instanceof IntegrityError);
        assert.ok(err.message.includes('checksum mismatch'));
        return true;
      }
    );
  });

  // 8. UNSUPPORTED SCHEMA VERSION REJECTION
  it('downloadBackup: should reject future incompatible schema versions', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    const futurePayload = await createBackupPayload({
      data: getSampleData(),
      settings: sampleSettings,
      auth: sampleUser,
      syncQueue: [],
    });

    futurePayload.schemaVersion = 88; // Future version

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => futurePayload,
    });

    await assert.rejects(
      async () => {
        await downloadBackup('future_file_id');
      },
      (err) => {
        assert.ok(err instanceof UnsupportedSchemaError);
        return true;
      }
    );
  });

  // 9. NETWORK AND HTTP ERRORS
  it('should handle 401 Unauthorized and network errors cleanly', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    // 401 Unauthorized
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'Invalid Credentials' } }),
    });

    await assert.rejects(
      async () => {
        await listBackups();
      },
      (err) => {
        assert.ok(err instanceof GoogleAuthError);
        assert.equal(err.code, 'AUTH_EXPIRED');
        return true;
      }
    );

    // Network Disconnect (e.g. offline)
    setActiveSession({ accessToken: 'valid_mock_token' });
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };

    await assert.rejects(
      async () => {
        await listBackups();
      },
      (err) => {
        assert.ok(err instanceof GoogleDriveApiError);
        assert.equal(err.code, 'NETWORK_ERROR');
        return true;
      }
    );
  });

  // 10. FAILED UPLOAD PRESERVES PREVIOUS BACKUPS & DOES NOT ALTER LOCAL DATA
  it('performDriveBackup: failure mid-upload must preserve previous backups and leave local data untouched', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    const storage = createMockStorage();
    const initialLocalData = storage.getCurrentData();

    // Mock fetch: listBackups returns 1 existing backup, but upload fails with 500
    globalThis.fetch = async (url) => {
      if (url.includes('uploadType=multipart')) {
        return {
          ok: false,
          status: 500,
          json: async () => ({ error: { message: 'Internal Google Drive Error' } }),
        };
      }
      // listBackups succeeds
      return {
        ok: true,
        status: 200,
        json: async () => ({
          files: [{ id: 'prev_safe_backup_001', name: 'Safe.surveybackup.json' }],
        }),
      };
    };

    await assert.rejects(
      async () => {
        await performDriveBackup({ storageAdapter: storage, pruneKeepCount: 1 });
      },
      (err) => {
        assert.ok(err instanceof GoogleDriveApiError);
        assert.equal(err.status, 500);
        return true;
      }
    );

    // Assert local application data was NOT modified
    const currentDataAfterFailure = storage.getCurrentData();
    assert.deepEqual(currentDataAfterFailure, initialLocalData);
  });

  // 11. RESTORE FROM DRIVE BACKUP
  it('restoreFromDriveBackup: should download, validate, and restore into storage cleanly', async () => {
    setActiveSession({ accessToken: 'valid_mock_token' });

    const initialData = { headSurveyors: [], consignments: [], surveyors: [], assignments: [], hsPayments: [], feedback: [], attachments: [] };
    const storage = createMockStorage(initialData);

    const validPayload = await createBackupPayload({
      data: getSampleData(),
      settings: sampleSettings,
      auth: sampleUser,
      syncQueue: [],
    });

    globalThis.fetch = async (url) => {
      if (url.includes('alt=media')) {
        return {
          ok: true,
          status: 200,
          json: async () => validPayload,
        };
      }
      return { ok: false, status: 404 };
    };

    const restoreRes = await restoreFromDriveBackup('drive_backup_100', storage);
    assert.equal(restoreRes.success, true);
    assert.equal(restoreRes.stats.consignmentsCount, 1);

    const activeData = storage.getCurrentData();
    assert.equal(activeData.consignments[0].refId, 'C-100');
    assert.equal(activeData.headSurveyors[0].name, 'National Insurance Claims');
  });
});
