import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, Check, Clock3, PackageCheck, Plus, RefreshCw, Send, X } from 'lucide-react';
import { API, EVENTS } from '../../../../shared/branches.js';
import './ResourcePanel.css';

async function requestJson(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Resource request could not be completed.');
  return data;
}
const timeLabel = (value) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now';

export default function ResourcePanel({ branch, socket }) {
  const [resources, setResources] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selectedResource, setSelectedResource] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = `?branchId=${encodeURIComponent(branch.id)}`;
      const [nextResources, nextRequests] = await Promise.all([
        requestJson(`${API.resources}${params}`), requestJson(`${API.resourceRequests}${params}`),
      ]);
      setResources(nextResources); setRequests(nextRequests); setError('');
      setSelectedResource((current) => nextResources.some((item) => item.id === current) ? current : nextResources[0]?.id || '');
    } catch (cause) { setError(cause.message || 'Could not load branch resources.'); }
    finally { setLoading(false); }
  }, [branch.id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!socket) return undefined;
    const onUpdate = (event) => {
      if (event.type === 'inventory') setResources(event.resources);
      if (event.type === 'request') {
        setRequests((current) => {
          const index = current.findIndex((item) => item.id === event.id);
          if (index < 0) return [{ ...event, resourceName: event.resourceName || 'Office resource' }, ...current];
          return current.map((item) => item.id === event.id ? { ...item, ...event } : item);
        });
        if (event.status === 'approved') setNotice('Request approved and allocation updated.');
        if (event.status === 'rejected') setNotice('Request declined. Available quantity has been released.');
      }
    };
    socket.on(EVENTS.resourceUpdate, onUpdate);
    return () => socket.off(EVENTS.resourceUpdate, onUpdate);
  }, [socket]);

  const selected = resources.find((item) => item.id === selectedResource);
  const totalAvailable = useMemo(() => resources.reduce((sum, item) => sum + item.availableQuantity, 0), [resources]);

  const createRequest = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const created = await requestJson(API.resourceRequests, { method: 'POST', body: JSON.stringify({ branchId: branch.id, resourceId: selectedResource, quantity: Number(quantity), reason }) });
      setRequests((current) => [created, ...current]); setReason(''); setNotice('Request sent for review.'); await load();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  const decide = async (item, status) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const updated = await requestJson(`${API.resourceRequests}/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setRequests((current) => current.map((entry) => entry.id === item.id ? { ...entry, ...updated } : entry));
      setNotice(status === 'approved' ? `${item.resourceName} request approved.` : `${item.resourceName} request rejected.`);
      await load();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  return <section className="resource-view">
    <header className="resource-header"><div><span className="resource-kicker"><PackageCheck size={14} /> OFFICE OPERATIONS</span><h1>Resource management</h1><p>Track availability and coordinate needs across {branch.name}.</p></div><button className="resource-refresh" onClick={load} disabled={loading}><RefreshCw size={15} className={loading ? 'refresh-spin' : ''} /> Refresh</button></header>
    {(error || notice) && <div className={`resource-feedback ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss"><X size={15} /></button></div>}
    <div className="resource-summary"><div className="resource-summary-icon"><PackageCheck size={20} /></div><div><span>Resources available</span><strong>{loading ? '—' : totalAvailable}</strong></div><span className="resource-summary-note">Across {resources.length} categories</span></div>
    <div className="resource-content-grid">
      <section className="resource-panel"><div className="resource-panel-heading"><div><span className="resource-kicker">BRANCH INVENTORY</span><h2>Available resources</h2></div><span>{branch.name}</span></div>
        {loading ? <div className="resource-skeleton"><i /><i /><i /></div> : resources.length ? <div className="resource-grid">{resources.map((item) => <article className="resource-card" key={item.id}><div className="resource-card-icon"><PackageCheck size={18} /></div><span className="resource-category">{item.category}</span><h3>{item.name}</h3><div className="resource-quantity"><strong>{item.availableQuantity}</strong><span>/ {item.totalQuantity} {item.unit} available</span></div><div className="resource-stock-track"><i style={{ width: `${item.totalQuantity ? (item.availableQuantity / item.totalQuantity) * 100 : 0}%` }} /></div><button className="resource-request-link" onClick={() => { setSelectedResource(item.id); document.getElementById('resource-request-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Request this resource <Plus size={14} /></button></article>)}</div> : <div className="resource-empty">No inventory has been seeded for this branch.</div>}
      </section>
      <aside className="resource-request-panel" id="resource-request-form"><div className="resource-panel-heading"><div><span className="resource-kicker">COORDINATE A NEED</span><h2>New request</h2></div><ArrowDownToLine size={18} /></div>
        <form onSubmit={createRequest} className="resource-form"><label>Resource<select value={selectedResource} onChange={(event) => setSelectedResource(event.target.value)} required><option value="" disabled>Select a resource</option>{resources.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.availableQuantity} available</option>)}</select></label><div className="resource-quantity-row"><label>Quantity<input type="number" min="1" max={Math.max(1, selected?.availableQuantity || 1)} value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label><span>{selected?.unit || 'units'}</span></div><label>Why is this needed?<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Add a short note for the reviewer…" required /></label><div className="resource-form-footer"><span>{reason.length}/500</span><button className="resource-submit" type="submit" disabled={busy || loading || !selected || selected.availableQuantity < 1}><Send size={14} /> Submit request</button></div></form>
        <div className="resource-request-hint"><Clock3 size={14} /> Pending requests reserve the available quantity until they are decided.</div>
      </aside>
    </div>
    <section className="resource-panel request-history-panel"><div className="resource-panel-heading"><div><span className="resource-kicker">REQUEST WORKFLOW</span><h2>Recent requests</h2></div><span>{requests.length} total</span></div>
      {requests.length ? <div className="resource-request-list">{requests.map((item) => <article className="resource-request-row" key={item.id}><span className={`request-status ${item.status}`}><i />{item.status}</span><div className="resource-request-info"><strong>{item.quantity} {item.resourceName}</strong><span>{item.reason}</span><small>{timeLabel(item.requestedAt)}</small></div>{item.status === 'pending' ? <div className="request-actions"><button className="approve-request" onClick={() => decide(item, 'approved')} disabled={busy} aria-label={`Approve ${item.resourceName} request`}><Check size={16} /></button><button className="reject-request" onClick={() => decide(item, 'rejected')} disabled={busy} aria-label={`Reject ${item.resourceName} request`}><X size={16} /></button></div> : <span className="request-decision">{item.status === 'approved' ? 'Allocation updated' : 'Quantity released'}</span>}</article>)}</div> : <div className="resource-empty">No requests yet. Submit a request to start the workflow.</div>}
    </section>
  </section>;
}
