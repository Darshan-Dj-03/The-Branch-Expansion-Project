import React, { useState } from 'react';
import { Bell, Send } from 'lucide-react';
import { BRANCHES, EVENTS } from '../../../../shared/branches.js';

const timeLabel = (value) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function AnnouncementPanel({ socket, connected, items, error, onClearError }) {
  const [draft, setDraft] = useState('');

  const send = (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !connected) return;
    onClearError();
    socket.emit(EVENTS.announcementSend, { body, clientMessageId: crypto.randomUUID() });
    setDraft('');
  };

  return <section className="announcement-view">
    <header className="announcement-heading"><div className="announcement-icon"><Bell size={20} /></div><div><h1>Branch announcements</h1><p>Share an update with every connected office.</p></div></header>
    <form className="announcement-composer" onSubmit={send}>
      <label htmlFor="announcement-body">New announcement</label>
      <textarea id="announcement-body" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} placeholder="Write an update for all branches…" />
      <div className="announcement-compose-footer"><span>{draft.length}/1000 · Visible to all branches</span><button className="send-button" type="submit" disabled={!connected || !draft.trim()}><Send size={15} /> Broadcast</button></div>
      {error && <div className="error-banner" role="alert">{error}</div>}
      {!connected && <p className="connection-note" role="status">Reconnect to the BranchSync service to send an announcement.</p>}
    </form>
    <div className="announcement-feed-heading"><strong>Recent announcements</strong><span>{items.length} received</span></div>
    <div className="announcement-feed" aria-live="polite">
      {items.length ? items.map((item) => {
        const sender = BRANCHES.find((entry) => entry.id === item.senderBranchId);
        return <article className="announcement-card" key={item.id}><div className="announcement-meta"><strong>{sender?.name || 'Branch'}</strong><time>{timeLabel(item.createdAt)}</time></div><p>{item.body}</p></article>;
      }) : <div className="announcement-empty"><Bell size={20} /><strong>No announcements yet</strong><span>Broadcasts from any branch will appear here.</span></div>}
    </div>
  </section>;
}
