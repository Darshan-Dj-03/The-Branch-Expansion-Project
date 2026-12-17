import { API, BRANCHES, EVENTS } from '../../../../shared/branches.js';
import { getReadings, getSummary, makeSimulatedReadings, saveReading, seedInitialReadings } from './monitoringService.js';

const branchIds = new Set(BRANCHES.map(({ id }) => id));
export function registerMonitoring(app, io) {
  seedInitialReadings(BRANCHES);
  app.get(API.monitoringSummary, (req, res) => {
    if (!branchIds.has(req.query.branchId)) return res.status(400).json({ error: 'Choose a valid branch.' });
    res.json(getSummary(req.query.branchId));
  });
  app.get(API.monitoringReadings, (req, res) => {
    if (!branchIds.has(req.query.branchId)) return res.status(400).json({ error: 'Choose a valid branch.' });
    const limit = Math.min(120, Math.max(1, Number.parseInt(req.query.limit || '60', 10) || 60));
    res.json(getReadings(req.query.branchId, limit));
  });
  app.post('/api/monitoring/readings', (req, res, next) => {
    try {
      const reading = saveReading(req.body);
      io.to(`branch:${reading.branchId}`).emit(EVENTS.monitoringUpdate, reading);
      res.status(201).json(reading);
    } catch (error) { next(error); }
  });

  const simulatorEnabled = process.env.SIMULATOR_ENABLED !== 'false';
  if (!simulatorEnabled) return () => {};
  const interval = setInterval(() => {
    try {
      for (const reading of makeSimulatedReadings(BRANCHES)) {
        io.to(`branch:${reading.branchId}`).emit(EVENTS.monitoringUpdate, reading);
      }
    } catch (error) { console.error('Monitoring simulator failed:', error); }
  }, 15000);
  interval.unref();
  return () => clearInterval(interval);
}
