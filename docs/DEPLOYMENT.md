# BranchSync deployment and Firebase setup

BranchSync uses a static Vite app on Vercel, a persistent Express/Socket.IO process on Render, and Firebase Authentication + Firestore for identity and data. Render's local filesystem is not used for application state.

## Firebase project

1. Create a Firebase project, add a Web app, and copy its API key, auth domain, project ID, and app ID.
2. In Authentication, enable **Email/Password** and **Google**. Add your deployed Vercel domain (e.g. `your-app.vercel.app`) and `localhost` to **Authorized domains**.
3. Create a **Firestore Database** in Native mode. (The server includes index fallbacks, and you can also deploy `firestore.rules` and `firestore.indexes.json` via `firebase deploy --only firestore:rules,firestore:indexes`.) The Admin SDK bypasses client rules; browser clients have no direct Firestore access.
4. Create a service account with access to Firestore (Project settings → Service accounts → Generate new private key). Store the downloaded JSON (raw one-line JSON or base64-encoded JSON) as the server-only `FIREBASE_SERVICE_ACCOUNT_JSON` secret. Never place it in Vercel or in any `VITE_` variable, and never commit it.

If the API logs `SERVICE_DISABLED`, enable **Cloud Firestore API** in the Google Cloud Console for the same Firebase project, ensure the Firestore database is created, and restart the Render service.

## Render API (Backend + Socket.IO)

1. Push your latest code to GitHub (make sure `main` or your deploy branch is up to date).
2. In Render, click **New + → Web Service** (or **Blueprint** using `render.yaml`), connect your GitHub repository, and select your branch (`main`).
3. Confirm settings:
   - **Runtime**: Node (`22.13.1`)
   - **Build Command**: `npm ci --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Add Environment Variables on Render:
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = your one-line or base64-encoded service account JSON
   - `CLIENT_ORIGIN` = your exact Vercel URL (e.g. `https://branchsync.vercel.app` — after deploying Vercel, update this if needed; you can pass comma-separated origins for preview URLs)
5. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok","firebaseConfigured":true}`.

> Note: Render free tier sleeps after inactivity, so the first request after idle can take ~30–50 seconds to wake up.

## Vercel frontend (React / Vite SPA)

1. In Vercel, click **Add New… → Project** and import the same GitHub repository.
2. Confirm settings (auto-detected via `vercel.json`):
   - **Framework Preset**: Vite
   - **Root Directory**: `./`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variables on Vercel:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_SERVER_URL` = `https://<your-render-service>.onrender.com` (no trailing slash)
4. Deploy Vercel, copy the production URL (e.g. `https://branchsync.vercel.app`), and:
   - Add that domain to **Firebase Authentication → Settings → Authorized domains**
   - Set `CLIENT_ORIGIN` on **Render** to that exact URL (and redeploy/restart Render if changed).

## Connecting ESP32 / IoT Paper Supply hardware to production

1. Open your deployed Vercel app → **IoT** tab → register a unit for a branch to generate an `x-device-key`.
2. In the generated Arduino sketch, `INGEST_URL` automatically points to `https://<your-render-service>.onrender.com/api/iot/ingest` with your `x-device-key` header.
3. Because ESP32 `HTTPClient` calls Render over HTTPS, ensure Wi-Fi is connected and use `WiFiClientSecure` (with `setInsecure()` for hackathon prototypes or the root CA) if targeting `https://` directly on ESP32.

## Production readiness boundary

This is a deployable hackathon application, not a security-certified enterprise service. Socket.IO currently delivers room events within one API process—keep Render at a single instance unless you add a shared Socket.IO Redis adapter.
