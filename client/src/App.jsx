import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Activity, ArrowUpRight, Bell, BookOpen, Building2, Check, ChevronDown, CircleHelp, Command, Cpu, Headphones, LogOut, MessageSquareText, MoreHorizontal, PackageCheck, Paperclip, Plus, Search, Send, Settings2, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { API, EVENTS } from '../../shared/branches.js';
import { auth } from './lib/firebase.js';
import { apiRequest } from './lib/api.js';
import AuthGate from './features/auth/AuthGate.jsx';
import OrganizationPanel from './features/auth/OrganizationPanel.jsx';
import AnnouncementPanel from './features/announcements/AnnouncementPanel.jsx';
import ConnectionStatus from './features/connectivity/ConnectionStatus.jsx';
import ResourcePanel from './features/resources/ResourcePanel.jsx';
import IotSupplyPanel from './features/iot/IotSupplyPanel.jsx';
import GuidePanel from './features/guide/GuidePanel.jsx';

const socket = io(import.meta.env.VITE_SERVER_URL || undefined, { autoConnect: false });
const timeLabel = (value) => new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function App() {
  return <AuthGate>{(session) => <WorkspaceApp key={session.membership.branchId} {...session} />}</AuthGate>;
}

function WorkspaceApp({ user, membership, reloadMembership }) {
  const [branchId] = useState(membership.branchId);
  const [recipientId, setRecipientId] = useState('');
  const [branches, setBranches] = useState([]);
  const [members, setMembers] = useState([]);
  const [organization, setOrganization] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [connected, setConnected] = useState(false);
  const [statuses, setStatuses] = useState({});
  const [announcements, setAnnouncements] = useState([]);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState('messages');
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const recipientRef = useRef(recipientId);
  const viewRef = useRef(view);

  const branch = branches.find((item) => item.id === branchId) || { id: branchId, name: 'Your branch', location: '', city: '', code: 'BR', color: '#4263eb' };
  const recipient = branches.find((item) => item.id === recipientId) || { id: '', name: 'Select a branch', location: '', city: '', code: 'BR', color: '#845ef7' };
  const conversations = useMemo(() => branches.filter((item) => item.id !== branchId), [branches, branchId]);
  const filtered = conversations.filter((item) => `${item.name} ${item.city}`.toLowerCase().includes(query.toLowerCase()));

  const loadOrganization = useCallback(async () => {
    const [branchList, workspace] = await Promise.all([apiRequest(API.branches), apiRequest('/api/organization')]);
    const mapped = branchList.map((item, index) => ({ ...item, city: item.location, color: item.color || ['#4263eb', '#845ef7', '#0ca678', '#f08c00', '#e64980'][index % 5], code: item.code || item.name.slice(0, 2).toUpperCase() }));
    setBranches(mapped);
    setMembers(workspace.members || []);
    setOrganization(workspace.organization);
    setStatuses(Object.fromEntries(mapped.map((item) => [item.id, item.status])));
    setRecipientId((current) => current || mapped.find((item) => item.id !== branchId)?.id || '');
  }, [branchId]);

  useEffect(() => {
    loadOrganization().catch((cause) => setError(cause.message));
    apiRequest(API.announcements).then((saved) => setAnnouncements((current) => {
      const byId = new Map([...saved, ...current].map((item) => [item.id, item]));
      return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
    })).catch((cause) => setError(cause.message));
  }, [loadOrganization]);

  useEffect(() => { recipientRef.current = recipientId; }, [recipientId]);
  useEffect(() => {
    viewRef.current = view;
    if (view === 'announcements') setUnreadAnnouncements(0);
  }, [view]);

  const loadHistory = useCallback(async () => {
    try {
      if (!recipientId) { setMessages([]); return; }
      const params = new URLSearchParams({ with: recipientId });
      const data = await apiRequest(`${API.messages}?${params}`);
      setMessages(data);
      setError('');
    } catch (cause) {
      setMessages([]);
      setError(cause.message || 'The service is unavailable. Start the BranchSync server and retry.');
    }
  }, [recipientId]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  useEffect(() => {
    let disposed = false;
    const onConnect = () => { setConnected(true); };
    const onDisconnect = () => setConnected(false);
    const onMessage = (message) => {
      const isConversation = [message.senderBranchId, message.recipientBranchId].includes(branchId)
        && [message.senderBranchId, message.recipientBranchId].includes(recipientRef.current);
      if (isConversation) setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
    };
    const onStatus = ({ branchId: id, status }) => setStatuses((current) => ({ ...current, [id]: status }));
    const onAnnouncement = (announcement) => {
      setAnnouncements((current) => current.some((item) => item.id === announcement.id)
        ? current : [announcement, ...current].slice(0, 100));
      if (viewRef.current !== 'announcements') setUnreadAnnouncements((count) => count + 1);
    };
    const onError = (payload) => setError(payload?.error || 'Message could not be sent.');
    socket.auth = { token: '' };
    user.getIdToken().then((token) => { if (!disposed) { socket.auth = { token }; socket.connect(); } }).catch((cause) => setError(cause.message));
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(EVENTS.message, onMessage);
    socket.on(EVENTS.status, onStatus);
    socket.on(EVENTS.announcement, onAnnouncement);
    socket.on(EVENTS.error, onError);
    return () => {
      disposed = true;
      socket.off('connect', onConnect); socket.off('disconnect', onDisconnect);
      socket.off(EVENTS.message, onMessage); socket.off(EVENTS.status, onStatus); socket.off(EVENTS.error, onError);
      socket.off(EVENTS.announcement, onAnnouncement); socket.disconnect();
    };
  }, [branchId, user]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const sendMessage = (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !connected) return;
    setError('');
    socket.emit(EVENTS.send, { recipientBranchId: recipientId, body, clientMessageId: crypto.randomUUID() });
    setDraft('');
  };

  const latestAnnouncement = announcements[0] || null;
  const branchNameFor = (id) => branches.find((item) => item.id === id)?.name || 'Branch';

  return <div className="app-shell">
    <aside className="rail">
      <div className="brand-mark" title="BranchSync"><Command size={20} strokeWidth={2.4} /></div>
      <button className={`rail-icon ${view === 'messages' ? 'active' : ''}`} aria-label="Messages" title="Direct branch messages" onClick={() => setView('messages')}><MessageSquareText size={18} /><span>Messages</span></button>
      <button className={`rail-icon ${view === 'announcements' ? 'active' : ''}`} aria-label="Announcements" title="Organization & branch announcements" onClick={() => setView('announcements')}>
        <Bell size={18} /><span>Alerts</span>
        {unreadAnnouncements > 0 && <em className="rail-badge">{unreadAnnouncements > 9 ? '9+' : unreadAnnouncements}</em>}
      </button>
      <button className={`rail-icon ${view === 'resources' ? 'active' : ''}`} aria-label="Resource management" title="Stock & cross-branch resource requests" onClick={() => setView('resources')}><PackageCheck size={18} /><span>Stock</span></button>
      <button className={`rail-icon ${view === 'iot' ? 'active' : ''}`} aria-label="IoT Paper Supply" title="IoT Paper Supply & ESP32 devices" onClick={() => setView('iot')}><Cpu size={18} /><span>IoT</span></button>
      <button className={`rail-icon ${view === 'organization' ? 'active' : ''}`} aria-label="Organization & branches" title="Create branches, invite teammates, view members" onClick={() => setView('organization')}><Settings2 size={18} /><span>Branches</span></button>
      <button className={`rail-icon ${view === 'connectivity' ? 'active' : ''}`} aria-label="Connectivity" title="Service connectivity status" onClick={() => setView('connectivity')}><Activity size={18} /><span>Status</span></button>
      <div className="rail-bottom">
        <button className={`rail-icon ${view === 'guide' ? 'active' : ''}`} aria-label="Project guide" title="How BranchSync works (working vs future modules)" onClick={() => setView('guide')}><BookOpen size={18} /><span>Guide</span></button>
        <button className="rail-icon" aria-label="Sign out" title={`Sign out ${user.email || ''}`} onClick={() => { socket.disconnect(); signOut(auth); }}><LogOut size={18} /><span>Sign out</span></button>
        <div className="user-avatar" title={user.email}>{(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}</div>
      </div>
    </aside>

    <aside className="sidebar">
      <button type="button" className="workspace workspace-btn" onClick={() => setView('organization')} title="Manage organization & branches">
        <div className="workspace-icon"><Building2 size={18} /></div>
        <div className="workspace-label"><strong>{organization?.name || 'Organization'}</strong><span>{organization ? `${branches.length} connected ${branches.length === 1 ? 'location' : 'locations'}` : 'Loading workspace…'}</span></div>
        <ChevronDown size={16} className="muted" />
      </button>
      <div className="branch-card"><span className="eyebrow">YOUR BRANCH</span><div className="branch-select"><span className="branch-dot" style={{ background: branch.color }} /><span><strong>{branch.name}</strong><small>{branch.location || branch.city}</small></span></div><span className={`connection-pill ${connected ? 'is-online' : ''}`}><i />{connected ? 'Connected' : 'Connecting'}</span></div>
      <div className="section-heading"><span>BRANCH MESSAGES</span><button aria-label="Find or start conversation" title="Find a branch" onClick={() => { setView('messages'); searchRef.current?.focus(); }}><Plus size={16} /></button></div>
      <label className="search-box"><Search size={15} /><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a branch" /></label>
      <div className="conversation-list">
        {filtered.map((item) => <button key={item.id} className={`conversation-item ${view === 'messages' && recipientId === item.id ? 'selected' : ''}`} onClick={() => { setRecipientId(item.id); setView('messages'); }}>
          <span className="branch-avatar" style={{ '--branch-color': item.color }}>{item.name.slice(0, 1)}</span><span className="conversation-copy"><strong>{item.name}</strong><small>{item.city}</small></span><span className={`presence ${statuses[item.id] === 'online' ? 'online' : ''}`} />
        </button>)}
        {!filtered.length && <div className="empty-search">{conversations.length === 0 ? 'Only one branch so far' : 'No branches found'}</div>}
      </div>
      <button type="button" className="sidebar-announcement-link" onClick={() => setView('announcements')}>
        <Bell size={15} />
        <span><strong>Branch announcements</strong><small>{announcements.length ? `${announcements.length} updates` : 'Broadcast to org or branch'}</small></span>
        <ArrowUpRight size={14} />
      </button>
      <div className="sidebar-footer"><div className="secure-icon"><ShieldCheck size={17} /></div><div><strong>Organization network</strong><span>{membership.role} · {connected ? 'Connected' : 'Reconnecting'}</span></div><button type="button" className="footer-guide-btn" onClick={() => setView('guide')} title="Open project guide"><CircleHelp size={16} /></button></div>
    </aside>

    <main className="main-panel">
      {view === 'announcements' ? <AnnouncementPanel socket={socket} connected={connected} items={announcements} error={error} onClearError={() => setError('')} branches={branches} currentBranchId={branchId} />
        : view === 'organization' ? <OrganizationPanel organization={organization} branches={branches} members={members} membership={membership} currentBranchId={branchId} onRefresh={loadOrganization} onSwitchBranch={reloadMembership} />
          : view === 'connectivity' ? <ConnectionStatus connected={connected} branch={branch} statuses={statuses} branches={branches} />
            : view === 'resources' ? <ResourcePanel branch={branch} branches={branches} socket={socket} canManage={['owner', 'admin'].includes(membership.role)} onOpenIot={() => setView('iot')} />
              : view === 'iot' ? <IotSupplyPanel branch={branch} branches={branches} socket={socket} canManage={['owner', 'admin'].includes(membership.role)} />
                : view === 'guide' ? <GuidePanel organization={organization} branch={branch} branches={branches} onNavigate={setView} />
                  : <>
      <header className="topbar"><div className="breadcrumb"><span>Communications</span><span className="slash">/</span><strong>{recipient.name}</strong></div><div className="top-actions"><span className="network-state">{connected ? <Wifi size={15} /> : <WifiOff size={15} />}{connected ? 'Live connection' : 'Reconnecting'}</span><button className="icon-button" aria-label="Project guide" title="Open project guide" onClick={() => setView('guide')}><BookOpen size={17} /></button><button className="icon-button" aria-label="Connectivity status" title="Connectivity status" onClick={() => setView('connectivity')}><Headphones size={17} /></button><button className="avatar-small" title={user.email} onClick={() => setView('organization')}>{(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}</button></div></header>
      <section className="conversation-header"><div className="recipient-avatar" style={{ '--branch-color': recipient.color }}>{recipient.name.slice(0, 1)}</div><div className="recipient-title"><div><h1>{recipient.name}</h1><span className="online-label"><i className={statuses[recipient.id] === 'online' ? 'online-dot' : ''} />{statuses[recipient.id] === 'online' ? 'Online' : 'Branch contact'}</span></div><p>{recipient.city ? `${recipient.city} office · ` : ''}Branch communication</p></div><div className="conversation-tools"><button className="tool-button" onClick={() => setView('connectivity')}><Activity size={16} /> Branch status</button><button className="icon-button" aria-label="Resource management" title="Stock & resource requests" onClick={() => setView('resources')}><MoreHorizontal size={19} /></button></div></section>
      {latestAnnouncement && <button type="button" className="announcement-strip" onClick={() => setView('announcements')}>
        <Bell size={14} />
        <span className="announcement-strip-label">{latestAnnouncement.targetBranchId && latestAnnouncement.targetBranchId !== 'all' ? `To ${branchNameFor(latestAnnouncement.targetBranchId)}` : 'Org announcement'}</span>
        <span className="announcement-strip-text"><strong>{branchNameFor(latestAnnouncement.senderBranchId)}:</strong> {latestAnnouncement.body}</span>
        <span className="announcement-strip-cta">View all ({announcements.length})</span>
      </button>}
      <div className="message-area" ref={listRef}>
        <div className="history-note"><span><ShieldCheck size={14} /> Secure branch channel</span><span className="history-line" /><span>Conversation history</span><span className="history-line" /></div>
        {messages.length === 0 ? <div className="empty-state"><div className="empty-icon"><MessageSquareText size={22} /></div><h2>{recipientId ? 'Start a conversation' : 'Add another branch'}</h2><p>{recipientId ? `Send a message to the ${recipient.name} office. Your teams stay connected across every branch.` : 'Create another branch in Branches settings and invite its team (or switch branch to test).'}</p>{!recipientId && <button type="button" className="send-button" onClick={() => setView('organization')}>Open Branches &amp; invites</button>}<span><Check size={14} /> Messages are stored across sessions</span></div> : messages.map((message, index) => {
          const mine = message.senderBranchId === branchId;
          const sender = branches.find((item) => item.id === message.senderBranchId);
          const previous = messages[index - 1];
          const grouped = previous?.senderBranchId === message.senderBranchId;
          return <article className={`message-row ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''}`} key={message.id}>
            {!mine && !grouped && <div className="message-avatar" style={{ '--branch-color': sender?.color }}>{sender?.name.slice(0, 1)}</div>}
            <div className="message-content">{!grouped && <div className="message-meta"><strong>{mine ? branch.name : sender?.name}</strong><time>{timeLabel(message.createdAt)}</time></div>}<div className="message-bubble">{message.body}</div></div>
            {mine && !grouped && <div className="message-avatar mine-avatar" style={{ '--branch-color': branch.color }}>{branch.name.slice(0, 1)}</div>}
          </article>;
        })}
      </div>
      <div className="composer-wrap"><form className="composer" onSubmit={sendMessage}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(event); } }} placeholder={recipientId ? `Message ${recipient.name}…` : 'Select or create another branch to start messaging…'} maxLength={2000} disabled={!recipientId} /><div className="composer-bottom"><div className="composer-tools"><button type="button" aria-label="Attach file" title="File attachments are planned for a future phase (see Guide)" disabled><Paperclip size={17} /></button><span className="composer-divider" /><span>Messages sync live across connected branches</span></div><div className="send-controls"><span>{draft.length}/2000</span><button type="submit" className="send-button" disabled={!draft.trim() || !connected || !recipientId}><Send size={15} /> Send</button></div></div></form>
        {error && <div className="error-banner" role="alert">{error}<button onClick={loadHistory}>Retry</button></div>}
        <div className="composer-hint"><span>Press <kbd>Enter</kbd> to send</span><span><ArrowUpRight size={13} /> BranchSync network <span className="hint-dot">·</span> {connected ? 'Connected' : 'Waiting for service'}</span></div>
      </div>
      </>}
    </main>
  </div>;
}
