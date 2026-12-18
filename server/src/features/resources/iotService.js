import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { firestore } from '../../auth/firebaseAdmin.js';
import { available, listResources } from './resourceService.js';

const devicesRef = (orgId) => firestore.collection('organizations').doc(orgId).collection('iot_devices');
const telemetryRef = (orgId) => firestore.collection('organizations').doc(orgId).collection('iot_telemetry');
const deviceKeysRef = () => firestore.collection('iot_device_keys');
const resourcesRef = (orgId) => firestore.collection('organizations').doc(orgId).collection('resources');

export const hashDeviceKey = (key) => createHash('sha256').update(String(key || '').trim()).digest('hex');

export function computeStockFromSensor({ distanceCm, reams, containerHeightCm = 30, minDistanceCm = 2, totalQuantity = 50 }) {
  let fillPct;
  let nextAvailable;
  if (typeof reams === 'number' && Number.isFinite(reams)) {
    nextAvailable = Math.max(0, Math.min(totalQuantity, Math.round(reams)));
    fillPct = Math.round((nextAvailable / Math.max(1, totalQuantity)) * 100);
  } else {
    const height = Math.max(minDistanceCm + 2, Number(containerHeightCm) || 30);
    const clamped = Math.max(minDistanceCm, Math.min(height, Number(distanceCm)));
    fillPct = Math.round(((height - clamped) / (height - minDistanceCm)) * 100);
    nextAvailable = Math.round((fillPct / 100) * totalQuantity);
  }
  const ledState = fillPct <= 15 ? 'red' : fillPct <= 40 ? 'yellow' : 'green';
  return { fillPct, availableQuantity: nextAvailable, ledState };
}

export async function registerIotDevice({ organizationId, branchId, name, containerHeightCm = 30, resourceId, createdBy }) {
  const resources = await listResources(organizationId, branchId);
  const targetResource = resources.find((item) => item.id === resourceId)
    || resources.find((item) => item.id.endsWith('-paper-reams'))
    || resources[0];
  if (!targetResource) throw Object.assign(new Error('No resources available to link to this IoT unit.'), { status: 404 });

  const id = randomUUID();
  const deviceKey = `BSYNC-IOT-${randomBytes(8).toString('hex').toUpperCase()}`;
  const keyHash = hashDeviceKey(deviceKey);
  const now = new Date().toISOString();
  const cleanHeight = Math.max(8, Math.min(200, Number(containerHeightCm) || 30));

  const device = {
    id,
    organizationId,
    branchId,
    name: name.trim().slice(0, 80),
    resourceId: targetResource.id,
    resourceName: targetResource.name,
    containerHeightCm: cleanHeight,
    keyPrefix: `${deviceKey.slice(0, 14)}…`,
    keyHash,
    lastSeenAt: null,
    lastDistanceCm: null,
    lastFillPct: null,
    lastStockCount: available(targetResource),
    ledState: 'green',
    pendingCommand: null,
    createdBy,
    createdAt: now,
  };

  const batch = firestore.batch();
  batch.set(devicesRef(organizationId).doc(id), device);
  batch.set(deviceKeysRef().doc(keyHash), {
    organizationId,
    branchId,
    deviceId: id,
    resourceId: targetResource.id,
    createdAt: now,
  });
  await batch.commit();

  const { keyHash: _omit, ...publicDevice } = device;
  return { device: publicDevice, deviceKey };
}

