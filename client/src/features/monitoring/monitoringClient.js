import { API } from '../../../../shared/branches.js';
import { apiRequest } from '../../lib/api.js';

async function getJson(url) { return apiRequest(url); }

export async function fetchMonitoring(branchId, signal) {
  const params = new URLSearchParams({ branchId, limit: '36' });
  const [summary, readings] = await Promise.all([
    getJson(`${API.monitoringSummary}?branchId=${encodeURIComponent(branchId)}`),
    getJson(`${API.monitoringReadings}?${params}`),
  ]);
  return { summary, readings: Array.isArray(readings) ? readings : [] };
}

export async function fetchBranchSummary(branchId, signal) {
  return getJson(`${API.monitoringSummary}?branchId=${encodeURIComponent(branchId)}`);
}
