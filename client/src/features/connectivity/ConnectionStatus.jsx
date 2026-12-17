import React from 'react';
import { CheckCircle2, CircleOff, RefreshCw } from 'lucide-react';

export default function ConnectionStatus({ connected, branch, statuses }) {
  const online = Object.entries(statuses).filter(([branchId, status]) => branchId !== branch.id && status === 'online').length;
  return <section className="connectivity-card" aria-live="polite">
    <div className={`connectivity-symbol ${connected ? 'online' : 'offline'}`}>{connected ? <CheckCircle2 size={22} /> : <RefreshCw size={22} className="spin" />}</div>
    <span className="eyebrow">SERVICE CONNECTION</span>
    <h2>{connected ? 'Connected to BranchSync' : 'Reconnecting to BranchSync'}</h2>
    <p>{connected ? `${branch.name} is connected to the BranchSync service. Live messages and announcements are available.` : 'The app will reconnect automatically. Sending is paused until the service connection returns.'}</p>
    <div className="connectivity-facts"><div><span>Current branch</span><strong>{branch.name}</strong></div><div><span>Other branches online</span><strong>{online}</strong></div><div><span>What this status means</span><strong>Connected to this service</strong></div></div>
    <div className="connectivity-footnote"><CircleOff size={14} /> This indicator reports service connectivity, not general network health.</div>
  </section>;
}
