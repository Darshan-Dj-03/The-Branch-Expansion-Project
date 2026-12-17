# Alpha Branch — Checkpoint 2 Monitoring UI Plan

**Plan status:** Complete.  
**Implementation status:** Implemented on local `alpha`. At the user's direction, this branch contains the complete Checkpoint 2 scope, including the API, SQLite store, simulator and resource workflow that the original branch split assigned to other owners.

## 1. Goal and boundaries

Build an attractive, operational monitoring dashboard that helps a branch lead understand current office conditions and compare branches. It consumes the shared Checkpoint 2 APIs and live events; it does not generate or invent operational readings.

The feature extends the existing React/Vite BranchSync application. It coexists with Checkpoint 1 messaging, announcements, branch navigation, and connectivity UI. The original division assigned only the monitoring view to Alpha; the user's later instruction expanded this implementation to the full checkpoint on Alpha.

The supplied checkpoint memo only requires automating office monitoring and resource management. The initial metric examples below—temperature, occupancy, and energy use—are a proposed demo interpretation, not extra official requirements. Any status bands are demo indicators supplied/configured by the service, not safety or building-code thresholds.

## 2. Intended operator experience

### Dashboard layout

1. **Header:** “Office monitoring”, selected branch context, service/data freshness indicator, and a branch filter. Preserve the app's existing left navigation and workspace identity.
2. **Metric overview:** responsive cards for the latest temperature, occupancy and energy readings. Each card displays value, unit, last-updated time, trend versus the preceding sample where enough history exists, and the API-provided status. Missing/stale data is explicit; never show a fabricated zero.
3. **Recent trends:** compact, time-ordered charts for selected metrics and the latest readings window. Include a visible time range and selected branch. Use a lightweight local SVG/chart implementation unless an existing dependency already covers this well; do not add a charting package without coordination.
4. **Branch comparison:** list branches with latest received status and reading freshness, making offline/stale branches distinguishable from normal readings. Clearly state that “online” reflects app/service connectivity, not verified building sensor health.
5. **Alert/attention area:** show only alert/status records or threshold states returned by the backend contract. If no alert contract is provided, display status summaries without inventing a separate alert system.

On a narrow screen, the cards wrap into one column, charts remain readable or become horizontally scrollable with an accessible text/table fallback, and the branch filter stays usable without horizontal page overflow.

### Visual and motion direction

- Match the existing BranchSync enterprise palette, spacing, typography, icon style, and card treatment instead of introducing a second design system.
- Use smooth, brief transitions for card entry, branch changes, and updated values/statuses; subtle skeleton shimmer is optional. Avoid continuous motion, flashing, large parallax, or motion that hides changes.
- Respect `prefers-reduced-motion: reduce` by removing nonessential transitions/animation. Keep focus rings, hover states, contrast, keyboard operation and readable text labels.
- Use the existing `lucide-react` icons. Do not add remote fonts, paid APIs, or decorative dependencies.

## 3. Planned file ownership

Alpha's PR should be limited to feature-local files:

```text
client/src/features/monitoring/
  MonitoringDashboard.jsx
  MonitoringDashboard.css
  MetricCard.jsx
  MetricTrendChart.jsx
  BranchMonitoringList.jsx
  monitoringClient.js
```

- `MonitoringDashboard.jsx` composes the view and accepts agreed parent props such as the selected branch and branch metadata.
- `MetricCard.jsx` renders one API-derived metric reading, loading state, stale state, and status.
- `MetricTrendChart.jsx` renders time-ordered samples with accessible labels and a nonvisual chart alternative (for example, a compact readings table/list).
- `BranchMonitoringList.jsx` displays branch-level freshness and summary data without taking over global branch navigation.
- `monitoringClient.js` owns feature API calls and data-shape validation/normalization at the client boundary; it must not duplicate shared event constants.
- `MonitoringDashboard.css` scopes styles under a feature root class and contains reduced-motion rules. Do not edit global `client/src/styles.css`.

Expected integration changes belong to Gamma, not Alpha: `client/src/App.jsx` mounts the exported feature; shared contracts/events live in `shared/`; server routes/storage belong to Beta/Gamma. If Alpha discovers a required contract change, propose it in the team PR discussion and coordinate before editing a shared file.

No root dependency or lockfile change is planned. No backend, database, simulator, seed data, or resource-management UI changes are in Alpha's scope.

## 4. Data contract and component boundary

Alpha consumes the proposed contract in `docs/CHECKPOINT_2_PLAN.md`; Beta/Gamma must confirm the final schema before coding. Expected reads:

