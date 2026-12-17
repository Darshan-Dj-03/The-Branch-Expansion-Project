# Delta — Checkpoint 2 Plan

**Status:** Proposed; no implementation started.

## Goal

Give branch operators a clear resource inventory and request/decision workflow, and prepare a concise live demo showing how Checkpoint 2 extends the working communication platform.

## Features and files

- Resource list by branch, category/quantity/availability, pending request states, request form with reason/quantity, and decision feedback.
- Live `resource:update` handling so request decisions and allocations update without refresh.
- Accessible responsive resource components with feature-local styles, subtle state transitions, reduced-motion support, and explicit errors for invalid/unavailable requests.
- Own `client/src/features/resources/**` and `docs/checkpoint-2-demo.md`. Do not edit `App.jsx`, global styles, `shared/**`, or server resource routes without the owner's agreement.
- Demo checklist covers the existing messaging/announcement flow plus simulator monitoring and a request approval/rejection, and captures a brief SDG/resource-efficiency explanation without unsupported impact claims.

## Dependencies and interfaces

- Depends on beta's resources/request API and gamma's shared payloads and app-shell integration.
- Proposed interface: GET resources/requests for the selected branch; POST a request; PATCH its decision; listen for `resource:update`. Server remains authoritative for stock and request status.
- Use seeded demo records from beta; do not add duplicate frontend-only inventory data.

## Verification and integration

- Review empty/loading/error states, request validation feedback, pending-to-decided updates, insufficient quantity behavior, mobile layout, keyboard access, and reduced-motion presentation.
- Walk through two branches and ensure Checkpoint 1 messaging remains accessible during the resource demo.
- Submit a focused PR with demo steps and verification notes; integrate after beta's endpoints and gamma's event contract are available.
- After completing this plan, save a separate `docs/DELTA_CHECKPOINT_2_COMPLETION.md` record with implemented scope, files, checks, and remaining dependencies.
