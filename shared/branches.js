/** @typedef {{ id: string, name: string, city: string, code: string, color: string }} DemoBranch */
/** @typedef {{ id: string, name: string, location: string, status: 'online' | 'offline' }} Branch */
/** @typedef {{ id: string, clientMessageId: string, senderBranchId: string, recipientBranchId: string, body: string, createdAt: string }} Message */
/** @typedef {{ recipientBranchId: string, body: string, clientMessageId: string }} SendMessagePayload */
/** @typedef {{ body: string, clientMessageId: string }} SendAnnouncementPayload */
/** @typedef {{ branchId: string, status: 'online' | 'offline', observedAt: string }} BranchStatus */

export const API = {
  branches: '/api/branches',
  messages: '/api/messages',
  resources: '/api/resources',
  resourceRequests: '/api/resource-requests',
  iotDevices: '/api/iot/devices',
  iotIngest: '/api/iot/ingest',
  iotTelemetry: '/api/iot/telemetry',
  announcements: '/api/announcements',
};

/** @type {DemoBranch[]} */
export const BRANCHES = [
  { id: 'scranton', name: 'Scranton', city: 'Pennsylvania', code: 'PA', color: '#4263eb' },
  { id: 'new-york', name: 'New York', city: 'New York', code: 'NY', color: '#845ef7' },
  { id: 'stanford', name: 'Stanford', city: 'Connecticut', code: 'CT', color: '#0ca678' },
  { id: 'utica', name: 'Utica', city: 'New York', code: 'NY', color: '#f08c00' },
  { id: 'nashua', name: 'Nashua', city: 'New Hampshire', code: 'NH', color: '#e64980' },
];

export const EVENTS = {
  join: 'branch:join',
  status: 'branch:status',
  send: 'message:send',
  message: 'message:new',
  announcementSend: 'announcement:send',
  announcement: 'announcement:new',
  error: 'message:error',
  monitoringUpdate: 'monitoring:update',
  resourceUpdate: 'resource:update',
  iotUpdate: 'iot:update',
};
