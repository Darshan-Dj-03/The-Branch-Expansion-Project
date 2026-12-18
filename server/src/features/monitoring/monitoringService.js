import { randomUUID } from 'node:crypto';
import { EVENTS } from '../../../../shared/branches.js';
import { firestore, isMissingIndexError } from '../../auth/firebaseAdmin.js';

export function classifyReading(metric, value) {
  if (metric === 'temperature') return value < 18 || value > 29 ? 'high' : value < 20 || value > 27 ? 'elevated' : 'normal';
  if (metric === 'occupancy') return value > 90 ? 'high' : value > 75 ? 'elevated' : 'normal';
  if (metric === 'energy_kw') return value > 45 ? 'high' : value > 34 ? 'elevated' : 'normal';
  return 'normal';
}

export function validateReading(input) {
  const units = { temperature: '°C', occupancy: '%', energy_kw: 'kW' };
  if (!input || typeof input.branchId !== 'string' || typeof input.deviceId !== 'string' || !input.deviceId.trim()) throw Object.assign(new Error('Branch and device IDs are required.'), { status: 400 });
  if (!(input.metric in units)) throw Object.assign(new Error('Metric must be temperature, occupancy, or energy_kw.'), { status: 400 });
  if (typeof input.value !== 'number' || !Number.isFinite(input.value)) throw Object.assign(new Error('Reading value must be a finite number.'), { status: 400 });
  if (input.metric === 'occupancy' && (input.value < 0 || input.value > 100)) throw Object.assign(new Error('Occupancy must be between 0 and 100 percent.'), { status: 400 });
  if (input.metric === 'temperature' && (input.value < -30 || input.value > 70)) throw Object.assign(new Error('Temperature is outside the accepted sensor range.'), { status: 400 });
  if (input.metric === 'energy_kw' && (input.value < 0 || input.value > 250)) throw Object.assign(new Error('Energy load is outside the accepted range.'), { status: 400 });
  if (input.unit !== units[input.metric]) throw Object.assign(new Error(`Unit for ${input.metric} must be ${units[input.metric]}.`), { status: 400 });
  if (input.source !== 'simulated' && input.source !== 'hardware') throw Object.assign(new Error('Source must be simulated or hardware.'), { status: 400 });
  if (input.recordedAt && (!Number.isFinite(Date.parse(input.recordedAt)) || Date.parse(input.recordedAt) > Date.now() + 60000)) throw Object.assign(new Error('Reading timestamp is invalid.'), { status: 400 });
  return { metric: input.metric, value: input.value, unit: input.unit, status: classifyReading(input.metric, input.value) };
}

export async function saveSnapshot(organizationId, branchId, metrics, source = 'simulated', deviceId = `sim-${branchId}`, recordedAt = new Date().toISOString()) {
  const readings = metrics.map((item) => ({ ...validateReading({ ...item, branchId, deviceId, source }), metric: item.metric }));
  const ref = firestore.collection('organizations').doc(organizationId).collection('monitoring_readings').doc(randomUUID());
  const snapshot = { id: ref.id, organizationId, branchId, deviceId, source, metrics: readings, recordedAt };
  await ref.create(snapshot);
  return snapshot;
}

function expandSnapshot(snapshot) {
  return (snapshot.metrics || []).map((reading) => ({ id: `${snapshot.id}-${reading.metric}`, snapshotId: snapshot.id, organizationId: snapshot.organizationId, branchId: snapshot.branchId, deviceId: snapshot.deviceId, ...reading, source: snapshot.source, recordedAt: snapshot.recordedAt }));
}

async function fetchBranchSnapshots(organizationId, branchId, limit) {
  const collection = firestore.collection('organizations').doc(organizationId).collection('monitoring_readings');
  try {
    const snapshots = await collection.where('branchId', '==', branchId).orderBy('recordedAt', 'desc').limit(limit).get();
    return snapshots.docs.map((doc) => doc.data());
  } catch (error) {
    if (!isMissingIndexError(error)) throw error;
    const snapshots = await collection.where('branchId', '==', branchId).get();
    return snapshots.docs
      .map((doc) => doc.data())
      .sort((a, b) => String(b.recordedAt || '').localeCompare(String(a.recordedAt || '')))
      .slice(0, limit);
  }
}

