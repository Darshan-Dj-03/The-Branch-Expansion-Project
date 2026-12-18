import React, { useState } from 'react';
import { ArrowRightLeft, Building2, Check, Copy, KeyRound, Plus, RefreshCw, Users } from 'lucide-react';
import { apiRequest } from '../../lib/api.js';
import './OrganizationPanel.css';

export default function OrganizationPanel({ organization, branches, members = [], membership, currentBranchId, onRefresh, onSwitchBranch }) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [invite, setInvite] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = ['owner', 'admin'].includes(membership.role);
  const branchNameFor = (id) => branches.find((item) => item.id === id)?.name || 'Branch';

  const create = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setInvite(null); setCopied(false);
    try {
      const result = await apiRequest('/api/organization/branches', { method: 'POST', body: JSON.stringify({ name, location }) });
      setInvite({ branchName: result.branch?.name || name, location: result.branch?.location || location, code: result.inviteCode });
      setName(''); setLocation('');
      await onRefresh();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  };

  const issueInvite = async (branch) => {
    setBusy(true); setError(''); setInvite(null); setCopied(false);
    try {
      const result = await apiRequest(`/api/organization/branches/${encodeURIComponent(branch.id)}/invitations`, { method: 'POST' });
      setInvite({ branchName: branch.name, location: branch.location, code: result.inviteCode });
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  };

  const switchActiveBranch = async (branch) => {
    if (branch.id === currentBranchId) return;
    setBusy(true); setError('');
    try {
      await apiRequest('/api/organization/switch-branch', { method: 'POST', body: JSON.stringify({ branchId: branch.id }) });
      await onSwitchBranch?.();
    } catch (cause) {
      setError(cause.message);
      setBusy(false);
    }
  };

  const copyInvite = async () => {
    if (!invite?.code) return;
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return <section className="announcement-view">
    <header className="announcement-heading">
      <div className="announcement-icon"><Building2 size={20} /></div>
      <div><h1>Organization &amp; branches</h1><p>Manage {organization?.name || 'your organization'} branches, switch active branch (admins), or invite teammates.</p></div>
    </header>

    {error && <div className="error-banner" role="alert" style={{ marginBottom: 16 }}>{error}</div>}

    {invite && <div className="organization-invite-banner" role="status">
      <div className="organization-invite-head">
        <span className="organization-invite-badge"><KeyRound size={14} /> Active invite for <strong>{invite.branchName}</strong>{invite.location ? ` (${invite.location})` : ''}</span>
        <button type="button" className="organization-invite-dismiss" onClick={() => setInvite(null)}>Dismiss</button>
      </div>
      <div className="organization-invite-code-row">
        <code>{invite.code}</code>
        <button type="button" onClick={copyInvite}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied!' : 'Copy code'}</button>
      </div>
      <ol className="organization-invite-steps">
        <li>Share this 12-character code with a teammate (or open an Incognito window with a second account).</li>
        <li>On <strong>Workspace Setup</strong>, choose <strong>Join a branch</strong> and paste this code.</li>
        <li>Once joined, both branches can message, broadcast announcements, and inspect live status in real time.</li>
      </ol>
      <small>Expires in 7 days (up to 20 uses). Issuing a new invite for this branch revokes older ones.</small>
    </div>}

    <div className="organization-panel">
      <div className="organization-list-head">
        <div><h2>Branches ({branches.length})</h2><p className="organization-subtext">Your current session is in <strong>{branchNameFor(currentBranchId)}</strong>.</p></div>
        <button className="monitor-refresh" onClick={onRefresh} disabled={busy}><RefreshCw size={15} /> Refresh</button>
      </div>

      <div className="organization-branch-list">
        {branches.map((branch) => {
          const isCurrent = branch.id === currentBranchId;
          const memberCount = members.filter((m) => m.branchId === branch.id).length;
          return <div className={`organization-branch-row ${isCurrent ? 'is-current' : ''}`} key={branch.id}>
            <span className="branch-dot" style={{ background: branch.color || '#4263eb' }} />
            <div className="organization-branch-info">
              <div className="organization-branch-title">
                <strong>{branch.name}</strong>
                {isCurrent && <span className="org-pill current">Current</span>}
                <span className={`org-pill ${branch.status === 'online' ? 'online' : ''}`}>{branch.status || 'offline'}</span>
              </div>
              <small>{branch.location} · {memberCount} {memberCount === 1 ? 'member' : 'members'}</small>
            </div>
            {canManage && <div className="organization-row-actions">
              {!isCurrent && <button type="button" className="organization-switch-action" disabled={busy} onClick={() => switchActiveBranch(branch)} title="Switch your active session to this branch"><ArrowRightLeft size={14} /> Enter branch</button>}
              <button type="button" className="organization-invite-action" disabled={busy} onClick={() => issueInvite(branch)}><KeyRound size={14} /> Get invite</button>
            </div>}
          </div>;
        })}
      </div>

      {canManage ? <form className="organization-create-form" onSubmit={create}>
        <h2>Create a new branch</h2>
        <p className="organization-subtext">Creates a branch with seeded inventory &amp; monitoring readings, plus an invite code for teammates.</p>
        <div className="organization-form-grid">
          <label>Branch name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Hubli Office" minLength="2" maxLength="80" required /></label>
          <label>City or location<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. Hubli, India" minLength="2" maxLength="100" required /></label>
        </div>
        <button className="auth-submit" disabled={busy}>{busy ? 'Working…' : 'Create branch & generate invite'} <Plus size={15} /></button>
      </form> : <p className="organization-member-note">Only organization owners and admins can create branches or switch branches.</p>}
    </div>

    <div className="organization-panel">
      <div className="organization-list-head">
        <div><h2><Users size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />Members ({members.length})</h2><p className="organization-subtext">Verified accounts active in {organization?.name || 'this organization'}.</p></div>
      </div>
      <div className="organization-member-list">
        {members.length ? members.map((member) => <div className="organization-member-row" key={member.uid}>
          <span className="organization-member-avatar">{(member.displayName || member.email || 'U').slice(0, 1).toUpperCase()}</span>
          <div className="organization-member-info">
            <strong>{member.displayName || member.email}</strong>
            <small>{member.email} · {branchNameFor(member.branchId)}</small>
          </div>
          <span className={`org-pill ${member.role === 'owner' ? 'owner' : ''}`}>{member.role}</span>
        </div>) : <p className="organization-member-note">No active members loaded.</p>}
      </div>
    </div>
  </section>;
}
