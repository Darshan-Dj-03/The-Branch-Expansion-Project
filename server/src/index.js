import http from 'node:http';
import express from 'express';
import { Server } from 'socket.io';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { API, BRANCHES, EVENTS } from '../../shared/branches.js';
import { getConversation, saveMessage } from './messageStore.js';
import { registerAnnouncements } from './features/announcements/registerAnnouncements.js';
import { registerMonitoring } from './features/monitoring/registerMonitoring.js';
import { registerResources } from './features/resources/registerResources.js';
import { db } from './db/database.js';

const app = express();
const server = http.createServer(app);
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const io = new Server(server, { cors: { origin: allowedOrigin } });
const branchIds = new Set(BRANCHES.map(({ id }) => id));
const connectedBranches = new Map();

app.use(express.json({ limit: '16kb' }));
const stopMonitoring = registerMonitoring(app, io);
registerResources(app, io);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get(API.branches, (_req, res) => {
  res.json(BRANCHES.map((branch) => ({
    id: branch.id,
    name: branch.name,
    location: branch.city,
    status: (connectedBranches.get(branch.id) || 0) > 0 ? 'online' : 'offline',
  })));
});
app.get(API.messages, async (req, res, next) => {
  const { branchId, with: withBranchId } = req.query;
  if (typeof branchId !== 'string' || typeof withBranchId !== 'string'
      || !branchIds.has(branchId) || !branchIds.has(withBranchId) || branchId === withBranchId) {
    return res.status(400).json({ error: 'Choose two different valid branches.' });
  }
  try {
    res.json(await getConversation(branchId, withBranchId));
  } catch (error) {
    next(error);
  }
});
app.use(express.static(resolve('dist')));

app.use((error, _req, res, _next) => {
  console.error(error);
  const status = [400, 404, 409].includes(error.status) ? error.status : 500;
  const message = status === 500 ? 'The request could not be completed.' : error.message;
  res.status(status).json({ error: message || 'The request body is not valid JSON.' });
});

function publishStatus(branchId) {
  io.emit(EVENTS.status, {
    branchId,
    status: (connectedBranches.get(branchId) || 0) > 0 ? 'online' : 'offline',
    observedAt: new Date().toISOString(),
  });
}

io.on('connection', (socket) => {
  registerAnnouncements(io, socket);
  let branchId;
  socket.on(EVENTS.join, (payload) => {
    if (!payload || !branchIds.has(payload.branchId)) {
      socket.emit(EVENTS.error, { error: 'Select a valid branch to connect.' });
      return;
    }
    if (branchId === payload.branchId) return;
    if (branchId) {
      socket.leave(`branch:${branchId}`);
      connectedBranches.set(branchId, Math.max(0, (connectedBranches.get(branchId) || 1) - 1));
      publishStatus(branchId);
    }
    branchId = payload.branchId;
    socket.data.branchId = branchId;
    socket.join(`branch:${branchId}`);
    connectedBranches.set(branchId, (connectedBranches.get(branchId) || 0) + 1);
    publishStatus(branchId);
  });

  socket.on(EVENTS.send, async (payload) => {
    const senderBranchId = socket.data.branchId;
    const recipientBranchId = payload?.recipientBranchId;
    const body = typeof payload?.body === 'string' ? payload.body.trim() : '';
    if (!senderBranchId || !branchIds.has(recipientBranchId) || recipientBranchId === senderBranchId) {
      socket.emit(EVENTS.error, { error: 'Choose another valid branch before sending.' });
      return;
    }
    if (!body || body.length > 2000) {
      socket.emit(EVENTS.error, { error: 'Messages must contain 1–2,000 characters.' });
      return;
    }
    try {
      const message = await saveMessage({
        id: randomUUID(),
        clientMessageId: typeof payload.clientMessageId === 'string' ? payload.clientMessageId.slice(0, 80) : '',
        senderBranchId,
        recipientBranchId,
        body,
        createdAt: new Date().toISOString(),
      });
      io.to(`branch:${senderBranchId}`).to(`branch:${recipientBranchId}`).emit(EVENTS.message, message);
    } catch (error) {
      console.error(error);
      socket.emit(EVENTS.error, { error: 'Message could not be saved. Please try again.' });
    }
  });

  socket.on('disconnect', () => {
    if (!branchId) return;
    connectedBranches.set(branchId, Math.max(0, (connectedBranches.get(branchId) || 1) - 1));
    publishStatus(branchId);
  });
});

const port = Number(process.env.PORT || 3001);
server.listen(port, '0.0.0.0', () => console.log(`BranchSync API and Socket.IO listening on ${port}`));
function shutdown() {
  stopMonitoring();
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
