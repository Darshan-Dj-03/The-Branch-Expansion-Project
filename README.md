# BranchSync

BranchSync is an organization-based distributed office workspace. Users authenticate, create or join an organization, and are assigned to a branch. Direct conversations, organization-wide announcements, monitoring readings, inventory, and resource requests use the same organization-scoped backend.

## Stack

- React 19 and Vite frontend
- Express 5 and Socket.IO API/realtime service
- Firebase Authentication for email/password and Google sign-in
- Cloud Firestore through the Firebase Admin SDK for persistent organization data
- Simulated office telemetry; a validated endpoint also accepts hardware sensor readings
- Vercel for the SPA and Render for the long-lived HTTP/Socket.IO service

## Configure locally

1. Create a Firebase project and register a Web app.
2. Enable Email/Password and Google providers in Firebase Authentication. Add `localhost` to Authorized domains.
3. Create a Firestore database in Native mode. Apply `firestore.rules` and `firestore.indexes.json` from the Firebase console or Firebase CLI.
4. Create a Firebase Admin service account. Keep the JSON private.
5. Copy `.env.example` to `.env` and fill in the four Firebase Web app values plus `FIREBASE_SERVICE_ACCOUNT_JSON`. Use one-line JSON for the service account value. Do not commit `.env`.
6. Run:

```powershell
npm install
npm run dev
```

Open <http://localhost:5173>. Register with email or Google, verify email when prompted, create an organization and first branch, then share its invitation code. A teammate signs up, enters that code, and joins the invited branch. An owner/admin can add branches from Organization settings; each new branch gets its own invite code.

The API runs on port 3001. `npm run build` creates the frontend production assets. `npm start` starts the API and serves `dist/` if present. Firebase credentials are required for signed-in API and Socket.IO access; the app deliberately does not fall back to demo identities.

## Current capabilities

- Verified user sign-in/out and organization membership.
- Owner-created organizations and branches; branch-specific, expiring invitation codes.
- Direct branch-to-branch conversations with persisted history.
- Organization-wide broadcasts with a persisted announcements feed available to members across branches and sessions.
- Branch connectivity status from authenticated Socket.IO sessions.
- Persisted simulated temperature, occupancy, and energy snapshots, with history and trend charts.
- Branch inventory and resource requests with transactional reservation and admin approval/rejection.
- Server-side organization scoping and role checks. Browser clients cannot access Firestore directly.

Direct messages stay in the selected branch conversation. Broadcasts appear in the Announcements feed for every member of the same organization; they are a separate channel by design.

Telemetry defaults to simulated readings and is for demonstration, not safety monitoring. Set `SIMULATOR_ENABLED=false` when using external ingestion. Hardware clients must authenticate and send a validated reading to `POST /api/monitoring/readings`.

## Deployment

Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel + Render + Firebase setup. Deployment requires your Firebase project and provider accounts; this repository does not contain credentials.

The broader product work is captured in [docs/ALPHA_END_TO_END_PLAN.md](docs/ALPHA_END_TO_END_PLAN.md). It records the requested product vision without inventing the unrevealed official Checkpoint 3 or 4 requirements.

## Project plans

- [Checkpoint 2 overview and integration plan](docs/CHECKPOINT_2_PLAN.md)
- [Alpha monitoring implementation plan](docs/ALPHA_CHECKPOINT_2_PLAN.md)
- [Checkpoint 2 demo checklist](docs/checkpoint-2-demo.md)
- [Branch plan and ownership](docs/BRANCH_PLAN.md)
- [Alpha branch completion plan](docs/ALPHA_PLAN.md)
- [Gamma branch completion plan](docs/GAMMA_PLAN.md)
