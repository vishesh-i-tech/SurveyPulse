# Backup and Restore Guide — SurveyPulse

This document provides a comprehensive guide to the cryptographic backup and restore system in SurveyPulse, detailing data schemas, integrity verification, atomic rollback safety, and Google Drive cloud integration.

---

## 1. Architectural Principles

The backup subsystem in SurveyPulse adheres to strict data protection standards:

1. **User-Initiated Only**: Backups and restores are explicitly triggered by user action. No background cloud sync or unannounced network uploads occur.
2. **Device Independence**: Backups can be transferred or restored across Android devices or web browsers.
3. **Decoupled from Backend Sync**: Cloud backup files reside in Google Drive and operate independently of backend database synchronization.
4. **Credential Isolation**: Security credentials (PINs, password hashes, biometric keys, security questions/answers, and auth tokens) are strictly omitted from backups.
5. **Atomic Rollback Guarantee**: If any failure occurs during data restoration, the system automatically reverts to the pre-restore state, preventing partial or corrupt database writes.

---

## 2. Backup Payload Schema (v2)

Backups are exported in JSON format conforming to the SurveyPulse Schema Version 2 specification:

```json
{
  "app": "SurveyPulse",
  "format": "SurveyPulse-Drive-Backup",
  "version": "2.0.0",
  "schemaVersion": 2,
  "backupId": "sp_bck_1729221234_abc",
  "createdAt": "2026-10-19T20:00:00.000Z",
  "exportTimestamp": "2026-10-19T20:00:00.000Z",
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
    "headSurveyors": [],
    "consignments": [],
    "surveyors": [],
    "assignments": [],
    "hsPayments": [],
    "feedback": [],
    "attachments": []
  },
  "settings": {
    "language": "en",
    "theme": "light",
    "autoLockMinutes": 5,
    "uninstallProtection": false,
    "lastBackupDate": "2026-10-19T20:00:00.000Z"
  },
  "pendingOperations": []
}
```

---

## 3. Cryptographic Verification & Integrity Protection

Implemented in [`src/services/backupEngine.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/backupEngine.js):

### 3.1 Canonical JSON Serialization
Standard `JSON.stringify` does not guarantee key ordering across JavaScript engines. `canonicalizeJson()` recursively sorts object keys alphabetically before stringifying. This ensures that identical data produces an identical byte sequence and identical SHA-256 digest on any device.

### 3.2 SHA-256 Checksum Calculation
The checksum is calculated over the canonical serialized `data` block using the native Web Crypto API (`window.crypto.subtle.digest('SHA-256', ...)`):
- If even a single byte of the data block is modified or truncated, the computed checksum mismatches the header checksum.
- Corrupted payloads are rejected immediately with `IntegrityError` before local storage is touched.

---

## 4. Pre-Restore Safety Snapshot & Atomic Rollback

To prevent data corruption during restoration:

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Modal as GoogleDriveModal
    participant Engine as backupEngine.js
    participant Storage as Local Storage

    User->>Modal: Click "Restore"
    Modal->>Engine: validateBackupPayload(payload)
    Engine-->>Modal: Validation OK (Checksum & Schema Valid)
    Modal->>User: Display Side-by-Side Record Comparison
    User->>Modal: Confirm "Yes, Restore My Data"
    Modal->>Engine: executeRestoreWithRollback(payload, storageAdapter)
    Engine->>Storage: Create Safety Snapshot (surveypulse_pre_restore_safety_snapshot)
    Engine->>Storage: Write Restored Data, Settings & Pending Queue
    alt Write Error Occurs (Quota Exceeded / I/O Failure)
        Engine->>Storage: Restore Pre-Restore Snapshot
        Engine-->>Modal: Restore Failed — Rollback Complete, No Data Lost
    else Write Succeeded
        Engine->>Storage: Delete Safety Snapshot
        Engine-->>Modal: Restore Verified Successfully
    end
```

1. **Safety Snapshot**: A complete backup of the active device database (`surveypulse_local_db_v2`), application settings (`surveypulse_app_settings_v2`), and offline sync queue (`surveypulse_sync_queue`) is captured in `surveypulse_pre_restore_safety_snapshot`.
2. **Atomic Rollback**: If an exception occurs midway during writing, the transaction aborts and the pre-restore snapshot is automatically restored.
3. **Commit Cleanup**: Only upon verified completion is the temporary snapshot deleted.

---

## 5. Google Drive Integration (`appDataFolder`)

Implemented in [`src/services/googleDriveService.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/googleDriveService.js):

- **Scope**: Uses `https://www.googleapis.com/auth/drive.appdata` exclusively.
- **Hidden Storage**: Backup files are stored in Google Drive's hidden application folder (`appDataFolder`). They do not clutter the user's regular Google Drive directory and cannot be accidentally deleted by casual file browsing.
- **Upload Strategy**:
  - Files under 5 MB: Standard multipart upload.
  - Files over 5 MB: Resumable chunked upload.
- **Safe Pruning**: Older backups beyond the retention limit (3 backups) are only removed *after* the new upload is completed and verified by Google Drive API.

---

## 6. Conflict Resolution for Restored Pending Operations

When restoring pending mutations that were queued offline before backup:

1. **Duplicate Prevention (`findDuplicateServerRecord`)**:
   - Restored create actions (`isNew: true`) are matched against existing records on the server using natural unique keys (`ref_id`, mobile number, company name).
   - If a duplicate exists on the server, duplicate creation is aborted, the local ID is mapped to the server ID, and the queue item is dismissed.
2. **Server Timestamp Precedence (`isServerRecordNewer`)**:
   - If `serverRecord.updated_at > restoredMutation.timestamp`, the server holds newer data. The stale restored mutation is safely discarded from the queue to prevent server regression.

---

## 7. Google Cloud Console Configuration

To enable Google Drive backup in your deployed app:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Under **APIs & Services > Library**, enable **Google Drive API**.
3. Under **OAuth consent screen**:
   - Select User Type: External.
   - Add scope: `https://www.googleapis.com/auth/drive.appdata`.
4. Under **Credentials**, create:
   - **Web OAuth Client ID**: Add authorized JavaScript origin `https://surveypulse.vercel.app` (and `http://localhost:5173` for dev). Add the Client ID to `.env.local` as `VITE_GOOGLE_CLIENT_ID`.
   - **Android OAuth Client ID**: Set package name `com.surveypulse.app` and SHA-1 certificate fingerprint `E1:32:2E:24:F2:4B:45:89:E5:F6:17:2A:30:A4:EF:1A:27:80:AD:6D`.
