# Gamma — Checkpoint 2 Plan

**Status:** Proposed; no implementation started.

## Goal

Define the shared monitoring/resource interfaces, feed simulated office readings through the same validated ingestion path intended for future sensors, and mount feature views into the existing BranchSync shell.

## Features and files

- Add shared event names and payload shapes for monitoring and resource updates in `shared/branches.js` or an adjacent `shared/checkpoint2.js` module.
- Build a configurable local sensor simulator that produces plausible temperature, occupancy, and energy readings for seeded branches at a modest interval. Tag source as `simulated`; start/stop with server lifecycle and avoid unbounded timers or excessive DB writes.
- Add the ingestion route/service in `server/src/features/monitoring/simulator.js` and `registerMonitoring.js`, calling beta's repository/service interface; emit `monitoring:update` only after durable save.
- Integrate alpha's monitoring dashboard and delta's resource view into existing navigation in `client/src/App.jsx` after their components are ready.
- Coordinate driver/dependency and script changes in `package.json`, `package-lock.json`, `.env.example`, and Vite/root config; avoid concurrent edits.

## Dependencies and interfaces

- Depends on beta's SQLite reading repository, validated schema and resource routes, plus alpha/delta's exported UI components.
- Agree with beta on the reading repository method and payload fields; agree with alpha/delta on exact API paths and events before freezing shared exports.
- Future hardware can call the same ingestion service with source `hardware`; MQTT/ESP32 wiring is not part of this checkpoint unless requested.

## Verification and integration

- Verify simulator emits data for multiple branches, tags source/timestamp/unit, handles shutdown, and persists before broadcasting. Confirm invalid readings are rejected and connection drops do not crash the service.
- Verify existing message, announcement, and connectivity paths continue working after app-shell changes.
- Integrate contract first, service next, feature mounts after feature PRs, and update `README.md` only with agreed setup behavior.
- After completing this plan, save a separate `docs/GAMMA_CHECKPOINT_2_COMPLETION.md` record with implemented scope, files, checks, and remaining dependencies.
