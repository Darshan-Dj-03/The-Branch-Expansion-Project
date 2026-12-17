import { randomUUID } from 'node:crypto';
import { BRANCHES, EVENTS } from '../../../../shared/branches.js';

export function registerAnnouncements(io, socket) {
  socket.on(EVENTS.sendAnnouncement, (payload) => {
    const senderBranchId = socket.data.branchId;
    const body = typeof payload?.body === 'string' ? payload.body.trim() : '';
    if (!senderBranchId || !BRANCHES.some((branch) => branch.id === senderBranchId)) {
      socket.emit(EVENTS.error, { error: 'Select a valid branch before broadcasting.' });
      return;
    }
    if (!body || body.length > 1000) {
      socket.emit(EVENTS.error, { error: 'Announcements must contain 1–1,000 characters.' });
      return;
    }
    let recipients = io;
    for (const { id } of BRANCHES) recipients = recipients.to(`branch:${id}`);
    recipients.emit(EVENTS.announcement, {
      id: randomUUID(),
      clientMessageId: typeof payload.clientMessageId === 'string' ? payload.clientMessageId.slice(0, 80) : '',
      senderBranchId,
      body,
      createdAt: new Date().toISOString(),
    });
  });
}
