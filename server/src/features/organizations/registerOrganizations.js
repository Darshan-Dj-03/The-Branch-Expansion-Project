import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { BRANCHES } from '../../../../shared/branches.js';
import { firestore, isMissingIndexError, requireFirebase, requireMembership, requireOrgRole, Timestamp } from '../../auth/firebaseAdmin.js';
import { seedBranchReadings } from '../monitoring/monitoringService.js';
import { seedBranchResources } from '../resources/resourceService.js';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const inviteHash = (code) => createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
const safeText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const createInvite = (organizationId, branchId, createdBy) => {
  const bytes = randomBytes(12);
  let code = '';
  for (let i = 0; i < 12; i += 1) code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  return { code, hash: inviteHash(code), record: { organizationId, branchId, createdBy, createdAt: Timestamp.now(), expiresAt: Timestamp.fromDate(new Date(Date.now() + 7 * 86400000)), maxUses: 20, usedCount: 0 } };
};

export function registerOrganizations(app, getBranchStatus) {
  app.get('/api/me', requireFirebase, async (req, res, next) => {
    try {
      const snapshot = await firestore.collection('users').doc(req.firebaseUser.uid).get();
      res.json({ user: { uid: req.firebaseUser.uid, email: req.firebaseUser.email || '', displayName: req.firebaseUser.name || '' }, membership: req.membership, profile: snapshot.data() || null });
    } catch (error) { next(error); }
  });

  app.post('/api/onboarding/organizations', requireFirebase, async (req, res, next) => {
    try {
      if (req.membership) return res.status(409).json({ error: 'This account already belongs to an organization.' });
      const organizationName = safeText(req.body?.organizationName, 80);
      const branchName = safeText(req.body?.branchName, 80);
      const location = safeText(req.body?.location, 100);
      if (organizationName.length < 2 || branchName.length < 2 || location.length < 2) return res.status(400).json({ error: 'Enter an organization name, first branch name, and location.' });
      const organizationId = randomUUID(); const branchId = randomUUID();
      const invitation = createInvite(organizationId, branchId, req.firebaseUser.uid);
      const orgRef = firestore.collection('organizations').doc(organizationId);
      const memberRef = orgRef.collection('members').doc(req.firebaseUser.uid);
      const branchRef = orgRef.collection('branches').doc(branchId);
      const userRef = firestore.collection('users').doc(req.firebaseUser.uid);
      const batch = firestore.batch();
      batch.set(orgRef, { id: organizationId, name: organizationName, createdBy: req.firebaseUser.uid, createdAt: new Date().toISOString(), inviteCodeHash: invitation.hash });
      batch.set(branchRef, { id: branchId, name: branchName, location, code: branchName.slice(0, 2).toUpperCase(), color: BRANCHES[0].color, createdAt: new Date().toISOString(), status: 'offline' });
      batch.set(memberRef, { uid: req.firebaseUser.uid, email: req.firebaseUser.email || '', displayName: req.firebaseUser.name || '', role: 'owner', status: 'active', branchIds: [branchId], createdAt: new Date().toISOString() });
      batch.set(userRef, { uid: req.firebaseUser.uid, email: req.firebaseUser.email || '', displayName: req.firebaseUser.name || '', organizationId, branchId, createdAt: new Date().toISOString() }, { merge: true });
      batch.set(firestore.collection('invitations').doc(invitation.hash), invitation.record);
      await batch.commit();
      await seedBranchResources(organizationId, branchId);
      await seedBranchReadings(organizationId, branchId);
      res.status(201).json({ organizationId, branchId, inviteCode: invitation.code });
    } catch (error) { next(error); }
  });

  app.post('/api/onboarding/join', requireFirebase, async (req, res, next) => {
    try {
      if (req.membership) return res.status(409).json({ error: 'This account already belongs to an organization.' });
      const code = safeText(req.body?.inviteCode, 80).toUpperCase();
      if (code.length < 10) return res.status(400).json({ error: 'Enter a valid organization invitation code.' });
      const inviteRef = firestore.collection('invitations').doc(inviteHash(code));
      const userRef = firestore.collection('users').doc(req.firebaseUser.uid);
      const membershipResult = await firestore.runTransaction(async (transaction) => {
        const [inviteSnapshot, userSnapshot] = await Promise.all([transaction.get(inviteRef), transaction.get(userRef)]);
        const invitation = inviteSnapshot.data();
        if (!invitation || invitation.revokedAt || invitation.expiresAt.toDate() < new Date() || invitation.usedCount >= invitation.maxUses) throw Object.assign(new Error('This invitation is invalid, expired, revoked, or full.'), { status: 400 });
        if (userSnapshot.data()?.organizationId) throw Object.assign(new Error('This account already belongs to an organization.'), { status: 409 });
        const orgRef = firestore.collection('organizations').doc(invitation.organizationId);
        const branchRef = orgRef.collection('branches').doc(invitation.branchId);
        const [orgSnapshot, branchSnapshot] = await Promise.all([transaction.get(orgRef), transaction.get(branchRef)]);
        if (!orgSnapshot.exists || !branchSnapshot.exists) throw Object.assign(new Error('The invitation target no longer exists.'), { status: 404 });
        const profile = { uid: req.firebaseUser.uid, email: req.firebaseUser.email || '', displayName: req.firebaseUser.name || '', organizationId: invitation.organizationId, branchId: invitation.branchId, createdAt: new Date().toISOString() };
        transaction.set(orgRef.collection('members').doc(req.firebaseUser.uid), { ...profile, role: 'member', status: 'active', branchIds: [invitation.branchId] });
        transaction.set(userRef, profile, { merge: true });
        transaction.update(inviteRef, { usedCount: invitation.usedCount + 1 });
        return profile;
      });
      res.status(200).json({ membership: membershipResult });
    } catch (error) { next(error); }
  });

  app.get('/api/organization', requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const orgRef = firestore.collection('organizations').doc(req.membership.organizationId);
      const [orgSnapshot, branchesSnapshot, membersSnapshot] = await Promise.all([
        orgRef.get(), orgRef.collection('branches').orderBy('createdAt').get(), orgRef.collection('members').where('status', '==', 'active').get(),
      ]);
      res.json({ organization: orgSnapshot.data(), membership: req.membership, branches: branchesSnapshot.docs.map((doc) => ({ ...doc.data(), status: getBranchStatus(req.membership.organizationId, doc.id) })), members: membersSnapshot.docs.map((doc) => ({ uid: doc.id, email: doc.data().email, displayName: doc.data().displayName, role: doc.data().role, branchId: doc.data().branchId })) });
    } catch (error) { next(error); }
  });

  app.post('/api/organization/branches', requireFirebase, requireMembership, requireOrgRole('owner', 'admin'), async (req, res, next) => {
    try {
      const name = safeText(req.body?.name, 80); const location = safeText(req.body?.location, 100);
      if (name.length < 2 || location.length < 2) return res.status(400).json({ error: 'Enter a branch name and location.' });
      const branchId = randomUUID(); const orgId = req.membership.organizationId;
      const branch = { id: branchId, name, location, code: name.slice(0, 2).toUpperCase(), color: BRANCHES[Math.floor(Math.random() * BRANCHES.length)].color, createdAt: new Date().toISOString(), status: 'offline' };
      const invitation = createInvite(orgId, branchId, req.firebaseUser.uid);
      const batch = firestore.batch(); const orgRef = firestore.collection('organizations').doc(orgId);
      batch.set(orgRef.collection('branches').doc(branchId), branch);
      batch.set(firestore.collection('invitations').doc(invitation.hash), invitation.record);
      await batch.commit(); await seedBranchResources(orgId, branchId); await seedBranchReadings(orgId, branchId);
      res.status(201).json({ branch, inviteCode: invitation.code });
    } catch (error) { next(error); }
  });

  app.post('/api/organization/branches/:branchId/invitations', requireFirebase, requireMembership, requireOrgRole('owner', 'admin'), async (req, res, next) => {
    try {
      const orgId = req.membership.organizationId; const branchRef = firestore.collection('organizations').doc(orgId).collection('branches').doc(req.params.branchId);
      const branchSnapshot = await branchRef.get(); if (!branchSnapshot.exists) return res.status(404).json({ error: 'Branch not found in this organization.' });
      const invite = createInvite(orgId, req.params.branchId, req.firebaseUser.uid);
      let priorDocs = [];
      try {
        const prior = await firestore.collection('invitations').where('organizationId', '==', orgId).where('branchId', '==', req.params.branchId).get();
        priorDocs = prior.docs;
      } catch (error) {
        if (!isMissingIndexError(error)) throw error;
        const prior = await firestore.collection('invitations').where('organizationId', '==', orgId).get();
        priorDocs = prior.docs.filter((doc) => doc.data()?.branchId === req.params.branchId);
      }
      const batch = firestore.batch(); priorDocs.forEach((doc) => batch.update(doc.ref, { revokedAt: Timestamp.now() })); batch.set(firestore.collection('invitations').doc(invite.hash), invite.record); await batch.commit();
      res.status(201).json({ inviteCode: invite.code });
    } catch (error) { next(error); }
  });

  app.post('/api/organization/switch-branch', requireFirebase, requireMembership, requireOrgRole('owner', 'admin'), async (req, res, next) => {
    try {
      const targetBranchId = safeText(req.body?.branchId, 120);
      if (!targetBranchId) return res.status(400).json({ error: 'Choose a valid branch.' });
      const orgId = req.membership.organizationId;
      const orgRef = firestore.collection('organizations').doc(orgId);
      const branchSnapshot = await orgRef.collection('branches').doc(targetBranchId).get();
      if (!branchSnapshot.exists) return res.status(404).json({ error: 'Branch not found in this organization.' });
      const batch = firestore.batch();
      batch.set(firestore.collection('users').doc(req.firebaseUser.uid), { branchId: targetBranchId }, { merge: true });
      batch.set(orgRef.collection('members').doc(req.firebaseUser.uid), { branchIds: [targetBranchId] }, { merge: true });
      await batch.commit();
      res.json({ branchId: targetBranchId });
    } catch (error) { next(error); }
  });
}
