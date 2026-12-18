import React from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock3,
  Cpu,
  FileUp,
  KeyRound,
  Layers,
  MessageSquareText,
  PackageCheck,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import './GuidePanel.css';

const WORKING_MODULES = [
  {
    id: 'auth',
    title: 'Firebase Auth & Workspace Onboarding',
    status: 'Live',
    view: 'organization',
    actionLabel: 'Manage org & invites',
    icon: ShieldCheck,
    summary: 'Email/Password and Google Sign-In with email verification. New users create an organization + first branch or join any existing branch via a 12-character invitation code.',
    backing: 'Firebase Auth + Firestore (/api/me, /api/onboarding/*)',
  },
  {
    id: 'organization',
    title: 'Organization, Branches & Invite Codes',
    status: 'Live',
    view: 'organization',
    actionLabel: 'Open Branches',
    icon: KeyRound,
    summary: 'Owners/admins can create branches, issue 7-day / 20-use hashed invite codes for teammates, view active members, and switch active branch for testing.',
    backing: 'Firestore Admin SDK (/api/organization/*)',
  },
  {
    id: 'messages',
    title: 'Branch-to-Branch Direct Messaging',
    status: 'Live',
    view: 'messages',
    actionLabel: 'Open Messages',
    icon: MessageSquareText,
    summary: 'Real-time 1-to-1 communication between branches in the same organization with live online/offline presence indicators and persisted conversation history.',
    backing: 'Socket.IO branch rooms + Firestore conversations',
  },
  {
    id: 'announcements',
    title: 'Organization & Branch Announcements',
    status: 'Live',
    view: 'announcements',
    actionLabel: 'Open Announcements',
    icon: Bell,
    summary: 'Broadcast updates to every branch in your organization or target a specific branch, with audience filters and persisted feed history.',
    backing: 'Socket.IO org/branch rooms + Firestore announcements',
  },
  {
    id: 'resources',
    title: 'Cross-Branch Stock & Resource Requests',
    status: 'Live',
    view: 'resources',
    actionLabel: 'Open Stock',
    icon: PackageCheck,
    summary: 'Branches submit resource requests that reserve stock transactionally; organization owners/admins receive requests from all branches in real time to approve or reject.',
    backing: 'Firestore transactions + Socket.IO resource:update',
  },
  {
    id: 'iot',
    title: 'IoT Paper Supply Chain & ESP32 Telemetry',
    status: 'Live',
    view: 'iot',
    actionLabel: 'Open IoT Supply',
    icon: Cpu,
    summary: 'Register ESP32 + ultrasonic units per branch with a Device Key (x-device-key). Real-time distance readings automatically update Printer Paper stock, LED states, low-stock alerts, and servo dispense commands.',
    backing: 'POST /api/iot/ingest + Firestore telemetry + Socket.IO',
  },
  {
    id: 'connectivity',
    title: 'Live Service Connectivity & Presence',
    status: 'Live',
    view: 'connectivity',
    actionLabel: 'View Status',
    icon: Activity,
    summary: 'Displays your authenticated Socket.IO connection state and real-time online/offline status across every branch in your organization.',
    backing: 'Socket.IO handshake & branch:status events',
  },
];

const FUTURE_MODULES = [
  {
    title: 'Multi-Unit Physical Deployment Across All Branches',
    icon: Cpu,
    eta: 'Hardware scaling',
    summary: 'One ESP32 + ultrasonic unit demonstrates a physical branch rig today while extra branches can be simulated in software; deploying additional units lets every office report physical supply levels simultaneously.',
  },
  {
    title: 'Cross-Branch Stock Balancing & Procurement Insights',
    icon: BarChart3,
    eta: 'Business IoT Phase 2',
    summary: 'Use live device consumption rates across branches to automatically suggest transferring surplus paper/equipment from Branch B to Branch A before purchasing new stock.',
  },
  {
    title: 'Smart Environmental & Energy Cost Telemetry',
    icon: Radio,
    eta: 'Business IoT Phase 3',
    summary: 'Connect occupancy, climate, and power sensors per branch to detect unused rooms and peak HVAC/electricity waste—reducing monthly branch operating costs.',
  },
  {
    title: 'File & Media Attachments in Chat',
    icon: FileUp,
    eta: 'Future collaboration',
    summary: 'The paperclip attachment button in the message composer is currently a disabled placeholder. Planned to support Cloud Storage signed uploads and document previews.',
  },
  {
    title: 'Multi-Branch Staff, Audit Trails & Horizontal Scaling',
    icon: Layers,
    eta: 'Enterprise scale',
    summary: 'Planned: assigning staff to multiple branches simultaneously, custom RBAC roles, immutable compliance audit exports, and a Redis Socket.IO adapter for multi-instance deployment.',
  },
];

