import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { API, EVENTS } from '../../../../shared/branches.js';
import { apiRequest } from '../../lib/api.js';
import './IotSupplyPanel.css';

const timeLabel = (value) => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : 'Never';

function makeEsp32Sketch(serverBase, deviceKey, containerHeightCm = 30) {
  const endpoint = `${serverBase}${API.iotIngest}`;
  const isHttps = endpoint.startsWith('https://');
  return `#include <WiFi.h>
${isHttps ? '#include <WiFiClientSecure.h>\n' : ''}#include <HTTPClient.h>
#include <ESP32Servo.h>

const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* INGEST_URL = "${endpoint}";
const char* DEVICE_KEY = "${deviceKey}";

const int TRIG_PIN = 5;
const int ECHO_PIN = 18;
const int SERVO_PIN = 13;
const int LED_GREEN = 25;
const int LED_YELLOW = 26;
const int LED_RED = 27;

Servo dispenseServo;

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW); delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  if (duration == 0) return ${containerHeightCm}.0;
  return duration * 0.0343 / 2.0;
}

void setLeds(const String& body) {
  digitalWrite(LED_GREEN, body.indexOf("\\"ledState\\":\\"green\\"") >= 0);
  digitalWrite(LED_YELLOW, body.indexOf("\\"ledState\\":\\"yellow\\"") >= 0);
  digitalWrite(LED_RED, body.indexOf("\\"ledState\\":\\"red\\"") >= 0);
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT); pinMode(ECHO_PIN, INPUT);
  pinMode(LED_GREEN, OUTPUT); pinMode(LED_YELLOW, OUTPUT); pinMode(LED_RED, OUTPUT);
  dispenseServo.attach(SERVO_PIN);
  dispenseServo.write(0);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println("\\nConnected to WiFi");
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
${isHttps ? '    WiFiClientSecure client;\n    client.setInsecure();\n    HTTPClient http;\n    http.begin(client, INGEST_URL);' : '    HTTPClient http;\n    http.begin(INGEST_URL);'}
    float dist = readDistanceCm();
    http.addHeader("Content-Type", "application/json");
    http.addHeader("x-device-key", DEVICE_KEY);
    String payload = "{\\"distanceCm\\":" + String(dist, 1) + ",\\"source\\":\\"esp32_ultrasonic\\"}";
    int code = http.POST(payload);
    if (code > 0) {
      String resp = http.getString();
      Serial.println(resp);
      setLeds(resp);
      if (resp.indexOf("\\"action\\":\\"DISPENSE\\"") >= 0) {
        dispenseServo.write(90); delay(1500); dispenseServo.write(0);
      }
    }
    http.end();
  }
  delay(5000);
}`;
}

