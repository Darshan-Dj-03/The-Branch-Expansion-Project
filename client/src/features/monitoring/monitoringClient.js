import { API } from '../../../../shared/branches.js';

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Monitoring request failed (${response.status}).`);
  return payload;
}

export async function fetchMonitoring(branchId, signal) {
  const params = new URLSearchParams({ branchId, limit: '36' });
  const [summary, readings] = await Promise.all([
    getJson(`${API.monitoringSummary}?branchId=${encodeURIComponent(branchId)}`, signal),
    getJson(`${API.monitoringReadings}?${params}`, signal),
  ]);
  return { summary, readings: Array.isArray(readings) ? readings : [] };
}

export async function fetchBranchSummary(branchId, signal) {
  return getJson(`${API.monitoringSummary}?branchId=${encodeURIComponent(branchId)}`, signal);
}
