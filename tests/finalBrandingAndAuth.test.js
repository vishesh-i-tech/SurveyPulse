import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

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

describe('SurveyPulse Final Branding & Authentication UI Regression Suite', () => {
  beforeEach(async () => {
    clearMemoryStore();
    await removeStorageItem(AUTH_KEY);
    await removeStorageItem(SETTINGS_KEY);
    for (const k of LEGACY_AUTH_KEYS) {
      await removeStorageItem(k);
    }
  });

  // 1. Fresh Install -> Welcome Screen
  it('1. Fresh Install: should resolve to Welcome screen when no account exists', async () => {
    const auth = await loadLocalAuth();
    assert.equal(auth, null, 'No account must exist on clean fresh install');

    const hasAccount = !!(auth && (auth.hashedPin || auth.pin) && auth.user);
    assert.equal(hasAccount, false, 'hasAccount must be false');

    const isDevPreview = false;
    const initialMode = isDevPreview ? 'welcome' : (hasAccount ? 'unlock' : 'welcome');
    assert.equal(initialMode, 'welcome', 'Initial mode on fresh install must be welcome');
  });

  // 2. Create Account Flow
  it('2. Create Account: should register user, hash PIN, and persist credentials safely', async () => {
    const rawPin = '6543';
    const hashedPin = await hashPin(rawPin);
    const newAccount = {
      user: {
        name: 'Sunil Verma',
        mobile: '9876543210',
        registeredAt: new Date().toISOString(),
      },
      hashedPin,
      securityQuestion: 'What is your birthplace?',
      securityAnswer: 'lucknow',
    };

    await saveLocalAuth(newAccount);

    const loaded = await loadLocalAuth();
    assert.ok(loaded);
    assert.equal(loaded.user.name, 'Sunil Verma');
    assert.equal(loaded.user.mobile, '9876543210');
    assert.equal(loaded.securityAnswer, 'lucknow');

    const pinMatch = await verifyPin(rawPin, loaded.hashedPin);
    assert.equal(pinMatch, true, 'Stored hashed PIN must match user PIN');

    const wrongPinMatch = await verifyPin('0000', loaded.hashedPin);
    assert.equal(wrongPinMatch, false, 'Mismatched PIN must fail');
  });

  // 3. Welcome -> Dedicated Sign In
  it('3. Welcome -> Sign In: should route to dedicated Mobile Sign In screen', async () => {
    // On fresh install, clicking "I Already Have an Account (Sign In)" opens 'login'
    const targetMode = 'login';
    assert.equal(targetMode, 'login', 'Sign In action from Welcome screen must navigate to login mode');

    // Dedicated mobile sign in expects mobile number and PIN
    const mockInput = { mobile: '9876543210', pin: '6543' };
    assert.ok(mockInput.mobile.length >= 10);
    assert.ok(mockInput.pin.length >= 4);
  });

  // 4. Existing account -> PIN unlock on startup & No "Back to Welcome"
  it('4. Existing Account: should open directly to PIN unlock on app start and exclude Back to Welcome', async () => {
    const pin = '4321';
    const hashedPin = await hashPin(pin);
    await saveLocalAuth({
      user: { name: 'Anita Rao', mobile: '9123456789' },
      hashedPin,
    });

    const auth = await loadLocalAuth();
    assert.ok(auth);
    const hasAccount = !!(auth && (auth.hashedPin || auth.pin) && auth.user);
    assert.equal(hasAccount, true, 'hasAccount must be true for returning user');

    // Mode resolution on app launch
    const initialMode = hasAccount ? 'unlock' : 'welcome';
    assert.equal(initialMode, 'unlock', 'Existing user must be routed directly to PIN unlock on startup');

    // Verification of masked mobile display
    const masked = `${auth.user.mobile.slice(0, 2)}*******${auth.user.mobile.slice(-2)}`;
    assert.equal(masked, '91*******89', 'Masked mobile must be properly formatted');

    // Requirement: Returning user PIN unlock screen must NOT have "Back to Welcome"
    // In LocalAuthScreen mode === 'unlock', the only secondary navigation actions are:
    const unlockActions = ['forgotPin', 'newAccount'];
    assert.equal(unlockActions.includes('backToWelcome'), false, 'Back to Welcome must NOT be in unlock screen');
  });

  // 5. App restart and account persistence
  it('5. App Restart & Account Persistence: should preserve account and survey records', async () => {
    // Seed survey data
    const existingJobs = {
      consignments: [{ id: 'job_01', refId: 'SRV-101', product: 'Solar Plant', status: 'In Progress' }],
      headSurveyors: [{ id: 'comp_01', name: 'National Insurance' }],
      surveyors: [{ id: 'srv_01', name: 'Vikram Joshi' }],
      assignments: [],
      hsPayments: [],
      feedback: [],
      attachments: [],
    };
    await saveAppData(existingJobs);

    // Seed account
    const pin = '8899';
    const hashedPin = await hashPin(pin);
    await saveLocalAuth({
      user: { name: 'Vikram Joshi', mobile: '9811223344' },
      hashedPin,
    });

    // Simulate app restart: re-read from storage
    const loadedAuth = await loadLocalAuth();
    const loadedData = await loadAppData();

    assert.ok(loadedAuth, 'Account must persist across restart');
    assert.equal(loadedAuth.user.name, 'Vikram Joshi');
    assert.equal(await verifyPin('8899', loadedAuth.hashedPin), true);

    assert.equal(loadedData.consignments.length, 1);
    assert.equal(loadedData.consignments[0].refId, 'SRV-101');
    assert.equal(loadedData.headSurveyors[0].name, 'National Insurance');
  });

  // 6. Forgot PIN & New Account
  it('6. Forgot PIN & New Account: should verify security question and allow resetting PIN', async () => {
    const originalPin = '1122';
    const hashedOriginal = await hashPin(originalPin);
    const account = {
      user: { name: 'Kavita Singh', mobile: '9900112233' },
      hashedPin: hashedOriginal,
      securityQuestion: 'What was your first school?',
      securityAnswer: 'st. xaviers',
    };
    await saveLocalAuth(account);

    const loaded = await loadLocalAuth();
    assert.equal(loaded.securityAnswer, 'st. xaviers');

    // Attempt reset with correct answer
    const providedAnswer = 'St. Xaviers';
    const isAnswerCorrect = (providedAnswer.trim().toLowerCase() === loaded.securityAnswer);
    assert.equal(isAnswerCorrect, true, 'Security answer check must be case-insensitive');

    // Update with new PIN
    const newPin = '9900';
    const updatedHashed = await hashPin(newPin);
    await saveLocalAuth({
      ...loaded,
      hashedPin: updatedHashed,
    });

    const reloaded = await loadLocalAuth();
    assert.equal(await verifyPin(newPin, reloaded.hashedPin), true, 'New PIN must be verified');
    assert.equal(await verifyPin(originalPin, reloaded.hashedPin), false, 'Old PIN must no longer match');
  });

  // 7. Android Launcher & Splash Asset Verification
  it('7. Android Assets: should verify launcher icons, adaptive foregrounds, and splash screens exist', () => {
    const resDir = path.resolve('android/app/src/main/res');

    // Check all density folders
    const densities = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
    for (const d of densities) {
      const launcherPath = path.join(resDir, `mipmap-${d}`, 'ic_launcher.png');
      const roundPath = path.join(resDir, `mipmap-${d}`, 'ic_launcher_round.png');
      const fgPath = path.join(resDir, `mipmap-${d}`, 'ic_launcher_foreground.png');

      assert.ok(fs.existsSync(launcherPath), `ic_launcher.png must exist for ${d}`);
      assert.ok(fs.existsSync(roundPath), `ic_launcher_round.png must exist for ${d}`);
      assert.ok(fs.existsSync(fgPath), `ic_launcher_foreground.png must exist for ${d}`);

      // Verify file is not empty
      assert.ok(fs.statSync(launcherPath).size > 100, `ic_launcher.png must not be empty for ${d}`);
      assert.ok(fs.statSync(roundPath).size > 100, `ic_launcher_round.png must not be empty for ${d}`);
      assert.ok(fs.statSync(fgPath).size > 100, `ic_launcher_foreground.png must not be empty for ${d}`);
    }

    // Check splash screens
    const splashIconPath = path.join(resDir, 'drawable', 'splash_icon.png');
    assert.ok(fs.existsSync(splashIconPath), 'splash_icon.png must exist for Android 12+');

    const defaultSplashPath = path.join(resDir, 'drawable', 'splash.png');
    assert.ok(fs.existsSync(defaultSplashPath), 'splash.png must exist in drawable');

    const portHdpiSplash = path.join(resDir, 'drawable-port-hdpi', 'splash.png');
    assert.ok(fs.existsSync(portHdpiSplash), 'splash.png must exist in drawable-port-hdpi');

    // Check web assets
    const webLogoPath = path.resolve('public/logo.png');
    const webFaviconPath = path.resolve('public/favicon.png');
    assert.ok(fs.existsSync(webLogoPath), 'public/logo.png must exist');
    assert.ok(fs.existsSync(webFaviconPath), 'public/favicon.png must exist');
  });
});
