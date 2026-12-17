export const API = {
  branches: '/api/branches',
  messages: '/api/messages',
};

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
  error: 'message:error',
  announcementSend: 'announcement:send',
  announcement: 'announcement:new',
};
