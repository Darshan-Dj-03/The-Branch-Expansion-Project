import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Clock3, Gauge, RefreshCw, Thermometer, Users, Zap } from 'lucide-react';
import { EVENTS } from '../../../../shared/branches.js';
import { fetchBranchSummary, fetchMonitoring } from './monitoringClient.js';
import './MonitoringDashboard.css';

const METRICS = [
  { key: 'temperature', title: 'Temperature', icon: Thermometer, color: 'blue', description: 'Office climate' },
  { key: 'occupancy', title: 'Occupancy', icon: Users, color: 'violet', description: 'Current utilization' },
  { key: 'energy_kw', title: 'Energy load', icon: Zap, color: 'amber', description: 'Live demand' },
];
const metricKey = (metric) => metric === 'energy' || metric === 'energy_kwh' ? 'energy_kw' : metric === 'occupancy_percent' ? 'occupancy' : metric;
const valueLabel = (value, unit) => `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)} ${unit || ''}`.trim();
const timeLabel = (value) => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'No recent reading';

function MetricCard({ metric, reading, previous, selected, onSelect }) {
  const Icon = metric.icon;
  const delta = reading && previous ? reading.value - previous.value : null;
  const DeltaIcon = delta !== null && delta < 0 ? ArrowDownRight : ArrowUpRight;
  return <button className={`monitor-metric-card ${metric.color} ${selected ? 'is-selected' : ''}`} onClick={onSelect} aria-pressed={selected}>
    <span className="metric-card-top"><span className="metric-icon"><Icon size={18} /></span><span className={`reading-state ${reading?.status || 'unknown'}`}><i />{reading?.status || 'No data'}</span></span>
    <span className="metric-title">{metric.title}</span>
    <span className="metric-value">{reading ? valueLabel(reading.value, reading.unit) : '—'}</span>
    <span className="metric-foot"><span>{reading?.recordedAt ? `Updated ${timeLabel(reading.recordedAt)}` : metric.description}</span>
      {delta !== null && <span className={`metric-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`}><DeltaIcon size={13} />{Math.abs(delta).toFixed(1)} vs prior</span>}
    </span>
  </button>;
}

function TrendChart({ readings, metric, unit }) {
  const samples = readings.filter((item) => metricKey(item.metric) === metric).slice(-24);
  if (samples.length < 2) return <div className="monitor-chart-empty"><Activity size={19} /><span>More readings are needed to show a trend.</span></div>;
  const values = samples.map((item) => item.value);
  const min = Math.min(...values); const max = Math.max(...values); const range = max - min || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${84 - ((value - min) / range) * 68}`).join(' ');
  return <div className="monitor-chart-wrap">
    <div className="chart-axis"><span>{valueLabel(max, unit)}</span><span>{valueLabel((max + min) / 2, unit)}</span><span>{valueLabel(min, unit)}</span></div>
    <svg className="monitor-trend-chart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${metric} trend across ${samples.length} readings`}>
      <defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#5775df" stopOpacity=".22" /><stop offset="100%" stopColor="#5775df" stopOpacity="0" /></linearGradient></defs>
      <path className="trend-fill" d={`M 0,100 L ${points} L 100,100 Z`} />
      <polyline className="trend-line" points={points} vectorEffect="non-scaling-stroke" />
    </svg>
    <div className="chart-time-axis"><span>{timeLabel(samples[0].recordedAt)}</span><span>Latest · {timeLabel(samples.at(-1).recordedAt)}</span></div>
  </div>;
}

