# BranchSync — The Branch Expansion Project

**Live App:** <https://the-branch-expansion-project.vercel.app/>

BranchSync is a full-stack, multi-branch office communication, resource coordination, and **IoT Paper Supply Chain** platform. Teams authenticate with Firebase, create or join an organization branch via 12-character invite codes, message across branches in real time, broadcast organization-wide or branch-targeted announcements, manage cross-branch stock requests, and connect ESP32 ultrasonic hardware units for live inventory tracking.

## Tech Stack

- **Frontend:** React 19, Vite 6, Socket.IO Client, Lucide Icons (deployed on **Vercel**)
- **Backend:** Node.js (`>=22.5.0`), Express 5, Socket.IO (deployed on **Render**)
- **Auth & Database:** Firebase Authentication (Email/Password + Google) & Cloud Firestore via Firebase Admin SDK
- **IoT Hardware Integration:** ESP32 + HC-SR04 Ultrasonic Sensor + Servo Motor + Status LEDs (`POST /api/iot/ingest` via `x-device-key`)

## Key Features

- **Authentication & Onboarding:** Email/Password and Google sign-in with email verification; create an organization + first branch or join an existing branch using a 12-character invite code (`7-day` expiry, up to `20` uses).
- **Organization & Branch Management:** View active members and their assigned branches, create new branches, rotate/copy branch invite codes, and let owners/admins switch active branches (`Enter branch`) for cross-branch testing.
- **Branch-to-Branch Messaging:** Real-time 1-to-1 branch conversations over authenticated Socket.IO branch rooms with persisted Firestore history and live branch online/offline presence.
- **Organization & Branch Announcements:** Broadcast updates to all branches or target a specific branch, with audience filter tabs (`All`, `All branches`, `My branch`) and unread indicators.
- **Cross-Branch Stock & Resource Requests:** Track branch inventory (`Printer paper`, `Meeting rooms`, `Laptops`, `Projectors`, `Ergonomic chairs`). Branches submit requests that reserve stock transactionally; organization owners/admins see requests from **all branches** and approve or reject them live.
- **IoT Paper Supply Chain (`POST /api/iot/ingest`):**
  - Register ESP32 paper supply units per branch and generate a unique `x-device-key` + ready-to-flash Arduino sketch.
  - Ultrasonic distance readings (`distanceCm`) or `reams` automatically update Printer Paper stock, LED states (`green`, `yellow`, `red`), and low-stock alerts across branches.
  - Approving a Printer Paper request (or clicking **Trigger servo**) queues a `DISPENSE` command returned in the ESP32's HTTP response.
- **Live Connectivity & In-App Project Guide:** Displays real-time Socket.IO connection health across branches plus a built-in **Guide** page explaining the architecture, live modules, and future IoT roadmap.

## Run Locally

### Prerequisites
- Node.js `22.5.0` or newer
- A Firebase project with:
  - **Authentication** enabled (`Email/Password` and `Google`, with `localhost` in Authorized domains)
  - **Cloud Firestore** created in Native mode
  - A downloaded **Service Account** JSON key

### Setup & Start

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in `.env` with your Firebase Web config (`VITE_FIREBASE_*`) and your one-line (or base64) `FIREBASE_SERVICE_ACCOUNT_JSON`. Never commit `.env`.
3. Install dependencies and start both the backend (`3001`) and Vite frontend (`5173`):
   ```powershell
   npm install
   npm run dev
   ```
4. Open <http://localhost:5173>.

### Useful Scripts

- `npm run dev` — Starts Express API/Socket.IO (`3001`) and Vite dev server (`5173`) together
- `npm run dev:server` — Starts backend only with `--watch`
- `npm run dev:client` — Starts Vite dev server only
- `npm run build` — Builds production frontend assets into `dist/`
- `npm start` — Starts Express API/Socket.IO and serves `dist/` if present

## Deployment (Render + Vercel + Firebase)

- **Frontend (SPA):** Deployed on **Vercel** at <https://the-branch-expansion-project.vercel.app/> using `vercel.json` (`npm run build` → `dist/`).
- **Backend (API + Socket.IO):** Deploy on **Render** using `render.yaml` (`npm ci --include=dev && npm run build` → `npm start`, health check `/api/health`).

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the complete step-by-step Render, Vercel, and Firebase setup instructions.

## Project Docs

- [Deployment & Firebase Setup](docs/DEPLOYMENT.md)
- [End-to-End Architecture Plan](docs/ALPHA_END_TO_END_PLAN.md)
- [Branch Plan & Ownership](docs/BRANCH_PLAN.md)
