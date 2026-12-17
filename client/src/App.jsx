import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Activity, ArrowUpRight, Bell, Building2, Check, ChevronDown, CircleHelp, Command, Gauge, Headphones, MessageSquareText, MoreHorizontal, Paperclip, Plus, Search, Send, Settings2, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { API, BRANCHES, EVENTS } from '../../shared/branches.js';
import AnnouncementPanel from './features/announcements/AnnouncementPanel.jsx';
import ConnectionStatus from './features/connectivity/ConnectionStatus.jsx';
import MonitoringDashboard from './features/monitoring/MonitoringDashboard.jsx';
import ResourcePanel from './features/resources/ResourcePanel.jsx';

const socket = io(import.meta.env.VITE_SERVER_URL || undefined, { autoConnect: false });
const timeLabel = (value) => new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function App() {
  const [branchId, setBranchId] = useState(() => localStorage.getItem('branchsync.branch') || 'scranton');
  const [recipientId, setRecipientId] = useState(() => (localStorage.getItem('branchsync.branch') || 'scranton') === 'new-york' ? 'scranton' : 'new-york');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [connected, setConnected] = useState(false);
  const [statuses, setStatuses] = useState({});
  const [announcements, setAnnouncements] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState('messages');
  const listRef = useRef(null);
  const branch = BRANCHES.find((item) => item.id === branchId) || BRANCHES[0];
  const recipient = BRANCHES.find((item) => item.id === recipientId) || BRANCHES[1];
  const conversations = useMemo(() => BRANCHES.filter((item) => item.id !== branchId), [branchId]);
  const filtered = conversations.filter((item) => `${item.name} ${item.city}`.toLowerCase().includes(query.toLowerCase()));
  const switchBranch = () => {
    const nextBranch = BRANCHES[(BRANCHES.findIndex((item) => item.id === branchId) + 1) % BRANCHES.length];
    setBranchId(nextBranch.id);
    if (recipientId === nextBranch.id) setRecipientId(branchId);
  };

  const loadHistory = useCallback(async () => {
    try {
      const params = new URLSearchParams({ branchId, with: recipientId });
      const response = await fetch(`${API.messages}?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load conversation.');
      setMessages(data);
      setError('');
    } catch (cause) {
      setMessages([]);
      setError(cause.message || 'The service is unavailable. Start the BranchSync server and retry.');
    }
  }, [branchId, recipientId]);

  useEffect(() => {
    localStorage.setItem('branchsync.branch', branchId);
    const onConnect = () => { setConnected(true); socket.emit(EVENTS.join, { branchId }); };
    const onDisconnect = () => setConnected(false);
    const onMessage = (message) => {
      const isConversation = [message.senderBranchId, message.recipientBranchId].includes(branchId)
        && [message.senderBranchId, message.recipientBranchId].includes(recipientId);
      if (isConversation) setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
    };
    const onStatus = ({ branchId: id, status }) => setStatuses((current) => ({ ...current, [id]: status }));
    const onAnnouncement = (announcement) => setAnnouncements((current) => current.some((item) => item.id === announcement.id)
      ? current : [announcement, ...current].slice(0, 100));
    const onError = (payload) => setError(payload?.error || 'Message could not be sent.');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(EVENTS.message, onMessage);
    socket.on(EVENTS.status, onStatus);
    socket.on(EVENTS.announcement, onAnnouncement);
    socket.on(EVENTS.error, onError);
    if (socket.connected) onConnect(); else socket.connect();
    loadHistory();
    return () => {
      socket.off('connect', onConnect); socket.off('disconnect', onDisconnect);
      socket.off(EVENTS.message, onMessage); socket.off(EVENTS.status, onStatus); socket.off(EVENTS.error, onError);
      socket.off(EVENTS.announcement, onAnnouncement);
    };
  }, [branchId, recipientId, loadHistory]);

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

  return <div className="app-shell">
    <aside className="rail">
      <div className="brand-mark"><Command size={20} strokeWidth={2.4} /></div>
      <button className={`rail-icon ${view === 'messages' ? 'active' : ''}`} aria-label="Messages" onClick={() => setView('messages')}><MessageSquareText size={19} /></button>
      <button className={`rail-icon ${view === 'announcements' ? 'active' : ''}`} aria-label="Announcements" onClick={() => setView('announcements')}><Bell size={19} /></button>
      <button className={`rail-icon ${view === 'monitoring' ? 'active' : ''}`} aria-label="Office monitoring" title="Office monitoring" onClick={() => setView('monitoring')}><Gauge size={19} /></button>
      <button className={`rail-icon ${view === 'resources' ? 'active' : ''}`} aria-label="Resource management" title="Resource management" onClick={() => setView('resources')}><Building2 size={19} /></button>
      <button className={`rail-icon ${view === 'connectivity' ? 'active' : ''}`} aria-label="Connectivity" onClick={() => setView('connectivity')}><Activity size={19} /></button>
      <div className="rail-bottom"><button className="rail-icon" aria-label="Help"><CircleHelp size={18} /></button><button className="rail-icon" aria-label="Settings"><Settings2 size={18} /></button><div className="user-avatar">{branch.code.slice(0, 1)}</div></div>
    </aside>

    <aside className="sidebar">
      <div className="workspace"><div className="workspace-icon"><Building2 size={18} /></div><div className="workspace-label"><strong>Northstar Group</strong><span>Distributed offices</span></div><ChevronDown size={16} className="muted" /></div>
      <div className="branch-card"><span className="eyebrow">YOUR BRANCH</span><button className="branch-select" onClick={switchBranch} title="Switch demo branch"><span className="branch-dot" style={{ background: branch.color }} /><span><strong>{branch.name}</strong><small>{branch.city}</small></span><ChevronDown size={15} /></button><span className={`connection-pill ${connected ? 'is-online' : ''}`}><i />{connected ? 'Connected' : 'Connecting'}</span></div>
      <div className="section-heading"><span>BRANCH MESSAGES</span><button aria-label="New conversation"><Plus size={16} /></button></div>
      <label className="search-box"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a branch" /></label>
      <div className="conversation-list">
        {filtered.map((item) => <button key={item.id} className={`conversation-item ${recipientId === item.id ? 'selected' : ''}`} onClick={() => setRecipientId(item.id)}>
          <span className="branch-avatar" style={{ '--branch-color': item.color }}>{item.name.slice(0, 1)}</span><span className="conversation-copy"><strong>{item.name}</strong><small>{item.city}</small></span><span className={`presence ${statuses[item.id] === 'online' ? 'online' : ''}`} />
        </button>)}
        {!filtered.length && <div className="empty-search">No branches found</div>}
      </div>
      <div className="sidebar-footer"><div className="secure-icon"><ShieldCheck size={17} /></div><div><strong>Branch network</strong><span>Demo identity mode</span></div><MoreHorizontal size={17} className="muted" /></div>
    </aside>

    <main className="main-panel">
      {view === 'announcements' ? <AnnouncementPanel socket={socket} connected={connected} items={announcements} error={error} onClearError={() => setError('')} /> : view === 'connectivity' ? <ConnectionStatus connected={connected} branch={branch} statuses={statuses} /> : view === 'monitoring' ? <MonitoringDashboard branchId={branchId} branches={BRANCHES} socket={socket} connected={connected} onBranchChange={setBranchId} /> : view === 'resources' ? <ResourcePanel branch={branch} socket={socket} /> : <>
      <header className="topbar"><div className="breadcrumb"><span>Communications</span><span className="slash">/</span><strong>{recipient.name}</strong></div><div className="top-actions"><span className="network-state">{connected ? <Wifi size={15} /> : <WifiOff size={15} />}{connected ? 'Live connection' : 'Reconnecting'}</span><button className="icon-button" aria-label="Support"><Headphones size={17} /></button><button className="avatar-small">{branch.name.slice(0, 1)}</button></div></header>
      <section className="conversation-header"><div className="recipient-avatar" style={{ '--branch-color': recipient.color }}>{recipient.name.slice(0, 1)}</div><div className="recipient-title"><div><h1>{recipient.name}</h1><span className="online-label"><i className={statuses[recipient.id] === 'online' ? 'online-dot' : ''} />{statuses[recipient.id] === 'online' ? 'Online' : 'Branch contact'}</span></div><p>{recipient.city} office <span>·</span> Branch communication</p></div><div className="conversation-tools"><button className="tool-button"><Activity size={16} /> Branch details</button><button className="icon-button" aria-label="More options"><MoreHorizontal size={19} /></button></div></section>
      <div className="message-area" ref={listRef}>
        <div className="history-note"><span><ShieldCheck size={14} /> Secure branch channel</span><span className="history-line" /><span>Conversation history</span><span className="history-line" /></div>
        {messages.length === 0 ? <div className="empty-state"><div className="empty-icon"><MessageSquareText size={22} /></div><h2>Start a conversation</h2><p>Send a message to the {recipient.name} office. Your teams stay connected across every branch.</p><span><Check size={14} /> Messages are saved for this demo</span></div> : messages.map((message, index) => {
          const mine = message.senderBranchId === branchId;
          const sender = BRANCHES.find((item) => item.id === message.senderBranchId);
          const previous = messages[index - 1];
          const grouped = previous?.senderBranchId === message.senderBranchId;
          return <article className={`message-row ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''}`} key={message.id}>
            {!mine && !grouped && <div className="message-avatar" style={{ '--branch-color': sender?.color }}>{sender?.name.slice(0, 1)}</div>}
            <div className="message-content">{!grouped && <div className="message-meta"><strong>{mine ? branch.name : sender?.name}</strong><time>{timeLabel(message.createdAt)}</time></div>}<div className="message-bubble">{message.body}</div></div>
            {mine && !grouped && <div className="message-avatar mine-avatar" style={{ '--branch-color': branch.color }}>{branch.name.slice(0, 1)}</div>}
          </article>;
        })}
      </div>
      <div className="composer-wrap"><form className="composer" onSubmit={sendMessage}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(event); } }} placeholder={`Message ${recipient.name}…`} maxLength={2000} /><div className="composer-bottom"><div className="composer-tools"><button type="button" aria-label="Attach file" title="Attachments are not available in this demo"><Paperclip size={17} /></button><span className="composer-divider" /><span>Messages sync live across connected branches</span></div><div className="send-controls"><span>{draft.length}/2000</span><button type="submit" className="send-button" disabled={!draft.trim() || !connected}><Send size={15} /> Send</button></div></div></form>
        {error && <div className="error-banner" role="alert">{error}<button onClick={loadHistory}>Retry</button></div>}
        <div className="composer-hint"><span>Press <kbd>Enter</kbd> to send</span><span><ArrowUpRight size={13} /> BranchSync network <span className="hint-dot">·</span> {connected ? 'Connected' : 'Waiting for service'}</span></div>
      </div>
      </>}
    </main>
  </div>;
}
