import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { API, EVENTS } from '../../shared/branches.js';
import { authenticateSocket, firebaseAdminReady } from './auth/firebaseAdmin.js';
import { registerOrganizations } from './features/organizations/registerOrganizations.js';
import { registerMessaging } from './features/messages/registerMessaging.js';
import { registerAnnouncementRoutes, registerAnnouncements } from './features/announcements/registerAnnouncements.js';
import { registerResources } from './features/resources/registerResources.js';
import { registerIot } from './features/resources/registerIot.js';

const app = express();
const server = http.createServer(app);
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean);
const io = new Server(server, { cors: { origin: origins, methods: ['GET', 'POST', 'PATCH'] } });
const connectedBranches = new Map();
const branchKey = (organizationId, branchId) => `${organizationId}:${branchId}`;
app.use(express.json({ limit: '32kb' }));
app.use(cors({ origin: origins, allowedHeaders: ['Content-Type', 'Authorization', 'x-device-key'] }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', firebaseConfigured: firebaseAdminReady }));
const getBranchStatus = (organizationId, branchId) => (connectedBranches.get(branchKey(organizationId, branchId)) || 0) > 0 ? 'online' : 'offline';
registerOrganizations(app, getBranchStatus);
registerMessaging(app, io, getBranchStatus);
registerAnnouncementRoutes(app);
registerResources(app, io);
registerIot(app, io);

app.use(express.static(resolve('dist')));
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/') && existsSync(resolve('dist/index.html'))) return res.sendFile(resolve('dist/index.html'));
  next();
});
app.use((error, _req, res, _next) => {
  console.error(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  res.status(status).json({ error: status >= 500 ? 'The request could not be completed.' : error.message || 'Invalid request.' });
});

io.use(authenticateSocket);
io.on('connection', (socket) => {
  const { organizationId, branchId } = socket.data.user.membership;
  const key = branchKey(organizationId, branchId);
  connectedBranches.set(key, (connectedBranches.get(key) || 0) + 1);
  const status = (id, state) => io.to(`org:${organizationId}`).emit(EVENTS.status, { branchId: id, status: state, observedAt: new Date().toISOString() });
  status(branchId, 'online');
  registerAnnouncements(io, socket);
  socket.on('disconnect', () => {
    const count = Math.max(0, (connectedBranches.get(key) || 1) - 1);
    connectedBranches.set(key, count);
    if (!count) status(branchId, 'offline');
  });
});

const port = Number(process.env.PORT || 3001);
server.listen(port, '0.0.0.0', () => console.log(`BranchSync API and Socket.IO listening on ${port}`));
function shutdown() { server.close(() => process.exit(0)); setTimeout(() => process.exit(1), 5000).unref(); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
