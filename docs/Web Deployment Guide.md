# Web Deployment Guide — SurveyPulse

This guide explains how SurveyPulse is compiled, hosted, and deployed as a production web application, focusing on Vercel configuration, SPA routing, environment variables, and backend architecture.

---

## 1. Web Architecture Overview

SurveyPulse is designed as a Single Page Application (SPA) using React 18 and Vite. When built for web deployment, Vite generates static HTML, JavaScript, and CSS assets in the `dist/` directory.

### Production Build Command
```bash
npm run build
```
This runs `vite build`, producing:
- `dist/index.html`: Entry HTML with SEO meta tags, font preloads, and root DOM container.
- `dist/assets/index-*.js`: Code-split React application bundle.
- `dist/assets/index-*.css`: Production CSS styles.
- `dist/logo.png` & `dist/favicon.png`: Brand favicons and icons.

---

## 2. Vercel Deployment Configuration

SurveyPulse includes [`vercel.json`](file:///d:/TECH/survey%20pulse%20APK/vercel.json) at the project root to handle client-side routing on Vercel:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "headers": [
    {
      "source": "/downloads/SurveyPulse.apk",
      "headers": [
        {
          "key": "Content-Type",
          "value": "application/vnd.android.package-archive"
        },
        {
          "key": "Content-Disposition",
          "value": "attachment; filename=\"SurveyPulse.apk\""
        },
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ],
  "rewrites": [
    {
      "source": "/((?!api/|downloads/).*)",
      "destination": "/index.html"
    }
  ]
}
```

### Static File & APK Direct Download Routing
In addition to SPA routing, Vercel directly serves static assets placed in `public/` (copied to `dist/` during build). The production-signed Android APK is hosted at `/downloads/SurveyPulse.apk` with `Content-Type: application/vnd.android.package-archive` and `Content-Disposition: attachment` headers, providing a direct download link without hitting SPA rewrites.

### Why SPA Rewriting is Essential
In a Single Page Application, client-side routing manages paths such as `/login`, `/jobs`, or `/settings`. Without this rewrite rule, reloading a non-root URL on Vercel returns HTTP 404. The rewrite instructs Vercel to route all paths to `index.html`, allowing React to initialize and render the appropriate view.

---

## 3. Environment Variables Configuration

When deploying on Vercel (or Netlify/Cloudflare Pages), configure the following environment variables in the hosting dashboard:

| Variable Name | Required | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Optional | Supabase project URL (e.g., `https://xyz.supabase.co`). Required if using Supabase Cloud PostgreSQL. |
| `VITE_SUPABASE_ANON_KEY` | Optional | Supabase anonymous public client key. Safe for browser exposure. |
| `VITE_GOOGLE_CLIENT_ID` | Optional | Google OAuth 2.0 Web Client ID. Required for browser-based Google Drive backup/restore via Google Identity Services (GIS). |
| `VITE_API_URL` | Optional | Absolute URL to an external Express backend (e.g., `https://api.surveypulse.com`). |

> **Security Note**: Never expose server-only keys (such as `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, or database passwords) in `VITE_*` variables. Vite bundles all `VITE_*` variables directly into client-side JavaScript.

---

## 4. Backend API Hosting Requirements

SurveyPulse includes an Express backend in [`server/index.js`](file:///d:/TECH/survey%20pulse%20APK/server/index.js) that handles JWT authentication, PostgreSQL synchronization, and local JSON database emulation.

### Web Deployment Modes:
1. **Static SPA + Client Cloud Mode (Recommended for Vercel)**:
   - The web app runs completely static on Vercel.
   - Operations persist locally in browser storage and optionally connect directly to Supabase via `@supabase/supabase-js`.
   - No external Node.js server is needed.
2. **Full-Stack Mode with Separate Backend**:
   - Deploy `server/` to a Node.js container service (such as Render, Railway, Fly.io, or AWS ECS).
   - Set `VITE_API_URL=https://your-backend-service.onrender.com` in Vercel settings.
   - All client API calls via [`src/services/apiClient.js`](file:///d:/TECH/survey%20pulse%20APK/src/services/apiClient.js) will automatically route to the external backend.

---

## 5. Google Drive Web OAuth Verification

To enable Google Drive backup in the web browser on your production domain (e.g. `https://surveypulse.vercel.app`):

1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Navigate to **APIs & Services > Credentials**.
3. Select your **Web Application OAuth 2.0 Client ID**.
4. In **Authorized JavaScript Origins**, add:
   - `https://surveypulse.vercel.app`
   - `http://localhost:5173` (for local development)
5. Save the configuration.
6. In Vercel Project Settings, add `VITE_GOOGLE_CLIENT_ID` matching the client ID.

> **Important**: Until the production URL is explicitly added to Authorized JavaScript Origins in Google Cloud Console, Google's Identity Services popup will reject sign-in attempts on `surveypulse.vercel.app` with `origin_mismatch`.

---

## 6. Pre-Deployment Verification Checklist

Before pushing changes or deploying to production, run:
- [ ] `npm test` — Ensure all 93 unit and integration tests pass.
- [ ] `npm run build` — Verify zero compilation errors and clean asset generation in `dist/`.
- [ ] Verify `vercel.json` contains valid JSON syntax.
- [ ] Confirm no secrets or `.env` files are tracked in Git.
