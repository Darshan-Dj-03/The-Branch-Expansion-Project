import { API, BRANCHES, EVENTS } from '../../../../shared/branches.js';
import { createRequest, decideRequest, listRequests, listResources } from './resourceService.js';

const branchIds = new Set(BRANCHES.map(({ id }) => id));

export function registerResources(app, io) {
  app.get(API.resources, (req, res) => {
    if (!branchIds.has(req.query.branchId)) return res.status(400).json({ error: 'Choose a valid branch.' });
    res.json(listResources(req.query.branchId));
  });
  app.get(API.resourceRequests, (req, res) => {
    if (!branchIds.has(req.query.branchId)) return res.status(400).json({ error: 'Choose a valid branch.' });
    res.json(listRequests(req.query.branchId));
  });
  app.post(API.resourceRequests, (req, res, next) => {
    const { branchId, resourceId, quantity, reason } = req.body || {};
    if (!branchIds.has(branchId)) return res.status(400).json({ error: 'Choose a valid branch.' });
    if (typeof resourceId !== 'string' || resourceId.length > 100) return res.status(400).json({ error: 'Choose a valid resource.' });
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) return res.status(400).json({ error: 'Quantity must be a whole number from 1 to 100.' });
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) return res.status(400).json({ error: 'Add a reason of up to 500 characters.' });
    try {
      const result = createRequest({ branchId, resourceId, quantity, reason: reason.trim() });
      io.to(`branch:${branchId}`).emit(EVENTS.resourceUpdate, { type: 'request', ...result.request });
      io.to(`branch:${branchId}`).emit(EVENTS.resourceUpdate, { type: 'inventory', resources: result.resources });
      res.status(201).json(result.request);
    } catch (error) { next(error); }
  });
  app.patch(`${API.resourceRequests}/:requestId`, (req, res, next) => {
    const { status, decisionNote = '' } = req.body || {};
    if (status !== 'approved' && status !== 'rejected') return res.status(400).json({ error: 'Decision must be approved or rejected.' });
    if (typeof decisionNote !== 'string' || decisionNote.length > 500) return res.status(400).json({ error: 'Decision note must be 500 characters or fewer.' });
    try {
      const result = decideRequest(req.params.requestId, status, decisionNote.trim());
      io.to(`branch:${result.request.branch_id}`).emit(EVENTS.resourceUpdate, { type: 'request', id: result.request.id, status, decidedAt: result.request.decidedAt });
      io.to(`branch:${result.request.branch_id}`).emit(EVENTS.resourceUpdate, { type: 'inventory', resources: result.resources });
      res.json({ ...result.request, branchId: result.request.branch_id, resourceId: result.request.resource_id, resourceName: result.request.resourceName });
    } catch (error) { next(error); }
  });
}
