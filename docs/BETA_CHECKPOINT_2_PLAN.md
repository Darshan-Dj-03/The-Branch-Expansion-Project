# Beta — Checkpoint 2 Plan

**Status:** Proposed; no implementation started.

## Goal

Add durable local storage and validated server workflows for office readings and resource requests without changing the working Checkpoint 1 messaging persistence or routing.

## Features and files

- SQLite initialization, schema migration(s), parameterized repository methods, and deterministic demo seed data.
- Persist/query sensor readings; list branch resources and requests; create requests; approve/reject with transaction-protected quantity/status invariants.
- Own `server/src/db/**`, `server/src/features/resources/**`, and `server/src/features/monitoring/monitoringRepository.js` (or a beta-owned monitoring repository module agreed with gamma). Do not edit root package files, `server/src/index.js`, or shared event constants without coordination.
- Add migrations for `sensor_readings`, `resources`, and `resource_requests`; document backup/reset behavior for local demo data.

## Dependencies and interfaces

- Agree with gamma on the repository interface consumed by the simulator and routes before implementation. Proposed interface: `saveReading(reading)`, `getRecentReadings(branchId, limit)`, `getMonitoringSummary(branchId)`, `listResources(branchId)`, `createResourceRequest(input)`, and `decideResourceRequest(id, decision)`.
- Gamma coordinates the chosen SQLite driver and `package.json`/lockfile changes. Confirm installability on the team's Node version before merging a native module.
- Preserve the existing message JSON store and announcement behavior. Resource operations should emit through the shared event contract after the database transaction succeeds.

## Verification and integration

- Check migration on a fresh DB and existing DB, seeded data, invalid branch/resource IDs, negative/non-integer quantities, insufficient availability, invalid state transitions, and persistence after restart.
- Confirm request approval updates allocations exactly once under duplicate/retried decisions; use transaction-safe repository methods.
- Submit a focused PR with migration/setup instructions, schema notes, verification results, and explicit limitations. Integrate before gamma's simulator depends on readings storage.
- After completing this plan, save a separate `docs/BETA_CHECKPOINT_2_COMPLETION.md` record with implemented scope, files, checks, and remaining dependencies.
