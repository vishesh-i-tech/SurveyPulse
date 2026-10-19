import { describe, it, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

import {
  findDuplicateServerRecord,
  isServerRecordNewer,
  syncPendingActions,
  subscribeToSync,
} from '../src/services/syncManager.js';
import {
  setSyncQueue,
  getSyncQueue,
  addToSyncQueue,
  clearSyncQueue,
} from '../src/services/offlineStorage.js';
import {
  isNativeAndroid,
  generateRandomString,
  computeCodeChallenge,
  buildNativeGoogleAuthUrl,
  parseOAuthCallbackUrl,
  storePkceTransaction,
  getPkceTransaction,
  clearPkceTransaction,
  ANDROID_PACKAGE_NAME,
  ANDROID_OAUTH_REDIRECT_URI,
} from '../src/services/nativeGoogleAuth.js';
import {
  performDriveBackup,
  restoreFromDriveBackup,
  downloadBackup,
  uploadBackup,
  configureGoogleAuth,
  setTokenProvider,
  GoogleAuthError,
  GoogleDriveApiError,
} from '../src/services/googleDriveService.js';
import {
  createBackupPayload,
  executeRestoreWithRollback,
  mergePendingOperations,
  IntegrityError,
} from '../src/services/backupEngine.js';

describe('Phase 5: Offline Continuity, Conflict Handling, and Native Auth Verification', () => {

  beforeEach(async () => {
    await clearSyncQueue();
    await clearPkceTransaction();
  });

  // =========================================================================
  // 1. OFFLINE CONTINUITY: Local Storage as Source of Truth
  // =========================================================================
  describe('1. Offline Continuity & Local Data Integrity', () => {
    it('should create and validate backup payloads entirely offline with zero server dependencies', async () => {
      const offlineDb = {
        headSurveyors: [{ id: 'comp_1', name: 'Alpha Logistics Insurance' }],
        consignments: [{ id: 'cons_1', refId: 'REF-OFFLINE-99', product: 'Cotton Bales', status: 'In Progress' }],
        surveyors: [{ id: 'surv_1', name: 'Rajesh Sharma', mobile: '9876543210' }],
        assignments: [],
        hsPayments: [],
        feedback: [],
        attachments: [],
      };

      const payload = await createBackupPayload({
        data: offlineDb,
        settings: { language: 'hi', theme: 'dark' },
        auth: { user: { name: 'Field Surveyor', mobile: '9876543210' } },
        syncQueue: [],
      });

      assert.equal(payload.app, 'SurveyPulse');
      assert.equal(payload.schemaVersion, 2);
      assert.ok(payload.integrity.checksum, 'Must contain a valid SHA-256 checksum');
      assert.equal(payload.stats.consignmentsCount, 1);
      assert.equal(payload.stats.companiesCount, 1);
      assert.equal(payload.stats.surveyorsCount, 1);
    });

    it('should preserve existing local records during simulated backup failures', async () => {
      const mockStorage = {
        data: {
          consignments: [{ id: 'c_original', refId: 'REF-PRESERVED', product: 'Machinery' }],
          headSurveyors: [],
          surveyors: [],
          assignments: [],
          hsPayments: [],
          feedback: [],
          attachments: [],
        },
        async loadAppData() { return this.data; },
        async loadSettings() { return { language: 'en' }; },
        async saveSettings() {},
        async getSyncQueue() { return []; },
      };

      // Set mock token provider
      setTokenProvider(async () => 'mock-token-offline');

      // Mock fetch to simulate network loss during upload
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        throw new Error('Failed to fetch: No internet connection (simulated ENOTFOUND)');
      };

      try {
        await assert.rejects(
          async () => {
            await performDriveBackup({ storageAdapter: mockStorage });
          },
          (err) => {
            assert.equal(err.code, 'NETWORK_ERROR');
            return true;
          }
        );

        // Assert local data was 100% preserved
        const currentData = await mockStorage.loadAppData();
        assert.equal(currentData.consignments.length, 1);
        assert.equal(currentData.consignments[0].refId, 'REF-PRESERVED');
      } finally {
        globalThis.fetch = originalFetch;
        setTokenProvider(null);
      }
    });
  });

  // =========================================================================
  // 2. CONFLICT HANDLING: Duplicate Prevention & Newer Server Data Protection
  // =========================================================================
  describe('2. Conflict Handling & Restored Pending Operations', () => {
    it('mergePendingOperations should flag restored queue items to enable conflict checks', () => {
      const existingQueue = [
        { id: 'q_active_1', actionType: 'saveConsignment', payload: { ref_id: 'REF-001' } }
      ];
      const incomingRestored = [
        { id: 'q_active_1', actionType: 'saveConsignment', payload: { ref_id: 'REF-001' } }, // Duplicate queue ID
        { id: 'q_restored_2', actionType: 'saveConsignment', payload: { ref_id: 'REF-002' } }, // New item from cloud
      ];

      const merged = mergePendingOperations(existingQueue, incomingRestored);

      assert.equal(merged.length, 2, 'Must deduplicate queue item IDs');
      const restoredItem = merged.find(i => i.id === 'q_restored_2');
      assert.ok(restoredItem.restoredFromBackup, 'Must be marked as restored from backup');
      assert.ok(restoredItem.restoredAt, 'Must contain restore timestamp');
    });

    it('findDuplicateServerRecord should detect existing server record and avoid duplicate creation', async () => {
      const originalFetch = globalThis.fetch;
      // Mock server returning an existing consignment with ref_id 'REF-100'
      globalThis.fetch = async (url) => {
        if (url.includes('/api/consignments')) {
          return {
            ok: true,
            status: 200,
            json: async () => [
              { id: 'srv_cons_999', ref_id: 'REF-100', product: 'Steel Coils', owner_id: 'usr_1' }
            ],
          };
        }
        return { ok: true, json: async () => [] };
      };

      try {
        const payloadToCreate = { ref_id: 'REF-100', product: 'Steel Coils Duplicate Attempt' };
        const duplicate = await findDuplicateServerRecord('saveConsignment', payloadToCreate);

        assert.ok(duplicate, 'Should find existing duplicate record');
        assert.equal(duplicate.id, 'srv_cons_999');
        assert.equal(duplicate.ref_id, 'REF-100');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('isServerRecordNewer should detect when server data is newer than restored queued mutation', async () => {
      const originalFetch = globalThis.fetch;
      const serverTimestamp = '2026-10-18T14:30:00.000Z';
      const olderQueuedTimestamp = '2026-10-18T10:00:00.000Z';
      const newerQueuedTimestamp = '2026-10-18T16:00:00.000Z';

      // Mock server record
      globalThis.fetch = async (url) => {
        if (url.includes('/api/consignments/srv_cons_500')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: 'srv_cons_500',
              ref_id: 'REF-500',
              status: 'Completed',
              updated_at: serverTimestamp,
            }),
          };
        }
        return { ok: true, json: async () => ({}) };
      };

      try {
        // Case A: Queued mutation is older than server record -> server is newer (should NOT overwrite)
        const isNewer = await isServerRecordNewer('saveConsignment', 'srv_cons_500', olderQueuedTimestamp);
        assert.equal(isNewer, true, 'Server record updated at 14:30 must be recognized as newer than 10:00 queued mutation');

        // Case B: Queued mutation is newer than server record -> server is not newer (safe to update)
        const isNotNewer = await isServerRecordNewer('saveConsignment', 'srv_cons_500', newerQueuedTimestamp);
        assert.equal(isNotNewer, false, 'Server record updated at 14:30 is older than 16:00 queued mutation');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('syncPendingActions should resolve conflict by preventing duplicate creation on server', async () => {
      const originalFetch = globalThis.fetch;
      let createCalled = false;

      // Mock server: GET returns matching company, POST should NOT be called
      globalThis.fetch = async (url, options = {}) => {
        if (url.includes('/api/companies') && (!options.method || options.method === 'GET')) {
          return {
            ok: true,
            status: 200,
            json: async () => [
              { id: 'srv_comp_123', name: 'National Insurance Company', owner_id: 'usr_1' }
            ],
          };
        }
        if (options.method === 'POST') {
          createCalled = true;
          return { ok: true, status: 201, json: async () => ({ id: 'srv_comp_new' }) };
        }
        return { ok: true, json: async () => [] };
      };

      try {
        // Enqueue a restored item that matches the existing company name
        await setSyncQueue([
          {
            id: 'q_restored_comp',
            actionType: 'saveCompany',
            entityId: 'offline_comp_99',
            payload: { name: 'National Insurance Company' },
            restoredFromBackup: true,
            timestamp: '2026-10-18T08:00:00.000Z',
          }
        ]);

        const conflictEvents = [];
        const unsubscribe = subscribeToSync((event) => {
          if (event.type === 'conflict_resolved') conflictEvents.push(event);
        });

        const syncResult = await syncPendingActions();
        unsubscribe();

        assert.equal(createCalled, false, 'Must NOT call server create() when matching entity exists');
        assert.equal(syncResult.synced, 1, 'Conflict-resolved item counts as resolved/synced');
        assert.equal(syncResult.pending, 0, 'Queue must be cleared of resolved item');
        assert.equal(conflictEvents.length, 1);
        assert.equal(conflictEvents[0].reason, 'duplicate_prevented');
        assert.equal(conflictEvents[0].serverId, 'srv_comp_123');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('syncPendingActions should protect newer server records from being overwritten by stale restored operations', async () => {
      const originalFetch = globalThis.fetch;
      let putCalled = false;

      // Mock server: GET /consignments/cons_srv_1 returns updated_at 15:00:00
      globalThis.fetch = async (url, options = {}) => {
        if (url.includes('/api/consignments/cons_srv_1') && (!options.method || options.method === 'GET')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: 'cons_srv_1',
              status: 'Completed',
              updated_at: '2026-10-18T15:00:00.000Z',
            }),
          };
        }
        if (options.method === 'PUT') {
          putCalled = true;
          return { ok: true, status: 200, json: async () => ({}) };
        }
        return { ok: true, json: async () => [] };
      };

      try {
        // Enqueue a stale mutation from an old restored backup (timestamp: 09:00:00)
        await setSyncQueue([
          {
            id: 'q_stale_update',
            actionType: 'saveConsignment',
            originalId: 'cons_srv_1',
            payload: { status: 'New' }, // Stale status trying to overwrite 'Completed'
            restoredFromBackup: true,
            timestamp: '2026-10-18T09:00:00.000Z',
          }
        ]);

        const conflictEvents = [];
        const unsubscribe = subscribeToSync((event) => {
          if (event.type === 'conflict_resolved') conflictEvents.push(event);
        });

        const syncResult = await syncPendingActions();
        unsubscribe();

        assert.equal(putCalled, false, 'Must NOT execute PUT to overwrite newer server data');
        assert.equal(syncResult.pending, 0, 'Stale item must be removed from queue');
        assert.equal(conflictEvents.length, 1);
        assert.equal(conflictEvents[0].reason, 'server_is_newer');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  // =========================================================================
  // 3. NATIVE ANDROID GOOGLE AUTHENTICATION FLOW (RFC 8252 PKCE)
  // =========================================================================
  describe('3. Native Android Google Authentication Flow (RFC 8252)', () => {
    it('should generate valid PKCE code verifier and SHA-256 code challenge', async () => {
      const verifier = generateRandomString(64);
      assert.equal(verifier.length, 64);
      assert.match(verifier, /^[A-Za-z0-9-._~]+$/);

      const challenge = await computeCodeChallenge(verifier);
      assert.ok(challenge);
      assert.ok(challenge.length >= 43, 'SHA-256 base64url challenge length must be >= 43');
      // Must not contain URL-unsafe characters or padding
      assert.doesNotMatch(challenge, /[+/=]/, 'Challenge must be URL-safe base64url without padding');
    });

    it('buildNativeGoogleAuthUrl should build proper RFC 8252 authorization URL with custom scheme redirect', async () => {
      const verifier = generateRandomString(64);
      const challenge = await computeCodeChallenge(verifier);
      const state = generateRandomString(32);
      const clientId = '123456789-android.apps.googleusercontent.com';

      const url = buildNativeGoogleAuthUrl({
        clientId,
        redirectUri: ANDROID_OAUTH_REDIRECT_URI,
        state,
        codeChallenge: challenge,
      });

      const parsed = new URL(url);
      assert.equal(parsed.origin, 'https://accounts.google.com');
      assert.equal(parsed.pathname, '/o/oauth2/v2/auth');
      assert.equal(parsed.searchParams.get('client_id'), clientId);
      assert.equal(parsed.searchParams.get('redirect_uri'), ANDROID_OAUTH_REDIRECT_URI);
      assert.equal(parsed.searchParams.get('response_type'), 'code');
      assert.equal(parsed.searchParams.get('code_challenge_method'), 'S256');
      assert.equal(parsed.searchParams.get('code_challenge'), challenge);
      assert.equal(parsed.searchParams.get('state'), state);
      assert.ok(parsed.searchParams.get('scope').includes('drive.appdata'));
    });

    it('parseOAuthCallbackUrl should extract authorization code and state from deep link', () => {
      const deepLink = 'com.surveypulse.app://oauth2callback?code=4/0AbCdEf123&state=xyz987';
      const parsed = parseOAuthCallbackUrl(deepLink);

      assert.equal(parsed.code, '4/0AbCdEf123');
      assert.equal(parsed.state, 'xyz987');
      assert.equal(parsed.error, undefined);
    });

    it('parseOAuthCallbackUrl should extract error when user cancels or denies authorization', () => {
      const errorLink = 'com.surveypulse.app://oauth2callback?error=access_denied&error_description=User+denied+access';
      const parsed = parseOAuthCallbackUrl(errorLink);

      assert.equal(parsed.error, 'access_denied');
      assert.equal(parsed.errorDescription, 'User denied access');
      assert.equal(parsed.code, undefined);
    });

    it('storePkceTransaction and getPkceTransaction should persist and retrieve transaction securely', async () => {
      const tx = {
        codeVerifier: 'verifier_abc_123',
        state: 'state_xyz_456',
        clientId: 'test-client-id',
        redirectUri: ANDROID_OAUTH_REDIRECT_URI,
        timestamp: Date.now(),
      };

      await storePkceTransaction(tx);
      const retrieved = await getPkceTransaction();

      assert.deepEqual(retrieved, tx);

      await clearPkceTransaction();
      const cleared = await getPkceTransaction();
      assert.equal(cleared, null);
    });
  });

  // =========================================================================
  // 4. ATOMIC RESTORE ROLLBACK GUARANTEE
  // =========================================================================
  describe('4. Atomic Safety Rollback Guarantee', () => {
    it('executeRestoreWithRollback should restore 100% of local state when a storage error occurs mid-restore', async () => {
      const preState = {
        data: {
          consignments: [{ id: 'c_pre', refId: 'PRE-RESTORE-JOB', product: 'Wheat' }],
          headSurveyors: [],
          surveyors: [],
          assignments: [],
          hsPayments: [],
          feedback: [],
          attachments: [],
        },
        settings: { language: 'en', theme: 'light' },
        syncQueue: [{ id: 'q_pre', actionType: 'saveConsignment' }],
      };

      const storage = {
        activeData: JSON.parse(JSON.stringify(preState.data)),
        activeSettings: JSON.parse(JSON.stringify(preState.settings)),
        activeQueue: JSON.parse(JSON.stringify(preState.syncQueue)),
        snapshot: null,

        async loadAppData() { return this.activeData; },
        async saveAppData(d) {
          // Simulate failure on saving app data
          throw new Error('Simulated flash memory write failure during executeRestoreWithRollback');
        },
        async loadSettings() { return this.activeSettings; },
        async saveSettings(s) { this.activeSettings = s; },
        async getSyncQueue() { return this.activeQueue; },
        async saveSyncQueue(q) { this.activeQueue = q; },
        async setSnapshot(k, v) { this.snapshot = v; },
        async removeSnapshot() { this.snapshot = null; },
      };

      const incomingPayload = await createBackupPayload({
        data: {
          consignments: [{ id: 'c_in', refId: 'INCOMING-JOB', product: 'Soybean' }],
          headSurveyors: [],
          surveyors: [],
          assignments: [],
          hsPayments: [],
          feedback: [],
          attachments: [],
        },
        settings: { language: 'hi', theme: 'dark' },
        auth: { user: { name: 'Cloud User', mobile: '9999999999' } },
        syncQueue: [],
      });

      await assert.rejects(
        async () => {
          await executeRestoreWithRollback(incomingPayload, storage);
        },
        (err) => {
          assert.equal(err.code, 'RESTORE_WRITE_FAILED');
          return true;
        }
      );

      // Verify that active data was not corrupted
      assert.equal(storage.activeData.consignments[0].refId, 'PRE-RESTORE-JOB');
    });
  });
});
