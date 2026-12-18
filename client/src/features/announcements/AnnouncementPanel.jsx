import React, { useState } from 'react';
import { Bell, Globe2, Send, Building2 } from 'lucide-react';
import { EVENTS } from '../../../../shared/branches.js';

const timeLabel = (value) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function AnnouncementPanel({ socket, connected, items, error, onClearError, branches = [], currentBranchId = '' }) {
  const [draft, setDraft] = useState('');
  const [targetBranchId, setTargetBranchId] = useState('all');
  const [filter, setFilter] = useState('all');

  const send = (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !connected) return;
    onClearError();
    socket.emit(EVENTS.announcementSend, { body, targetBranchId, clientMessageId: crypto.randomUUID() });
    setDraft('');
  };

  const branchNameFor = (id) => branches.find((entry) => entry.id === id)?.name || 'Branch';

  const visibleItems = items.filter((item) => {
    const scope = item.targetBranchId || 'all';
    if (filter === 'org') return scope === 'all';
    if (filter === 'mine') return scope === currentBranchId || item.senderBranchId === currentBranchId;
    return true;
  });

  return <section className="announcement-view">
    <header className="announcement-heading">
      <div className="announcement-icon"><Bell size={20} /></div>
      <div><h1>Branch announcements</h1><p>Broadcast updates to every office or send targeted announcements to a specific branch.</p></div>
    </header>

    <form className="announcement-composer" onSubmit={send}>
      <div className="announcement-composer-head">
        <label htmlFor="announcement-body">New announcement</label>
        <label className="announcement-audience-select">
          <span>Audience</span>
          <select value={targetBranchId} onChange={(event) => setTargetBranchId(event.target.value)}>
            <option value="all">All branches (Organization-wide)</option>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>Target: {branch.name} ({branch.location})</option>)}
          </select>
        </label>
      </div>
      <textarea id="announcement-body" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} placeholder={targetBranchId === 'all' ? 'Write an update visible to all branches…' : `Write an announcement for ${branchNameFor(targetBranchId)}…`} />
      <div className="announcement-compose-footer">
        <span>{draft.length}/1000 · {targetBranchId === 'all' ? 'Visible to all branches' : `Targeted to ${branchNameFor(targetBranchId)}`}</span>
        <button className="send-button" type="submit" disabled={!connected || !draft.trim()}><Send size={15} /> Broadcast</button>
      </div>
      {error && <div className="error-banner" role="alert">{error}</div>}
      {!connected && <p className="connection-note" role="status">Reconnect to the BranchSync service to send an announcement.</p>}
    </form>

    <div className="announcement-feed-heading">
      <div className="announcement-filter-tabs" role="tablist" aria-label="Filter announcements">
        <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All ({items.length})</button>
        <button type="button" className={filter === 'org' ? 'active' : ''} onClick={() => setFilter('org')}>All branches</button>
        <button type="button" className={filter === 'mine' ? 'active' : ''} onClick={() => setFilter('mine')}>My branch</button>
      </div>
      <span>{visibleItems.length} shown</span>
    </div>

    <div className="announcement-feed" aria-live="polite">
      {visibleItems.length ? visibleItems.map((item) => {
        const sender = branches.find((entry) => entry.id === item.senderBranchId);
        const scope = item.targetBranchId || 'all';
        return <article className="announcement-card" key={item.id}>
          <div className="announcement-meta">
            <strong>{sender?.name || 'Branch'}</strong>
            {item.senderName && <span className="announcement-author">by {item.senderName}</span>}
            <span className={`announcement-scope ${scope === 'all' ? 'is-global' : 'is-branch'}`}>
              {scope === 'all' ? <><Globe2 size={12} /> All branches</> : <><Building2 size={12} /> To: {branchNameFor(scope)}</>}
            </span>
            <time>{timeLabel(item.createdAt)}</time>
          </div>
          <p>{item.body}</p>
        </article>;
      }) : <div className="announcement-empty"><Bell size={20} /><strong>No announcements in this view</strong><span>Broadcasts from your organization or targeted to your branch will appear here.</span></div>}
    </div>
  </section>;
}
