# BranchSync Checkpoint 2 Demo

## Startup

1. Run `npm install` and `npm run dev` with Node 22.5 or newer.
2. Open `http://localhost:5173` in a browser. SQLite migrations, seeded resources, and initial simulated readings are created on first start.
3. Open a second browser session if demonstrating cross-branch updates.

## Checkpoint 1 continuity

1. Select different branch identities in the two sessions.
2. Send a direct message and confirm it appears in both sessions.
3. Broadcast an announcement and open the connectivity view. Explain these remain part of the same application.

## Monitoring

1. Open **Office monitoring**, select a branch, and review temperature, occupancy, energy load, and last report time.
2. Wait for the simulator tick and point out the updated value/trend. Readings are simulated and stored locally in SQLite.
3. Switch to another branch and show the selected branch's own history and freshness. Explain that the demo status bands are informational, not safety limits.

## Resource coordination

1. Open **Resource management** and review branch availability.
2. Submit a request with a quantity and reason. Pending requests reserve available stock.
3. Approve the request and show the allocation/availability update. Repeat with a rejection to show the quantity is released.
4. Open a second session on the same branch to show the resource updates arrive live.
5. Restart the server and verify readings, inventory, and request decisions persist.

## Product story

Explain that branch managers can see operating conditions and idle capacity from one place, coordinate shared resources, and investigate opportunities to reduce avoidable energy use. Do not claim measured emissions reductions, real sensor coverage, or safety monitoring.