export default function IotSupplyPanel({ branch, branches = [], socket, canManage = false }) {
  const [devices, setDevices] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [orgResources, setOrgResources] = useState([]);
  const [deviceBranchId, setDeviceBranchId] = useState(branch.id);
  const [deviceName, setDeviceName] = useState('');
  const [containerHeight, setContainerHeight] = useState('30');
  const [newKeyInfo, setNewKeyInfo] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [testDistances, setTestDistances] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { setDeviceBranchId(branch.id); }, [branch.id]);

  const branchNameFor = useCallback((id) => branches.find((item) => item.id === id)?.name || branch.name || 'Branch', [branches, branch.name]);
  const serverBase = useMemo(() => (import.meta.env.VITE_SERVER_URL || window.location.origin).replace(/\/$/, ''), []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [devList, telList, resList] = await Promise.all([
        apiRequest(`${API.iotDevices}?branchId=all`),
        apiRequest(`${API.iotTelemetry}?limit=30`),
        apiRequest(`${API.resources}?branchId=all`),
      ]);
      setDevices(devList);
      setTelemetry(telList);
      setOrgResources(resList);
      setError('');
    } catch (cause) {
      setError(cause.message || 'Could not load IoT devices and paper stock.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onIotUpdate = (event) => {
      if (event.type === 'device_created' && event.device) {
        setDevices((cur) => cur.some((d) => d.id === event.device.id) ? cur : [event.device, ...cur]);
      }
      if (event.type === 'device_removed' && event.id) {
        setDevices((cur) => cur.filter((d) => d.id !== event.id));
      }
      if (event.type === 'device_command' && event.device) {
        setDevices((cur) => cur.map((d) => d.id === event.device.id ? event.device : d));
      }
      if (event.type === 'telemetry' && event.device && event.telemetry) {
        setDevices((cur) => cur.map((d) => d.id === event.device.id ? event.device : d));
        setTelemetry((cur) => cur.some((t) => t.id === event.telemetry.id) ? cur : [event.telemetry, ...cur].slice(0, 30));
        if (event.resources) {
          setOrgResources((cur) => [...cur.filter((r) => r.branchId !== event.device.branchId), ...event.resources]);
        }
      }
    };
    const onResourceUpdate = (event) => {
      if (event.type === 'inventory') {
        setOrgResources((cur) => [...cur.filter((r) => r.branchId !== event.branchId), ...(event.resources || [])]);
      }
    };
    socket.on(EVENTS.iotUpdate, onIotUpdate);
    socket.on(EVENTS.resourceUpdate, onResourceUpdate);
    return () => {
      socket.off(EVENTS.iotUpdate, onIotUpdate);
      socket.off(EVENTS.resourceUpdate, onResourceUpdate);
    };
  }, [socket]);

  const paperStockByBranch = useMemo(() => {
    const list = branches.length ? branches : [branch];
    return list.map((b) => {
      const paper = orgResources.find((r) => r.branchId === b.id && r.id.endsWith('-paper-reams'));
      const total = paper?.totalQuantity || 50;
      const avail = paper?.availableQuantity ?? 0;
      const pct = Math.round((avail / Math.max(1, total)) * 100);
      const branchDevices = devices.filter((d) => d.branchId === b.id);
      const led = branchDevices[0]?.ledState || (pct <= 15 ? 'red' : pct <= 40 ? 'yellow' : 'green');
      return { branch: b, paper, total, avail, pct, branchDevices, led };
    });
  }, [branches, branch, orgResources, devices]);

  const lowStockBranches = paperStockByBranch.filter((item) => item.led !== 'green');

  const registerUnit = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const created = await apiRequest(API.iotDevices, {
        method: 'POST',
        body: JSON.stringify({
          branchId: deviceBranchId,
          name: deviceName,
          containerHeightCm: Number(containerHeight) || 30,
        }),
      });
      setDevices((cur) => cur.some((d) => d.id === created.device.id) ? cur : [created.device, ...cur]);
      setNewKeyInfo({ device: created.device, deviceKey: created.deviceKey });
      setDeviceName('');
      setNotice(`Registered "${created.device.name}" for ${branchNameFor(created.device.branchId)}. Copy the Device Key below into your ESP32 sketch.`);
    } catch (cause) {
      setError(cause.message || 'Could not register IoT device.');
    } finally {
      setBusy(false);
    }
  };

  const sendTestReading = async (device) => {
    const dist = Number(testDistances[device.id] ?? device.lastDistanceCm ?? 14);
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await apiRequest(`${API.iotDevices}/${encodeURIComponent(device.id)}/test`, {
        method: 'POST',
        body: JSON.stringify({ distanceCm: dist, source: 'web_simulator' }),
      });
      setDevices((cur) => cur.map((d) => d.id === result.device.id ? result.device : d));
      setTelemetry((cur) => cur.some((t) => t.id === result.telemetry.id) ? cur : [result.telemetry, ...cur].slice(0, 30));
      setOrgResources((cur) => [...cur.filter((r) => r.branchId !== device.branchId), ...(result.resources || [])]);
      setNotice(`${device.name}: ${dist} cm → ${result.telemetry.availableQuantity} reams (${result.telemetry.fillPct}% · LED ${result.telemetry.ledState.toUpperCase()})`);
    } catch (cause) {
      setError(cause.message || 'Failed to send test reading.');
    } finally {
      setBusy(false);
    }
  };

  const triggerDispense = async (device) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await apiRequest(`${API.iotDevices}/${encodeURIComponent(device.id)}/dispense`, {
        method: 'POST',
        body: JSON.stringify({ quantity: 1 }),
      });
      setDevices((cur) => cur.map((d) => d.id === res.device.id ? res.device : d));
      setNotice(`Queued servo DISPENSE command on ${device.name}. It will execute on the ESP32's next POST.`);
    } catch (cause) {
      setError(cause.message || 'Failed to queue servo command.');
    } finally {
      setBusy(false);
    }
  };

  const removeDevice = async (device) => {
    setBusy(true); setError('');
    try {
      await apiRequest(`${API.iotDevices}/${encodeURIComponent(device.id)}`, { method: 'DELETE' });
      setDevices((cur) => cur.filter((d) => d.id !== device.id));
    } catch (cause) {
      setError(cause.message || 'Failed to revoke device.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text, setter) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {
      setter(false);
    }
  };

  return <section className="iot-view">
    <header className="iot-header">
      <div>
        <span className="iot-kicker"><Cpu size={14} /> THE PAPER SUPPLY CHAIN · HARDWARE TELEMETRY</span>
        <h1>IoT Paper Supply &amp; Device Hub</h1>
        <p>Connect ESP32 ultrasonic units across branches to update Printer Paper stock in real time, raise low-stock alerts, and trigger servo dispensing.</p>
      </div>
      <button className="resource-refresh" onClick={load} disabled={loading}>
        <RefreshCw size={15} className={loading ? 'refresh-spin' : ''} /> Refresh
      </button>
    </header>

    {(error || notice) && <div className={`resource-feedback ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss"><X size={15} /></button></div>}

    {lowStockBranches.length > 0 && <div className="iot-alert-banner" role="status">
      <AlertTriangle size={17} />
      <span><strong>Low paper stock alert:</strong> {lowStockBranches.map((item) => `${item.branch.name} (${item.avail} reams · ${item.pct}%)`).join(', ')}</span>
    </div>}

    <section className="iot-panel iot-stock-section">
      <div className="iot-panel-head">
        <div><span className="iot-kicker">CROSS-BRANCH PAPER INVENTORY</span><h2>Printer paper across branches</h2></div>
        <span>Live stock from connected devices &amp; approvals</span>
      </div>
      <div className="iot-branch-grid">
        {paperStockByBranch.map(({ branch: b, total, avail, pct, branchDevices, led }) => <article className={`iot-branch-card led-${led}`} key={b.id}>
          <div className="iot-branch-top">
            <span className="branch-dot" style={{ background: b.color || '#4263eb' }} />
            <div><strong>{b.name}</strong><small>{b.location || b.city}</small></div>
            <span className={`iot-led-pill ${led}`}><i />{led === 'green' ? 'Healthy' : led === 'yellow' ? 'Low stock' : 'Critical'}</span>
          </div>
          <div className="iot-paper-count">
            <strong>{avail}</strong>
            <span>/ {total} reams ({pct}%)</span>
          </div>
          <div className="iot-fill-track"><i className={led} style={{ width: `${pct}%` }} /></div>
          <div className="iot-branch-foot">
            <Wifi size={13} />
            {branchDevices.length ? `${branchDevices.length} IoT unit${branchDevices.length > 1 ? 's' : ''} linked · ${branchDevices[0].lastSeenAt ? `Last ping ${timeLabel(branchDevices[0].lastSeenAt)}` : 'Waiting for first reading'}` : 'No ESP32 unit registered yet'}
          </div>
        </article>)}
      </div>
    </section>

    {newKeyInfo && <section className="iot-key-banner">
      <div className="iot-key-head">
        <div>
          <span className="iot-kicker"><KeyRound size={13} /> DEVICE CREDENTIALS READY</span>
          <h2>Flash this sketch onto your ESP32 for {branchNameFor(newKeyInfo.device.branchId)}</h2>
        </div>
        <button type="button" className="organization-invite-dismiss" onClick={() => setNewKeyInfo(null)}>Hide</button>
      </div>
      <div className="iot-key-row">
        <code>{newKeyInfo.deviceKey}</code>
        <button type="button" onClick={() => copyText(newKeyInfo.deviceKey, setCopiedKey)}>
          {copiedKey ? <Check size={15} /> : <Copy size={15} />} {copiedKey ? 'Copied!' : 'Copy Device Key'}
        </button>
      </div>
      <div className="iot-sketch-wrap">
        <div className="iot-sketch-bar">
          <span>ESP32 Arduino Sketch (HC-SR04 Ultrasonic + Servo + 3 LEDs → <code>POST {API.iotIngest}</code>)</span>
          <button type="button" onClick={() => copyText(makeEsp32Sketch(serverBase, newKeyInfo.deviceKey, newKeyInfo.device.containerHeightCm), setCopiedCode)}>
            {copiedCode ? <Check size={14} /> : <Copy size={14} />} {copiedCode ? 'Sketch Copied' : 'Copy Sketch'}
          </button>
        </div>
        <pre className="iot-sketch-code">{makeEsp32Sketch(serverBase, newKeyInfo.deviceKey, newKeyInfo.device.containerHeightCm)}</pre>
      </div>
    </section>}

    <div className="iot-main-grid">
      <section className="iot-panel">
        <div className="iot-panel-head">
          <div><span className="iot-kicker">CONNECTED HARDWARE</span><h2>Registered IoT supply units ({devices.length})</h2></div>
          <span>POST {API.iotIngest}</span>
        </div>

        {devices.length ? <div className="iot-device-list">
          {devices.map((dev) => {
            const sliderVal = Number(testDistances[dev.id] ?? dev.lastDistanceCm ?? Math.round((dev.containerHeightCm || 30) * 0.45));
            return <article className="iot-device-card" key={dev.id}>
              <div className="iot-device-top">
                <div>
                  <div className="iot-device-title">
                    <strong>{dev.name}</strong>
                    <span className="iot-branch-tag">{branchNameFor(dev.branchId)}</span>
                    <span className={`iot-led-pill ${dev.ledState || 'green'}`}><i />{(dev.ledState || 'green').toUpperCase()}</span>
                  </div>
                  <small>Key: <code>{dev.keyPrefix}</code> · Container height: {dev.containerHeightCm} cm · Last reading: {dev.lastDistanceCm !== null ? `${dev.lastDistanceCm} cm (${dev.lastFillPct}%)` : 'Waiting for device'} · {timeLabel(dev.lastSeenAt)}</small>
                </div>
                {canManage && <button type="button" className="iot-delete-btn" onClick={() => removeDevice(dev)} title="Revoke device"><Trash2 size={14} /></button>}
              </div>

              {dev.pendingCommand && <div className="iot-pending-cmd">Pending servo command: <strong>{dev.pendingCommand.action}</strong> (queued for next ESP32 ping)</div>}

              <div className="iot-device-actions">
                <label className="iot-sim-slider">
                  <span>Test ultrasonic distance: <strong>{sliderVal} cm</strong></span>
                  <input
                    type="range"
                    min="2"
                    max={dev.containerHeightCm || 30}
                    step="0.5"
                    value={sliderVal}
                    onChange={(event) => setTestDistances((cur) => ({ ...cur, [dev.id]: Number(event.target.value) }))}
                  />
                </label>
                <button type="button" className="iot-action-btn primary" disabled={busy} onClick={() => sendTestReading(dev)}>
                  <Send size={13} /> Send reading
                </button>
                {canManage && <button type="button" className="iot-action-btn" disabled={busy} onClick={() => triggerDispense(dev)}>
                  Trigger servo
                </button>}
              </div>
            </article>;
          })}
        </div> : <div className="resource-empty">No IoT supply units registered yet. Register one on the right to get a Device Key and ESP32 code!</div>}
      </section>

      <aside className="iot-panel">
        <div className="iot-panel-head">
          <div><span className="iot-kicker">PLUG &amp; PLAY SETUP</span><h2>Register ESP32 unit</h2></div>
          <Plus size={18} />
        </div>
        <form onSubmit={registerUnit} className="iot-register-form">
          {canManage && branches.length > 1 && <label>Branch
            <select value={deviceBranchId} onChange={(event) => setDeviceBranchId(event.target.value)}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>}
          <label>Unit name
            <input value={deviceName} onChange={(event) => setDeviceName(event.target.value)} placeholder="e.g. Scranton Paper Shelf #1" minLength={2} maxLength={80} required />
          </label>
          <label>Container height (cm, empty distance)
            <input type="number" min="8" max="200" value={containerHeight} onChange={(event) => setContainerHeight(event.target.value)} required />
          </label>
          <button type="submit" className="iot-submit-btn" disabled={busy}><Cpu size={15} /> Generate Device Key &amp; Sketch</button>
        </form>

        <div className="iot-curl-box">
          <strong>Direct HTTP test (any IoT device / curl):</strong>
          <code>POST {serverBase}{API.iotIngest}</code>
          <code>Header: x-device-key: &lt;YOUR_KEY&gt;</code>
          <code>Body: &#123; "distanceCm": 22.0, "source": "esp32_ultrasonic" &#125;</code>
        </div>
      </aside>
    </div>

    <section className="iot-panel iot-telemetry-section">
      <div className="iot-panel-head">
        <div><span className="iot-kicker">LIVE SENSOR STREAM</span><h2>Recent telemetry &amp; low-stock events</h2></div>
        <span>{telemetry.length} readings</span>
      </div>
      {telemetry.length ? <div className="iot-telemetry-list">
        {telemetry.map((item) => <article className="iot-telemetry-row" key={item.id}>
          <span className={`iot-led-pill ${item.ledState}`}><i />{item.ledState}</span>
          <div className="iot-telemetry-info">
            <strong>{item.deviceName} · {branchNameFor(item.branchId)}</strong>
            <span>{item.availableQuantity}/{item.totalQuantity} reams ({item.fillPct}%) {item.distanceCm !== null ? `· ${item.distanceCm} cm` : ''} · <code>{item.source}</code></span>
          </div>
          <small>{timeLabel(item.recordedAt)}</small>
        </article>)}
      </div> : <div className="resource-empty">No telemetry received yet. Register a device and send a test reading or connect your ESP32!</div>}
    </section>
  </section>;
}
