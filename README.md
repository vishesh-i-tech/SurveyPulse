# 🚀 SurveyPulse — Survey Management with Auth & Cloud Database

A modern, full-stack Survey Management web application built with **React**, featuring end-to-end **Authentication**, **Role-Based Access Control (RBAC)**, and **Cloud Database (Supabase PostgreSQL / Firebase)** integration with **Row Level Security (RLS)**.

---

## 🌟 Key Features

### 1. 🔐 Complete Authentication System
- **Login Flow**: Email & Password validation with "Remember Me" session persistence and brute-force protection.
- **Register Flow**: Name, Email, Password, Confirm Password with live complexity validator and Role selection.
- **Password Recovery**: Forgot Password (reset email trigger) and Reset Password (token/password update).
- **Session Management**: Persistent JWT sessions across browser refreshes.
- **Protected Routes**: Automatic redirection for unauthenticated visits and role-based guards.
- **Role-Based Views**:
  - **Survey Creator / Admin**: Access to "My Surveys", "Create Survey Builder", "Responses & Real-time Analytics", status toggling (Draft/Published/Closed), and data export (CSV/JSON).
  - **Respondent**: Access to "Available Surveys" and "My Submitted Responses" history.

### 2. ☁️ Cloud Database Architecture
- **Tables / Collections**:
  - `profiles`: `id`, `name`, `email`, `role`, `created_at`
  - `surveys`: `id`, `title`, `description`, `created_by`, `questions` (JSONB), `status`, `created_at`, `updated_at`
  - `responses`: `id`, `survey_id`, `respondent_id`, `answers` (JSONB), `submitted_at`
- **Security Rules (RLS)**:
  - Authenticated users can read/write their own profile.
  - Respondents can ONLY read surveys with status `published`.
  - Respondents can ONLY insert and read their own responses.
  - Creators can view all responses to surveys they created and perform CRUD operations on their own surveys.

---

## ⚙️ Quick Start & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Your Cloud Database (.env.local)

Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Open `.env.local` and add your credentials:
```env
# Optional Cloud Database (Supabase)
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key-here

# Optional Google Drive Cloud Backup (Phase 3)
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

> 💡 **Note**: If you don't configure credentials immediately, the app will automatically run in **Local Fallback Mode** with local JSON storage, local `.surveybackup` export/import, and offline-first persistence without crashing!

---

### 3. Run Database Schema & Security Rules in Supabase

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard) and select your project.
2. In the left navigation, click on **SQL Editor**.
3. Click **New query**, paste the entire contents of [`supabase_schema.sql`](file:///d:/TECH/surveymanagement/supabase_schema.sql), and click **Run**.
4. This will automatically create:
   - `profiles`, `surveys`, and `responses` tables with indexes and constraints.
   - An auth trigger `on_auth_user_created` that syncs new users to `profiles`.
   - All Row Level Security (RLS) policies.

---

### 4. (Optional) Firebase Setup

If you prefer using **Firebase** instead of Supabase:
1. Create a project at [Firebase Console](https://console.firebase.google.com).
2. Enable **Authentication** (Email/Password provider).
3. Enable **Cloud Firestore Database**.
4. In Firestore **Rules**, copy and paste the rules from [`firestore.rules`](file:///d:/TECH/surveymanagement/firestore.rules).
5. Add your Firebase keys into `.env.local`.

---

### 5. Start Development Server

```bash
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

### 6. Google Drive Backup & Restore UI (Phase 4)

SurveyPulse provides a dedicated, hardened Google Drive Backup & Restore interface accessible directly from the **Settings / More** screen:

1. Tap **More** in the bottom navigation.
2. Under **Backup & Data Storage**, tap **Google Drive Backup & Restore**.
3. **Connect Account**: Authorize your Google account using the least-privilege `drive.appdata` scope (hidden private app folder).
4. **Manual Backup**: Tap **Back Up to Drive Now** to create a cryptographically signed SHA-256 backup payload and upload it to Google Drive.
5. **Restore with Rollback Protection**:
   - Tap **Restore from Drive** on any available cloud backup.
   - The backup payload is downloaded and verified against its SHA-256 integrity digest.
   - An itemized side-by-side comparison table displays current local records versus incoming backup records.
   - Upon confirmation, an automatic pre-restore safety snapshot is created. If any write failure occurs, your existing local records are 100% restored.
6. **Localization**: Fully translated in both **English** and **हिन्दी (Hindi)**.

---

### 7. Run Automated Test Suite

```bash
npm test
```

Executes the 30 automated unit and integration tests covering:
1. `backupEngine.test.js` (10 tests): Canonical JSON serialization, Web Crypto SHA-256 integrity verification, credential stripping, and rollback safety.
2. `googleDriveService.test.js` (11 tests): OAuth session management, appDataFolder operations, multipart upload, integrity verification, safe pruning, and read-only upload guarantees.
3. `backupUIIntegration.test.js` (9 tests): Complete English/Hindi localization parity, OAuth state lifecycle, pre-restore validation comparison, and safety rollback guarantees.


## 🧪 Testing Accounts (Demo / Fallback Mode)

For quick testing without creating new accounts, you can use the built-in 1-click demo buttons on the login screen or enter:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin / Creator** | `admin@surveypulse.com` | `Admin@1234` |
| **Respondent** | `respondent@surveypulse.com` | `Respondent@1234` |

---

## 📂 Project Structure

```
├── .env.example                # Environment variables template
├── .env.local                  # Local credentials file (gitignored)
├── firestore.rules             # Firebase Firestore security rules
├── index.html                  # HTML template with Google Fonts
├── package.json                # Dependencies and build scripts
├── README.md                   # Project documentation
├── supabase_schema.sql         # Supabase PostgreSQL schema & RLS rules
├── survey-app.jsx              # React app export alias
├── vite.config.js              # Vite React configuration
└── src/
    ├── App.jsx                 # Main application shell & routing
    ├── index.css               # Design tokens, themes & animations
    ├── main.jsx                # React DOM entry
    ├── components/
    │   ├── auth/
    │   │   ├── ForgotPasswordModal.jsx
    │   │   ├── LoginPage.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   ├── RegisterPage.jsx
    │   │   └── ResetPasswordModal.jsx
    │   ├── common/
    │   │   └── Navbar.jsx
    │   ├── dashboard/
    │   │   ├── AdminDashboard.jsx
    │   │   └── RespondentDashboard.jsx
    │   └── survey/
    │       ├── SurveyBuilder.jsx
    │       ├── SurveyResponsesView.jsx
    │       └── SurveyTaker.jsx
    ├── context/
    │   └── AuthContext.jsx     # Authentication state & session manager
    ├── lib/
    │   └── supabase.js         # Supabase client & fallback provider
    └── services/
        └── surveyService.js    # Cloud database CRUD operations
```
