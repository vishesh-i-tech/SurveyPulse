# SurveyPulse — Architecture & Technical Specifications

This document describes the high-level architecture, local-first storage design, synchronization separation, and the cryptographic backup and restore system of SurveyPulse.

---

## 1. Architectural Overview

SurveyPulse is an offline-first survey and consignment management application built for field surveyors, administrators, and inspection contractors.

```mermaid
graph TD
    UI[React 18 SPA / Mobile UI] --> LocalAuth[LocalAuthContext\nPIN & Biometrics]
    UI --> LocalDB[localDb.js\nPrimary Source of Truth]
    UI --> BackupEng[backupEngine.js\nIntegrity & Rollback]
    
    subgraph "Device-Local Persistence"
        LocalDB --> CapPref[Capacitor Preferences\nAndroid SharedPreferences]
        LocalDB --> LocalStorage[Browser localStorage\nFallback]
    end

    subgraph "Cryptographic Backup Subsystem"
        BackupEng --> SHA256[Web Crypto API\nSHA-256 Checksum]
        BackupEng --> Rollback[Safety Snapshot\nPre-Restore Rollback]
        BackupEng --> DriveService[Google Drive Service\nappDataFolder - Phase 3]
    end

    subgraph "Backend Synchronization (Isolated from Drive)"
        UI --> SyncMgr[syncManager.js\nOptimistic Updates]
        SyncMgr --> OfflineQueue[offlineStorage.js\nsurveypulse_sync_queue]
        OfflineQueue --> REST[Express Backend API :5000]
        REST --> Supabase[(Supabase PostgreSQL / Fallback DB)]
    end
```

### Key Principles
1. **Device-Local Storage as Source of Truth**: All operational queries, job logs, surveyor records, payments, and inspection attachments reside in local device memory first.
2. **Offline Continuity**: The app functions 100% offline without requiring internet or server connections.
3. **Decoupled Backup & Cloud Synchronization**: Google Drive backup/restore is user-initiated and operates independently of backend database synchronization.
4. **Data Safety & Least Privilege**: Cloud backups never contain credentials (PINs, password hashes, security answers, or auth tokens).

---

## 2. Hardened Backup & Restore Subsystem (Phase 2)

The core backup subsystem is implemented in [`src/services/backupEngine.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/backupEngine.js) and coordinated via [`src/services/localDb.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/localDb.js).

### 2.1 Backup Payload Schema (v2)

```json
{
  "app": "SurveyPulse",
  "format": "SurveyPulse-Drive-Backup",
  "version": "2.0.0",
  "schemaVersion": 2,
  "backupId": "sp_bck_1729221234_abc",
  "createdAt": "2026-10-18T02:40:00.000Z",
  "exportTimestamp": "2026-10-18T02:40:00.000Z",
  "user": {
    "name": "Vikram Mehta",
    "mobile": "9820198201",
    "registeredAt": "2026-09-01T10:00:00.000Z"
  },
  "stats": {
    "consignmentsCount": 12,
    "surveyorsCount": 5,
    "companiesCount": 3,
    "assignmentsCount": 12,
    "paymentsCount": 6,
    "attachmentsCount": 8,
    "pendingOperationsCount": 2
  },
  "integrity": {
    "algorithm": "SHA-256",
    "checksum": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  },
  "data": {
    "headSurveyors": [...],
    "consignments": [...],
    "surveyors": [...],
    "assignments": [...],
    "hsPayments": [...],
    "feedback": [...],
    "attachments": [...]
  },
  "settings": {
    "language": "en",
    "theme": "light",
    "autoLockMinutes": 5,
    "uninstallProtection": false,
    "lastBackupDate": "2026-10-18T02:40:00.000Z"
  },
  "pendingOperations": [...]
}
```

### 2.2 Canonical JSON Serialization & SHA-256 Integrity
Standard `JSON.stringify` does not guarantee key ordering across JavaScript engines. `canonicalizeJson()` recursively sorts object keys:
1. Object keys are sorted alphabetically before stringifying.
2. Undefined properties are omitted in conformance with JSON standards.
3. The cryptographic digest is generated via the native Web Crypto API (`window.crypto.subtle.digest('SHA-256', ...)`).
4. Any byte-level modification of the core data block causes a checksum mismatch and immediate rejection before local records are touched.

### 2.3 Strict Credential Stripping
Under **Rule 5** of the workspace collaboration rules:
* `hashedPin`, `securityQuestion`, `securityAnswer`, and `authToken` are stripped during export.
* On restore onto a new device, device security remains strictly local. The user retains or creates their local PIN independently on the device.

