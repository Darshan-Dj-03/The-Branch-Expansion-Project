import React from 'react';
import { CheckCircle2, CircleOff, RefreshCw } from 'lucide-react';

export default function ConnectionStatus({ connected, branch, statuses, branches = [] }) {
  const online = Object.entries(statuses).filter(([branchId, status]) => branchId !== branch.id && status === 'online').length;
  return <section className="connectivity-card" aria-live="polite">
    <div className={`connectivity-symbol ${connected ? 'online' : 'offline'}`}>{connected ? <CheckCircle2 size={22} /> : <RefreshCw size={22} className="spin" />}</div>
    <span className="eyebrow">SERVICE CONNECTION</span>
    <h2>{connected ? 'Connected to BranchSync' : 'Reconnecting to BranchSync'}</h2>
    <p>{connected ? `${branch.name} is connected to the BranchSync service. Live messages, announcements, monitoring, and resource updates are active.` : 'The app will reconnect automatically. Sending is paused until the service connection returns.'}</p>
    <div className="connectivity-facts">
      <div><span>Current branch</span><strong>{branch.name}</strong></div>
      <div><span>Other branches online</span><strong>{online}</strong></div>
      <div><span>Total org branches</span><strong>{branches.length || 1}</strong></div>
    </div>
    {branches.length > 0 && <div className="connectivity-branches">
      <span className="eyebrow">BRANCH NETWORK STATUS</span>
      <div className="connectivity-branch-list">
        {branches.map((item) => {
          const state = item.id === branch.id && connected ? 'online' : (statuses[item.id] || item.status || 'offline');
          return <div className="connectivity-branch-row" key={item.id}>
            <span className="branch-dot" style={{ background: item.color || '#4263eb' }} />
            <div><strong>{item.name}</strong><small>{item.location || item.city}</small></div>
            <span className={`connectivity-badge ${state === 'online' ? 'is-online' : ''}`}>{state === 'online' ? 'Online' : 'Offline'}</span>
          </div>;
        })}
      </div>
    </div>}
    <div className="connectivity-footnote"><CircleOff size={14} /> This indicator reports real-time Socket.IO session connectivity to this service.</div>
  </section>;
}
