# BranchSync Checkpoint 2 Plan — The Smart Office

**Status:** Implemented locally on `alpha`; details and verification are recorded in `ALPHA_CHECKPOINT_2_COMPLETION.md`.

## Checkpoint memo and scope

The supplied memo says: **“Automate office monitoring and resource management.”** It also says Checkpoint 2 must extend Checkpoint 1, not start over, and judges expect a presentation and live demo showing both checkpoints working end to end.

The memo does not specify sensor types, resource categories, approval workflows, database technology, or numerical alert thresholds. The items below are practical implementation proposals to make the broad requirement demonstrable; they are not additional official checkpoint requirements.

## Current repository findings

- The active local branch is `alpha`; its worktree is clean and its `HEAD` is the latest `origin/main` integration commit (`1ff81a6`, PR #4). Thus the Checkpoint 1 integrations are present on the active branch.
- The local `main` ref still points to the earlier Checkpoint 1 commit (`ece6381`). Before starting separate branch tasks, fetch and fast-forward local `main` to `origin/main`, then base each task branch on that integration point.
- `origin/alpha` still points to the original alpha commit; `origin/beta`, `origin/gamma`, and `origin/delta` refs also exist. Verify current remote state before pushing because these refs may move.
- Checkpoint 1 has Express, Socket.IO, direct messages, announcements and connectivity UI. Message history uses a local JSON file; announcements are not persisted. There is no database currently connected.
- Existing root package scripts and shared branch/event definitions are already in use. Avoid replacing the existing app shell or transport.

## Proposed product behavior

1. **Office monitoring:** Display live simulated readings per branch, initially temperature, occupancy and energy use. Show last-seen time, current/normal/elevated status, and a branch-level summary. The simulator is the default data source so the demo works without hardware; an ingestion interface leaves room for an ESP32/MQTT adapter later.
2. **Resource management:** Show a small seeded inventory of practical office resources (for example meeting rooms, laptops and shared equipment), current available/allocated quantity, and a branch request flow with pending/approved/rejected status. Keep stock updates and request decisions auditable.
3. **Persisted operations:** Store readings and resource requests in a local SQLite database so the demo survives server restarts. Preserve the existing JSON message history during this checkpoint; migrating message history is not needed to meet the memo and would broaden risk.
4. **Live updates:** Reuse Socket.IO and branch rooms for monitoring updates and resource status changes. Add validated HTTP endpoints for initial data and durable history/state.
5. **Professional UI:** Add a monitoring dashboard and resource views to the existing React app. Use restrained transitions, animated value/status changes, and loading/success feedback. Respect `prefers-reduced-motion`, keyboard use, contrast, narrow screens, and clear text labels. Avoid animation that obscures operational state.
6. **Demo/data story:** Use measured simulated energy and occupancy values to identify idle or underused shared resources and explain how operators could reduce avoidable consumption. Present this as an operational opportunity aligned with SDG 9/11/13, not as measured emissions savings.

### Proposed interface contract

These contracts are proposed for implementation and should be frozen in a short team review before dependent work lands.

- `GET /api/monitoring/readings?branchId=<id>&limit=<n>` returns recent persisted readings ordered by `recordedAt`.
- `GET /api/monitoring/summary?branchId=<id>` returns the latest reading per metric plus status/last-seen metadata.
- `GET /api/resources?branchId=<id>` returns resource records and available/allocated quantities for that branch.
- `GET /api/resource-requests?branchId=<id>` returns requests and their decision state.
- `POST /api/resource-requests` accepts `{ branchId, resourceId, quantity, reason }`; server validates available quantity and records a pending request.
- `PATCH /api/resource-requests/:id` accepts `{ status: 'approved' | 'rejected', decisionNote? }`; server validates a state transition and updates allocation atomically.
- `POST /api/monitoring/readings` accepts `{ branchId, deviceId, metric, value, unit, recordedAt, source }`; both simulator and future hardware adapters use the same validation/storage service.
- `monitoring:update` emits a validated stored reading to the relevant branch room. `resource:update` emits the updated resource/request record to its branch room.
- Shared types and event names live in `shared/branches.js` or an adjacent shared contract module; do not redeclare constants independently in the client and server.

### Proposed persistence model

Use SQLite for this local, zero-cost hackathon deployment; no hosted account or paid API is required. Add a repository boundary so a later PostgreSQL adapter can replace SQLite if deployment or concurrency needs require it.

- `sensor_readings`: id, branch_id, device_id, metric, value, unit, source, recorded_at, created_at; indexes on `(branch_id, metric, recorded_at)`.
- `resources`: id, branch_id, name, category, total_quantity, allocated_quantity, unit, updated_at.
- `resource_requests`: id, branch_id, resource_id, quantity, reason, status, requested_at, decided_at, decision_note.
- Use migrations and parameterized queries. Enforce quantity/status invariants in the service and transaction. Seed only small, clearly labeled demo data.
- Keep `server/data/messages.json` out of database migration scope. Do not put a SQLite database file or generated user data in Git.

**Dependency coordination:** SQLite needs a Node driver. `better-sqlite3` is a practical local choice if it installs on all team laptops; `sqlite`/`sqlite3` are alternatives if native builds are a problem. Gamma coordinates any `package.json` and lockfile change, beta owns schema/repository design, and the team confirms the driver against the current Node version before merging. The app should still have a clear setup path and no paid service requirement.

## Four-branch task plan

The original proposal divided the implementation into feature slices, not permanent technology ownership. At the user's direction, all slices were implemented together on `alpha`; individual branch documents remain planning records and should not be mistaken for current branch ownership.

| Branch | Checkpoint 2 slice | Primary paths |
| --- | --- | --- |
| `alpha` | Monitoring dashboard, branch/metric overview and responsive animated charts/cards | `client/src/features/monitoring/**` |
| `beta` | SQLite setup/migrations, telemetry/resource repositories, resource APIs and atomic request decisions | `server/src/db/**`, `server/src/features/resources/**`, `server/src/features/monitoring/monitoringRepository.js` |
| `gamma` | Simulator and ingestion pipeline, shared contract, app-shell integration and coordinated dependency/config updates | `server/src/features/monitoring/simulator.js`, `server/src/features/monitoring/registerMonitoring.js`, `shared/**`, `client/src/App.jsx`, root package/config only by agreement |
| `delta` | Resource UI, live request/decision states, demo data/story and Checkpoint 2 judge walkthrough | `client/src/features/resources/**`, `docs/checkpoint-2-demo.md` |

## File ownership and conflict prevention

- Alpha owns monitoring UI feature files and feature-local styling; do not modify `App.jsx` or global `styles.css` without gamma coordination.
- Beta owns database schema/migrations/repositories and resource server endpoints. Gamma must use beta's agreed reading repository/service interface rather than writing database SQL in the simulator.
- Gamma owns shared event/payload additions, sensor simulator/ingestion route, and mounting features into `App.jsx`. Coordinate API/DB contracts with beta and export names with alpha/delta before implementation.
- Delta owns resource UI and demo script. Avoid editing server resource handlers or shared events; ask beta/gamma for additions through the agreed contract.
- `package.json`, `package-lock.json`, `.env.example`, Vite config, root scripts, and global CSS are shared. Gamma coordinates these edits; make one focused PR/change at a time and never hand-edit the lockfile in parallel.
- Each contributor fetches before starting and works only on their assigned branch. In this checkout, first fast-forward local `main` to `origin/main`; then update the task branch from `origin/main` before editing.
- PRs should list touched files, API/event changes, setup/migration steps, and verification. Review cross-branch contracts before merge. Avoid broad formatting changes and do not blindly choose “ours”/“theirs” during conflict resolution.

## Integration and implementation sequence

1. Fetch and fast-forward local `main`; create/update the four task branches from that shared integration commit. Confirm each owner and review this proposed contract.
2. Gamma and beta agree on the reading/resource repository interfaces, metric names, units, seed data, alert bands, and socket payloads. Keep any thresholds configurable and label them as demo thresholds.
3. Beta lands SQLite initialization/migrations and repositories with resource endpoints and seed data. Preserve existing Checkpoint 1 message/announcement behavior.
4. Gamma lands the simulator/ingestion path and shared types against beta's persistence interface; seed readings immediately so a new app has useful dashboard data.
5. Alpha and delta implement their feature-local UIs in parallel against the agreed API/events. Gamma integrates them into the current shell without replacing messaging or announcements.
6. Merge focused PRs into `main` in dependency order. Run the integrated app and confirm existing messaging, announcements and connectivity still work alongside monitoring and resource workflows.
7. Complete the Checkpoint 2 live demo and maintain a fresh Markdown completion record per branch plan under `docs/`, including files, verification and remaining integration work.

## Live demo acceptance outline

- Start from a clean setup with SQLite initialized and demo branches/resources/readings available.
- Show two branches sending messages live (Checkpoint 1); show an announcement and connectivity state still work.
- Show monitoring readings for at least two branches updating live from the simulator, with last-seen/status clearly labeled.
- Create a resource request from one branch, approve or reject it from the operator flow, and show the allocation/status update without a page reload.
- Restart the service and show persisted readings/resources/requests remain available.
- Explain how occupancy/energy/resource utilization helps teams locate idle capacity and informs more efficient operations. Do not claim real hardware integration or measured SDG impact unless implemented and measured.

## Pull request and merge flow

For each branch: fetch `origin`, update the task branch from `origin/main`, implement and verify its isolated slice, commit with a descriptive message, push that branch, and open a PR to `main`. Require a teammate review. Merge dependency work (contract/schema/service before UI integration) in small PRs. After each merge, fetch and update all active task branches from `origin/main`. If using rebase, resolve conflicts locally, inspect the complete diff and push rewritten feature history with `--force-with-lease` only when safe and coordinated.

## Explicit non-goals until further instructions

- No real IoT hardware, MQTT broker, cloud service, account/authentication system, paid API, predictive model, or broad resource-transfer network is required by the supplied memo.
- Checkpoints 3 and 4 remain unrevealed and are not assigned invented requirements.