### 2.4 Pre-Restore Safety Snapshot & Atomic Rollback
To prevent data loss:
1. **Safety Snapshot**: A complete snapshot of the active device database (`surveypulse_local_db_v2`), settings (`surveypulse_app_settings_v2`), and offline sync queue (`surveypulse_sync_queue`) is captured to `surveypulse_pre_restore_safety_snapshot`.
2. **Validation Barrier**: Checksum, schema version, and structure are validated before any active storage writes occur.
3. **Atomic Rollback**: If a storage write fails midway (e.g. disk quota exceeded, OS error), the transaction is aborted and the pre-restore snapshot is restored.
4. **Cleanup**: Upon verified write completion, the temporary safety snapshot is removed.

### 2.5 Duplicate Prevention for Restored Pending Operations
* Restored offline sync operations (`pendingOperations`) are merged into `surveypulse_sync_queue`.
* Items with existing queue IDs are deduplicated.
* Restored items are tagged with `restoredFromBackup: true` and `restoredAt` to avoid duplicate server execution.

### 2.6 Backward Compatibility
* Legacy `.surveybackup` files (v1 format without an `integrity` block or schema version) are recognized and validated safely.
* Missing collections are defaulted to empty arrays.
* New exports include backward-compatible `exportTimestamp` and `app: "SurveyPulse"` fields.

---

## 3. Testing & Verification

