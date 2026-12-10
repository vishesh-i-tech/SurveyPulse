<div align="center">
  <img src="public/logo.png" width="76" alt="SurveyPulse Logo" />
  <h1>SurveyPulse — Smart Survey Management & Analytics</h1>
  <p>
    A modern, offline-first survey, consignment, and field surveyor management platform built with
    <strong>React 18</strong>, <strong>Vite</strong>, <strong>Capacitor</strong>, and <strong>Android</strong>.
  </p>
  <p>
    SurveyPulse operates seamlessly offline with local device persistence and provides user-initiated,
    cryptographically signed backups to Google Drive.
  </p>
</div>

---

## 📱 App Screenshots

> Live screenshots captured from the running SurveyPulse application (`430×932` mobile viewport).

### Onboarding & Interactive Tour

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/welcome.png" width="250" alt="SurveyPulse Welcome and Onboarding Screen" /><br />
      <sub><b>Welcome & Onboarding</b><br />Offline account setup &amp; English / हिन्दी toggle</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/tutorial.png" width="250" alt="SurveyPulse Interactive Guided Tour" /><br />
      <sub><b>Interactive Guided Tour</b><br />5-step spotlight walkthrough across core modules</sub>
    </td>
  </tr>
</table>

### Operations Dashboard & Job Tracking

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/dashboard.png" width="245" alt="Operations Dashboard" /><br />
      <sub><b>Operations Dashboard</b><br />Completion ring, KPIs &amp; daily activity</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/dashboard-finance.png" width="245" alt="Financial Overview and Cash Flow" /><br />
      <sub><b>Financial Overview</b><br />Revenue, payouts, net profit &amp; cash flow</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/jobs.png" width="245" alt="Consignments and Jobs List" /><br />
      <sub><b>Jobs &amp; Consignments</b><br />Search, status filters &amp; per-job profit</sub>
    </td>
  </tr>
</table>

### Job Ledger & Field Directories

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/job-detail.png" width="245" alt="Job Detail and Payment Ledger" /><br />
      <sub><b>Job Detail &amp; Ledger</b><br />Charges, surveyor payouts, PDF &amp; WhatsApp</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/surveyors.png" width="245" alt="Field Surveyors Directory" /><br />
      <sub><b>Surveyors Directory</b><br />Assignment counts &amp; pending settlements</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/companies.png" width="245" alt="Client Companies Directory" /><br />
      <sub><b>Client Companies</b><br />Head surveyor accounts &amp; company profit</sub>
    </td>
  </tr>
</table>

### Security, Settings & Cloud Backup

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/more-settings.png" width="250" alt="Settings Security and Local Backup" /><br />
      <sub><b>Settings &amp; Local Backup</b><br />Biometrics, Uninstall Protection, <code>.surveybackup</code> &amp; CSV</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/gdrive-backup.png" width="250" alt="Google Drive Cloud Backup and Restore" /><br />
      <sub><b>Google Drive Backup</b><br />SHA-256 verified backup in private <code>appDataFolder</code></sub>
    </td>
  </tr>
</table>

---

## ✨ Key Features

- **Offline-First Persistence**: Works 100% offline using Capacitor Preferences on Android and `localStorage` fallback on web.
- **Real-Time Operations & Financial Analytics**: Tracks completion rate, client collections, surveyor payouts, net profit margin, and company-wise earnings.
- **End-to-End Job Lifecycle**: Manage consignments from intake to completion with quick status switching, surveyor assignments, visit tracking, payment logs, inspection photos, printable PDF slips, and WhatsApp job sharing.
- **Bilingual UI & Voice Input**: Instant **English** / **हिन्दी (Hindi)** switching with voice-to-text notes support and zero-permission Android contact picker.
- **Hardened Security & Cryptographic Backups**: Local PBKDF2/SHA-256 PIN lock, biometric unlock, local `.surveybackup` / Excel CSV export, and SHA-256 verified Google Drive `appDataFolder` sync with atomic pre-restore rollback.

---

## 📚 Project Documentation

Comprehensive documentation is organized in the [`docs/`](docs/) directory:

- 🚀 [**Getting Started**](docs/Getting%20Started.md) — Prerequisites, installation, environment setup, and development server.
- 🏛️ [**Project Architecture**](docs/Project%20Architecture.md) — System architecture, 3-tier local storage, data entities, and native Capacitor plugins.
- 🧪 [**Testing Guide**](docs/Testing%20Guide.md) — Node.js native test runner, test execution commands, and verified test suites (93/93 tests).
- 💾 [**Backup and Restore Guide**](docs/Backup%20and%20Restore%20Guide.md) — SHA-256 integrity, safety snapshots, atomic rollback, and Google Drive `appDataFolder` integration.
- 📦 [**Release Guide**](docs/Release%20Guide.md) — Android build toolchain, keystore configuration, APK compilation, and verification.
- 🌐 [**Web Deployment Guide**](docs/Web%20Deployment%20Guide.md) — Static Vite SPA build, Vercel deployment, SPA routing rewrites, and backend requirements.

---

## ⚡ Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
```bash
cp .env.example .env.local
```
> If `.env.local` is omitted, SurveyPulse automatically runs in **Local Fallback Mode** with zero configuration.

### 3. Start Development Server
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Mock Backend API: `http://localhost:5000`

### 4. Run Automated Tests
```bash
npm test
```
Executes all 93 tests using Node's native test runner (`node --test`).

### 5. Build for Production
- **Web App**: `npm run build` (outputs to `dist/`)
- **Android App**: `npm run build:mobile && cd android && ./gradlew assembleDebug`

---

## 📱 Android Distribution

The verified installable Android package is located at:
```
release/SurveyPulse.apk
```
- **Application ID**: `com.surveypulse.app`
- **Version**: 1.0 (Version Code: 1)
- **Signature Scheme**: APK Signature Scheme v2 (Verified)
- **Min SDK**: API 24 (Android 7.0) | **Target SDK**: API 35 (Android 15)

See the [Release Guide](docs/Release%20Guide.md) for full signing details and verification commands.

---

## 📂 Project Structure

```
SurveyPulse/
├── docs/                           # Project documentation guides
│   ├── screenshots/                # Live application UI screenshots
│   ├── Backup and Restore Guide.md # Cryptographic backup & Google Drive guide
│   ├── Getting Started.md          # Setup & quick-start guide
│   ├── Project Architecture.md     # Architecture, storage & plugins
│   ├── Release Guide.md            # Android release & APK verification guide
│   ├── Testing Guide.md            # Automated test suite documentation
│   └── Web Deployment Guide.md     # Vercel & web hosting guide
├── release/                        # Distributable Android packages
│   └── SurveyPulse.apk             # Verified distributable debug APK
├── android/                        # Capacitor Android native project
│   ├── app/                        # Android application module
│   │   ├── build.gradle            # Android app Gradle build script
│   │   └── src/main/java/          # Native plugins (GoogleDriveAuth, ContactPicker)
│   └── build.gradle                # Project root Gradle build script
├── public/                         # Static assets (favicons, app icons, logo)
├── scripts/                        # Build & asset generation utilities
├── server/                         # Express mock REST backend
├── src/                            # React 18 frontend source code
│   ├── components/                 # UI components (auth, backup, jobs, tutorial)
│   ├── context/                    # React context providers (LocalAuth, Network)
│   ├── services/                   # Application services (localDb, backup, sync)
│   ├── utils/                      # Utilities (i18n, crypto, biometrics)
│   ├── App.jsx                     # Root application component & routing
│   ├── index.css                   # Global styles & design system
│   └── main.jsx                    # React entry point
├── tests/                          # Automated test suites (Node.js test runner)
├── .env.example                    # Template for environment variables
├── .gitignore                      # Git ignored files & patterns
├── capacitor.config.json           # Capacitor mobile configuration
├── index.html                      # HTML entry template
├── package.json                    # Project dependencies & npm scripts
├── vercel.json                     # Vercel SPA routing rewrites
└── vite.config.js                  # Vite configuration & proxy settings
```

---

## 🔒 Security & Data Privacy

- **No Secrets in Client Builds**: Secrets are never bundled into client distributions.
- **Zero-Permission Contact Picker**: Integrates Android's system contact picker intent; does not request or require broad `READ_CONTACTS` permissions.
- **In-Memory Volatile Tokens**: Google OAuth access tokens are kept solely in memory with automatic expiration handling.
- **Local Source of Truth**: All operational records reside locally on the device; cloud operations are strictly user-directed.