- `GET /api/monitoring/summary?branchId=<id>` returns the selected branch's latest metric per metric key, `recordedAt`, unit, source, branch identity, and backend-derived freshness/status metadata.
- `GET /api/monitoring/readings?branchId=<id>&limit=<n>` returns the recent window ordered by timestamp (oldest to newest for chart use, or normalized by the client).
- `GET /api/branches` (existing API) supplies branch identity/name/location and service status; prefer the parent's loaded branch data when available.
- Socket.IO `monitoring:update` carries the same validated stored-reading shape as the API. The UI listens only while mounted and filters by selected branch; on branch change it refreshes the summary/history to avoid stale cross-branch state.

Proposed reading fields for the display layer: `{ id, branchId, deviceId, metric, value, unit, source, recordedAt }`; summary metadata may add `{ status, lastSeenAt, isStale }`. These are proposed types, not a guarantee until the team freezes the shared contract.

The view should export a simple component boundary such as:

```jsx
<MonitoringDashboard
  branches={branches}
  branchId={selectedBranchId}
  socket={socket}
/>
```

Gamma may choose the precise props based on its shell. Agree on the props before final integration; keep the feature usable as a mounted screen without changing global navigation itself.

## 5. State and error behavior

- **Initial load:** show layout-matched skeleton cards and chart placeholder while summary/history requests run.
- **No readings:** explain that the branch has not reported data yet, show last known ingest state if available, and keep branch navigation active.
- **Stale reading:** show its timestamp and a clear stale label using backend freshness metadata; do not silently present an old sample as live.
- **Connection loss:** retain last saved values with their timestamps, display a reconnecting/stale notice, and resume live updates after reconnect. Refresh summary/history on reconnect to fill missed socket events.
- **Request failure:** show a nonblocking, actionable retry state; avoid clearing other successful branch data unnecessarily.
- **Rapid branch changes:** cancel or ignore out-of-order responses so a slow previous-branch request cannot replace the selected branch's data.
- **Live updates:** deduplicate by reading ID (or the agreed stable key), append/sort readings by `recordedAt`, cap in-memory chart history to the endpoint's requested window, and update the card without a full-page reload.
- **Invalid payload:** ignore it safely, log a development diagnostic if useful, and keep the view usable.

## 6. Dependencies and handoffs

- **Beta:** finalized persistence/API response shape, units, ordering, latest summary, and freshness semantics. Alpha should not pick its own threshold or claim safety alerts.
- **Gamma:** shared event/type exports, simulator source/timing, app-shell mount/branch selection, and reconnection integration. Gamma owns `App.jsx` and shared contract files.
- **Delta:** no direct dependency for the monitoring UI; coordinate only if its demo checklist needs dashboard screenshots/labels or if shared navigation changes.
- **Team:** confirm metric names and units, whether summary/status bands are supplied by the server, and the initial demo data before Alpha begins implementation.

## 7. Verification checklist

When implementation is authorized and Beta/Gamma interfaces exist, verify:

1. The dashboard mounts inside the existing application without removing messages, announcements, or connectivity views.
2. Selecting a different branch loads only that branch's summary and history; late responses from the prior selection do not overwrite it.
3. Cards display the actual value, unit, source/last-seen time and status from the service; missing and stale values are unmistakable.
4. New matching `monitoring:update` events update the card/chart once; events for other branches are not mixed into the selected branch view.
5. Reconnect refreshes API history and catches up on missed updates.
6. Loading, empty, API-error, retry, offline, and invalid-data states are readable and do not break existing app navigation.
7. At mobile width, keyboard-only navigation, focus visibility, screen-reader labels, color contrast, and `prefers-reduced-motion` work as intended.
8. Existing Checkpoint 1 direct messages, announcements, and connectivity behavior still work in the integrated app.

Record checks actually performed; do not claim the UI works until it has been run against the integrated API.

## 8. Branch and integration workflow

1. The implementation was made on local `alpha`, which already contained the latest `origin/main` integration commit.
2. Review the full diff, then commit with a focused message such as `feat: add monitoring, resources, and SQLite persistence` and push to `origin/alpha`.
3. Open a PR from `alpha` to `main`; include migration/setup steps, the Node requirement, verification evidence, and the demo limitations.
4. Resolve conflicts by preserving the Checkpoint 1 flows and Checkpoint 2 feature behavior; do not blindly choose one side.

## 9. Plan completion record

This plan and implementation are complete locally. Actual changed paths, build/API verification, and remaining limitations are recorded in `docs/ALPHA_CHECKPOINT_2_COMPLETION.md`.
