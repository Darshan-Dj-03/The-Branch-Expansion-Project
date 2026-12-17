# BranchSync

BranchSync is a distributed office communication prototype. The shared `gamma` foundation provides a runnable React/Vite and Express/Socket.IO application shell, with branch and messaging contracts in `shared/`.

## Run locally

Requires Node.js 22.5 or newer and npm. The local database uses Node's built-in `node:sqlite` module (no database account or extra native package required).

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API and Socket.IO service listens on port `3001`. To demonstrate branch-to-branch delivery, open the app in two browser sessions. Use the branch selector in the left panel to give each session a different branch identity, then select the other branch and send a message. Messages are stored in `server/data/messages.json` and remain available after a server restart.

You can copy `.env.example` to `.env` to change the service port or client origin. The defaults work for local development. Do not put credentials in `.env.example` or commit `.env`.

For a production-style static build, run `npm run build` then `npm start`; Express serves `dist/` and the API/socket service from the same process. Set `CLIENT_ORIGIN` to the browser origin when serving the client separately.

## Checkpoint 1 behavior

- Five seeded office branches are available in the demo.
- Branch clients connect to Socket.IO and join their selected branch room.
- A sender can address another branch; the server takes the sender identity from the joined socket, validates the recipient/body, persists the message, then emits it to both branch rooms.
- The message view loads the latest 200 entries in a branch conversation. Connection indicators report whether demo clients are connected to this service.
- The local JSON store is suitable for a single-process hackathon demo. It is not a multi-server database; replace it with a shared database adapter before horizontal scaling.

## Demo identity limitation

The branch selector is intentionally a demo identity switch, not authentication. Anyone who can reach the app can select any seeded branch. Do not use this prototype for sensitive communications without adding authenticated users, branch membership checks, transport security, and an appropriate shared database.

## Checkpoint 2: smart office

- The monitoring page shows simulated temperature, occupancy, and energy-load readings for five branches. The simulator runs every 15 seconds and writes readings into `server/data/branchsync.sqlite` before publishing Socket.IO updates.
- The resource page shows seeded meeting rooms, laptops, projectors, and ergonomic chairs per branch. Submit a request, then approve or reject a pending request to see inventory update live.
- SQLite migrations are applied automatically at startup. The database file is ignored by Git. To use a different database location, set `BRANCHSYNC_DB_PATH`; set `SIMULATOR_ENABLED=false` to stop generated readings when an external ingestion source is connected.
- The monitoring status bands and simulated measurements are for demonstration only. They are not safety thresholds or real sensor data. `POST /api/monitoring/readings` uses the same validation and persistence path for future hardware readings.
- Existing Checkpoint 1 direct messaging, announcements, and service-connection status remain in the same app.

### Checkpoint 2 API

- `GET /api/monitoring/summary?branchId=scranton`
- `GET /api/monitoring/readings?branchId=scranton&limit=36`
- `POST /api/monitoring/readings` with `{ branchId, deviceId, metric, value, unit, source }`
- `GET /api/resources?branchId=scranton`
- `GET /api/resource-requests?branchId=scranton`
- `POST /api/resource-requests` with `{ branchId, resourceId, quantity, reason }`
- `PATCH /api/resource-requests/:requestId` with `{ status: "approved" | "rejected", decisionNote? }`

Socket events `monitoring:update` and `resource:update` carry persisted changes to clients in the affected branch room.

## Project plans

- [Checkpoint 2 overview and integration plan](docs/CHECKPOINT_2_PLAN.md)
- [Alpha monitoring implementation plan](docs/ALPHA_CHECKPOINT_2_PLAN.md)
- [Checkpoint 2 demo checklist](docs/checkpoint-2-demo.md)

## Project planning

- [Branch plan and ownership](docs/BRANCH_PLAN.md)
- [Alpha branch completion plan](docs/ALPHA_PLAN.md)
- [Gamma branch completion plan](docs/GAMMA_PLAN.md)
