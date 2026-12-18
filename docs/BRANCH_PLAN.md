# BranchSync Branch Plan

## Repository state and planning assumptions

- The current checkout has a clean worktree on local `alpha`, whose `HEAD` matches the latest `origin/main` integration commit (`1ff81a6`, PR #4). Local `alpha` is ahead of `origin/alpha` because the integration commit has not been pushed to that feature branch.
- Local `main` still points at the earlier Checkpoint 1 commit (`ece6381`) and is behind `origin/main`; fetch and fast-forward it before creating/updating task branches.
- `origin` is configured to the project GitHub repository. At this inspection, remote refs for `main`, `alpha`, `beta`, `gamma`, and `delta` were visible. Verify remote state again before pushing or opening a pull request.
- The alpha implementation added the initial client/server/shared scaffolding. Beta, gamma, and delta have since integrated the server persistence/routing, shared shell, announcements, and connectivity work into Checkpoint 1.
- Checkpoint 2 scope and branch assignments are now planned in [CHECKPOINT_2_PLAN.md](CHECKPOINT_2_PLAN.md), with individual branch plans in this `docs/` directory.
- The user directed that all Checkpoint 2 slices be implemented together on `alpha`; see [ALPHA_CHECKPOINT_2_COMPLETION.md](ALPHA_CHECKPOINT_2_COMPLETION.md) for actual files and verification.

### Plan completion records

After completing each branch plan, save a separate Markdown completion record in `docs/` (for example, `docs/ALPHA_PLAN.md`) with the completed scope, files changed, verification performed, and remaining integration dependencies. Keep this architecture/ownership plan as the shared planning reference and update it when responsibilities or shared contracts change.

## A. Proposed Checkpoint 1 architecture

Use a small, modular web application with a clear path to later capabilities:

- **Frontend:** React with Vite. Organize the UI around branch selection/status and a branch-to-branch conversation view. Use a restrained, consistent CSS approach; Tailwind is optional and should only be added if it helps the team move faster.
- **Backend:** Node.js and Express provide the HTTP API and serve as the single application service in the initial prototype.
- **Networking and live communication:** Socket.IO connects browser clients to the service. Rooms are keyed by stable branch IDs; the server validates the sender and recipient and routes direct messages or broadcast announcements. HTTP endpoints provide branch discovery and message history, while socket events deliver live updates.
- **Persistence:** Start with SQLite for a zero-cost, low-setup prototype if durable history is needed. Keep storage behind a repository interface so a later PostgreSQL/Supabase adapter can be introduced without changing the UI or socket contract. If the team chooses in-memory storage for the first demo, document that history resets on restart and keep the same interface.
- **Branch identity:** Use a stable `branchId` plus display name and location metadata. Do not use a branch name alone as an authorization mechanism. For the hackathon demo, seed several example branches; leave registration/authentication as a later decision unless the checkpoint requires it.
- **IoT:** No hardware or MQTT broker is required for Checkpoint 1. Future sensor ingestion should enter through a separate adapter/interface, with simulated readings supported alongside hardware readings.
- **Data/analytics:** Capture useful timestamps and branch identifiers with messages. Keep analytics out of the first milestone until they answer a concrete operational question or a revealed checkpoint requires them.
- **Suggested repository shape:** `client/` for React, `server/` for Express/Socket.IO, `shared/` for event names and payload types, and `docs/` for architecture and run instructions. Keep root scripts/config minimal and agree on them before creating them.

### Initial API and event contract

Agree on these shapes before frontend and server work diverge; exact paths can be finalized together in the first implementation PR.

- `GET /api/branches` returns `[{ id, name, location, status }]`.
- `GET /api/messages?branchId=<id>&with=<id>` returns persisted messages for that conversation, ordered by creation time.
- `message:send` accepts `{ recipientBranchId, body, clientMessageId }`; the server derives the sender from the connected client/session and validates the payload.
- `message:new` emits `{ id, clientMessageId, senderBranchId, recipientBranchId, body, createdAt }` to the relevant branch rooms.
- `announcement:send` accepts `{ body, clientMessageId }`; `announcement:new` distributes a validated announcement to all branch rooms.
- `branch:status` emits `{ branchId, status, observedAt }`; status means connectivity to this service, not general network health.
- Shared event strings and payload definitions live in `shared/`. Do not copy event names/types into separate frontend and backend constants.

## B. Four-branch development plan

These are initial feature slices, not permanent technology ownership. Members can exchange or split responsibilities after coordinating with the team. Each slice has a narrow file boundary to support parallel work.

### `alpha` — message flow and conversation experience

- **Initial responsibility:** Own the end-to-end direct-message experience, working against the agreed event/API contract and seeded branch list.
- **Features:** Branch/conversation selection, message history display, send flow, delivery/error states, responsive layout.
- **Expected files:** `client/src/features/messaging/**`, `client/src/features/branches/BranchPicker.*`, and feature-local styles/assets. Avoid root setup, shared contract and server files.
- **Dependencies:** Needs the branch/message contract and a mock service or agreed server event contract from `beta`; can begin with a local fixture kept inside the feature.
- **Interfaces:** Consume `GET /api/branches`, `GET /api/messages`, and `message:new` / `message:send` as specified above. Keep UI-facing types imported from `shared/` when available.
- **Verification:** Check selection, empty/history states, sending, receiving, malformed/server-error feedback, and narrow viewport behavior using the available local app.
- **Integration:** Submit a focused PR after the client shell and shared contract land. Do not independently change global routing, root dependencies or shared event types.

### `beta` — server, routing and message persistence

- **Initial responsibility:** Implement the service-side branch discovery, Socket.IO connections, direct message routing and persistence adapter.
- **Features:** Express API, Socket.IO room lifecycle, validation, message storage/history, seeded branch data, connection status updates.
- **Expected files:** `server/src/**`, `server/package.json` only if a separate server package is agreed, and server-specific configuration. Avoid `client/src/**` and shared event definitions unless coordinated.
- **Dependencies:** Needs the initial contract and a coordinated decision on SQLite versus documented in-memory storage; can stub the shared types until `gamma` lands.
- **Interfaces:** Implement the API and events listed above. Persist server-accepted messages before emitting them; report failures without claiming delivery.
- **Verification:** Exercise two or more simulated branch clients, history ordering, validation, disconnect/reconnect and server errors.
- **Integration:** Keep storage behind a repository interface and submit an API/socket implementation PR. Coordinate any root scripts or dependencies with `gamma` before editing.

### `gamma` — shared contract, app shell and integration setup

- **Initial responsibility:** Establish the minimum shared contract and the runnable project shell so feature work can integrate early.
- **Features:** Shared event/payload definitions, Vite/React entry point and app shell, Express app startup wiring, development scripts, `.env.example` with placeholders only, and concise local run instructions.
- **Expected files:** `shared/**`, `client/src/main.*`, `client/src/App.*`, root `package.json` and lockfile, `.gitignore`, `README.md`, `docs/ARCHITECTURE.md` if useful. Coordinate server entry wiring with `beta` before touching `server/src/**`.
- **Dependencies:** Aligns with `alpha` and `beta` on API/event names before freezing shared types. Other branches should not modify root package/lock files concurrently.
- **Interfaces:** Publish the shared branch, message, announcement and status types/event constants. Keep the app shell's service boundary small so feature components can be mounted without replacing the shell.
- **Verification:** Confirm the documented local start flow works once server and client slices are integrated; verify no secrets are present and environment placeholders are clear.
- **Integration:** Land the smallest runnable foundation first. Afterward, root config changes require a brief agreement in the team channel and one designated PR at a time.

### `delta` — broadcast, connectivity and end-to-end demo support

- **Initial responsibility:** Implement the broadcast and connection-status slice plus a repeatable demo walkthrough once the shared contract is available.
- **Features:** Announcement composer/feed or client integration, online/offline indicators, reconnect behavior at the UI boundary, seeded multi-branch demo data and a short demo checklist. Prefer feature-local components.
- **Expected files:** `client/src/features/announcements/**`, `client/src/features/connectivity/**`, `docs/demo-checklist.md`, and optionally `server/src/features/announcements/**` only after coordinating with `beta` and reserving those files.
- **Dependencies:** Depends on `gamma`'s contract and shell; consumes `beta`'s status and announcement events. Coordinate server-side work to avoid overlapping `server/src/**` ownership.
- **Interfaces:** Use the announcement and `branch:status` contracts above. UI should distinguish service connection status from unmeasured network health.
- **Verification:** Demonstrate broadcast reception by multiple branches, disconnect/reconnect presentation, and a clean first-run demo path.
- **Integration:** Start with client and demo documentation. Any server changes should be a separate, coordinated PR or assigned explicitly after `beta`'s initial server slice is integrated.

## C. File ownership and conflict prevention

| Area | Initial owner | Coordination rule |
| --- | --- | --- |
| `client/src/features/messaging/**` | `alpha` | Other branches consume the exported feature interface; changes are coordinated with `alpha`. |
| `server/src/**` | `beta` | One server owner at a time. `delta` may add a server feature only after reserving its paths with `beta`. |
| `shared/**` | `gamma` | Contract changes are proposed in the team channel/PR and reviewed by both client and server owners. |
| `client/src/main.*`, `client/src/App.*` | `gamma` | Feature owners integrate through agreed mounts/exports; avoid editing the shell concurrently. |
| `package.json`, lockfile, Vite/config files, `.gitignore` | `gamma` coordinator | Announce changes; one PR at a time. Do not hand-edit lockfiles in parallel. |
| `docs/BRANCH_PLAN.md` | Team/coordinator | Update only when responsibilities or architecture materially change; mention the update in the PR. |
| `docs/demo-checklist.md` | `delta` | Keep demo notes separate from architecture/setup docs. |

Rules for all branches:

1. Pull the latest `main` before starting a task, then work only on the assigned branch. Since the current clone has no commits and no verified remote refs, first fetch and inspect GitHub branches before the initial push/PR.
2. Keep PRs focused on one slice. Avoid formatting or renaming unrelated files.
3. Before editing a shared file, tell the team which file and change are needed; wait for the current owner to finish or agree on a handoff.
4. Put cross-cutting API/event changes in `shared/` and update both producers and consumers in a coordinated sequence.
5. Never commit credentials or `.env`; commit only `.env.example` placeholders.
6. Resolve conflicts by understanding both sides, preserving both intended features, and asking the respective owners when behavior is unclear. Do not blindly select “ours” or “theirs.”

## D. Integration strategy

- Use `main` as the reviewed integration branch. Each member pushes to their corresponding branch (`alpha`, `beta`, `gamma`, or `delta`) and opens a PR into `main`.
- Integrate in small steps: shared runnable shell and contract, server contract implementation, client messaging experience, then broadcast/connectivity demo slice. Reorder if actual dependencies require it, but keep one agreed event/API contract.
- Require at least one teammate review for each PR. Review contract compatibility, validation/error behavior, local run instructions, and the changed feature. The author should demonstrate the feature locally before merge.
- Before opening or updating a PR, fetch and rebase the feature branch onto the latest `origin/main` (or merge `origin/main` if the team prefers merge commits consistently). Do not mix rebase and merge policies within one PR without agreement. Resolve conflicts locally, inspect the final diff, and rerun the relevant manual checks.
- Avoid conflicts by assigning disjoint paths, communicating shared-file edits, keeping commits small, and integrating foundational shared changes early. Do not force-push shared branches; if a rebase requires a rewritten branch, coordinate with its owner and use `--force-with-lease` only when safe.
- The author merges the reviewed PR using the repository's agreed merge method. After merge, every member fetches and updates their local branch from `origin/main` before starting the next feature.
- Integration smoke check: start the documented app, open at least two branch clients, send a direct message both ways, reload and inspect history, send a broadcast, and disconnect/reconnect a client to observe status. Record any unverified behavior in the PR/demo checklist.

### Suggested Git commands after remote branches are verified

For each member, replace `<branch>` with their branch name. These commands assume `main` is the shared integration branch and the clone has been initialized with the correct remote:

```bash
git fetch origin
git switch <branch>
git pull --rebase origin <branch>
# Make and review the feature changes
git add <files>
git commit -m "feat: describe the completed feature"
git push -u origin <branch>
```

Before requesting review, bring the feature branch up to date with `main`:

```bash
git fetch origin
git switch <branch>
git rebase origin/main
# If conflicts occur: edit each conflicted file, then
git add <resolved-files>
git rebase --continue
# Inspect and verify the result, then update the remote feature branch
git push --force-with-lease origin <branch>
```

Open a Pull Request from `<branch>` into `main`, request a teammate review, and merge through GitHub after approval. If the team chooses merge commits instead of rebasing, merge `origin/main` into the feature branch and push normally; agree on one approach before the first PR. Never push feature work directly to `main`.

## E. Initial development sequence for Checkpoint 1

1. Verify GitHub access, `main`, remote branch names and repository permissions. Fetch before doing feature work; the current environment could not reach GitHub.
2. Approve this plan, agree on the initial API/event contract, choose SQLite or documented in-memory history, and designate the root configuration coordinator.
3. `gamma` creates the smallest runnable client/server shell and shared contract; land that foundation early.
4. `beta` implements branch discovery, socket room connections, validated direct message routing, and history persistence behind the repository interface.
5. `alpha` connects the messaging interface to the API and socket events, including loading, send, receive and error states.
6. `delta` adds announcements, connectivity indicators, reconnect handling and the multi-branch demo checklist, coordinating server file changes with `beta`.
7. Integrate each focused PR into `main`, run the two-branch end-to-end smoke check, then add branches to the demo and verify broadcast/history/reconnect behavior.
8. Commit and push the complete working Checkpoint 1 version, share the repository as required by the organizers, and record the demo steps before moving to new checkpoint instructions.

## F. Future extensibility

- Keep transport events, HTTP handlers, persistence, UI features and future integrations behind small interfaces. This lets later requirements add modules without replacing the communication path.
- Add resource and inventory capabilities as separate feature areas with their own domain models and API/event contracts; do not pre-build speculative endpoints now.
- Add IoT data through a sensor-ingestion adapter that can accept simulated or hardware-originated readings. MQTT is an optional transport, not a requirement for the initial application to run.
- Keep storage portable by isolating SQLite/PostgreSQL access behind repository interfaces and migrations. Preserve message and branch identifiers if storage changes.
- Add analytics only when data and a real decision use case justify them; expose aggregates through a separate service/API rather than embedding analytics logic in UI components.
- Checkpoint 2 requirements are in the supplied memo and the proposed implementation is tracked in [CHECKPOINT_2_PLAN.md](CHECKPOINT_2_PLAN.md). Checkpoint 3 and 4 remain unrevealed; do not assign them invented features.
# Current architecture note

This file records the original four-branch Checkpoint 1 planning snapshot. The alpha end-to-end implementation now uses Firebase Authentication + organization-scoped Firestore and a Vercel/Render deployment shape. See [ALPHA_END_TO_END_PLAN.md](ALPHA_END_TO_END_PLAN.md) and [DEPLOYMENT.md](DEPLOYMENT.md) for the current architecture. Keep the original branch ownership notes as historical planning context; update the current plan document in a new Markdown file when a later checkpoint plan is completed.