export default function MonitoringDashboard({ branchId, branches = [], socket, connected = false, onBranchChange }) {
  const [data, setData] = useState({ summary: null, readings: [], branchSummaries: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMetric, setSelectedMetric] = useState('temperature');
  const [refreshing, setRefreshing] = useState(false);
  const requestSequence = useRef(0);
  const selectedBranch = branches.find((item) => item.id === branchId) || { id: branchId, name: 'Selected branch', color: '#4263eb' };

  const reload = useCallback(async ({ quiet = false } = {}) => {
    const sequence = ++requestSequence.current;
    if (!quiet) setLoading(true);
    setRefreshing(true);
    try {
      const targets = branches.length ? branches : [{ id: branchId }];
      const [result, summaries] = await Promise.all([
        fetchMonitoring(branchId),
        Promise.all(targets.map(async (item) => [item.id, await fetchBranchSummary(item.id)])),
      ]);
      if (sequence !== requestSequence.current) return;
      setData({ ...result, branchSummaries: Object.fromEntries(summaries) }); setError('');
    } catch (cause) {
      if (sequence === requestSequence.current) setError(cause.message || 'Could not load monitoring data.');
    } finally {
      if (sequence === requestSequence.current) { setLoading(false); setRefreshing(false); }
    }
  }, [branchId, branches]);

  useEffect(() => { reload(); return () => { requestSequence.current += 1; }; }, [reload]);
  useEffect(() => {
    if (!socket) return undefined;
    const onReading = (reading) => {
      if (reading.branchId !== branchId) return;
      setData((current) => {
        if (current.readings.some((item) => item.id === reading.id)) return current;
        const readings = [...current.readings, reading].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)).slice(-36);
        const metrics = [...(current.summary?.metrics || []).filter((item) => metricKey(item.metric) !== metricKey(reading.metric)), reading];
        const updatedSummary = { ...current.summary, branchId, metrics, lastSeenAt: reading.recordedAt, isStale: false };
        return { readings, summary: updatedSummary, branchSummaries: { ...current.branchSummaries, [branchId]: updatedSummary } };
      });
      setError('');
    };
    socket.on(EVENTS.monitoringUpdate, onReading);
    return () => socket.off(EVENTS.monitoringUpdate, onReading);
  }, [branchId, socket]);
  useEffect(() => { if (connected) reload({ quiet: true }); }, [connected, reload]);

  const latest = useMemo(() => new Map((data.summary?.metrics || []).map((item) => [metricKey(item.metric), item])), [data.summary]);
  const activeCount = (data.summary?.metrics || []).filter((item) => item.status === 'elevated' || item.status === 'high').length;
  const selectedDefinition = METRICS.find((item) => item.key === selectedMetric) || METRICS[0];
  const lastSeen = data.summary?.lastSeenAt;
  const stale = Boolean(data.summary?.isStale);

  return <section className="monitoring-view">
    <header className="monitoring-header">
      <div><span className="monitor-kicker"><Gauge size={14} /> BRANCH OPERATIONS</span><h1>Office monitoring</h1><p>Live conditions and resource signals across your branch network.</p></div>
      <div className="monitor-header-actions"><label className="branch-filter"><span>Branch</span><select value={branchId} onChange={(event) => onBranchChange?.(event.target.value)} aria-label="Select monitored branch">{branches.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><button className="monitor-refresh" onClick={() => reload()} disabled={refreshing} aria-label="Refresh monitoring data"><RefreshCw size={15} className={refreshing ? 'refresh-spin' : ''} /> Refresh</button></div>
    </header>

    <div className="monitor-status-strip"><span className={`monitor-live-dot ${connected ? 'connected' : ''}`} /><strong>{connected ? 'Live sensor feed' : 'Waiting for live feed'}</strong><span className="monitor-status-divider" /><span>{selectedBranch.name} office</span><span className="monitor-status-spacer" /><span><Clock3 size={14} /> {lastSeen ? `Last update ${timeLabel(lastSeen)}` : 'No data received'}</span></div>
    {stale && <div className="monitor-stale-banner" role="status">Readings may be delayed. The timestamp shows when this branch last reported.</div>}
    {error && <div className="monitor-error" role="alert"><span>{error}</span><button onClick={() => reload()}>Try again</button></div>}

    <div className="monitor-section-title"><div><h2>Current conditions</h2><p>Latest readings from {selectedBranch.name}</p></div><span className="monitor-update-count">{loading ? 'Loading…' : `${activeCount} attention ${activeCount === 1 ? 'signal' : 'signals'}`}</span></div>
    <div className="monitor-metric-grid">{METRICS.map((metric) => {
      const samples = data.readings.filter((item) => metricKey(item.metric) === metric.key);
      return <MetricCard key={metric.key} metric={metric} reading={latest.get(metric.key)} previous={samples.length > 1 ? samples.at(-2) : null} selected={selectedMetric === metric.key} onSelect={() => setSelectedMetric(metric.key)} />;
    })}</div>
    {loading && !data.summary && <div className="monitor-loading-grid" aria-label="Loading monitoring data"><span /><span /><span /></div>}

    <div className="monitor-lower-grid">
      <section className="monitor-panel trend-panel"><div className="monitor-panel-heading"><div><span className="monitor-kicker">RECENT ACTIVITY</span><h2>{selectedDefinition.title} trend</h2></div><span className="trend-window">Last 36 readings</span></div><TrendChart readings={data.readings} metric={selectedMetric} unit={latest.get(selectedMetric)?.unit || ''} /></section>
      <section className="monitor-panel branch-health-panel"><div className="monitor-panel-heading"><div><span className="monitor-kicker">NETWORK OVERVIEW</span><h2>Branch freshness</h2></div><span className="branch-count">{branches.length} locations</span></div>
        <div className="branch-health-list">{branches.map((item) => {
          const branchSummary = data.branchSummaries[item.id];
          const branchStale = item.id === branchId ? stale : Boolean(branchSummary?.isStale);
          const branchLastSeen = item.id === branchId ? lastSeen : branchSummary?.lastSeenAt;
          const state = !branchLastSeen ? 'unknown' : branchStale ? 'stale' : 'reporting';
          return <button className={`branch-health-row ${item.id === branchId ? 'current' : ''}`} key={item.id} onClick={() => onBranchChange?.(item.id)}><span className="branch-health-avatar" style={{ '--branch-color': item.color }}>{item.name.slice(0, 1)}</span><span className="branch-health-copy"><strong>{item.name}</strong><small>{branchLastSeen ? `Updated ${timeLabel(branchLastSeen)}` : 'No readings received'}</small></span><span className={`branch-health-status ${state}`}><i />{state === 'reporting' ? 'Reporting' : state === 'stale' ? 'Stale' : 'No data'}</span></button>;
        })}</div>
        <p className="monitor-footnote"><Activity size={13} /> Freshness describes telemetry reports, not general network health.</p>
      </section>
    </div>
    <p className="monitor-demo-note">Simulated office readings for demonstration. Status bands are illustrative and are not safety thresholds.</p>
  </section>;
}
