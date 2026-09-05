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

Open `.env.local` and add your **Supabase** credentials:
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key-here
```

> 💡 **Note**: If you don't configure credentials immediately, the app will automatically run in **Local Demo / Fallback Mode** with seeded mock surveys and 1-click test accounts so you can preview everything instantly!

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
