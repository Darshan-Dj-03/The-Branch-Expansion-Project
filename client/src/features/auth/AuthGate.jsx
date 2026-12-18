import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, reload, sendEmailVerification, signOut } from 'firebase/auth';
import { ArrowRight, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api.js';
import { auth, firebaseConfigured } from '../../lib/firebase.js';
import AuthScreen from './AuthScreen.jsx';
import WorkspaceSetup from './WorkspaceSetup.jsx';

function FirebaseConfigNotice() {
  return <main className="auth-config-needed"><section className="auth-config-card"><span className="auth-kicker">BRANCHSYNC AUTHENTICATION</span><h1>Connect a Firebase project</h1><p>Sign-in is fail-closed until Firebase Authentication is configured. Add these web app settings to the project root <code>.env</code> file, then restart <code>npm run dev</code>:</p><ul><li><code>VITE_FIREBASE_API_KEY</code></li><li><code>VITE_FIREBASE_AUTH_DOMAIN</code></li><li><code>VITE_FIREBASE_PROJECT_ID</code></li><li><code>VITE_FIREBASE_APP_ID</code></li></ul><p>Enable Email/Password and Google providers in Firebase Authentication. Configure the matching server service-account credentials separately; never put the service-account private key in a <code>VITE_</code> variable.</p></section></main>;
}

function VerifyEmail({ user }) {
  const [sent, setSent] = useState(false); const [error, setError] = useState('');
  const refresh = async () => { await reload(user); if (user.emailVerified) window.location.reload(); };
  return <main className="auth-config-needed"><section className="auth-config-card"><div className="auth-card-icon"><MailCheck size={20} /></div><h1>Verify your email</h1><p>We sent a verification link to <strong>{user.email}</strong>. Verify it, then refresh your sign-in to continue.</p>{sent && <p className="auth-verified-note">Verification email sent.</p>}{error && <div className="auth-error">{error}</div>}<button className="auth-submit" onClick={refresh}>I've verified my email <RefreshCw size={15} /></button><button className="workspace-signout" onClick={async () => { try { await sendEmailVerification(user); setSent(true); setError(''); } catch (cause) { setError(cause.message); } }}>Resend verification email</button><button className="workspace-signout" onClick={() => signOut(auth)}>Sign out</button></section></main>;
}

export default function AuthGate({ children }) {
  const [user, setUser] = useState(undefined);
  const [session, setSession] = useState(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!auth) return undefined;
    return onAuthStateChanged(auth, (nextUser) => { setUser(nextUser); setSession(null); setError(''); });
  }, []);
  const loadWorkspace = async () => {
    setLoadingWorkspace(true); setError('');
    try { const data = await apiRequest('/api/me'); setSession(data); }
    catch (cause) { setError(cause.message); }
    finally { setLoadingWorkspace(false); }
  };
  useEffect(() => { if (user?.emailVerified) loadWorkspace(); }, [user?.uid, user?.emailVerified]);

  if (!firebaseConfigured) return <FirebaseConfigNotice />;
  if (user === undefined || loadingWorkspace) return <main className="auth-config-needed"><section className="auth-config-card"><div className="auth-card-icon"><ShieldCheck size={19} /></div><h1>Connecting your workspace</h1><p>Loading your verified identity and organization membership…</p></section></main>;
  if (!user) return <AuthScreen />;
  if (!user.emailVerified && user.providerData.some((provider) => provider.providerId === 'password')) return <VerifyEmail user={user} />;
  if (error) return <main className="auth-config-needed"><section className="auth-config-card"><h1>Workspace connection failed</h1><p>{error}</p><button className="auth-submit" onClick={loadWorkspace}>Try again <ArrowRight size={15} /></button><button className="workspace-signout" onClick={() => signOut(auth)}>Sign out</button></section></main>;
  if (!session?.membership) return <WorkspaceSetup user={user} onComplete={loadWorkspace} onSignOut={() => signOut(auth)} />;
  return children({ user, membership: session.membership, reloadMembership: loadWorkspace });
}
