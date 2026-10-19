# SurveyPulse — Smart Survey Management & Analytics

A modern, offline-first survey, consignment, and field surveyor management platform built with **React 18**, **Vite**, **Capacitor**, and **Android**.

SurveyPulse operates seamlessly offline with local device persistence and provides user-initiated, cryptographically signed backups to Google Drive.

---

## 📚 Project Documentation

Comprehensive documentation is organized in the [`docs/`](file:///d:/TECH/survey%20pulse%20APK/docs/) directory:

- 🚀 [**Getting Started**](file:///d:/TECH/survey%20pulse%20APK/docs/Getting%20Started.md) — Prerequisites, installation, environment setup, and development server.
- 🏛️ [**Project Architecture**](file:///d:/TECH/survey%20pulse%20APK/docs/Project%20Architecture.md) — System architecture, 3-tier local storage, data entities, and native Capacitor plugins.
- 🧪 [**Testing Guide**](file:///d:/TECH/survey%20pulse%20APK/docs/Testing%20Guide.md) — Node.js native test runner, test execution commands, and verified test suites (93/93 tests).
- 💾 [**Backup and Restore Guide**](file:///d:/TECH/survey%20pulse%20APK/docs/Backup%20and%20Restore%20Guide.md) — SHA-256 integrity, safety snapshots, atomic rollback, and Google Drive `appDataFolder` integration.
- 📦 [**Release Guide**](file:///d:/TECH/survey%20pulse%20APK/docs/Release%20Guide.md) — Android build toolchain, keystore configuration, APK compilation, and verification.
- 🌐 [**Web Deployment Guide**](file:///d:/TECH/survey%20pulse%20APK/docs/Web%20Deployment%20Guide.md) — Static Vite SPA build, Vercel deployment, SPA routing rewrites, and backend requirements.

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

See the [Release Guide](file:///d:/TECH/survey%20pulse%20APK/docs/Release%20Guide.md) for full signing details and verification commands.

---

## 📂 Project Structure

```
SurveyPulse/
├── docs/                           # Project documentation guides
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
