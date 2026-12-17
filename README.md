# BranchSync

BranchSync is a distributed office communication prototype. The shared `gamma` foundation provides a runnable React/Vite and Express/Socket.IO application shell, with branch and messaging contracts in `shared/`.

## Run locally

Requires Node.js 20 or newer and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API and Socket.IO service listens on port `3001`. To demonstrate branch-to-branch delivery, open the app in two browser sessions. Use the branch selector in the left panel to give each session a different branch identity, then select the other branch and send a message. Messages are stored in `server/data/messages.json` and remain available after a server restart.

You can copy `.env.example` to `.env` to change the service port or client origin. The defaults work for local development. Do not put credentials in `.env.example` or commit `.env`.

For a production-style static build, run `npm run build` then `npm start`; Express serves `dist/` and the API/socket service from the same process. Set `CLIENT_ORIGIN` to the browser origin when serving the client separately.

## Checkpoint 1 behavior

- Five seeded office branches are available in the demo.
- Branch clients connect to Socket.IO and join their selected branch room.
- A sender can address another branch; the server takes the sender identity from the joined socket, validates the recipient/body, persists the message, then emits it to both branch rooms.
- The message view loads the latest 200 entries in a branch conversation. Connection indicators report whether demo clients are connected to this service.
- The local JSON store is suitable for a single-process hackathon demo. It is not a multi-server database; replace it with a shared database adapter before horizontal scaling.

## Demo identity limitation

The branch selector is intentionally a demo identity switch, not authentication. Anyone who can reach the app can select any seeded branch. Do not use this prototype for sensitive communications without adding authenticated users, branch membership checks, transport security, and an appropriate shared database.

## Project planning

- [Branch plan and ownership](docs/BRANCH_PLAN.md)
- [Alpha branch completion plan](docs/ALPHA_PLAN.md)
- [Gamma branch completion plan](docs/GAMMA_PLAN.md)
