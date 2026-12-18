# Alpha end-to-end workspace implementation plan

**Branch:** `alpha`  
**Checkpoint context:** builds on the existing Checkpoint 1 communication and Checkpoint 2 monitoring/resource work.  
**Scope note:** the official Checkpoint 3 and 4 requirements remain unrevealed; this is the team's requested product vision, not a claim about official checkpoint requirements.

## Goal

Replace demo identity and local-only state with an authenticated, organization-scoped application that can be demonstrated end to end across multiple branch users. Preserve the existing interface styling while making its controls reflect real membership and persisted state.

## Architecture

- React/Vite frontend on Vercel.
- Express/Socket.IO service on Render.
- Firebase Authentication for email/password and Google login, with verified email required for workspace access.
- Cloud Firestore accessed only through Firebase Admin SDK on the API server.
- One organization document tree contains branches, members, conversations, announcements, monitoring snapshots, resources, and resource requests. User profiles and hashed invitation records are top-level collections.
- Socket.IO verifies Firebase ID tokens at connection time and derives organization and branch rooms from the server-side membership record.

## User and organization flows

1. Register or log in with email/password or Google; provide sign-out.
2. New users create an organization and first branch or join through a branch invitation.
3. Owners/admins can create branches and issue/revoke branch invitation codes.
4. The assigned branch is immutable in the user-facing identity control; the server derives it from membership.

## Application capabilities

- Direct branch conversations are separate from organization-wide announcements. Both are stored in Firestore and broadcast to authenticated members in the same organization.
- Monitoring stores snapshots and exposes recent readings and freshness. Simulated readings continue to support a no-hardware demo; authenticated hardware ingestion uses the same validation/storage model.
- Resource requests reserve stock transactionally; owner/admin decisions release the reservation or allocate the inventory.
- Branch presence is scoped to the organization and reports active signed-in Socket.IO sessions.

## Access controls

- Every API endpoint validates the Firebase ID token and resolves active membership.
- Branch/resource/message IDs are checked against the member's organization.
- Organization and branch creation, invite issuance, and resource decisions require owner/admin role.
- Browser-side Firestore rules deny direct reads/writes; server access uses the Admin SDK.
- Invitation codes are random, stored as hashes, expire after seven days, have a use limit, and can be revoked when a replacement is issued.

## Deployment and configuration

- Vercel hosts the Vite static app and provides Firebase web config plus `VITE_SERVER_URL` at build time.
- Render runs the long-lived API and Socket.IO process with a server-only Firebase service account and an exact `CLIENT_ORIGIN` allowlist.
- Firestore is the durable store so service restarts or ephemeral Render filesystems do not erase application data.
- `docs/DEPLOYMENT.md` documents setup and deployment variables. No credentials are committed.

## Completion / limitations

- Core auth, organization, branch, messaging, announcement, monitoring, resource, and deployment paths are represented in the alpha implementation.
- Actual deployment requires the team's Firebase project and Vercel/Render accounts/secrets.
- This product vision must not be described as the official CP3/CP4 memo until those instructions are revealed.
- Audit logging, rate limiting, file attachments, strict organization-specific domain policy, account recovery flows, retention tooling, and production availability guarantees are outside this hackathon implementation.
