import { randomUUID } from 'node:crypto';
import { API, EVENTS } from '../../../../shared/branches.js';
import { firestore } from '../../auth/firebaseAdmin.js';
import { requireFirebase, requireMembership } from '../../auth/firebaseAdmin.js';

function conversationId(left, right) { return [left, right].sort().join('__'); }
function branchRoom(orgId, branchId) { return `org:${orgId}:branch:${branchId}`; }

export function registerMessaging(app, io, getBranchStatus = () => 'offline') {
  app.get(API.branches, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const snapshot = await firestore.collection('organizations').doc(req.membership.organizationId).collection('branches').orderBy('createdAt').get();
      res.json(snapshot.docs.map((doc) => ({ ...doc.data(), status: getBranchStatus(req.membership.organizationId, doc.id), assigned: req.membership.branchIds.includes(doc.id) })));
    } catch (error) { next(error); }
  });

  app.get(API.messages, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const recipientBranchId = typeof req.query.with === 'string' ? req.query.with : '';
      const { organizationId, branchId } = req.membership;
      if (!recipientBranchId || recipientBranchId === branchId) return res.status(400).json({ error: 'Choose another branch in your organization.' });
      const orgRef = firestore.collection('organizations').doc(organizationId);
      const [sender, recipient] = await Promise.all([orgRef.collection('branches').doc(branchId).get(), orgRef.collection('branches').doc(recipientBranchId).get()]);
      if (!sender.exists || !recipient.exists) return res.status(404).json({ error: 'Branch not found in this organization.' });
      const snapshot = await orgRef.collection('conversations').doc(conversationId(branchId, recipientBranchId)).collection('messages').orderBy('createdAt', 'desc').limit(200).get();
      res.json(snapshot.docs.map((doc) => doc.data()).reverse());
    } catch (error) { next(error); }
  });

  io.on('connection', (socket) => {
    const { uid, membership } = socket.data.user;
    socket.on(EVENTS.send, async (payload) => {
      const { organizationId, branchId } = membership;
      const recipientBranchId = typeof payload?.recipientBranchId === 'string' ? payload.recipientBranchId : '';
      const body = typeof payload?.body === 'string' ? payload.body.trim() : '';
      if (!recipientBranchId || recipientBranchId === branchId || body.length < 1 || body.length > 2000) {
        socket.emit(EVENTS.error, { error: 'Choose a branch and enter a message of up to 2,000 characters.' }); return;
      }
      try {
        const orgRef = firestore.collection('organizations').doc(organizationId);
        const target = await orgRef.collection('branches').doc(recipientBranchId).get();
        if (!target.exists) { socket.emit(EVENTS.error, { error: 'That branch is not part of your organization.' }); return; }
        const clientMessageId = typeof payload.clientMessageId === 'string' ? payload.clientMessageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) : '';
        const id = clientMessageId ? `${uid}_${clientMessageId}` : randomUUID();
        const message = { id, clientMessageId, organizationId, senderUid: uid, senderBranchId: branchId, recipientBranchId, body, createdAt: new Date().toISOString() };
        const ref = orgRef.collection('conversations').doc(conversationId(branchId, recipientBranchId)).collection('messages').doc(id);
        await ref.create(message).catch(async (error) => { if (error.code !== 6) throw error; });
        io.to(branchRoom(organizationId, branchId)).to(branchRoom(organizationId, recipientBranchId)).emit(EVENTS.message, message);
      } catch (error) { console.error('Message delivery failed:', error); socket.emit(EVENTS.error, { error: 'The message could not be saved. Please retry.' }); }
    });
  });
}
