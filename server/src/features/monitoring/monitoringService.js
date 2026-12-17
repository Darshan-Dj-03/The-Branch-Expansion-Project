import { db, createId } from '../../db/database.js';
import { BRANCHES } from '../../../../shared/branches.js';

const branchIds = new Set(BRANCHES.map(({ id }) => id));
const metricUnits = { temperature: '°C', occupancy: '%', energy_kw: 'kW' };

const selectReading = `SELECT id, branch_id AS branchId, device_id AS deviceId,
  metric, value, unit, source, status, recorded_at AS recordedAt FROM sensor_readings`;

export function classifyReading(metric, value) {
  if (metric === 'temperature') return value < 18 || value > 29 ? 'high' : value < 20 || value > 27 ? 'elevated' : 'normal';
  if (metric === 'occupancy') return value > 90 ? 'high' : value > 75 ? 'elevated' : 'normal';
  if (metric === 'energy_kw') return value > 45 ? 'high' : value > 34 ? 'elevated' : 'normal';
  return 'normal';
}

export function saveReading(input) {
  if (!input || !branchIds.has(input.branchId)) throw Object.assign(new Error('Choose a valid branch.'), { status: 400 });
  if (typeof input.deviceId !== 'string' || input.deviceId.length < 1 || input.deviceId.length > 80) throw Object.assign(new Error('A device ID is required.'), { status: 400 });
  if (!(input.metric in metricUnits)) throw Object.assign(new Error('Metric must be temperature, occupancy, or energy_kw.'), { status: 400 });
  if (typeof input.value !== 'number' || !Number.isFinite(input.value)) throw Object.assign(new Error('Reading value must be a finite number.'), { status: 400 });
  if (input.metric === 'occupancy' && (input.value < 0 || input.value > 100)) throw Object.assign(new Error('Occupancy must be between 0 and 100 percent.'), { status: 400 });
  if (input.metric === 'temperature' && (input.value < -30 || input.value > 70)) throw Object.assign(new Error('Temperature is outside the accepted sensor range.'), { status: 400 });
  if (input.metric === 'energy_kw' && (input.value < 0 || input.value > 250)) throw Object.assign(new Error('Energy load is outside the accepted range.'), { status: 400 });
  if (input.unit !== metricUnits[input.metric]) throw Object.assign(new Error(`Unit for ${input.metric} must be ${metricUnits[input.metric]}.`), { status: 400 });
  if (input.source !== 'simulated' && input.source !== 'hardware') throw Object.assign(new Error('Source must be simulated or hardware.'), { status: 400 });
  if (input.recordedAt && (!Number.isFinite(Date.parse(input.recordedAt)) || Date.parse(input.recordedAt) > Date.now() + 60000)) throw Object.assign(new Error('Reading timestamp is invalid.'), { status: 400 });
  const reading = {
    id: createId(), branchId: input.branchId, deviceId: input.deviceId,
    metric: input.metric, value: input.value, unit: input.unit, source: input.source,
    status: classifyReading(input.metric, input.value),
    recordedAt: input.recordedAt || new Date().toISOString(),
  };
  db.prepare(`INSERT INTO sensor_readings
    (id, branch_id, device_id, metric, value, unit, source, status, recorded_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(reading.id, reading.branchId, reading.deviceId, reading.metric, reading.value,
      reading.unit, reading.source, reading.status, reading.recordedAt, new Date().toISOString());
  return reading;
}

export function getReadings(branchId, limit = 60) {
  const rows = db.prepare(`${selectReading} WHERE branch_id = ? ORDER BY recorded_at DESC LIMIT ?`).all(branchId, limit);
  return rows.reverse();
}

export function getSummary(branchId) {
  const rows = db.prepare(`SELECT id, branch_id AS branchId, device_id AS deviceId,
      metric, value, unit, source, status, recorded_at AS recordedAt
    FROM sensor_readings AS reading
    WHERE branch_id = ? AND recorded_at = (
      SELECT MAX(latest.recorded_at) FROM sensor_readings AS latest
      WHERE latest.branch_id = reading.branch_id AND latest.metric = reading.metric
    ) ORDER BY metric`).all(branchId);
  const latestAt = rows.reduce((latest, row) => row.recordedAt > latest ? row.recordedAt : latest, '');
  const ageSeconds = latestAt ? (Date.now() - Date.parse(latestAt)) / 1000 : Infinity;
  return { branchId, metrics: rows, lastSeenAt: latestAt || null, isStale: ageSeconds > 90 };
}

export function seedInitialReadings(branches) {
  if (db.prepare('SELECT COUNT(*) AS count FROM sensor_readings').get().count > 0) return [];
  const now = Date.now();
  const metrics = [
    ['temperature', '°C', 21, 4],
    ['occupancy', '%', 42, 25],
    ['energy_kw', 'kW', 26, 12],
  ];
  const seeded = [];
  for (const [branchIndex, branch] of branches.entries()) {
    for (const [metricIndex, [metric, unit, base, spread]] of metrics.entries()) {
      const value = Number((base + ((branchIndex * 7 + metricIndex * 5) % spread)).toFixed(1));
      seeded.push(saveReading({ branchId: branch.id, deviceId: `sim-${branch.id}`, metric, value, unit, source: 'simulated', recordedAt: new Date(now - (branches.length - branchIndex) * 12000).toISOString() }));
    }
  }
  return seeded;
}

export function makeSimulatedReadings(branches) {
  const now = Date.now();
  return branches.flatMap((branch, index) => {
    const phase = now / 75000 + index * 0.8;
    return [
      { branchId: branch.id, deviceId: `sim-${branch.id}`, metric: 'temperature', value: Number((23 + Math.sin(phase) * 2.2).toFixed(1)), unit: '°C', source: 'simulated' },
      { branchId: branch.id, deviceId: `sim-${branch.id}`, metric: 'occupancy', value: Math.round(48 + Math.sin(phase * 0.62) * 34), unit: '%', source: 'simulated' },
      { branchId: branch.id, deviceId: `sim-${branch.id}`, metric: 'energy_kw', value: Number((28 + Math.sin(phase * 1.15) * 15 + Math.max(0, Math.sin(phase * 0.4)) * 8).toFixed(1)), unit: 'kW', source: 'simulated' },
    ].map(saveReading);
  });
}
