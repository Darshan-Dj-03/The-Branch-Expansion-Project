import React, { useState } from 'react';
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile } from 'firebase/auth';
import { ArrowRight, Building2, Command, Eye, EyeOff, Globe2, ShieldCheck, Wifi } from 'lucide-react';
import { auth } from '../../lib/firebase.js';
import './AuthScreen.css';
import './AuthScreen.extra.css';

const messageFor = (error) => ({
  'auth/invalid-credential': 'Email and password did not match.',
  'auth/email-already-in-use': 'An account already exists for this email.',
  'auth/weak-password': 'Choose a stronger password with at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/popup-closed-by-user': 'Google sign-in was closed before finishing.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
}[error.code] || error.message || 'Authentication could not be completed.');

export default function AuthScreen() {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'signup') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(credential.user, { displayName: name.trim() });
        await sendEmailVerification(credential.user);
      } else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (cause) { setError(messageFor(cause)); setBusy(false); }
  };

  const google = async () => {
    setBusy(true); setError('');
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (cause) { setError(messageFor(cause)); setBusy(false); }
  };
  const resetPassword = async () => {
    if (!email.trim()) { setError('Enter your work email first, then request a password reset.'); return; }
    setBusy(true); setError(''); setNotice('');
    try { await sendPasswordResetEmail(auth, email.trim()); setNotice('Password reset instructions were sent to your email.'); }
    catch (cause) { setError(messageFor(cause)); }
    finally { setBusy(false); }
  };

  return <main className="auth-screen">
    <section className="auth-story"><div className="auth-brand"><span className="auth-brand-mark"><Command size={20} /></span><span>BranchSync</span></div><div className="auth-story-copy"><span className="auth-eyebrow"><span /> THE OPERATING SYSTEM FOR DISTRIBUTED TEAMS</span><h1>One network.<br /><em>Every branch.</em></h1><p>Keep people, resources, and office operations connected across every location.</p><div className="auth-story-stats"><div><strong>01</strong><span>Connect your organization</span></div><div><strong>02</strong><span>Bring branches online</span></div><div><strong>03</strong><span>Coordinate in real time</span></div></div></div><div className="auth-story-footer"><Globe2 size={15} /> A shared workspace for distributed operations <span>·</span> Built for teams</div></section>
    <section className="auth-form-side"><div className="auth-card"><div className="auth-card-icon"><Building2 size={19} /></div><span className="auth-kicker">YOUR WORKSPACE STARTS HERE</span><h2>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2><p className="auth-card-subtitle">{mode === 'signin' ? 'Sign in to open your branch workspace.' : 'Create an account, then join or set up your organization.'}</p>
      <button className="google-button" onClick={google} disabled={busy}><span className="google-g">G</span> Continue with Google</button>
      <div className="auth-divider"><span />or continue with email<span /></div>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'signup' && <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" required /></label>}
        <label>Work email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></label>
        <label>Password<span className="password-field"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" minLength={6} required /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        {notice && <div className="auth-verified-note" role="status">{notice}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in to workspace' : 'Create account'}<ArrowRight size={16} /></button>
      </form>
      {mode === 'signin' && <button className="auth-reset-link" onClick={resetPassword} disabled={busy}>Forgot password?</button>}
      <p className="auth-switch">{mode === 'signin' ? 'New to BranchSync?' : 'Already have an account?'} <button onClick={() => { setError(''); setMode(mode === 'signin' ? 'signup' : 'signin'); }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
      <div className="auth-security"><ShieldCheck size={15} /><span>Protected sign-in with Firebase Authentication</span></div>
    </div><div className="auth-connectivity"><Wifi size={14} /> Branch connectivity · <span>Cloud-backed workspace</span></div></section>
  </main>;
}
