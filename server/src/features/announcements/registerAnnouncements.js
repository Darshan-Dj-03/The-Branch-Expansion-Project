import { randomUUID } from 'node:crypto';
import { API, EVENTS } from '../../../../shared/branches.js';
import { firestore, requireFirebase, requireMembership } from '../../auth/firebaseAdmin.js';

export function registerAnnouncementRoutes(app) {
  app.get(API.announcements, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const snapshot = await firestore.collection('organizations').doc(req.membership.organizationId).collection('announcements').orderBy('createdAt', 'desc').limit(100).get();
      const canSeeAll = ['owner', 'admin'].includes(req.membership.role);
      const items = snapshot.docs
        .map((doc) => ({ targetBranchId: 'all', ...doc.data() }))
        .filter((item) => canSeeAll || item.targetBranchId === 'all' || item.targetBranchId === req.membership.branchId || item.senderBranchId === req.membership.branchId);
      res.json(items);
    } catch (error) { next(error); }
  });
}

export function registerAnnouncements(io, socket) {
  socket.on(EVENTS.announcementSend, async (payload) => {
    const { uid, membership } = socket.data.user;
    const body = typeof payload?.body === 'string' ? payload.body.trim() : '';
    const rawTarget = typeof payload?.targetBranchId === 'string' && payload.targetBranchId.trim() ? payload.targetBranchId.trim() : 'all';
    if (!body || body.length > 1000) { socket.emit(EVENTS.error, { error: 'Announcements must contain 1–1,000 characters.' }); return; }
    try {
      let targetBranchId = 'all';
      if (rawTarget !== 'all') {
        const branchSnap = await firestore.collection('organizations').doc(membership.organizationId).collection('branches').doc(rawTarget).get();
        if (!branchSnap.exists) { socket.emit(EVENTS.error, { error: 'Target branch was not found in this organization.' }); return; }
        targetBranchId = rawTarget;
      }
      const id = randomUUID();
      const announcement = {
        id,
        organizationId: membership.organizationId,
        senderUid: uid,
        senderName: membership.displayName || membership.email || 'Branch member',
        senderBranchId: membership.branchId,
        targetBranchId,
        body,
        createdAt: new Date().toISOString(),
      };
      await firestore.collection('organizations').doc(membership.organizationId).collection('announcements').doc(id).create(announcement);
      if (targetBranchId === 'all') {
        io.to(`org:${membership.organizationId}`).emit(EVENTS.announcement, announcement);
      } else {
        io.to(`org:${membership.organizationId}:branch:${membership.branchId}`)
          .to(`org:${membership.organizationId}:branch:${targetBranchId}`)
          .emit(EVENTS.announcement, announcement);
      }
    } catch (error) {
      console.error('Announcement persistence failed:', error);
      socket.emit(EVENTS.error, { error: 'Announcement could not be saved. Please retry.' });
    }
  });
}
