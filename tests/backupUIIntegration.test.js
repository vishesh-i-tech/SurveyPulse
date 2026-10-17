import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { translations } from '../src/utils/i18n.js';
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
  performDriveBackup,
  restoreFromDriveBackup,
  isSessionValid,
  GoogleAuthError,
  GoogleDriveApiError,
  DRIVE_API_BASE,
  DRIVE_UPLOAD_BASE,
} from '../src/services/googleDriveService.js';
import {
  createBackupPayload,
  validateBackupPayload,
  executeRestoreWithRollback,
  IntegrityError,
  BackupError,
} from '../src/services/backupEngine.js';
import { appStorageAdapter } from '../src/services/localDb.js';

describe('Phase 4: Backup & Restore UI & Workflow Integration', () => {
  const originalFetch = globalThis.fetch;

  // Sample data fixture
  const sampleLocalData = {
    headSurveyors: [{ id: 'comp_1', name: 'National Insurance Claims' }],
    consignments: [
      { id: 'cons_1', refId: 'C-100', product: 'Turbine', headSurveyorId: 'comp_1' },
      { id: 'cons_2', refId: 'C-101', product: 'Solar Panel', headSurveyorId: 'comp_1' },
    ],
    surveyors: [
      { id: 'surv_1', name: 'Suresh P.' },
      { id: 'surv_2', name: 'Rajesh K.' },
    ],
    assignments: [],
    hsPayments: [],
    feedback: [],
    attachments: [
      { id: 'att_1', consignmentId: 'cons_1', dataUrl: 'data:image/png;base64,mock1' },
    ],
  };

  const sampleSettings = { language: 'en', theme: 'light', lastBackupDate: null };
  const sampleUser = { user: { name: 'Test Surveyor', mobile: '9820198201' } };

  function createTestStorageAdapter(initialData = sampleLocalData, initialSettings = sampleSettings) {
    let currentData = JSON.parse(JSON.stringify(initialData));
    let currentSettings = JSON.parse(JSON.stringify(initialSettings));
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
      getSnapshot: async () => snapshot,
      removeSnapshot: async () => { snapshot = null; },
      // Direct inspection helpers for tests
      getCurrentData: () => currentData,
      getCurrentSettings: () => currentSettings,
    };
  }

  afterEach(async () => {
    globalThis.fetch = originalFetch;
    await disconnectGoogleAccount();
    configureGoogleAuth({ clientId: '' });
  });

  // -------------------------------------------------------------------------
  // 1. Localization Parity and Completeness
  // -------------------------------------------------------------------------
  describe('Localization Parity (English & Hindi)', () => {
    const requiredPhase4Keys = [
      'googleDriveBackup',
      'googleDriveDesc',
      'connectedAs',
      'notConnected',
      'connectGoogle',
      'disconnect',
      'disconnectConfirm',
      'backupNow',
      'backingUp',
      'backupComplete',
      'lastCloudBackup',
      'neverBackedUp',
      'cloudBackups',
      'noCloudBackups',
      'refreshBackups',
      'restoreFromCloud',
      'restoring',
      'restoreConfirmTitle',
      'restoreWarning',
      'currentLocalData',
      'incomingBackupData',
      'backupDate',
      'fileSize',
      'consignmentsCount',
      'photosCount',
      'surveyorsCount',
      'companiesCount',
      'confirmRestoreBtn',
      'restoreSuccessMsg',
      'restoreFailedMsg',
      'oauthConfigMissing',
      'networkRequired',
      'offlineNotice',
      'comparingData',
      'rollbackVerified',
      'fetchingBackups',
    ];

    it('should have all Phase 4 keys in English with non-empty string values', () => {
      const en = translations.en;
      assert.ok(en, 'English translations dictionary must exist');
      for (const key of requiredPhase4Keys) {
        assert.ok(en[key], `English translation for key "${key}" must be defined and non-empty`);
        assert.strictEqual(typeof en[key], 'string', `English translation "${key}" must be a string`);
      }
    });

    it('should have exact key parity in Hindi with non-empty string values', () => {
      const hi = translations.hi;
      assert.ok(hi, 'Hindi translations dictionary must exist');
      for (const key of requiredPhase4Keys) {
        assert.ok(hi[key], `Hindi translation for key "${key}" must be defined and non-empty`);
        assert.strictEqual(typeof hi[key], 'string', `Hindi translation "${key}" must be a string`);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 2. Google OAuth Connection Lifecycle & Missing Config
  // -------------------------------------------------------------------------
  describe('Google OAuth State Lifecycle', () => {
    it('should report missing OAuth configuration with CONFIG_MISSING error code', async () => {
      configureGoogleAuth({ clientId: '' });
      await assert.rejects(
        async () => {
          await connectGoogleAccount();
        },
        (err) => {
          assert.strictEqual(err.name, 'GoogleAuthError');
          assert.strictEqual(err.code, 'CONFIG_MISSING');
          assert.match(err.message, /VITE_GOOGLE_CLIENT_ID/);
          return true;
        }
      );
    });

    it('should transition to connected state and expose sanitized account identity', async () => {
      setTokenProvider(async () => 'mock-token-xyz');
      globalThis.fetch = async (url) => {
        if (url.includes('/userinfo')) {
          return {
            ok: true,
            json: async () => ({
              email: 'contractor@example.com',
              name: 'Contractor Admin',
              picture: 'https://example.com/avatar.jpg',
            }),
          };
        }
        return { ok: false, status: 404 };
      };

      const account = await connectGoogleAccount();
      assert.ok(account, 'Account must be returned');
      assert.strictEqual(account.connected, true);
      assert.strictEqual(account.account.email, 'contractor@example.com');
      assert.strictEqual(account.account.name, 'Contractor Admin');
      // Token must NEVER be exposed in getConnectedAccount
      assert.strictEqual(account.accessToken, undefined, 'Access token must not leak in UI account object');

      // Disconnect
      await disconnectGoogleAccount();
      const afterDisconnect = getConnectedAccount();
      assert.strictEqual(afterDisconnect, null, 'Account must be null after disconnect');
    });
  });

  // -------------------------------------------------------------------------
  // 3. Manual Backup Workflow & Local Data Safety
  // -------------------------------------------------------------------------
  describe('Manual Backup Workflow', () => {
    it('should execute performDriveBackup without mutating local database records', async () => {
      const storage = createTestStorageAdapter();
      const initialDataJson = JSON.stringify(storage.getCurrentData());

      setActiveSession({
        accessToken: 'mock-valid-backup-token',
        expiresAt: Date.now() + 3600000,
        account: { email: 'user@example.com', name: 'User' },
      });

      let uploadCalled = false;
      globalThis.fetch = async (url, opts = {}) => {
        if (url.includes(`${DRIVE_API_BASE}/files?q=`)) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ files: [] }),
          };
        }
        if (url.includes(DRIVE_UPLOAD_BASE)) {
          uploadCalled = true;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: 'drive_file_new_999',
              name: 'SurveyPulse_2026-10-18.surveybackup',
              size: '4096',
              createdTime: new Date().toISOString(),
            }),
          };
        }
        return { ok: false, status: 404 };
      };

      const result = await performDriveBackup({ storageAdapter: storage });

      assert.strictEqual(result.success, true);
      assert.strictEqual(uploadCalled, true);
      assert.strictEqual(result.file.id, 'drive_file_new_999');
      assert.strictEqual(result.stats.consignmentsCount, 2);
      assert.strictEqual(result.stats.surveyorsCount, 2);
      assert.strictEqual(result.stats.attachmentsCount, 1);

      // Local data MUST NOT be modified or deleted during backup
      const finalDataJson = JSON.stringify(storage.getCurrentData());
      assert.strictEqual(finalDataJson, initialDataJson, 'Local application data must remain strictly intact and unmodified');

      // Last backup date must be recorded in settings
      const settings = storage.getCurrentSettings();
      assert.ok(settings.lastBackupDate, 'lastBackupDate should be saved in settings');
    });
  });

  // -------------------------------------------------------------------------
  // 4. Pre-Restore Validation & Comparison Workflow
  // -------------------------------------------------------------------------
  describe('Pre-Restore Validation & Comparison', () => {
    it('should pre-validate downloaded backup payload and extract record stats before restore', async () => {
      const incomingData = {
        headSurveyors: [{ id: 'comp_incoming', name: 'Incoming Insurance' }],
        consignments: [
          { id: 'cons_inc_1', refId: 'INC-1', product: 'Boiler', headSurveyorId: 'comp_incoming' },
          { id: 'cons_inc_2', refId: 'INC-2', product: 'Cargo', headSurveyorId: 'comp_incoming' },
          { id: 'cons_inc_3', refId: 'INC-3', product: 'Hull', headSurveyorId: 'comp_incoming' },
        ],
        surveyors: [{ id: 'surv_inc_1', name: 'Incoming Surveyor' }],
        assignments: [],
        hsPayments: [],
        feedback: [],
        attachments: [],
      };

      const incomingPayload = await createBackupPayload({ data: incomingData, settings: sampleSettings });

      setActiveSession({
        accessToken: 'mock-valid-restore-token',
        expiresAt: Date.now() + 3600000,
      });

      globalThis.fetch = async (url) => {
        if (url.includes('/files/drive_backup_123?alt=media')) {
          return {
            ok: true,
            status: 200,
            json: async () => incomingPayload,
            text: async () => JSON.stringify(incomingPayload),
          };
        }
        return { ok: false, status: 404 };
      };

      // UI Step 1: Pre-download & validate for comparison dialog
      const validated = await downloadBackup('drive_backup_123');
      assert.ok(validated);
      assert.strictEqual(validated.stats.consignmentsCount, 3);
      assert.strictEqual(validated.stats.surveyorsCount, 1);
      assert.strictEqual(validated.stats.companiesCount, 1);
      assert.strictEqual(validated.stats.attachmentsCount, 0);

      // Comparison check against local stats
      const localJobsCount = sampleLocalData.consignments.length; // 2
      const incomingJobsCount = validated.stats.consignmentsCount; // 3
      assert.notStrictEqual(localJobsCount, incomingJobsCount, 'Comparison should detect differing counts between local and incoming');
    });

    it('should reject corrupted cloud backup during pre-validation with IntegrityError', async () => {
      const corruptedPayload = await createBackupPayload({ data: sampleLocalData, settings: sampleSettings });
      // Tamper with data
      corruptedPayload.data.consignments.push({ id: 'tampered', refId: 'HACKED' });

      setActiveSession({
        accessToken: 'mock-valid-token',
        expiresAt: Date.now() + 3600000,
      });

      globalThis.fetch = async (url) => {
        if (url.includes('/files/corrupt_file?alt=media')) {
          return {
            ok: true,
            status: 200,
            json: async () => corruptedPayload,
            text: async () => JSON.stringify(corruptedPayload),
          };
        }
        return { ok: false, status: 404 };
      };

      await assert.rejects(
        async () => {
          await downloadBackup('corrupt_file');
        },
        (err) => {
          assert.strictEqual(err.name, 'IntegrityError');
          return true;
        }
      );
    });
  });

  // -------------------------------------------------------------------------
  // 5. Restore Rollback Safety Guarantee
  // -------------------------------------------------------------------------
  describe('Restore Safety Rollback Guarantee', () => {
    it('should roll back local database cleanly if disk failure occurs during restore', async () => {
      const storage = createTestStorageAdapter();
      const initialLocalData = JSON.parse(JSON.stringify(storage.getCurrentData()));

      const incomingPayload = await createBackupPayload({
        data: {
          headSurveyors: [],
          consignments: [{ id: 'new_cons', refId: 'NEW' }],
          surveyors: [],
          assignments: [],
          hsPayments: [],
          feedback: [],
          attachments: [],
        },
        settings: sampleSettings,
      });

      // Storage adapter where saveSettings fails midway
      const faultyStorage = {
        ...storage,
        saveSettings: async () => {
          throw new Error('Simulated flash memory write failure during settings commit');
        },
      };

      await assert.rejects(
        async () => {
          await executeRestoreWithRollback(incomingPayload, faultyStorage);
        },
        (err) => {
          assert.match(err.message, /safely rolled back to the pre-restore state/);
          return true;
        }
      );

      // Verify that local database was rolled back to original pre-restore state
      const restoredLocalData = storage.getCurrentData();
      assert.deepStrictEqual(restoredLocalData, initialLocalData, 'Local database must be exactly rolled back to initial state');
    });

    it('should successfully commit restored data and clear safety snapshot on verified success', async () => {
      const storage = createTestStorageAdapter();

      const incomingPayload = await createBackupPayload({
        data: {
          headSurveyors: [{ id: 'restored_comp', name: 'Restored Insurance Co' }],
          consignments: [{ id: 'restored_job_1', refId: 'REST-01' }],
          surveyors: [],
          assignments: [],
          hsPayments: [],
          feedback: [],
          attachments: [],
        },
        settings: { language: 'hi', theme: 'dark' },
      });

      const result = await executeRestoreWithRollback(incomingPayload, storage);
      assert.strictEqual(result.success, true);

      // Data must now reflect the restored backup
      const currentData = storage.getCurrentData();
      assert.strictEqual(currentData.consignments[0].refId, 'REST-01');

      // Safety snapshot must be cleared after successful restore
      const remainingSnapshot = await storage.getSnapshot();
      assert.strictEqual(remainingSnapshot, null, 'Safety snapshot must be purged after verified commit');
    });
  });
});
