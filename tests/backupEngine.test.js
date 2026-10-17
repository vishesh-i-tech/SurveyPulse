import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  BACKUP_FORMAT,
  CURRENT_SCHEMA_VERSION,
  canonicalizeJson,
  computeSha256,
  createBackupPayload,
  validateBackupPayload,
  mergePendingOperations,
  executeRestoreWithRollback,
  IntegrityError,
  UnsupportedSchemaError,
  BackupError,
  SAFETY_SNAPSHOT_KEY,
} from '../src/services/backupEngine.js';

describe('SurveyPulse Backup & Restore Engine (Phase 2 Hardening)', () => {

  // Sample data fixtures
  const sampleAuthWithCredentials = {
    user: {
      name: 'Vikram Mehta',
      mobile: '9820198201',
      registeredAt: '2026-09-01T10:00:00.000Z',
    },
    hashedPin: '$2a$10$w09Zk356.5YJdZpUvEaK8OHXj1e91C9/cK1s3jB1ZpM1e6C9j5ZKy', // SECRET - MUST BE STRIPPED
    securityQuestion: 'What was your first school?',
    securityAnswer: 'st xaviers', // SECRET - MUST BE STRIPPED
    token: 'jwt_mock_secret_session_token_xyz', // SECRET - MUST BE STRIPPED
  };

  const samplePopulatedData = {
    headSurveyors: [
      {
        id: 'comp_01',
        name: 'RCS Western Region',
        contactPerson: 'Arun Sharma',
        mobile: '9820198201',
        email: 'claims@rcs.com',
        officeLocation: 'Mumbai',
        defaultCharge: 12500,
      },
    ],
    consignments: [
      {
        id: 'cons_101',
        headSurveyorId: 'comp_01',
        refId: 'C101-IND',
        receivedDate: '2026-10-15',
        product: 'Turbine Breakdown',
        location: 'Pithampur',
        insuredName: 'Apex Industries',
        agreedCharge: 12500,
        status: 'In Progress',
      },
    ],
    surveyors: [
      {
        id: 'surv_01',
        name: 'Suresh Patidar',
        mobile: '9826011223',
        city: 'Indore',
        perVisitCharge: 2500,
      },
    ],
    assignments: [
      {
        id: 'asg_01',
        consignmentId: 'cons_101',
        surveyorId: 'surv_01',
        status: 'Assigned',
        payable: 2500,
        paid: 1000,
        advance: 500,
        visits: [{ id: 'v1', date: '2026-10-16', note: 'Initial on-site assessment' }],
      },
    ],
    hsPayments: [
      {
        id: 'pay_01',
        consignmentId: 'cons_101',
        headSurveyorId: 'comp_01',
        amount: 5000,
        date: '2026-10-17',
        mode: 'NEFT',
        txnId: 'TXN998811',
      },
    ],
    feedback: [
      {
        id: 'fb_01',
        type: 'Suggestion',
        message: 'Add dark mode contrast adjustments',
        date: '2026-10-17',
      },
    ],
    attachments: [
      {
        id: 'att_01',
        consignmentId: 'cons_101',
        name: 'Turbine Rotor Crack.jpg',
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...',
        sizeKb: 45,
        timestamp: '2026-10-16T12:00:00.000Z',
      },
    ],
  };

  const sampleSettings = {
    language: 'en',
    theme: 'dark',
    autoLockMinutes: 10,
    uninstallProtection: true,
  };

  const sampleSyncQueue = [
    {
      id: 'queue_1001',
      timestamp: '2026-10-17T18:00:00.000Z',
      actionType: 'saveConsignment',
      entityId: 'offline_cons_202',
      payload: {
        ref_id: 'C202-IND',
        product: 'Generator Failure',
        company_id: 'comp_01',
      },
    },
  ];

  // Helper to create an in-memory mock storage adapter
  function createMockStorage(initialData = {}, initialSettings = {}, initialQueue = []) {
    let activeData = JSON.parse(JSON.stringify(initialData));
    let activeSettings = JSON.parse(JSON.stringify(initialSettings));
    let activeQueue = JSON.parse(JSON.stringify(initialQueue));
    let snapshots = {};
    let shouldFailOnAppDataSave = false;

    return {
      loadAppData: async () => JSON.parse(JSON.stringify(activeData)),
      saveAppData: async (d) => {
        if (shouldFailOnAppDataSave) {
          shouldFailOnAppDataSave = false;
          throw new Error('Simulated disk I/O failure on saveAppData');
        }
        activeData = JSON.parse(JSON.stringify(d));
      },
      loadSettings: async () => JSON.parse(JSON.stringify(activeSettings)),
      saveSettings: async (s) => {
        activeSettings = JSON.parse(JSON.stringify(s));
      },
      getSyncQueue: async () => JSON.parse(JSON.stringify(activeQueue)),
      saveSyncQueue: async (q) => {
        activeQueue = JSON.parse(JSON.stringify(q));
      },
      setSnapshot: async (key, val) => {
        snapshots[key] = JSON.parse(JSON.stringify(val));
      },
      getSnapshot: async (key) => snapshots[key] || null,
      removeSnapshot: async (key) => {
        delete snapshots[key];
      },
      // Test control hooks
      simulateAppDataSaveFailure: (fail) => {
        shouldFailOnAppDataSave = fail;
      },
      getActiveData: () => activeData,
      getActiveSettings: () => activeSettings,
      getActiveQueue: () => activeQueue,
    };
  }

  // 1. CANONICAL SERIALIZATION
  it('canonicalizeJson: should produce identical output regardless of key insertion order', () => {
    const objA = { z: 1, a: 2, m: { y: 10, b: 20 } };
    const objB = { a: 2, m: { b: 20, y: 10 }, z: 1 };

    const canonA = canonicalizeJson(objA);
    const canonB = canonicalizeJson(objB);

    assert.equal(canonA, canonB);
    assert.equal(canonA, '{"a":2,"m":{"b":20,"y":10},"z":1}');
  });

  // 2. EMPTY DATABASE
  it('createBackupPayload: should handle an empty database cleanly with valid checksum', async () => {
    const payload = await createBackupPayload({
      data: {},
      settings: {},
      auth: null,
      syncQueue: [],
    });

    assert.equal(payload.format, BACKUP_FORMAT);
    assert.equal(payload.schemaVersion, CURRENT_SCHEMA_VERSION);
    assert.equal(payload.integrity.algorithm, 'SHA-256');
    assert.ok(payload.integrity.checksum && payload.integrity.checksum.length === 64);
    assert.equal(payload.stats.consignmentsCount, 0);
    assert.equal(payload.stats.attachmentsCount, 0);

    const validation = await validateBackupPayload(payload);
    assert.equal(validation.valid, true);
    assert.equal(validation.isLegacy, false);
  });

  // 3. POPULATED DATABASE & ATTACHMENTS PRESERVATION
  it('createBackupPayload: should preserve all entities, relationships, and inspection photo dataUrls', async () => {
    const payload = await createBackupPayload({
      data: samplePopulatedData,
      settings: sampleSettings,
      auth: sampleAuthWithCredentials,
      syncQueue: sampleSyncQueue,
    });

    assert.equal(payload.stats.consignmentsCount, 1);
    assert.equal(payload.stats.surveyorsCount, 1);
    assert.equal(payload.stats.companiesCount, 1);
    assert.equal(payload.stats.attachmentsCount, 1);
    assert.equal(payload.stats.pendingOperationsCount, 1);

    // Verify attachment dataUrl is fully preserved
    const att = payload.data.attachments[0];
    assert.equal(att.id, 'att_01');
    assert.equal(att.consignmentId, 'cons_101');
    assert.ok(att.dataUrl.startsWith('data:image/jpeg;base64'));

    // Validate payload integrity
    const validation = await validateBackupPayload(payload);
    assert.equal(validation.valid, true);
    assert.equal(validation.data.consignments[0].refId, 'C101-IND');
  });

  // 4. CREDENTIAL EXCLUSION
  it('createBackupPayload: must strictly exclude PINs, password hashes, security answers, and tokens', async () => {
    const payload = await createBackupPayload({
      data: samplePopulatedData,
      settings: sampleSettings,
      auth: sampleAuthWithCredentials,
      syncQueue: sampleSyncQueue,
    });

    // Check user container
    assert.equal(payload.user.name, 'Vikram Mehta');
    assert.equal(payload.user.mobile, '9820198201');
    assert.equal(payload.user.hashedPin, undefined);
    assert.equal(payload.user.securityQuestion, undefined);
    assert.equal(payload.user.securityAnswer, undefined);
    assert.equal(payload.user.token, undefined);

    // Deep stringified scan to verify no credentials leaked into the payload
    const jsonStr = JSON.stringify(payload);
    assert.equal(jsonStr.includes('$2a$10$w09Zk356'), false, 'Hashed PIN must not appear anywhere in backup');
    assert.equal(jsonStr.includes('st xaviers'), false, 'Security answer must not appear anywhere in backup');
    assert.equal(jsonStr.includes('jwt_mock_secret'), false, 'Auth token must not appear anywhere in backup');
  });

  // 5. PENDING OFFLINE OPERATIONS & DUPLICATE MERGE
  it('mergePendingOperations: should preserve offline operations and prevent duplicate queue items', () => {
    const currentQueue = [
      { id: 'op_existing_1', actionType: 'saveSurveyor', payload: { name: 'Local Only' } },
    ];

    const incomingOperations = [
      { id: 'op_existing_1', actionType: 'saveSurveyor', payload: { name: 'Duplicate from backup' } },
      { id: 'op_incoming_2', actionType: 'savePayment', payload: { amount: 3000 } },
    ];

    const merged = mergePendingOperations(currentQueue, incomingOperations);
    assert.equal(merged.length, 2, 'Must not duplicate op_existing_1');
    assert.equal(merged[0].id, 'op_existing_1');
    assert.equal(merged[1].id, 'op_incoming_2');
    assert.equal(merged[1].restoredFromBackup, true);
    assert.ok(merged[1].restoredAt);
  });

  // 6. CORRUPTED BACKUP REJECTION
  it('validateBackupPayload: should reject altered or corrupted backups with IntegrityError', async () => {
    const payload = await createBackupPayload({
      data: samplePopulatedData,
      settings: sampleSettings,
      auth: sampleAuthWithCredentials,
      syncQueue: sampleSyncQueue,
    });

    // Tamper with data: change agreed charge from 12500 to 99999
    payload.data.consignments[0].agreedCharge = 99999;

    await assert.rejects(
      async () => {
        await validateBackupPayload(payload);
      },
      (err) => {
        assert.ok(err instanceof IntegrityError);
        assert.ok(err.message.includes('checksum mismatch') || err.message.includes('corrupted'));
        return true;
      }
    );
  });

  // 7. UNSUPPORTED SCHEMA VERSION REJECTION
  it('validateBackupPayload: should reject unsupported future schema versions', async () => {
    const payload = await createBackupPayload({
      data: samplePopulatedData,
      settings: sampleSettings,
      auth: sampleAuthWithCredentials,
      syncQueue: [],
    });

    // Simulate future incompatible schema version
    payload.schemaVersion = 99;

    await assert.rejects(
      async () => {
        await validateBackupPayload(payload);
      },
      (err) => {
        assert.ok(err instanceof UnsupportedSchemaError);
        assert.ok(err.message.includes('Unsupported backup schema version (v99)'));
        return true;
      }
    );
  });

  // 8. BACKWARD COMPATIBILITY WITH LEGACY v1 .surveybackup
  it('validateBackupPayload: should accept and restore legacy .surveybackup payloads without integrity blocks', async () => {
    const legacyPayload = {
      app: 'SurveyPulse',
      version: '2.0.0',
      exportTimestamp: '2026-09-01T12:00:00.000Z',
      user: { name: 'Legacy User', mobile: '9998887770' },
      data: {
        consignments: [{ id: 'leg_c1', refId: 'LEG-01', product: 'Boiler', status: 'Completed' }],
        headSurveyors: [{ id: 'leg_h1', name: 'Legacy Co' }],
        surveyors: [],
        assignments: [],
        hsPayments: [],
        feedback: [],
        attachments: [],
      },
      settings: { language: 'hi', theme: 'light' },
    };

    const validation = await validateBackupPayload(legacyPayload);
    assert.equal(validation.valid, true);
    assert.equal(validation.isLegacy, true);
    assert.equal(validation.data.consignments[0].refId, 'LEG-01');
  });

  // 9. ATOMIC RESTORE WITH ROLLBACK ON WRITE FAILURE
  it('executeRestoreWithRollback: should roll back active data to exact pre-restore state on failure', async () => {
    const originalLocalData = {
      headSurveyors: [{ id: 'orig_h1', name: 'Original Company' }],
      consignments: [{ id: 'orig_c1', refId: 'ORIG-001', agreedCharge: 5000 }],
      surveyors: [],
      assignments: [],
      hsPayments: [],
      feedback: [],
      attachments: [],
    };

    const originalSettings = { language: 'en', theme: 'light' };
    const originalQueue = [{ id: 'orig_q1', actionType: 'saveSurveyor' }];

    const storage = createMockStorage(originalLocalData, originalSettings, originalQueue);

    // Create a new valid incoming payload
    const incomingPayload = await createBackupPayload({
      data: samplePopulatedData,
      settings: sampleSettings,
      auth: sampleAuthWithCredentials,
      syncQueue: sampleSyncQueue,
    });

    // Trigger failure during saveAppData
    storage.simulateAppDataSaveFailure(true);

    await assert.rejects(
      async () => {
        await executeRestoreWithRollback(incomingPayload, storage);
      },
      (err) => {
        assert.ok(err instanceof BackupError);
        assert.ok(err.message.includes('rolled back'));
        return true;
      }
    );

    // Verify original data remains 100% UNCHANGED
    const finalData = storage.getActiveData();
    const finalSettings = storage.getActiveSettings();
    const finalQueue = storage.getActiveQueue();

    assert.equal(finalData.consignments.length, 1);
    assert.equal(finalData.consignments[0].refId, 'ORIG-001');
    assert.equal(finalSettings.language, 'en');
    assert.equal(finalQueue.length, 1);
    assert.equal(finalQueue[0].id, 'orig_q1');
  });

  // 10. SUCCESSFUL ATOMIC RESTORE
  it('executeRestoreWithRollback: should cleanly commit valid data and clean up safety snapshot', async () => {
    const originalLocalData = {
      headSurveyors: [],
      consignments: [{ id: 'old_c', refId: 'OLD-001' }],
      surveyors: [],
      assignments: [],
      hsPayments: [],
      feedback: [],
      attachments: [],
    };

    const storage = createMockStorage(originalLocalData, { language: 'en' }, []);

    const validPayload = await createBackupPayload({
      data: samplePopulatedData,
      settings: sampleSettings,
      auth: sampleAuthWithCredentials,
      syncQueue: sampleSyncQueue,
    });

    const result = await executeRestoreWithRollback(validPayload, storage);

    assert.equal(result.success, true);
    assert.equal(result.stats.consignmentsCount, 1);

    const activeData = storage.getActiveData();
    assert.equal(activeData.consignments[0].refId, 'C101-IND');
    assert.equal(activeData.headSurveyors[0].name, 'RCS Western Region');

    // Safety snapshot should be cleared after successful commit
    const snapshot = await storage.getSnapshot(SAFETY_SNAPSHOT_KEY);
    assert.equal(snapshot, null);
  });
});
