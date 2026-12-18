import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, Building2, Check, Clock3, Cpu, PackageCheck, Plus, RefreshCw, Send, X } from 'lucide-react';
import { API, EVENTS } from '../../../../shared/branches.js';
import { apiRequest } from '../../lib/api.js';
import './ResourcePanel.css';

async function requestJson(url, options = {}) { return apiRequest(url, options); }
const timeLabel = (value) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now';

export default function ResourcePanel({ branch, branches = [], socket, canManage = false, onOpenIot }) {
  const [inventoryBranchId, setInventoryBranchId] = useState(branch.id);
  const [resources, setResources] = useState([]);
  const [allOrgResources, setAllOrgResources] = useState([]);
  const [requests, setRequests] = useState([]);
  const [requestFilter, setRequestFilter] = useState('all');
  const [selectedResource, setSelectedResource] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { setInventoryBranchId(branch.id); }, [branch.id]);

  const branchNameFor = useCallback((id) => branches.find((item) => item.id === id)?.name || branch.name || 'Branch', [branches, branch.name]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const reqScope = canManage ? 'all' : branch.id;
      const [nextResources, nextRequests, orgStock] = await Promise.all([
        requestJson(`${API.resources}?branchId=${encodeURIComponent(inventoryBranchId)}`),
        requestJson(`${API.resourceRequests}?branchId=${encodeURIComponent(reqScope)}`),
        requestJson(`${API.resources}?branchId=all`).catch(() => []),
      ]);
      setResources(nextResources);
      setRequests(nextRequests);
      setAllOrgResources(Array.isArray(orgStock) ? orgStock : []);
      setError('');
      setSelectedResource((current) => nextResources.some((item) => item.id === current) ? current : nextResources[0]?.id || '');
    } catch (cause) {
      setError(cause.message || 'Could not load branch resources.');
    } finally {
      setLoading(false);
    }
  }, [branch.id, inventoryBranchId, canManage]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onUpdate = (event) => {
      if (event.type === 'inventory') {
        if (event.branchId === inventoryBranchId) setResources(event.resources);
        setAllOrgResources((current) => {
          const rest = current.filter((item) => item.branchId !== event.branchId);
          return [...rest, ...(event.resources || [])];
        });
      }
      if (event.type === 'request' && (canManage || event.branchId === branch.id)) {
        setRequests((current) => {
          const index = current.findIndex((item) => item.id === event.id);
          if (index < 0) return [{ ...event, resourceName: event.resourceName || 'Office resource' }, ...current];
          return current.map((item) => item.id === event.id ? { ...item, ...event } : item);
        });
        if (event.status === 'approved') setNotice(`Request from ${branchNameFor(event.branchId)} approved and allocation updated.`);
        if (event.status === 'rejected') setNotice(`Request from ${branchNameFor(event.branchId)} declined. Reserved stock released.`);
      }
    };
    socket.on(EVENTS.resourceUpdate, onUpdate);
    return () => socket.off(EVENTS.resourceUpdate, onUpdate);
  }, [socket, branch.id, inventoryBranchId, canManage, branchNameFor]);

  const myBranchResources = useMemo(() => {
    if (inventoryBranchId === branch.id) return resources;
    return allOrgResources.filter((item) => item.branchId === branch.id);
  }, [inventoryBranchId, branch.id, resources, allOrgResources]);

  const selected = myBranchResources.find((item) => item.id === selectedResource) || myBranchResources[0];
  const totalAvailable = useMemo(() => resources.reduce((sum, item) => sum + item.availableQuantity, 0), [resources]);
  const orgTotalAvailable = useMemo(() => allOrgResources.reduce((sum, item) => sum + item.availableQuantity, 0), [allOrgResources]);

  const visibleRequests = useMemo(() => {
    if (requestFilter === 'pending') return requests.filter((item) => item.status === 'pending');
    if (requestFilter === 'mine') return requests.filter((item) => item.branchId === branch.id);
    return requests;
  }, [requests, requestFilter, branch.id]);

  const pendingCount = useMemo(() => requests.filter((item) => item.status === 'pending').length, [requests]);

  const createRequest = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const targetId = selectedResource || selected?.id;
      const created = await requestJson(API.resourceRequests, { method: 'POST', body: JSON.stringify({ resourceId: targetId, quantity: Number(quantity), reason }) });
      setRequests((current) => [created, ...current]); setReason(''); setNotice('Request sent to organization admins for review.'); await load();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  const decide = async (item, status) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const updated = await requestJson(`${API.resourceRequests}/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setRequests((current) => current.map((entry) => entry.id === item.id ? { ...entry, ...updated } : entry));
      setNotice(status === 'approved' ? `${item.resourceName} request from ${branchNameFor(item.branchId)} approved.` : `${item.resourceName} request rejected.`);
      await load();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  const isViewingOtherBranch = inventoryBranchId !== branch.id;

  return <section className="resource-view">
    <header className="resource-header">
      <div>
        <span className="resource-kicker"><PackageCheck size={14} /> OFFICE OPERATIONS</span>
        <h1>Stock &amp; resource requests</h1>
        <p>{canManage ? `Review cross-branch requests across your organization and track inventory for ${branchNameFor(inventoryBranchId)}.` : `Track availability and submit resource requests from ${branch.name} to organization admins.`}</p>
      </div>
      <div className="resource-header-actions">
        {onOpenIot && <button type="button" className="resource-tags-cta" onClick={onOpenIot}><Cpu size={15} /> IoT Paper Units</button>}
        <button className="resource-refresh" onClick={load} disabled={loading}><RefreshCw size={15} className={loading ? 'refresh-spin' : ''} /> Refresh</button>
      </div>
    </header>

    {(error || notice) && <div className={`resource-feedback ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss"><X size={15} /></button></div>}

    <div className="resource-summary">
      <div className="resource-summary-icon"><PackageCheck size={20} /></div>
      <div>
        <span>{branchNameFor(inventoryBranchId)} available</span>
        <strong>{loading ? '—' : totalAvailable}</strong>
      </div>
      <div className="resource-summary-divider" />
      <div>
        <span>Organization total</span>
        <strong>{loading ? '—' : orgTotalAvailable}</strong>
      </div>
      <div className="resource-summary-divider" />
      <div>
        <span>Pending requests</span>
        <strong>{loading ? '—' : pendingCount}</strong>
      </div>
      <span className="resource-summary-note">Across {branches.length || 1} {(branches.length || 1) === 1 ? 'branch' : 'branches'}</span>
    </div>

    <div className="resource-content-grid">
      <section className="resource-panel">
        <div className="resource-panel-heading">
          <div><span className="resource-kicker">BRANCH INVENTORY</span><h2>Available resources</h2></div>
          {branches.length > 1 ? <label className="resource-branch-select">
            <Building2 size={13} />
            <select value={inventoryBranchId} onChange={(event) => setInventoryBranchId(event.target.value)} aria-label="Inspect branch inventory">
              {branches.map((item) => <option key={item.id} value={item.id}>{item.name}{item.id === branch.id ? ' (Your branch)' : ''}</option>)}
            </select>
          </label> : <span>{branch.name}</span>}
        </div>
        {loading ? <div className="resource-skeleton"><i /><i /><i /></div> : resources.length ? <div className="resource-grid">{resources.map((item) => <article className="resource-card" key={item.id}>
          <div className="resource-card-icon"><PackageCheck size={18} /></div>
          <span className="resource-category">{item.category}</span>
          <h3>{item.name}</h3>
          <div className="resource-quantity"><strong>{item.availableQuantity}</strong><span>/ {item.totalQuantity} {item.unit} available</span></div>
          <div className="resource-stock-track"><i style={{ width: `${item.totalQuantity ? (item.availableQuantity / item.totalQuantity) * 100 : 0}%` }} /></div>
          {!isViewingOtherBranch && <button className="resource-request-link" onClick={() => { setSelectedResource(item.id); document.getElementById('resource-request-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Request this resource <Plus size={14} /></button>}
        </article>)}</div> : <div className="resource-empty">No inventory has been seeded for this branch.</div>}
      </section>

      <aside className="resource-request-panel" id="resource-request-form">
        <div className="resource-panel-heading"><div><span className="resource-kicker">REQUEST FOR {branch.name.toUpperCase()}</span><h2>New request</h2></div><ArrowDownToLine size={18} /></div>
        <form onSubmit={createRequest} className="resource-form">
          <label>Resource
            <select value={selected?.id || ''} onChange={(event) => setSelectedResource(event.target.value)} required>
              <option value="" disabled>Select a resource</option>
              {myBranchResources.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.availableQuantity} available</option>)}
            </select>
          </label>
          <div className="resource-quantity-row">
            <label>Quantity<input type="number" min="1" max={Math.max(1, selected?.availableQuantity || 1)} value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
            <span>{selected?.unit || 'units'}</span>
          </div>
          <label>Why is this needed?<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Add a short note for the organization admin…" required /></label>
          <div className="resource-form-footer">
            <span>{reason.length}/500</span>
            <button className="resource-submit" type="submit" disabled={busy || loading || !selected || selected.availableQuantity < 1}><Send size={14} /> Submit request</button>
          </div>
        </form>
        <div className="resource-request-hint"><Clock3 size={14} /> Submitting reserves stock in {branch.name} and sends the request directly to organization owners/admins for approval.</div>
      </aside>
    </div>

    <section className="resource-panel request-history-panel">
      <div className="resource-panel-heading">
        <div>
          <span className="resource-kicker">{canManage ? 'ORGANIZATION APPROVAL QUEUE' : 'BRANCH REQUEST WORKFLOW'}</span>
          <h2>{canManage ? 'Requests across all branches' : 'Recent requests'}</h2>
        </div>
        <div className="resource-filter-pills">
          <button type="button" className={requestFilter === 'all' ? 'active' : ''} onClick={() => setRequestFilter('all')}>All ({requests.length})</button>
          <button type="button" className={requestFilter === 'pending' ? 'active' : ''} onClick={() => setRequestFilter('pending')}>Pending ({pendingCount})</button>
          {canManage && <button type="button" className={requestFilter === 'mine' ? 'active' : ''} onClick={() => setRequestFilter('mine')}>My branch</button>}
        </div>
      </div>

      {visibleRequests.length ? <div className="resource-request-list">{visibleRequests.map((item) => <article className="resource-request-row" key={item.id}>
        <span className={`request-status ${item.status}`}><i />{item.status}</span>
        <div className="resource-request-info">
          <div className="resource-request-title">
            <strong>{item.quantity} {item.resourceName}</strong>
            <span className="resource-request-branch">{branchNameFor(item.branchId)}</span>
            {item.requestedByName && <span className="resource-request-author">by {item.requestedByName}</span>}
          </div>
          <span>{item.reason}</span>
          <small>{timeLabel(item.requestedAt)}</small>
        </div>
        {item.status === 'pending' && canManage ? <div className="request-actions">
          <button className="approve-request" onClick={() => decide(item, 'approved')} disabled={busy} aria-label={`Approve ${item.resourceName} request`} title="Approve request"><Check size={16} /></button>
          <button className="reject-request" onClick={() => decide(item, 'rejected')} disabled={busy} aria-label={`Reject ${item.resourceName} request`} title="Reject request"><X size={16} /></button>
        </div> : <span className="request-decision">{item.status === 'pending' ? 'Awaiting org admin review' : item.status === 'approved' ? 'Allocation updated' : 'Quantity released'}</span>}
      </article>)}</div> : <div className="resource-empty">No requests in this view yet. Submit a request from any branch to test cross-branch approval.</div>}
    </section>
  </section>;
}
