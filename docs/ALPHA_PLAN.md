# Alpha Branch Plan — Branch-to-Branch Messaging

**Status:** Implemented locally on `alpha` (not committed or pushed).

## Goal

Deliver the `alpha` messaging slice as a runnable demonstration: multiple branch clients can select identities, send direct real-time messages, and load conversation history. This implementation uses the agreed REST and Socket.IO contract. Branch identity is demo-level and is not authentication.

## Scope

- React/Vite messaging interface for selecting sender and recipient branches.
- Express API for branch list and conversation history.
- Socket.IO for direct message delivery and connection status.
- Local JSON-backed message repository to keep setup free and self-contained. The repository module is isolated for later database replacement.
- Persistent message history, input validation, connection/error states, setup instructions, and a two-client walkthrough.

## Completion record

See the repository changes in `client/`, `server/`, `shared/`, root package/configuration files, and `README.md`.

## Verification and limitations

- Node syntax checks passed for `server/src/index.js`, `server/src/messageStore.js`, `scripts/dev.js`, and `vite.config.js`.
- Full application build and two-client manual walkthrough could not be run because dependencies are not installed. `npm install --offline` failed because the local npm cache lacks the Express registry metadata; network access to GitHub was also unavailable during repository inspection.
- No remote branch state could be checked. The local repository has no commits and no local `main`, so this work has not been committed or pushed; verify the remote base before creating the first commit/PR to preserve the correct history.
- The implementation adds the minimal shared app shell, server and configuration because this checkout contained only `.git` and the plan document. These foundation files are needed to demonstrate the `alpha` messaging feature end to end in this repository state.
- The local JSON store supports a single server process only. The branch picker is a demo identity switch and does not authenticate users.
