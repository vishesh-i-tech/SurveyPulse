# Project Architecture — SurveyPulse

This document describes the high-level architecture, local-first storage design, synchronization separation, data models, and native Android plugin integrations in SurveyPulse.

---

## 1. Architectural Overview

SurveyPulse is an offline-first survey and consignment management application built for field surveyors, inspection contractors, and administrators.

```mermaid
graph TD
    UI[React 18 SPA / Mobile UI] --> LocalAuth[LocalAuthContext\nPIN & Biometrics]
    UI --> LocalDB[localDb.js\nPrimary Source of Truth]
    UI --> BackupEng[backupEngine.js\nIntegrity & Rollback]

    subgraph "Device-Local Persistence"
        LocalDB --> CapPref[Capacitor Preferences\nAndroid SharedPreferences]
        LocalDB --> LocalStorage[Browser localStorage\nFallback]
        LocalDB --> MemoryStore[In-Memory Map\nHeadless Testing]
    end

    subgraph "Cryptographic Backup Subsystem"
        BackupEng --> SHA256[Web Crypto API\nSHA-256 Checksum]
        BackupEng --> Rollback[Safety Snapshot\nPre-Restore Rollback]
        BackupEng --> DriveService[Google Drive Service\nappDataFolder Subsystem]
    end

    subgraph "Backend Synchronization (Decoupled from Drive)"
        UI --> SyncMgr[syncManager.js\nOptimistic Updates]
        SyncMgr --> OfflineQueue[offlineStorage.js\nsurveypulse_sync_queue]
        OfflineQueue --> REST[Express Backend API :5000]
        REST --> Supabase[(Supabase PostgreSQL / Cloud DB)]
    end
```

### Core Architecture Principles
1. **Device-Local Storage as Source of Truth**: All operational queries, job records, surveyor lists, payments, and inspection attachments reside in local device memory first.
2. **Offline Continuity**: The app functions 100% offline without requiring internet or server connections.
3. **Decoupled Backup & Cloud Synchronization**: Google Drive backup/restore is user-initiated and operates independently of backend database synchronization.
4. **Data Safety & Least Privilege**: Cloud backups never contain credentials (PINs, password hashes, security answers, or auth tokens).

---

## 2. Multi-Tier Local Storage Hierarchy

Local persistence in [`src/services/localDb.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/localDb.js) and [`src/services/offlineStorage.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/offlineStorage.js) implements a resilient 3-tier fallback architecture:

| Tier | Implementation | Target Platform | Description |
| :--- | :--- | :--- | :--- |
| **Tier 1 (Primary Native)** | Capacitor Preferences (`@capacitor/preferences`) | Android Devices | Direct access to native Android `SharedPreferences`. Survives web cache clearances. |
| **Tier 2 (Browser Fallback)** | Browser `localStorage` | Web / Desktop Browser | High-speed, synchronous browser storage used during web development and preview. |
| **Tier 3 (In-Memory)** | `Map<string, string>` | Headless Tests & Node.js | Memory-backed fallback used in automated test environments when browser storage is unavailable. |

---

## 3. Data Entities & Schema Models

SurveyPulse manages six primary entity collections stored under `surveypulse_local_db_v2`:

1. **Consignments (`consignments`)**: Represents survey inspection jobs. Contains reference number (`ref_id`), insured company name, vehicle/asset details, inspection date, surveyor assigned, inspection status (`pending`, `completed`, `cancelled`), and fee amounts.
2. **Surveyors (`surveyors`)**: Field surveyor directory. Contains surveyor full name, mobile phone number, email address, assigned territory/city, active status, and bank payment details.
3. **Companies (`companies`)**: Insurer or client corporate accounts. Contains company name, contact person, billing details, and active job count.
4. **Assignments (`assignments`)**: Mapping records linking surveyors to consignments. Contains assignment date, scheduled visit times, inspection notes, and payable amounts.
5. **Payments (`hsPayments`)**: Ledger records of compensation paid to surveyors. Contains payment transaction ID, amount, payment mode (Cash, UPI, Bank Transfer), date, and reference notes.
6. **Attachments (`attachments`)**: Site inspection photographs, vehicle damage evidence, and signed inspection reports stored as compressed base64 image data strings.

---

## 4. Native Capacitor Android Plugins

SurveyPulse features custom native Android Capacitor plugins bridging Android platform APIs with web JavaScript code.

### 4.1 Contact Picker Plugin (`ContactPickerPlugin.java`)
- **Location**: [`android/app/src/main/java/com/surveypulse/app/ContactPickerPlugin.java`](file:///d:/TECH/survey%20pulse%20APK/android/app/src/main/java/com/surveypulse/app/ContactPickerPlugin.java)
- **Service Bridge**: [`src/services/contactPickerService.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/contactPickerService.js)
- **Zero-Permission Design**: Instead of requesting broad, dangerous `READ_CONTACTS` runtime permissions, the plugin triggers Android's system contact picker intent (`Intent.ACTION_PICK`).
- **Privacy Guarantee**: Android delegates selection to the system Contacts app. The application only receives read access to the specific contact picked by the user, returning `{ name, phoneNumber }`.
- **Web Fallback**: On non-native web platforms, `contactPickerService.js` detects the environment and provides a graceful manual input fallback.

### 4.2 Google Drive Native Auth Plugin (`GoogleDriveAuthPlugin.java`)
- **Location**: [`android/app/src/main/java/com/surveypulse/app/GoogleDriveAuthPlugin.java`](file:///d:/TECH/survey%20pulse%20APK/android/app/src/main/java/com/surveypulse/app/GoogleDriveAuthPlugin.java)
- **Service Bridge**: [`src/services/nativeGoogleAuth.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/nativeGoogleAuth.js)
- **Google Play Services**: Integrates `GoogleSignInClient` and `GoogleAuthUtil` (`play-services-auth:21.3.0`) to request OAuth 2.0 access tokens for `https://www.googleapis.com/auth/drive.appdata`.
- **WebView Compliance**: Bypasses Google's OAuth 2.0 embedded WebView block (`disallowed_useragent`) by using native system account sheets and dialogs.
- **Volatile Token Security**: Access tokens are held exclusively in volatile memory (`activeSession`) and are never written to `localStorage`, `sessionStorage`, or persistent storage.

---

## 5. Security & Authentication Architecture

1. **Local Device Authentication**:
   - Implemented in [`src/context/LocalAuthContext.jsx`](file:///d:/TECH/survey%20pulse%20APK/src/context/LocalAuthContext.jsx) and [`src/components/auth/LocalAuthScreen.jsx`](file:///d:/TECH/survey%20pulse%20APK/src/components/auth/LocalAuthScreen.jsx).
   - Secures local application access with a 4-digit PIN hashed via PBKDF2/SHA-256 with per-user salt.
   - Supports native biometric unlock (Fingerprint / Face ID) via `@capgo/capacitor-native-biometric`.
   - Security question & answer fallback for PIN recovery.
2. **Credential Sanitization in Backups**:
   - Device PINs, password hashes, security answers, and authentication tokens are strictly stripped prior to cloud export.
   - Restoring a backup on a new device preserves all business data while requiring independent local device PIN setup.