const HARDWARE_COMPONENTS = [
  { component: 'ESP32', role: "Connects each branch's physical monitoring unit to the central BranchSync system" },
  { component: 'Ultrasonic sensor', role: 'Monitors the live stock level inside a resource container (e.g. printer paper, stationery)' },
  { component: 'Servo motor', role: 'Controls a compartment flap for dispensing or releasing approved supplies' },
  { component: 'LEDs (Green / Yellow / Red)', role: 'Shows local stock availability at the storage unit (healthy, low, or critical)' },
  { component: 'Breadboard & wires', role: 'Physical circuit connections for each branch hardware unit' },
];

const IOT_WORKFLOW = [
  { step: '1', title: 'Branch A — Resource monitoring', detail: 'ESP32 + ultrasonic sensor detects that printer paper or stationery stock is running low.' },
  { step: '2', title: 'Central BranchSync server', detail: 'Updates branch inventory in Firestore, switches LED status, and raises a low-stock alert.' },
  { step: '3', title: 'Branch B — Resource availability', detail: 'The BranchSync dashboard identifies surplus available stock at Branch B.' },
  { step: '4', title: 'Transfer & controlled release', detail: 'Administrator approves the inter-branch transfer; the servo motor releases supplies from the compartment.' },
];

export default function GuidePanel({ organization, branch, branches = [], onNavigate }) {
  return <section className="guide-view">
    <header className="guide-hero">
      <div className="guide-hero-copy">
        <span className="guide-kicker"><BookOpen size={14} /> PROJECT GUIDE &amp; ARCHITECTURE</span>
        <h1>How BranchSync works end-to-end</h1>
        <p>
          BranchSync is a multi-branch operations and communication platform for <strong>{organization?.name || 'your organization'}</strong>.
          You are currently signed into <strong>{branch?.name || 'your branch'}</strong> ({branches.length} {branches.length === 1 ? 'branch' : 'branches'} in this workspace).
        </p>
      </div>
      <div className="guide-hero-actions">
        <button type="button" className="guide-primary-btn" onClick={() => onNavigate('iot')}>Open IoT Paper Supply <ArrowRight size={15} /></button>
        <button type="button" className="guide-secondary-btn" onClick={() => onNavigate('organization')}>Manage branches</button>
      </div>
    </header>

    <section className="guide-section">
      <div className="guide-section-head">
        <h2>End-to-end architecture flow</h2>
        <span>4 connected layers</span>
      </div>
      <div className="guide-flow-grid">
        <article className="guide-flow-card">
          <span className="guide-step">01</span>
          <h3>Identity &amp; Auth</h3>
          <p>Users sign in via Firebase Authentication (Email/Password or Google). Every API call and Socket.IO handshake verifies the Firebase ID token on the Express server.</p>
        </article>
        <article className="guide-flow-card">
          <span className="guide-step">02</span>
          <h3>Org &amp; Branch Scoping</h3>
          <p>Onboarding creates an organization + first branch, or joins an existing branch via a hashed 12-char invite code. All data is isolated inside your organization tree.</p>
        </article>
        <article className="guide-flow-card">
          <span className="guide-step">03</span>
          <h3>Real-Time Transport</h3>
          <p>Socket.IO places each connected client into organization and branch rooms for instant messaging, targeted announcements, resource approvals, and QR/RFID stock scans.</p>
        </article>
        <article className="guide-flow-card">
          <span className="guide-step">04</span>
          <h3>Cloud Persistence</h3>
          <p>Cloud Firestore (accessed strictly via server Admin SDK) persists organizations, branches, messages, announcements, inventory tags, scan logs, and resource requests.</p>
        </article>
      </div>
    </section>

    <section className="guide-section">
      <div className="guide-section-head">
        <h2><CheckCircle2 size={17} /> Working modules (live right now)</h2>
        <span>{WORKING_MODULES.length} active modules</span>
      </div>
      <div className="guide-module-grid">
        {WORKING_MODULES.map((mod) => {
          const Icon = mod.icon;
          return <article className="guide-module-card" key={mod.id}>
            <div className="guide-module-top">
              <span className="guide-module-icon"><Icon size={18} /></span>
              <span className="guide-status live">Working</span>
            </div>
            <h3>{mod.title}</h3>
            <p>{mod.summary}</p>
            <div className="guide-module-meta"><code>{mod.backing}</code></div>
            <button type="button" className="guide-module-link" onClick={() => onNavigate(mod.view)}>
              {mod.actionLabel} <ArrowRight size={14} />
            </button>
          </article>;
        })}
      </div>
    </section>

    <section className="guide-section">
      <div className="guide-section-head">
        <h2><Sparkles size={17} /> Future IoT &amp; business roadmap (planned modules)</h2>
        <span>{FUTURE_MODULES.length} business upgrades</span>
      </div>

      <article className="guide-iot-blueprint">
        <div className="guide-iot-head">
          <div>
            <span className="guide-status planned"><Cpu size={12} /> Featured IoT Hardware Vision</span>
            <h3>Smart Inter-Branch Resource Management Unit</h3>
            <p>
              Physical storage monitoring &amp; controlled dispensing unit installed in each branch&apos;s supply area—turning physical office supplies (printer paper, stationery, equipment) across branches into one connected digital infrastructure.
            </p>
          </div>
          <div className="guide-iot-leds" aria-label="LED status indicators">
            <span className="led green"><i /> Healthy</span>
            <span className="led yellow"><i /> Low stock</span>
            <span className="led red"><i /> Critical</span>
          </div>
        </div>

        <div className="guide-iot-grid">
          <div className="guide-iot-box">
            <h4>Hardware components &amp; role in BranchSync</h4>
            <table className="guide-iot-table">
              <thead><tr><th>Component</th><th>Role in BranchSync</th></tr></thead>
              <tbody>
                {HARDWARE_COMPONENTS.map((row) => <tr key={row.component}><td><strong>{row.component}</strong></td><td>{row.role}</td></tr>)}
              </tbody>
            </table>
          </div>

          <div className="guide-iot-box">
            <h4>End-to-end inter-branch hardware workflow</h4>
            <div className="guide-iot-steps">
              {IOT_WORKFLOW.map((item) => <div className="guide-iot-step" key={item.step}>
                <span>{item.step}</span>
                <div><strong>{item.title}</strong><p>{item.detail}</p></div>
              </div>)}
            </div>
          </div>
        </div>

        <div className="guide-iot-footer">
          <div>
            <strong>What BranchSync displays across branches:</strong> Live resource levels per branch · Low-stock alerts · Cross-branch stock availability · Inter-branch transfer requests · Approval &amp; servo release status.
          </div>
          <p className="guide-iot-note">
            <strong>Hardware prototype scope:</strong> With one ESP32 and one ultrasonic sensor, one physical branch unit can be demonstrated live while additional branches are simulated in software until extra hardware units are deployed.
          </p>
        </div>
      </article>

      <div className="guide-future-grid">
        {FUTURE_MODULES.map((item) => {
          const Icon = item.icon;
          return <article className="guide-future-card" key={item.title}>
            <div className="guide-module-top">
              <span className="guide-future-icon"><Icon size={17} /></span>
              <span className="guide-status planned"><Clock3 size={12} /> {item.eta}</span>
            </div>
            <h3>{item.title}</h3>
            <p>{item.summary}</p>
          </article>;
        })}
      </div>
    </section>

    <section className="guide-walkthrough">
      <h2>How to test multi-branch &amp; IoT Paper Supply end-to-end</h2>
      <ol>
        <li><strong>Create a branch &amp; copy the invite code:</strong> Open <strong>Branches</strong> in the left navigation, create a new branch (or click <em>Get invite</em>), and copy the 12-character code.</li>
        <li><strong>Join from a second account (or switch branches):</strong> Open BranchSync in an Incognito window, sign in with another email, choose <strong>Join a branch</strong>, and paste the code. Or as an owner/admin, click <strong>Enter branch</strong> in <em>Branches</em>.</li>
        <li><strong>Connect an ESP32 or test IoT telemetry:</strong> Open <strong>IoT</strong>, register a supply unit for your branch, copy the generated <code>x-device-key</code> &amp; Arduino sketch onto your ESP32 (or adjust the test distance slider and click <em>Send reading</em>), and watch Printer Paper stock + LED status update across branches live.</li>
        <li><strong>Test cross-branch Stock requests &amp; servo dispense:</strong> Submit a Printer Paper request from Branch A in <strong>Stock</strong>—the owner/admin sees it immediately, approves it, and queues a <code>DISPENSE</code> servo command for the branch&apos;s ESP32 unit.</li>
      </ol>
    </section>
  </section>;
}
