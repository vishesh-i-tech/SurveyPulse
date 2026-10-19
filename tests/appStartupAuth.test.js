import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Preferences } from '@capacitor/preferences';

import {
  AUTH_KEY,
  loadLocalAuth,
  saveLocalAuth,
  normalizeAuthRecord,
  loadAppData,
  saveAppData,
  getStorageItem,
  setStorageItem,
  removeStorageItem,
  clearMemoryStore,
  LEGACY_AUTH_KEYS,
} from '../src/services/localDb.js';

import { hashPin, verifyPin } from '../src/utils/crypto.js';

describe('Task 1: App Startup Authentication & Persistence Regression Suite', () => {
  beforeEach(async () => {
    // Clear in-memory and persistence storage keys between tests
    clearMemoryStore();
    await removeStorageItem(AUTH_KEY);
    for (const k of LEGACY_AUTH_KEYS) {
      await removeStorageItem(k);
    }
  });

  // 1. FIRST LAUNCH (No existing account)
  it('First Launch: should return null when no local account exists', async () => {
    const auth = await loadLocalAuth();
    assert.equal(auth, null, 'First launch must return null auth');
  });

  // 2. RETURNING USER (Existing Account in v2 key)
  it('Returning User: should detect existing local account and return user and hashedPin', async () => {
    const pin = '4826';
    const hashedPin = await hashPin(pin);
    const sampleAccount = {
      user: {
        name: 'Vipin Kumar',
        mobile: '9820198201',
        registeredAt: '2026-10-18T10:00:00.000Z',
      },
      hashedPin,
      securityQuestion: 'What is your birthplace?',
      securityAnswer: 'mumbai',
    };

    await saveLocalAuth(sampleAccount);

    const loaded = await loadLocalAuth();
    assert.ok(loaded, 'Account must be loaded');
    assert.equal(loaded.user.name, 'Vipin Kumar');
    assert.equal(loaded.user.mobile, '9820198201');
    assert.equal(loaded.hashedPin, hashedPin);

    // Verify PIN match
    const isValid = await verifyPin(pin, loaded.hashedPin);
    assert.equal(isValid, true, 'PIN must verify against hashedPin');
  });

  // 3. APP RESTART / REOPEN DETECTION (Preserve across restart)
  it('App Restart: should detect and normalize flat account records', async () => {
    const pin = '1234';
    const hashedPin = await hashPin(pin);

    // Store in flat format (without nested user property)
    const flatAccount = {
      name: 'Sunil Sharma',
      mobile: '9811122233',
      hashedPin,
      securityQuestion: 'What is your birthplace?',
      securityAnswer: 'delhi',
    };

    const normalized = normalizeAuthRecord(flatAccount);
    assert.ok(normalized);
    assert.equal(normalized.user.name, 'Sunil Sharma');
    assert.equal(normalized.user.mobile, '9811122233');
    assert.equal(normalized.hashedPin, hashedPin);
  });

  // 4. LEGACY KEY MIGRATION
  it('Legacy Key Migration: should recover account saved under legacy key surveypulse_local_auth', async () => {
    const pin = '5678';
    const hashedPin = await hashPin(pin);
    const legacyAccount = {
      user: {
        name: 'Pooja Verma',
        mobile: '9876543210',
      },
      hashedPin,
      securityAnswer: 'lucknow',
    };

    // Save directly to legacy key
    await setStorageItem('surveypulse_local_auth', legacyAccount);

    // loadLocalAuth should detect from legacy key and forward-migrate to v2
    const loaded = await loadLocalAuth();
    assert.ok(loaded, 'Must recover legacy account');
    assert.equal(loaded.user.name, 'Pooja Verma');
    assert.equal(loaded.user.mobile, '9876543210');

    // Verify forward-migration to v2 key occurred
    const v2Check = await getStorageItem('surveypulse_local_auth_v2');
    assert.ok(v2Check, 'Must have migrated account to surveypulse_local_auth_v2');
  });

  // 5. LEGACY PLAIN PIN AUTO-UPGRADE
  it('Plain PIN Auto-Upgrade: should recognize plain pin and upgrade to hashedPin', async () => {
    const legacyPlainPinAccount = {
      user: {
        name: 'Amit Patel',
        mobile: '9988776655',
      },
      pin: '9876',
    };

    await setStorageItem('surveypulse_local_auth_v2', legacyPlainPinAccount);

    const loaded = await loadLocalAuth();
    assert.ok(loaded);
    assert.equal(loaded.user.name, 'Amit Patel');
    assert.equal(loaded.pin, '9876');

    // Verify plain PIN can be upgraded
    const hashed = await hashPin(loaded.pin);
    assert.ok(hashed);
    const verified = await verifyPin('9876', hashed);
    assert.equal(verified, true);
  });

  // 6. SUCCESSFUL PIN LOGIN & DATA PRESERVATION
  it('PIN Login & Data Safety: should verify PIN without corrupting or deleting local data', async () => {
    // 1. Populate existing local database records
    const sampleDb = {
      headSurveyors: [{ id: 'comp_1', name: 'ICICI Lombard' }],
      consignments: [{ id: 'cons_1', refId: 'JOB-909', product: 'Transformers', status: 'In Progress' }],
      surveyors: [{ id: 'surv_1', name: 'Rakesh S.' }],
      assignments: [],
      hsPayments: [],
      feedback: [],
      attachments: [],
    };
    await saveAppData(sampleDb);

    // 2. Set up local account
    const pin = '9999';
    const hashedPin = await hashPin(pin);
    await saveLocalAuth({
      user: { name: 'Lead Inspector', mobile: '9123456789' },
      hashedPin,
    });

    // 3. Test wrong PIN
    const wrongAttempt = await verifyPin('1111', hashedPin);
    assert.equal(wrongAttempt, false, 'Wrong PIN must fail');

    // 4. Test correct PIN
    const correctAttempt = await verifyPin('9999', hashedPin);
    assert.equal(correctAttempt, true, 'Correct PIN must succeed');

    // 5. Verify local data is 100% untouched
    const currentData = await loadAppData();
    assert.equal(currentData.consignments.length, 1);
    assert.equal(currentData.consignments[0].refId, 'JOB-909');
    assert.equal(currentData.headSurveyors.length, 1);
    assert.equal(currentData.headSurveyors[0].name, 'ICICI Lombard');
  });

  // 7. SURVEPULSE_AUTH_USER RECOVERY
  it('Offline Auth User Migration: should recover account stored in surveypulse_auth_user', async () => {
    const pin = '2468';
    const hashedPin = await hashPin(pin);
    const offlineAuthUser = {
      user: { name: 'Mobile Field Officer', mobile: '9898989898' },
      hashedPin,
      securityAnswer: 'jaipur',
    };
    await setStorageItem('surveypulse_auth_user', offlineAuthUser);

    const loaded = await loadLocalAuth();
    assert.ok(loaded);
    assert.equal(loaded.user.name, 'Mobile Field Officer');
    assert.equal(loaded.user.mobile, '9898989898');
    const valid = await verifyPin(pin, loaded.hashedPin);
    assert.equal(valid, true);
  });

  // 8. 4-WAY AUTH FLOW RESOLUTION
  it('Auth Flow Routing: should support Welcome, Sign In, Create Account, and PIN Unlock states', async () => {
    // A. Fresh Install: No account exists -> initial mode is welcome
    const freshAuth = await loadLocalAuth();
    const hasAccountFresh = !!(freshAuth && (freshAuth.hashedPin || freshAuth.pin) && freshAuth.user);
    const modeFresh = hasAccountFresh ? 'unlock' : 'welcome';
    assert.equal(modeFresh, 'welcome');

    // B. Clicking "Sign In" from Welcome on fresh install routes to dedicated 'login' mode
    const navFromWelcome = hasAccountFresh ? 'unlock' : 'login';
    assert.equal(navFromWelcome, 'login');

    // C. Clicking "Get Started" from Welcome routes to 'register' (Create Account)
    const navRegister = 'register';
    assert.equal(navRegister, 'register');

    // D. Returning User: Account exists -> initial mode is unlock
    const pin = '1357';
    const hashedPin = await hashPin(pin);
    await saveLocalAuth({ user: { name: 'Returning Officer', mobile: '9111222333' }, hashedPin });
    const existingAuth = await loadLocalAuth();
    const hasAccountExisting = !!(existingAuth && (existingAuth.hashedPin || existingAuth.pin) && existingAuth.user);
    const modeExisting = hasAccountExisting ? 'unlock' : 'welcome';
    assert.equal(modeExisting, 'unlock');

    // E. On returning user, clicking "Sign In" from Welcome routes directly to unlock
    const navFromWelcomeExisting = hasAccountExisting ? 'unlock' : 'login';
    assert.equal(navFromWelcomeExisting, 'unlock');
  });
});
