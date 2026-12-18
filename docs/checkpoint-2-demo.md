# BranchSync end-to-end demo checklist

## Before the demo

1. Complete the Firebase, Render, and Vercel setup in [DEPLOYMENT.md](DEPLOYMENT.md), or use the local environment in `.env.example`.
2. Confirm `/api/health` reports `status: ok` and `firebaseConfigured: true`.
3. Sign in as the organization owner. Create the organization and first branch if this is the first run.
4. Open Organization settings, create one or more additional branches, and issue a separate invite code for each.
5. Sign up a separate account for each branch session and join that branch with its invite. Verify email for email/password accounts.

## Judge walkthrough

1. Show that accounts are signed in and assigned to separate branches in one organization. Sign out and sign back in to demonstrate account identity.
2. Send a direct message from one branch to another. Show live delivery in the recipient session and the same conversation history after reload.
3. Switch to Announcements and broadcast an organization-wide update. Show the update arriving live in other signed-in branch sessions and remaining in the feed after reload. Broadcasts are distinct from direct conversation history.
4. Open Office monitoring. Show current simulated temperature, occupancy, and energy snapshots, freshness, and trend history across organization branches. State clearly that readings are simulated, not physical safety sensors.
5. Submit a resource request as a branch member. Sign in as the organization owner/admin, approve or reject it, and show the reservation/allocation update on the requesting branch.
6. Open Organization settings and show branch locations, invite issuance, and invite rotation. Explain that codes expire after seven days and a newly issued code revokes older codes for that branch.
7. Briefly show the Vercel frontend and Render API health endpoint, plus the organization scoped Firestore structure.

## Limitations to state clearly

- Checkpoint 3 and Checkpoint 4 official memos have not been revealed. This demonstration extends the project vision but does not claim to implement unrevealed official requirements.
- Monitoring values use the simulator unless hardware ingestion is configured.
- The system is a hackathon application and has not received an enterprise security or availability certification.
