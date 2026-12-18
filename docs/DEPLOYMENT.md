# BranchSync deployment and Firebase setup

BranchSync uses a static Vite app on Vercel, a persistent Express/Socket.IO process on Render, and Firebase Authentication + Firestore for identity and data. Render's local filesystem is not used for application state.

## Firebase project

1. Create a Firebase project, add a Web app, and copy its API key, auth domain, project ID, and app ID.
2. In Authentication, enable Email/Password and Google. Add the deployed Vercel domain, your preview domain if needed, and `localhost` to Authorized domains. Configure email templates and a support contact before inviting real users.
3. Create a Firestore Native database. Deploy the checked-in rules and indexes with Firebase CLI (`firebase deploy --only firestore:rules,firestore:indexes`) or paste the rules and create the listed indexes in the console. The Admin SDK bypasses client rules; the browser has no direct Firestore access.
4. Create a service account with access to the project Firestore database. Store the downloaded JSON (raw one-line JSON or base64-encoded JSON) as the server-only `FIREBASE_SERVICE_ACCOUNT_JSON` secret. Never place it in Vercel or in any `VITE_` variable, and never commit it.

If the API reports that Firestore is unavailable or logs `SERVICE_DISABLED`, enable **Cloud Firestore API** for the same Google Cloud project and create the Firestore database in Firebase Console → Build → Firestore Database. Then restart the API. A valid service account alone does not create or enable the Firestore database.

## Render API

1. Create a Render Web Service from this repository and choose the `render.yaml` blueprint, or configure manually: build command `npm ci && npm run build`, start command `npm start`, health check `/api/health`.
2. Set `FIREBASE_SERVICE_ACCOUNT_JSON` to the private service-account JSON.
3. Set `CLIENT_ORIGIN` to the exact Vercel production origin (for example `https://branchsync-team.vercel.app`). For preview testing, use a comma-separated allowlist of exact origins rather than `*`.
4. Leave `SIMULATOR_ENABLED=true` for the demo telemetry, or set it to `false` when a real sensor ingestion source is active.
5. After deployment, note the Render service URL, e.g. `https://branchsync-api.onrender.com`, and check `/api/health`. A free service may sleep while idle, so the first connection after inactivity can take longer; use a suitable paid plan if the app needs a production availability commitment.

## Vercel frontend

1. Import the same GitHub repository into Vercel. Set Framework Preset to Vite, root directory to repository root, build command `npm run build`, output directory `dist`.
2. Add these environment variables for Production and any Preview environments that should work:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_SERVER_URL` = the Render service URL, with no trailing slash
3. Deploy, then add the Vercel hostname to Firebase Authentication Authorized domains and set Render `CLIENT_ORIGIN` to that hostname.
4. Redeploy Vercel after changing build-time `VITE_` variables. Confirm email signup, Google sign-in, organization creation, joining via an invite, a live message between two signed-in branch sessions, a broadcast appearing in both announcement feeds, resource approval, and monitoring refresh.

## Local setup variables

Copy `.env.example` to `.env`. Use the Firebase browser values above and either `FIREBASE_SERVICE_ACCOUNT_JSON` (raw one-line or base64-encoded JSON) or the server-only triplet `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. For local browser/server communication use `VITE_SERVER_URL=http://localhost:3001` and `CLIENT_ORIGIN=http://localhost:5173`.

## Data and limits

The app stores user profiles, organization and branch membership, invitations, conversations, announcements, resources, requests, and telemetry in Firestore. Firebase's free quotas and limits can change and depend on region and usage; check the current Firebase pricing page before relying on a free quota. Simulated telemetry writes one snapshot per branch per minute. Disable it if the project's usage approaches its read/write quota.

## Production readiness boundary

This is a deployable hackathon application, not a security-certified enterprise service. Before using it for sensitive or business-critical data, configure organization-specific email/domain policies, data retention/deletion, audit logs, rate limits, backups, incident response, monitoring, and a production hosting plan. Invitation codes are bearer secrets; share them privately. Owners/admins can rotate a branch's invite from Organization settings; issuing a new code revokes previous codes for that branch.

Socket.IO currently delivers room events within one API process. Keep the Render service at one instance; horizontal scaling needs a shared Socket.IO adapter and a distributed presence store first.
