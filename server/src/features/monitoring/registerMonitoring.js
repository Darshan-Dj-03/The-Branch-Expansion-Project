import { API, EVENTS } from '../../../../shared/branches.js';
import { firestore, requireFirebase, requireMembership } from '../../auth/firebaseAdmin.js';
import { getMonitoringSummary, getRecentReadings, saveSnapshot, seedBranchReadings, startMonitoringSimulator, validateReading } from './monitoringService.js';

async function verifyBranch(orgId, branchId) {
  const snapshot = await firestore.collection('organizations').doc(orgId).collection('branches').doc(branchId).get();
  if (!snapshot.exists) throw Object.assign(new Error('Branch not found in this organization.'), { status: 404 });
}

export function registerMonitoring(app, io) {
  app.get(API.monitoringSummary, requireFirebase, requireMembership, async (req, res, next) => {
    try { const id = String(req.query.branchId || req.membership.branchId); await verifyBranch(req.membership.organizationId, id); res.json(await getMonitoringSummary(req.membership.organizationId, id)); }
    catch (error) { next(error); }
  });
  app.get(API.monitoringReadings, requireFirebase, requireMembership, async (req, res, next) => {
    try { const id = String(req.query.branchId || req.membership.branchId); await verifyBranch(req.membership.organizationId, id); const limit = Math.min(120, Math.max(1, Number.parseInt(req.query.limit || '60', 10) || 60)); res.json(await getRecentReadings(req.membership.organizationId, id, limit)); }
    catch (error) { next(error); }
  });
  app.post('/api/monitoring/readings', requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const input = req.body || {}; const branchId = input.branchId || req.membership.branchId;
      validateReading({ ...input, branchId }); await verifyBranch(req.membership.organizationId, branchId);
      const snapshot = await saveSnapshot(req.membership.organizationId, branchId, [{ metric: input.metric, value: input.value, unit: input.unit }], input.source, input.deviceId);
      const reading = { ...snapshot.metrics[0], id: `${snapshot.id}-${input.metric}`, snapshotId: snapshot.id, organizationId: snapshot.organizationId, branchId, deviceId: snapshot.deviceId, source: snapshot.source, recordedAt: snapshot.recordedAt };
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.monitoringUpdate, reading); res.status(201).json(reading);
    } catch (error) { next(error); }
  });
  return startMonitoringSimulator(io);
}

export { seedBranchReadings };
