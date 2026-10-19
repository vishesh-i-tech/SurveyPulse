# Getting Started with SurveyPulse

SurveyPulse is an offline-first survey, consignment, and field surveyor management platform built with React, Vite, Capacitor, and Node.js. It runs as both a web application and a native Android application.

---

## 1. Prerequisites

Before setting up SurveyPulse locally, ensure your machine has the following tools installed:

- **Node.js**: v18.0.0 or later (v20+ recommended)
- **npm**: v9.0.0 or later
- **Java Development Kit (JDK)**: OpenJDK 21 LTS (required for Android builds)
- **Android Studio / Android SDK**: Command-line tools with API Level 34 or 35 installed (for native Android builds)

---

## 2. Installation

1. Clone or navigate to the project directory:
   ```bash
   cd "d:/TECH/survey pulse APK"
   ```

2. Install npm dependencies:
   ```bash
   npm install
   ```

---

## 3. Environment Configuration

SurveyPulse functions out-of-the-box with **zero-config local storage fallback**. To enable optional cloud databases or Google Drive backup, configure `.env.local`:

1. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```

2. Open `.env.local` and configure your credentials:
   ```env
   # Optional: Supabase PostgreSQL Cloud Database
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

   # Optional: Google Drive Backup & Restore (Web OAuth Client ID)
   VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com

   # Optional: External Backend REST API (if deployed separately)
   VITE_API_URL=https://api.yourdomain.com
   ```

> **Note**: Secret keys and sensitive credentials should never be committed to version control. Keep `.env.local` strictly local.

---

## 4. Running the Application

### Running Web Development Server
To run both the frontend Vite dev server and the backend Express mock server concurrently:
```bash
npm run dev
```
- **Web App**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000`

To run only the frontend:
```bash
npm run client
```

To run only the Express backend:
```bash
npm run server
```

---

## 5. Database Setup (Optional)

SurveyPulse supports multiple data storage modes:

### Mode A: Zero-Config Local Storage (Default)
No external database setup is needed. All jobs, surveyors, payments, assignments, and photos are saved directly into local device storage (`surveypulse_local_db_v2` in Capacitor Preferences or browser `localStorage`).

### Mode B: Supabase PostgreSQL
1. Create a project at [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Paste and run the entire SQL script from [`supabase_schema.sql`](file:///d:/TECH/survey%20pulse%20APK/supabase_schema.sql).
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local`.

### Mode C: Firebase Firestore
1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com).
2. Enable Authentication (Email/Password) and Cloud Firestore.
3. Apply security rules from [`firestore.rules`](file:///d:/TECH/survey%20pulse%20APK/firestore.rules).

---

## 6. Building for Production

### Web Production Build
```bash
npm run build
```
Build output is generated in the `dist/` folder and is ready for static deployment on Vercel, Netlify, or AWS S3.

### Android Mobile Build
```bash
npm run build:mobile
```
This compiles the web bundle and synchronizes assets to the native Android project via Capacitor. To open the Android project in Android Studio:
```bash
npm run cap:open
```

---

## 7. Next Steps

- Review [Project Architecture](file:///d:/TECH/survey%20pulse%20APK/docs/Project%20Architecture.md) for details on data storage and native bridges.
- Review [Backup and Restore Guide](file:///d:/TECH/survey%20pulse%20APK/docs/Backup%20and%20Restore%20Guide.md) for Google Drive integration.
- Review [Testing Guide](file:///d:/TECH/survey%20pulse%20APK/docs/Testing%20Guide.md) to run the test suite.
- Review [Release Guide](file:///d:/TECH/survey%20pulse%20APK/docs/Release%20Guide.md) for Android APK build instructions.
