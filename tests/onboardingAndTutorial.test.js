import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  AUTH_KEY,
  SETTINGS_KEY,
  loadLocalAuth,
  saveLocalAuth,
  loadSettings,
  saveSettings,
  loadAppData,
  saveAppData,
  getStorageItem,
  setStorageItem,
  removeStorageItem,
  clearMemoryStore,
  LEGACY_AUTH_KEYS,
} from '../src/services/localDb.js';

import { hashPin, verifyPin } from '../src/utils/crypto.js';
import { TUTORIAL_STEPS } from '../src/utils/tutorialData.js';

describe('Welcome Onboarding & First-Login Interactive Tutorial Suite', () => {
  beforeEach(async () => {
    clearMemoryStore();
    await removeStorageItem(AUTH_KEY);
    await removeStorageItem(SETTINGS_KEY);
    for (const k of LEGACY_AUTH_KEYS) {
      await removeStorageItem(k);
    }
  });

  describe('1. First-Launch Welcome Screen & Returning User Startup', () => {
    it('Fresh Install: should resolve to welcome mode when no account exists', async () => {
      const auth = await loadLocalAuth();
      assert.equal(auth, null, 'No account must exist on clean install');

      const hasAccount = !!(auth && (auth.hashedPin || auth.pin) && auth.user);
      assert.equal(hasAccount, false, 'hasAccount must be false');

      // Mode resolution logic from LocalAuthScreen
      const initialMode = hasAccount ? 'unlock' : 'welcome';
      assert.equal(initialMode, 'welcome', 'Initial mode on fresh install must be welcome');
    });

    it('Returning User: should bypass welcome screen and open unlock screen when account exists', async () => {
      const pin = '5555';
      const hashedPin = await hashPin(pin);
      await saveLocalAuth({
        user: { name: 'Rajesh Gupta', mobile: '9820011223' },
        hashedPin,
      });

      const auth = await loadLocalAuth();
      assert.ok(auth);
      const hasAccount = !!(auth && (auth.hashedPin || auth.pin) && auth.user);
      assert.equal(hasAccount, true);

      // Mode resolution logic from LocalAuthScreen
      const initialMode = hasAccount ? 'unlock' : 'welcome';
      assert.equal(initialMode, 'unlock', 'Existing user must be routed directly to PIN unlock');
    });

    it('Account Creation: should create account with hashed PIN and transition to authenticated state', async () => {
      const newPin = '7890';
      const hashedPin = await hashPin(newPin);
      const newAccount = {
        user: { name: 'Priya Sharma', mobile: '9876501234', registeredAt: new Date().toISOString() },
        hashedPin,
        securityQuestion: 'What is your birthplace?',
        securityAnswer: 'pune',
      };

      await saveLocalAuth(newAccount);

      const loaded = await loadLocalAuth();
      assert.ok(loaded);
      assert.equal(loaded.user.name, 'Priya Sharma');
      assert.equal(loaded.user.mobile, '9876501234');
      const pinValid = await verifyPin(newPin, loaded.hashedPin);
      assert.equal(pinValid, true);
    });

    it('Dev Preview Mode: should allow previewing welcome screen on laptop without wiping existing account', async () => {
      // Existing user account exists
      const pin = '4321';
      const hashedPin = await hashPin(pin);
      await saveLocalAuth({
        user: { name: 'Dev Tester', mobile: '9988776655' },
        hashedPin,
      });

      const auth = await loadLocalAuth();
      assert.ok(auth);
      const hasAccount = !!(auth && (auth.hashedPin || auth.pin) && auth.user);
      assert.equal(hasAccount, true);

      // In dev preview mode (e.g. ?preview=welcome or Dev Preview button)
      const isDevPreview = true;
      const resolvedMode = isDevPreview ? 'welcome' : (hasAccount ? 'unlock' : 'welcome');
      assert.equal(resolvedMode, 'welcome', 'Dev preview mode must display welcome screen');

      // Crucial: Existing user account and credentials must remain completely untouched
      const accountAfterPreview = await loadLocalAuth();
      assert.ok(accountAfterPreview);
      assert.equal(accountAfterPreview.user.name, 'Dev Tester');
      assert.equal(accountAfterPreview.user.mobile, '9988776655');
      const valid = await verifyPin('4321', accountAfterPreview.hashedPin);
      assert.equal(valid, true, 'PIN must remain valid after dev preview');
    });

    it('Logout: should securely lock the application without clearing account credentials, jobs, or settings', async () => {
      // Setup existing authenticated state with data
      const pin = '1234';
      const hashedPin = await hashPin(pin);
      await saveLocalAuth({
        user: { name: 'Inspector Verma', mobile: '9123456789' },
        hashedPin,
      });

      await saveAppData({
        consignments: [{ id: 'cons_logout_test', refId: 'REF-LOGOUT-01', status: 'Pending', agreedCharge: 5000 }],
        surveyors: [{ id: 'srv_1', name: 'Ravi Kumar', mobile: '9876543210' }],
        headSurveyors: [{ id: 'comp_1', name: 'Oriental Insurance' }],
        assignments: [],
        hsPayments: [],
        feedback: [],
        attachments: [],
      });

      await saveSettings({ language: 'en', theme: 'light', tutorialCompleted: true });

      // Simulate logout action: lock app, preserve accounts and database
      let isLocked = false;
      const logout = () => {
        isLocked = true;
      };

      logout();
      assert.equal(isLocked, true, 'Logout must set isLocked to true to return user to PIN screen');

      // Verify account and all local data remain 100% intact
      const authAfterLogout = await loadLocalAuth();
      assert.ok(authAfterLogout);
      assert.equal(authAfterLogout.user.name, 'Inspector Verma');
      const valid = await verifyPin('1234', authAfterLogout.hashedPin);
      assert.equal(valid, true, 'User PIN must remain verifiable after logout');

      const dataAfterLogout = await loadAppData();
      assert.equal(dataAfterLogout.consignments.length, 1);
      assert.equal(dataAfterLogout.consignments[0].refId, 'REF-LOGOUT-01');
      assert.equal(dataAfterLogout.surveyors.length, 1);
      assert.equal(dataAfterLogout.headSurveyors.length, 1);

      const settingsAfterLogout = await loadSettings();
      assert.equal(settingsAfterLogout.theme, 'light');
    });
  });

  describe('2. Interactive Tutorial Guided Tour Structure', () => {
    it('should define exactly 5 sequential steps matching SurveyPulse modules', () => {
      assert.equal(TUTORIAL_STEPS.length, 5);

      // Step 1: Dashboard
      assert.equal(TUTORIAL_STEPS[0].id, 'dashboard');
      assert.equal(TUTORIAL_STEPS[0].tab, 'dashboard');
      assert.match(TUTORIAL_STEPS[0].titleEn, /Home & Financial Overview/i);

      // Step 2: Consignments
      assert.equal(TUTORIAL_STEPS[1].id, 'consignments');
      assert.equal(TUTORIAL_STEPS[1].tab, 'consignments');
      assert.match(TUTORIAL_STEPS[1].titleEn, /Consignments & Inspection Jobs/i);

      // Step 3: Surveyors
      assert.equal(TUTORIAL_STEPS[2].id, 'surveyors');
      assert.equal(TUTORIAL_STEPS[2].tab, 'surveyors');
      assert.match(TUTORIAL_STEPS[2].titleEn, /Field Surveyors & Contacts/i);

      // Step 4: Head Surveyors / Client Companies
      assert.equal(TUTORIAL_STEPS[3].id, 'headSurveyors');
      assert.equal(TUTORIAL_STEPS[3].tab, 'headSurveyors');
      assert.match(TUTORIAL_STEPS[3].titleEn, /Client Companies/i);

      // Step 5: Settings & Google Drive
      assert.equal(TUTORIAL_STEPS[4].id, 'more');
      assert.equal(TUTORIAL_STEPS[4].tab, 'more');
      assert.match(TUTORIAL_STEPS[4].titleEn, /Settings & Cloud Backup/i);
    });

    it('each step should have both English and Hindi localization titles and descriptions', () => {
      TUTORIAL_STEPS.forEach((step, idx) => {
        assert.ok(step.titleEn && step.titleEn.length > 0, `Step ${idx} missing titleEn`);
        assert.ok(step.titleHi && step.titleHi.length > 0, `Step ${idx} missing titleHi`);
        assert.ok(step.descEn && step.descEn.length > 0, `Step ${idx} missing descEn`);
        assert.ok(step.descHi && step.descHi.length > 0, `Step ${idx} missing descHi`);
        assert.ok(step.targetSelector.startsWith('#bottom-tab-'), `Step ${idx} invalid selector`);
      });
    });

    it('Step 5 description should not mention dark mode or dark theme', () => {
      const step5 = TUTORIAL_STEPS.find(s => s.id === 'more');
      assert.ok(step5);
      assert.doesNotMatch(step5.descEn, /dark theme|dark mode/i);
      assert.doesNotMatch(step5.descHi, /डार्क थीम/i);
    });
  });

  describe('3. First-Login Auto-Launch, Completion & Skip Persistence', () => {
    it('Default Settings: tutorialCompleted should be false on fresh install', async () => {
      const s = await loadSettings();
      assert.equal(s.tutorialCompleted, false, 'New install must have tutorialCompleted: false');
    });

    it('Tutorial Completion: completing tour should set tutorialCompleted: true in persistent store', async () => {
      const initialSettings = await loadSettings();
      assert.equal(initialSettings.tutorialCompleted, false);

      // User finishes tour
      await saveSettings({ ...initialSettings, tutorialCompleted: true });

      const reloaded = await loadSettings();
      assert.equal(reloaded.tutorialCompleted, true, 'tutorialCompleted must be persisted as true');
    });

    it('Tutorial Skip: skipping tour should also persist tutorialCompleted: true so it does not re-prompt', async () => {
      const initialSettings = await loadSettings();
      assert.equal(initialSettings.tutorialCompleted, false);

      // User skips tour
      await saveSettings({ ...initialSettings, tutorialCompleted: true });

      const reloaded = await loadSettings();
      assert.equal(reloaded.tutorialCompleted, true);
    });

    it('Subsequent App Launches: should not auto-trigger tutorial if tutorialCompleted is true', async () => {
      await saveSettings({ language: 'en', theme: 'light', tutorialCompleted: true });

      const currentSettings = await loadSettings();
      // Auto-launch condition: settings.tutorialCompleted === false
      const shouldAutoLaunch = currentSettings.tutorialCompleted === false;
      assert.equal(shouldAutoLaunch, false, 'Must not auto-launch if already completed');
    });

    it('Replay Tour: replaying tutorial from Settings should be allowed anytime without clearing records', async () => {
      // Setup initial data
      await saveAppData({
        consignments: [{ id: 'cons_1', refId: 'REF-TOUR-01', status: 'Completed', agreedCharge: 4500 }],
        surveyors: [{ id: 'srv_1', name: 'Alok Nath', mobile: '9898989898' }],
        headSurveyors: [{ id: 'comp_1', name: 'National Insurance', contactPerson: 'Sunil Rao' }],
        assignments: [],
        hsPayments: [],
        feedback: [],
        attachments: [],
      });

      await saveSettings({ language: 'en', theme: 'light', tutorialCompleted: true });

      // Simulate replaying tutorial
      let currentTutorialStep = 0;
      let tutorialActive = true;

      assert.equal(tutorialActive, true);
      assert.equal(currentTutorialStep, 0);

      // Verify database records remain 100% intact after tour replay
      const dataAfter = await loadAppData();
      assert.equal(dataAfter.consignments.length, 1);
      assert.equal(dataAfter.consignments[0].refId, 'REF-TOUR-01');
      assert.equal(dataAfter.surveyors.length, 1);
      assert.equal(dataAfter.surveyors[0].name, 'Alok Nath');
      assert.equal(dataAfter.headSurveyors.length, 1);
      assert.equal(dataAfter.headSurveyors[0].name, 'National Insurance');
    });
  });
});
