import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

function serviceAccountFromEnv() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const supplied = process.env.FIREBASE_SERVICE_ACCOUNT_JSON.trim();
    let parsed;
    try {
      parsed = JSON.parse(supplied);
    } catch {
      try {
        const decoded = Buffer.from(supplied.replace(/\s/g, ''), 'base64').toString('utf8');
        if (!decoded.trim().startsWith('{')) throw new Error();
        parsed = JSON.parse(decoded);
      } catch {
        throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain raw JSON or base64-encoded service-account JSON.');
      }
    }
    if (parsed.type !== 'service_account' || !parsed.project_id || !parsed.client_email || !parsed.private_key) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing required service-account fields.');
    }
    if (parsed.private_key) parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    return parsed;
  }
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return { projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') };
  }
  return null;
}

const serviceAccount = serviceAccountFromEnv();
export const firebaseAdminReady = Boolean(serviceAccount || process.env.GOOGLE_APPLICATION_CREDENTIALS);
const adminApp = firebaseAdminReady
  ? (getApps()[0] || initializeApp({ ...(serviceAccount ? { credential: cert(serviceAccount) } : {}), projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount?.project_id }))
  : null;

export const adminAuth = adminApp ? getAuth(adminApp) : null;
export const firestore = adminApp ? getFirestore(adminApp) : null;
export { Timestamp };

export function isMissingIndexError(error) {
  return error?.code === 9 || /requires an index/i.test(error?.message || '');
}

export async function getMembership(uid) {
  if (!firestore) return null;
  const [userSnapshot] = await Promise.all([firestore.collection('users').doc(uid).get()]);
  const profile = userSnapshot.data();
  if (!profile?.organizationId || !profile?.branchId) return null;
  const memberSnapshot = await firestore.collection('organizations').doc(profile.organizationId).collection('members').doc(uid).get();
  const member = memberSnapshot.data();
  if (!member || member.status !== 'active') return null;
  return { uid, email: profile.email || '', displayName: profile.displayName || '', organizationId: profile.organizationId, branchId: profile.branchId, role: member.role, branchIds: member.branchIds || [profile.branchId] };
}

export function requireFirebase(req, res, next) {
  if (!firebaseAdminReady || !adminAuth || !firestore) return res.status(503).json({ error: 'Firebase server credentials are not configured. See the deployment setup guide.' });
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
  adminAuth.verifyIdToken(token, true).then((decoded) => {
    if (!decoded.email_verified) return res.status(403).json({ error: 'Verify your email before accessing an organization.' });
    req.firebaseUser = decoded;
    getMembership(decoded.uid).then((membership) => {
      req.membership = membership;
      next();
    }).catch((error) => {
      console.error('Firebase identity verified, but Firestore membership lookup failed:', error.message);
      res.status(503).json({ error: 'The organization database is unavailable. Enable the Cloud Firestore API and create a Firestore database for this Firebase project.' });
    });
  }).catch(() => res.status(401).json({ error: 'Your sign-in session is invalid or expired. Sign in again.' }));
}

export function requireMembership(req, res, next) {
  if (!req.membership) return res.status(409).json({ error: 'Join or create an organization before opening the workspace.' });
  next();
}

export function requireOrgRole(...roles) {
  return (req, res, next) => {
    if (!req.membership || !roles.includes(req.membership.role)) return res.status(403).json({ error: 'You do not have permission to manage this organization.' });
    next();
  };
}

export async function authenticateSocket(socket, next) {
  try {
    if (!adminAuth || !firestore) throw new Error('Firebase server credentials are not configured.');
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token) throw new Error('Sign in to connect.');
    const decoded = await adminAuth.verifyIdToken(token, true);
    const membership = await getMembership(decoded.uid);
    if (!membership) throw new Error('Join an organization before connecting.');
    socket.data.user = { uid: decoded.uid, email: decoded.email || '', membership };
    socket.join(`org:${membership.organizationId}`);
    socket.join(`org:${membership.organizationId}:branch:${membership.branchId}`);
    next();
  } catch (error) {
    next(new Error(error.message || 'Authentication failed.'));
  }
}
