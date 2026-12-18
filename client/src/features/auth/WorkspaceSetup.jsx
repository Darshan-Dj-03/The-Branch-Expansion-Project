import React, { useState } from 'react';
import { ArrowRight, Building2, Check, Copy, KeyRound, LogOut, MapPin } from 'lucide-react';
import { apiRequest, jsonBody } from '../../lib/api.js';

export default function WorkspaceSetup({ user, onComplete, onSignOut }) {
  const [mode, setMode] = useState('create');
  const [organizationName, setOrganizationName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [location, setLocation] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [createdInvite, setCreatedInvite] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = mode === 'create'
        ? await apiRequest('/api/onboarding/organizations', { method: 'POST', body: jsonBody({ organizationName, branchName, location }) })
        : await apiRequest('/api/onboarding/join', { method: 'POST', body: jsonBody({ inviteCode }) });
      if (result.inviteCode) { setCreatedInvite(result.inviteCode); return; }
      await onComplete();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(createdInvite);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (createdInvite) return <main className="auth-config-needed"><section className="auth-config-card"><div className="auth-card-icon"><KeyRound size={19} /></div><h1>Your organization is ready</h1><p>Share this invitation code with teammates so they can join your branch. You can create more branches and branch-specific invitations anytime in <strong>Organization settings</strong>.</p><div className="org-invite-display"><code>{createdInvite}</code><button type="button" onClick={copyInvite} aria-label="Copy invitation code">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy'}</button></div><ol className="org-invite-steps"><li>Copy this 12-character code and send it to a teammate.</li><li>Your teammate signs in with their account and chooses <strong>Join a branch</strong>.</li><li>They paste the code to enter this branch immediately.</li></ol><p className="org-invite-warning">Keep this code inside your team. It expires in 7 days and allows up to 20 joins.</p><button type="button" className="auth-submit" onClick={onComplete}>Open workspace <ArrowRight size={16} /></button></section></main>;

  return <main className="auth-config-needed"><section className="workspace-setup-card"><div className="auth-card-icon"><Building2 size={19} /></div><span className="auth-kicker">WORKSPACE SETUP</span><h1>Good to have you, {user.displayName || user.email?.split('@')[0]}</h1><p className="auth-card-subtitle">Create your organization or join an existing branch with an invitation code.</p><div className="workspace-setup-tabs"><button type="button" className={mode === 'create' ? 'active' : ''} onClick={() => { setMode('create'); setError(''); }}>Create organization</button><button type="button" className={mode === 'join' ? 'active' : ''} onClick={() => { setMode('join'); setError(''); }}>Join a branch</button></div>
    <form className="auth-form" onSubmit={submit}>{mode === 'create' ? <><label>Organization name<input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Northstar Group" minLength={2} maxLength={80} required /></label><label>First branch name<input value={branchName} onChange={(event) => setBranchName(event.target.value)} placeholder="Scranton Office" minLength={2} maxLength={80} required /></label><label><span className="setup-label-with-icon"><MapPin size={13} /> Branch location</span><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City, State or Country" minLength={2} maxLength={100} required /></label></> : <label>Branch invitation code<input value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase())} placeholder="Paste the 12-character code from your admin" minLength={10} required /></label>}
      {error && <div className="auth-error" role="alert">{error}</div>}<button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Setting up…' : mode === 'create' ? 'Create workspace' : 'Join organization'}<ArrowRight size={16} /></button>
    </form><button type="button" className="workspace-signout" onClick={onSignOut}><LogOut size={14} /> Sign out of {user.email}</button></section></main>;
}
