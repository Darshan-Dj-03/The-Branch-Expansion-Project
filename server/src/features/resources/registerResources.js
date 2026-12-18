import { API, EVENTS } from '../../../../shared/branches.js';
import { firestore, requireFirebase, requireMembership, requireOrgRole } from '../../auth/firebaseAdmin.js';
import { createRequest, decideRequest, listRequests, listResources } from './resourceService.js';
import { queueBranchDispense } from './iotService.js';

async function branchExists(orgId, branchId) {
  const snap = await firestore.collection('organizations').doc(orgId).collection('branches').doc(branchId).get();
  if (!snap.exists) throw Object.assign(new Error('Branch not found in this organization.'), { status: 404 });
}

export function registerResources(app, io) {
  app.get(API.resources, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const requestedBranch = String(req.query.branchId || req.membership.branchId);
      if (requestedBranch !== 'all') await branchExists(req.membership.organizationId, requestedBranch);
      res.json(await listResources(req.membership.organizationId, requestedBranch));
    } catch (error) { next(error); }
  });

  app.get(API.resourceRequests, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const requestedBranch = String(req.query.branchId || req.membership.branchId);
      const canManage = ['owner', 'admin'].includes(req.membership.role);
      const effectiveBranch = requestedBranch === 'all' && canManage ? 'all' : (requestedBranch === 'all' ? req.membership.branchId : requestedBranch);
      if (effectiveBranch !== 'all') await branchExists(req.membership.organizationId, effectiveBranch);
      res.json(await listRequests(req.membership.organizationId, effectiveBranch));
    } catch (error) { next(error); }
  });

  app.post(API.resourceRequests, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const { resourceId, quantity, reason } = req.body || {};
      const branchId = req.membership.branchId;
      if (typeof resourceId !== 'string' || resourceId.length > 120) return res.status(400).json({ error: 'Choose a valid resource.' });
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) return res.status(400).json({ error: 'Quantity must be a whole number from 1 to 100.' });
      if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) return res.status(400).json({ error: 'Add a reason of up to 500 characters.' });
      const result = await createRequest({ organizationId: req.membership.organizationId, branchId, resourceId, quantity, reason: reason.trim(), uid: req.firebaseUser.uid, userName: req.membership.displayName || req.firebaseUser.email });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.resourceUpdate, { type: 'request', ...result.request });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.resourceUpdate, { type: 'inventory', branchId, resources: result.resources });
      res.status(201).json(result.request);
    } catch (error) { next(error); }
  });

  app.patch(`${API.resourceRequests}/:requestId`, requireFirebase, requireMembership, requireOrgRole('owner', 'admin'), async (req, res, next) => {
    try {
      const { status, decisionNote = '' } = req.body || {};
      if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Decision must be approved or rejected.' });
      if (typeof decisionNote !== 'string' || decisionNote.length > 500) return res.status(400).json({ error: 'Decision note must be 500 characters or fewer.' });
      const result = await decideRequest({ organizationId: req.membership.organizationId, requestId: req.params.requestId, status, decisionNote: decisionNote.trim(), uid: req.firebaseUser.uid });
      if (status === 'approved' && result.request.resourceId?.endsWith('-paper-reams')) {
        await queueBranchDispense(req.membership.organizationId, result.request.branchId, result.request.quantity, result.request.id).catch(() => {});
      }
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.resourceUpdate, { type: 'request', ...result.request });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.resourceUpdate, { type: 'inventory', branchId: result.request.branchId, resources: result.resources });
      res.json(result.request);
    } catch (error) { next(error); }
  });
}