export async function listIotDevices(organizationId, branchId = 'all') {
  const query = branchId === 'all'
    ? devicesRef(organizationId)
    : devicesRef(organizationId).where('branchId', '==', branchId);
  const snapshot = await query.get();
  return snapshot.docs
    .map((doc) => {
      const { keyHash: _omit, ...rest } = doc.data();
      return rest;
    })
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

export async function revokeIotDevice(organizationId, deviceId) {
  const ref = devicesRef(organizationId).doc(deviceId);
  const snap = await ref.get();
  if (!snap.exists) throw Object.assign(new Error('IoT device not found.'), { status: 404 });
  const data = snap.data();
  const batch = firestore.batch();
  batch.delete(ref);
  if (data?.keyHash) batch.delete(deviceKeysRef().doc(data.keyHash));
  await batch.commit();
  return { id: deviceId };
}

export async function resolveDeviceByKey(rawKey) {
  if (typeof rawKey !== 'string' || !rawKey.trim()) return null;
  const snap = await deviceKeysRef().doc(hashDeviceKey(rawKey)).get();
  if (!snap.exists) return null;
  return snap.data();
}

export async function queueServoCommand(organizationId, deviceId, command) {
  const ref = devicesRef(organizationId).doc(deviceId);
  const snap = await ref.get();
  if (!snap.exists) throw Object.assign(new Error('IoT device not found.'), { status: 404 });
  const payload = { ...command, queuedAt: new Date().toISOString() };
  await ref.update({ pendingCommand: payload });
  const { keyHash: _omit, ...device } = (await ref.get()).data();
  return device;
}

export async function queueBranchDispense(organizationId, branchId, quantity, requestId) {
  const snap = await devicesRef(organizationId).where('branchId', '==', branchId).get();
  if (snap.empty) return [];
  const command = { action: 'DISPENSE', quantity, requestId, queuedAt: new Date().toISOString() };
  const batch = firestore.batch();
  snap.docs.forEach((doc) => batch.update(doc.ref, { pendingCommand: command }));
  await batch.commit();
  return snap.docs.map((doc) => doc.id);
}

export async function recordIotTelemetry({ organizationId, branchId, deviceId, distanceCm, reams, source = 'esp32_ultrasonic' }) {
  const deviceRef = devicesRef(organizationId).doc(deviceId);
  const entryRef = telemetryRef(organizationId).doc(randomUUID());

  const outcome = await firestore.runTransaction(async (transaction) => {
    const devSnap = await transaction.get(deviceRef);
    const device = devSnap.data();
    if (!device) throw Object.assign(new Error('Registered IoT device no longer exists.'), { status: 404 });

    const resRef = resourcesRef(organizationId).doc(device.resourceId);
    const resSnap = await transaction.get(resRef);
    const resource = resSnap.data();
    if (!resource) throw Object.assign(new Error('Linked branch resource not found.'), { status: 404 });

    const computed = computeStockFromSensor({
      distanceCm,
      reams,
      containerHeightCm: device.containerHeightCm || 30,
      totalQuantity: resource.totalQuantity || 50,
    });

    const now = new Date().toISOString();
    const nextAllocated = Math.max(0, (resource.totalQuantity || 50) - computed.availableQuantity - (resource.reservedQuantity || 0));
    const commandToDeliver = device.pendingCommand || null;

    const updatedDevice = {
      ...device,
      lastSeenAt: now,
      lastDistanceCm: typeof distanceCm === 'number' && Number.isFinite(distanceCm) ? Number(distanceCm.toFixed(1)) : null,
      lastFillPct: computed.fillPct,
      lastStockCount: computed.availableQuantity,
      ledState: computed.ledState,
      pendingCommand: null,
    };

    const telemetry = {
      id: entryRef.id,
      organizationId,
      branchId,
      deviceId,
      deviceName: device.name,
      resourceId: resource.id,
      resourceName: resource.name,
      distanceCm: updatedDevice.lastDistanceCm,
      fillPct: computed.fillPct,
      availableQuantity: computed.availableQuantity,
      totalQuantity: resource.totalQuantity,
      ledState: computed.ledState,
      lowStockAlert: computed.ledState !== 'green',
      source: String(source || 'esp32_ultrasonic').slice(0, 40),
      recordedAt: now,
    };

    transaction.update(resRef, { allocatedQuantity: nextAllocated, updatedAt: now });
    transaction.update(deviceRef, {
      lastSeenAt: now,
      lastDistanceCm: updatedDevice.lastDistanceCm,
      lastFillPct: computed.fillPct,
      lastStockCount: computed.availableQuantity,
      ledState: computed.ledState,
      pendingCommand: null,
    });
    transaction.create(entryRef, telemetry);

    const { keyHash: _omit, ...publicDevice } = updatedDevice;
    return { device: publicDevice, telemetry, command: commandToDeliver };
  });

  const resources = await listResources(organizationId, branchId);
  return { ...outcome, resources };
}

export async function listIotTelemetry(organizationId, limit = 40) {
  const snapshot = await telemetryRef(organizationId).orderBy('recordedAt', 'desc').limit(limit).get();
  return snapshot.docs.map((doc) => doc.data());
}