export async function getRecentReadings(organizationId, branchId, limit = 12) {
  const cap = Math.min(120, limit);
  let snapshots = await fetchBranchSnapshots(organizationId, branchId, cap);
  if (!snapshots.length) {
    await seedBranchReadings(organizationId, branchId);
    snapshots = await fetchBranchSnapshots(organizationId, branchId, cap);
  }
  return snapshots.flatMap((snapshot) => expandSnapshot(snapshot)).reverse();
}

export async function getMonitoringSummary(organizationId, branchId) {
  let snapshots = await fetchBranchSnapshots(organizationId, branchId, 1);
  if (!snapshots.length) {
    await seedBranchReadings(organizationId, branchId);
    snapshots = await fetchBranchSnapshots(organizationId, branchId, 1);
  }
  if (!snapshots.length) return { branchId, metrics: [], lastSeenAt: null, isStale: true };
  const snapshot = snapshots[0];
  const ageSeconds = (Date.now() - Date.parse(snapshot.recordedAt)) / 1000;
  return { branchId, metrics: expandSnapshot(snapshot), lastSeenAt: snapshot.recordedAt, isStale: ageSeconds > 180 };
}

function generatedMetrics(branchId, atMs = Date.now()) {
  const phase = atMs / 75000 + [...branchId].reduce((sum, char) => sum + char.charCodeAt(0), 0) * 0.04;
  return [
    { metric: 'temperature', value: Number((23 + Math.sin(phase) * 2.2).toFixed(1)), unit: '°C' },
    { metric: 'occupancy', value: Math.round(48 + Math.sin(phase * 0.62) * 34), unit: '%' },
    { metric: 'energy_kw', value: Number((28 + Math.sin(phase * 1.15) * 15 + Math.max(0, Math.sin(phase * 0.4)) * 8).toFixed(1)), unit: 'kW' },
  ];
}

export async function seedBranchReadings(organizationId, branchId) {
  const existing = await firestore.collection('organizations').doc(organizationId).collection('monitoring_readings').where('branchId', '==', branchId).limit(1).get();
  if (!existing.empty) return;
  const now = Date.now();
  await saveSnapshot(organizationId, branchId, generatedMetrics(branchId, now - 120000), 'simulated', `sim-${branchId}`, new Date(now - 120000).toISOString());
  await saveSnapshot(organizationId, branchId, generatedMetrics(branchId, now), 'simulated', `sim-${branchId}`, new Date(now).toISOString());
}

async function simulatorTick(io) {
  const organizations = await firestore.collection('organizations').get();
  for (const organization of organizations.docs) {
    const branches = await organization.ref.collection('branches').get();
    await Promise.all(branches.docs.map(async (branch) => {
      const snapshot = await saveSnapshot(organization.id, branch.id, generatedMetrics(branch.id));
      if (io) {
        for (const reading of expandSnapshot(snapshot)) {
          io.to(`org:${organization.id}`).emit(EVENTS.monitoringUpdate, reading);
        }
      }
    }));
  }
}

export function startMonitoringSimulator(io) {
  if (process.env.SIMULATOR_ENABLED === 'false' || !firestore) return () => {};
  const timer = setInterval(() => simulatorTick(io).catch((error) => {
    if (error.code === 7 || error.code === 5) {
      clearInterval(timer);
      console.error('Monitoring simulator paused because Firestore is unavailable. Enable the Cloud Firestore API and database, then restart the server.');
      return;
    }
    console.error('Monitoring simulator failed:', error.message);
  }), 60000);
  timer.unref();
  return () => clearInterval(timer);
}