The test suite is located in [`tests/backupEngine.test.js`](file:///d:/TECH/survey%20pulse%20APK/tests/backupEngine.test.js) and executed via Node.js native test runner:

```powershell
npm test
```

### Verified Test Cases
1. `canonicalizeJson`: Deterministic serialization invariant to key insertion order.
2. `createBackupPayload`: Clean handling of empty databases.
3. `createBackupPayload`: Complete entity and inspection photo preservation (`dataUrl`).
4. `createBackupPayload`: Security verification confirming complete omission of PINs, password hashes, and tokens.
5. `mergePendingOperations`: Offline queue merge without duplicates.
6. `validateBackupPayload`: Corrupted payload rejection with `IntegrityError`.
7. `validateBackupPayload`: Incompatible future schema version rejection with `UnsupportedSchemaError`.
8. `validateBackupPayload`: Seamless import of legacy v1 `.surveybackup` payloads.
9. `executeRestoreWithRollback`: Verified rollback on simulated database write failure.
10. `executeRestoreWithRollback`: Verified atomic commit and safety snapshot cleanup.

---

## 4. Google Drive Subsystem (Phase 3)

The Google Drive cloud subsystem is implemented in [`src/services/googleDriveService.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/googleDriveService.js).

### 4.1 Security & Principle of Least Privilege
* **Scope**: Uses `https://www.googleapis.com/auth/drive.appdata` exclusively.
* **Storage Location**: Files are stored in Google Drive's hidden, private `appDataFolder`.
* **Tamper Protection**: Users browsing their standard Google Drive web interface cannot view, alter, or accidentally delete SurveyPulse backup files.
* **Sanitized Logs**: OAuth access tokens are held in-memory with automatic expiration tracking and are never logged, stored in local storage, or embedded in error messages.

### 4.2 Multi-Platform Authentication Strategy
1. **Web Environment (Vite SPA)**:
   * Uses Google Identity Services (GIS) Web SDK (`https://accounts.google.com/gsi/client`).
   * Explicit, user-initiated click initiates `google.accounts.oauth2.initTokenClient` requesting an access token via Google's secure popup without full-page reloads.
2. **Capacitor Android Environment**:
   * Google prohibits OAuth 2.0 in embedded WebViews (`disallowed_useragent`).
   * `googleDriveService` provides a pluggable token adapter (`setTokenProvider`) allowing native Google Play Services authentication on Android (via `@codetrix-studio/capacitor-google-auth` or system browser custom tabs) without WebView restrictions.

### 4.3 REST API v3 Integration
* **Listing**: `GET https://www.googleapis.com/drive/v3/files?spaces=appDataFolder`
* **Upload**:
  * **Multipart Upload** (`POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`) for payloads under 5 MB.
  * **Resumable Upload** (`POST https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable`) for large payloads exceeding 5 MB.
* **Download**: `GET https://www.googleapis.com/drive/v3/files/{id}?alt=media`
* **Safe Pruning Guarantee**: When uploading a new backup, existing cloud backups are preserved until the replacement upload has completed and been verified by Drive. If upload fails, previous backups remain completely untouched.
* **Local Data Invariance**: Cloud uploads are strictly read-only and never mutate local application records.

### 4.4 Google Cloud Console Configuration Guide
To enable Google Drive backup in production or development:
1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project (e.g., `SurveyPulse`).
2. Navigate to **APIs & Services > Library** and enable **Google Drive API**.
3. Go to **APIs & Services > OAuth consent screen**:
   * User Type: External.
   * Add Scope: `https://www.googleapis.com/auth/drive.appdata`.
4. Go to **APIs & Services > Credentials** and create **OAuth 2.0 Client IDs**:
   * **Web Application**: Add Authorized JavaScript origins:
     * `http://localhost:5173` (Local development)
     * Production domain (e.g. `https://surveypulse.app`)
   * **Android**: Set package name to `com.surveypulse.app` and add your signing keystore SHA-1 fingerprint.
5. Add the Web Client ID to your `.env.local`:
   ```env
   VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   ```

---

## 5. Backup & Restore User Interface (Phase 4)

The user-facing Backup & Restore interface is integrated into the existing Settings / More screen via [`src/components/backup/GoogleDriveModal.jsx`](file:///d:/TECH/survey%20pulse%20APK/src/components/backup/GoogleDriveModal.jsx).

### 5.1 Architecture & Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant MoreScreen as MoreScreen (App.jsx)
    participant UI as GoogleDriveModal
    participant Drive as googleDriveService.js
    participant Engine as backupEngine.js
    participant Local as localDb / Preferences

    User->>MoreScreen: Tap "Google Drive Backup & Restore"
    MoreScreen->>UI: Open Modal Sheet
    UI->>Drive: getConnectedAccount()
    alt Not Connected
        User->>UI: Click "Connect Google Account"
        UI->>Drive: connectGoogleAccount() [GIS / Native Adapter]
        Drive-->>UI: Sanitize & return account { name, email, picture }
    end
    UI->>Drive: listBackups()
    Drive-->>UI: Return appDataFolder files list

    rect rgb(240, 248, 255)
    note over User,Local: Manual Backup Flow
    User->>UI: Click "Back Up to Drive Now"
    UI->>Drive: performDriveBackup({ storageAdapter })
    Drive->>Local: loadAppData() [Read-only]
    Drive->>Engine: createBackupPayload() [Canonical SHA-256]
    Drive->>Drive: uploadBackup() [Multipart / Resumable]
    Drive->>Drive: Prune older backups (> 3) safely after verified upload
    Drive->>Local: saveSettings({ lastBackupDate })
    Drive-->>UI: Backup complete with record statistics
    UI-->>User: Display success banner & refresh list
    end

    rect rgb(255, 250, 240)
    note over User,Local: Restore Flow with Rollback Protection
    User->>UI: Click "Restore" on backup item
    UI->>Drive: downloadBackup(fileId)
    Drive->>Engine: validateBackupPayload() [Checksum & Schema check]
    UI-->>User: Show Pre-Restore Confirmation & Comparison Table
    User->>UI: Explicit Click "Yes, Restore My Data"
    UI->>Drive: restoreFromDriveBackup(fileId, appStorageAdapter)
    Drive->>Engine: executeRestoreWithRollback(payload, adapter)
    Engine->>Local: setSnapshot("pre_restore_safety_snapshot")
    Engine->>Local: Commit restored records, settings, and sync queue
    alt Write Error Occurs
        Engine->>Local: Rollback immediately to pre-restore snapshot
        Engine-->>UI: Restore failed, local records preserved intact
    else Write Succeeded
        Engine->>Local: removeSnapshot("pre_restore_safety_snapshot")
        Engine-->>UI: Restore verified successfully
    end
    UI->>MoreScreen: ctx.reloadData()
    UI-->>User: Success feedback
    end
```

### 5.2 Key Features & Data Safety Safeguards
1. **Sanitized Authentication**:
   - Access tokens are strictly in-memory and are never rendered to UI elements or stored in localStorage.
   - Profile information (name, email, picture) is displayed when reliably provided by Google.
   - Clear disconnect action purges tokens from memory and revokes them with Google where supported.
2. **Strictly User-Initiated**:
   - No background sync or automatic cloud upload triggers. Every backup is explicitly initiated by the user.
3. **Pre-Restore Validation & Comparison**:
   - The cloud file is pre-downloaded and verified with SHA-256 checksum *before* displaying the confirmation sheet.
   - An itemized side-by-side comparison table displays current local counts versus incoming backup counts (Jobs, Surveyors, Companies, Inspection Photos).
   - Prominent overwrite warning clarifies that local data will be replaced.
4. **Safety Snapshot & Rollback Guarantee**:
   - `surveypulse_pre_restore_safety_snapshot` is captured before any write.
   - If an error occurs, the snapshot is restored and verified, guaranteeing zero data loss.
5. **Bilingual Localization (English & Hindi)**:
   - Every label, button, status message, comparison header, empty state, and warning has 100% key parity in both English and Hindi via [`src/utils/i18n.js`](file:///d:/TECH/survey%20pulse%20APK/src/utils/i18n.js).
6. **Offline & Concurrency Guards**:
   - Real-time `navigator.onLine` monitoring displays an offline notice and disables cloud operations when offline.
   - Concurrency locks prevent racing backups and restores.


