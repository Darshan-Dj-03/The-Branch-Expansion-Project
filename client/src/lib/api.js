import { auth } from './firebase.js';

const API_BASE = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');

export async function apiRequest(path, options = {}) {
  const user = auth?.currentUser;
  if (!user) throw new Error('Sign in before using BranchSync.');
  const token = await user.getIdToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers, Authorization: `Bearer ${token}` },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload;
}

export const jsonBody = (body) => JSON.stringify(body);
