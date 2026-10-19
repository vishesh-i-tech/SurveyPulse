# Testing Guide — SurveyPulse

This document details the test framework, execution instructions, mock strategies, and verified test suites for SurveyPulse.

---

## 1. Test Framework Overview

SurveyPulse uses the **Node.js Native Test Runner** (`node --test`), introduced in Node.js 18+. This eliminates external test runner dependencies (e.g., Jest or Mocha), resulting in fast, zero-configuration test runs without transpilation overhead.

### Running the Entire Test Suite
```bash
npm test
```
Under the hood, this executes:
```bash
node --test tests/**/*.test.js
```

### Running an Individual Test Suite
To run a specific test file, pass the relative path:
```bash
node --test tests/backupEngine.test.js
node --test tests/finalBrandingAndAuth.test.js
node --test tests/phase6NativeAuth.test.js
```

---

## 2. Test Architecture & Mocking Principles

Because SurveyPulse integrates native Android Capacitor plugins and browser-specific APIs (Web Crypto, `localStorage`, `window.google`), tests utilize isolated mock adapters:

1. **Storage Mock Adapter**: Provides in-memory key-value storage mimicking `@capacitor/preferences` and browser `localStorage`.
2. **Web Crypto Mock Adapter**: Uses Node.js `node:crypto` (`createHash('sha256')`) to simulate `window.crypto.subtle.digest` in Node.js test environments.
3. **Google Drive API Mock**: Intercepts REST calls to `https://www.googleapis.com` and `https://accounts.google.com` to validate multipart upload formatting, query parameters, and error handling without external network calls.
4. **Capacitor Plugin Mock**: Simulates `Capacitor.isNativePlatform()` and plugin bridge calls (`GoogleDriveAuth`, `ContactPicker`, `NativeBiometric`).

---

## 3. Verified Test Suites (93 Passing Tests)

As of October 2026, all **93 automated tests** pass cleanly across the following test suites:

### 1. Cryptographic Backup Engine ([`tests/backupEngine.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/backupEngine.test.js)) — 10 Tests
- Canonical JSON serialization invariant to key insertion order.
- Clean handling of empty databases.
- Complete entity and inspection photo preservation (`dataUrl`).
- Security verification confirming complete omission of PINs, password hashes, and tokens.
- Offline queue merge without duplicates.
- Corrupted payload rejection with `IntegrityError`.
- Incompatible future schema version rejection with `UnsupportedSchemaError`.
- Seamless import of legacy v1 `.surveybackup` payloads.
- Verified rollback on simulated database write failure.
- Verified atomic commit and safety snapshot cleanup.

### 2. Google Drive Cloud Subsystem ([`tests/googleDriveService.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/googleDriveService.test.js)) — 11 Tests
- `appDataFolder` query generation and token authorization headers.
- Multipart MIME boundary formatting for files under 5 MB.
- Resumable upload chunking for large backup archives (> 5 MB).
- Error handling on HTTP 401 token expiry and HTTP 403 quota limits.
- Safe backup pruning (guaranteeing existing backups remain untouched if new upload fails).

### 3. Backup & Restore UI Integration ([`tests/backupUIIntegration.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/backupUIIntegration.test.js)) — 9 Tests
- Verification of account status and connect/disconnect states.
- Backup listing and date formatting.
- Pre-restore confirmation modal side-by-side count comparison.
- Overwrite warning dialog confirmation and cancellation handling.

### 4. Offline Continuity & Conflict Resolution ([`tests/phase5OfflineAndConflict.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/phase5OfflineAndConflict.test.js)) — 13 Tests
- Multi-tier local storage fallback hierarchy.
- Offline sync queue enqueueing, dequeuing, and state transitions.
- Duplicate prevention using natural keys (`findDuplicateServerRecord`).
- Stale update protection against newer server records (`isServerRecordNewer`).
- Recovery of pending offline mutations across device restarts.

### 5. Native Android Google OAuth Bridge ([`tests/phase6NativeAuth.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/phase6NativeAuth.test.js)) — 12 Tests
- Platform detection routing (native Google Play Services vs web GIS popup).
- Native bridge method invocations on `GoogleDriveAuth`.
- In-memory volatile token management and automatic expiration checking.
- Token revocation and disconnect cleanup.

### 6. App Startup & Auth Routing ([`tests/appStartupAuth.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/appStartupAuth.test.js)) — 3 Tests
- Direct PIN unlock routing for existing registered users without showing Welcome screens.
- Clean routing to Welcome screen on first application launch.
- Session auto-lock after configured inactivity timeout.

### 7. Job Quick Complete Workflow ([`tests/jobQuickComplete.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/jobQuickComplete.test.js)) — 3 Tests
- Fast one-tap job status completion transition.
- Timestamp and completion notes persistence.
- Immediate sync queue dispatch.

### 8. Contact Picker Bridge ([`tests/contactPicker.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/contactPicker.test.js)) — 10 Tests
- Native Android system intent dispatch (`Intent.ACTION_PICK`).
- Phone number formatting and sanitization (stripping spaces, brackets, preserving `+`).
- User cancellation handling (`{ cancelled: true }`).
- Graceful web fallback modal behavior.

### 9. Onboarding & Interactive Tutorial ([`tests/onboardingAndTutorial.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/onboardingAndTutorial.test.js)) — 13 Tests
- Tutorial step progression, skipping, and completion flags.
- First-time user preference persistence.
- Bilingual localization key parity.

### 10. Final Branding & Authentication UI ([`tests/finalBrandingAndAuth.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/finalBrandingAndAuth.test.js)) — 9 Tests
- SurveyPulse brand asset verification (dimensions, logo files, launcher icons).
- Welcome screen layout and feature highlight cards.
- Mobile sign-in screen input validation and navigation.
- Dedicated PIN unlock screen without "Back to Welcome" button.
