# Beta Branch Plan — Server, Routing, and Message Persistence

**Status:** Implemented locally on `beta`.

## Completed scope

- Branch discovery returns the seeded branch metadata, the plan's `location` field, and current service connection status.
- Conversation history validates both branch query parameters, filters to the requested pair, sorts by creation time, and returns the latest 200 messages.
- Socket.IO validates branch selection and direct message recipients, derives the sender from the joined socket, and routes accepted messages to both branch rooms.
- Messages are written before delivery. The JSON repository serializes reads and writes, uses atomic file replacement, and remains isolated behind `getConversation` / `saveMessage` for later database replacement.
- Connection status is updated when a socket joins, switches branches, or disconnects. Rejoining the same branch does not create a false offline/online transition.
- Invalid JSON request bodies receive a client error response; other API and persistence failures remain server errors.

## Files changed

- `server/src/index.js`
- `server/src/messageStore.js`

The shared event names and branch seed data were already established in `shared/branches.js` by the integration foundation, so beta consumes that contract without duplicating it. The pre-existing alpha client and root project setup were left in place.

## Verification and remaining dependencies

- Automated and two-client checks were not run in this environment. Dependencies are not installed (`node_modules` is absent); run `npm install`, then follow the verification steps in `docs/BRANCH_PLAN.md` when a runtime walkthrough is available.
- Message history uses a local JSON file and supports one server process. Use a shared database adapter before running multiple service instances.
- Branch identity remains demo-level and is not authenticated; add authentication and branch membership enforcement before using this for private communications.
