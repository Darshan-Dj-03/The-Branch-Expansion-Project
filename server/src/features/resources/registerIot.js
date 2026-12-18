import { API, EVENTS } from '../../../../shared/branches.js';
import { firestore, requireFirebase, requireMembership, requireOrgRole } from '../../auth/firebaseAdmin.js';
import {
  listIotDevices,
  listIotTelemetry,
  queueServoCommand,
  recordIotTelemetry,
  registerIotDevice,
  resolveDeviceByKey,
  revokeIotDevice,
} from './iotService.js';

async function branchExists(orgId, branchId) {
  const snap = await firestore.collection('organizations').doc(orgId).collection('branches').doc(branchId).get();
  if (!snap.exists) throw Object.assign(new Error('Branch not found in this organization.'), { status: 404 });
}

export function registerIot(app, io) {
  app.get(API.iotDevices, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const branchId = String(req.query.branchId || 'all');
      if (branchId !== 'all') await branchExists(req.membership.organizationId, branchId);
      res.json(await listIotDevices(req.membership.organizationId, branchId));
    } catch (error) { next(error); }
  });

  app.post(API.iotDevices, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const { branchId: requestedBranchId, name, containerHeightCm, resourceId } = req.body || {};
      const canManage = ['owner', 'admin'].includes(req.membership.role);
      const branchId = canManage && typeof requestedBranchId === 'string' && requestedBranchId ? requestedBranchId : req.membership.branchId;
      await branchExists(req.membership.organizationId, branchId);
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        return res.status(400).json({ error: 'Enter a device name (2–80 characters).' });
      }
      const created = await registerIotDevice({
        organizationId: req.membership.organizationId,
        branchId,
        name,
        containerHeightCm,
        resourceId,
        createdBy: req.firebaseUser.uid,
      });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.iotUpdate, { type: 'device_created', device: created.device });
      res.status(201).json(created);
    } catch (error) { next(error); }
  });

  app.delete(`${API.iotDevices}/:deviceId`, requireFirebase, requireMembership, requireOrgRole('owner', 'admin'), async (req, res, next) => {
    try {
      const result = await revokeIotDevice(req.membership.organizationId, req.params.deviceId);
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.iotUpdate, { type: 'device_removed', id: result.id });
      res.json(result);
    } catch (error) { next(error); }
  });

  app.post(`${API.iotDevices}/:deviceId/dispense`, requireFirebase, requireMembership, requireOrgRole('owner', 'admin'), async (req, res, next) => {
    try {
      const quantity = Math.max(1, Math.min(50, Number.parseInt(String(req.body?.quantity || '1'), 10) || 1));
      const device = await queueServoCommand(req.membership.organizationId, req.params.deviceId, { action: 'DISPENSE', quantity });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.iotUpdate, { type: 'device_command', device });
      res.json({ device });
    } catch (error) { next(error); }
  });

  app.post(`${API.iotDevices}/:deviceId/test`, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const devices = await listIotDevices(req.membership.organizationId, 'all');
      const target = devices.find((item) => item.id === req.params.deviceId);
      if (!target) return res.status(404).json({ error: 'IoT device not found.' });
      const { distanceCm, reams, source = 'web_simulator' } = req.body || {};
      if ((typeof distanceCm !== 'number' || !Number.isFinite(distanceCm)) && (typeof reams !== 'number' || !Number.isFinite(reams))) {
        return res.status(400).json({ error: 'Provide a valid numeric distanceCm or reams reading.' });
      }
      const result = await recordIotTelemetry({
        organizationId: req.membership.organizationId,
        branchId: target.branchId,
        deviceId: target.id,
        distanceCm,
        reams,
        source,
      });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.resourceUpdate, { type: 'inventory', branchId: target.branchId, resources: result.resources });
      io.to(`org:${req.membership.organizationId}`).emit(EVENTS.iotUpdate, { type: 'telemetry', ...result });
      res.status(201).json(result);
    } catch (error) { next(error); }
  });

  // Real ESP32 / IoT hardware ingestion endpoint (no browser login needed; uses x-device-key)
  app.post(API.iotIngest, async (req, res, next) => {
    try {
      const rawKey = req.get('x-device-key') || req.body?.deviceKey || '';
      const binding = await resolveDeviceByKey(rawKey);
      if (!binding) return res.status(401).json({ error: 'Invalid or missing x-device-key.' });

      const { distanceCm, reams, source = 'esp32_ultrasonic' } = req.body || {};
      const parsedDistance = distanceCm !== undefined && distanceCm !== null ? Number(distanceCm) : undefined;
      const parsedReams = reams !== undefined && reams !== null ? Number(reams) : undefined;
      if ((parsedDistance === undefined || !Number.isFinite(parsedDistance)) && (parsedReams === undefined || !Number.isFinite(parsedReams))) {
        return res.status(400).json({ error: 'Provide distanceCm (ultrasonic reading) or reams (stock count).' });
      }

      const result = await recordIotTelemetry({
        organizationId: binding.organizationId,
        branchId: binding.branchId,
        deviceId: binding.deviceId,
        distanceCm: parsedDistance,
        reams: parsedReams,
        source,
      });

      io.to(`org:${binding.organizationId}`).emit(EVENTS.resourceUpdate, { type: 'inventory', branchId: binding.branchId, resources: result.resources });
      io.to(`org:${binding.organizationId}`).emit(EVENTS.iotUpdate, { type: 'telemetry', ...result });

      res.status(201).json({
        ok: true,
        branchId: binding.branchId,
        deviceId: binding.deviceId,
        availableQuantity: result.telemetry.availableQuantity,
        fillPct: result.telemetry.fillPct,
        ledState: result.telemetry.ledState,
        lowStockAlert: result.telemetry.lowStockAlert,
        command: result.command,
      });
    } catch (error) { next(error); }
  });

  app.get(API.iotTelemetry, requireFirebase, requireMembership, async (req, res, next) => {
    try {
      const limit = Math.min(80, Math.max(1, Number.parseInt(String(req.query.limit || '40'), 10) || 40));
      res.json(await listIotTelemetry(req.membership.organizationId, limit));
    } catch (error) { next(error); }
  });
}
