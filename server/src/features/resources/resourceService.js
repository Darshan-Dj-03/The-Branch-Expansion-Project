import { db, createId, transaction } from '../../db/database.js';

function resourceRows(branchId) {
  return db.prepare(`SELECT r.id, r.branch_id AS branchId, r.name, r.category,
      r.total_quantity AS totalQuantity, r.allocated_quantity AS allocatedQuantity,
      r.unit, r.updated_at AS updatedAt,
      COALESCE(SUM(CASE WHEN q.status = 'pending' THEN q.quantity ELSE 0 END), 0) AS pendingQuantity
    FROM resources r LEFT JOIN resource_requests q ON q.resource_id = r.id
    WHERE r.branch_id = ? GROUP BY r.id ORDER BY r.category, r.name`).all(branchId)
    .map((row) => ({ ...row, availableQuantity: Math.max(0, row.totalQuantity - row.allocatedQuantity - row.pendingQuantity) }));
}

export function listResources(branchId) { return resourceRows(branchId); }

export function listRequests(branchId) {
  return db.prepare(`SELECT q.id, q.branch_id AS branchId, q.resource_id AS resourceId,
      r.name AS resourceName, q.quantity, q.reason, q.status,
      q.requested_at AS requestedAt, q.decided_at AS decidedAt, q.decision_note AS decisionNote
    FROM resource_requests q JOIN resources r ON r.id = q.resource_id
    WHERE q.branch_id = ? ORDER BY q.requested_at DESC LIMIT 100`).all(branchId);
}

export function createRequest({ branchId, resourceId, quantity, reason }) {
  return transaction(() => {
    const resource = db.prepare('SELECT * FROM resources WHERE id = ? AND branch_id = ?').get(resourceId, branchId);
    if (!resource) throw Object.assign(new Error('Resource was not found for this branch.'), { status: 404 });
    const pending = db.prepare("SELECT COALESCE(SUM(quantity), 0) AS quantity FROM resource_requests WHERE resource_id = ? AND status = 'pending'").get(resourceId).quantity;
    const available = resource.total_quantity - resource.allocated_quantity - pending;
    if (quantity > available) throw Object.assign(new Error(`Only ${Math.max(0, available)} ${resource.unit} are available.`), { status: 409 });
    const request = { id: createId(), branchId, resourceId, resourceName: resource.name, quantity,
      reason, status: 'pending', requestedAt: new Date().toISOString(), decidedAt: null, decisionNote: null };
    db.prepare(`INSERT INTO resource_requests
      (id, branch_id, resource_id, quantity, reason, status, requested_at)
      VALUES (?, ?, ?, ?, ?, 'pending', ?)`)
      .run(request.id, branchId, resourceId, quantity, reason, request.requestedAt);
    return { request, resources: resourceRows(branchId) };
  });
}

export function decideRequest(id, status, decisionNote = '') {
  return transaction(() => {
    const request = db.prepare('SELECT q.*, r.name AS resourceName, r.unit FROM resource_requests q JOIN resources r ON r.id = q.resource_id WHERE q.id = ?').get(id);
    if (!request) throw Object.assign(new Error('Resource request was not found.'), { status: 404 });
    if (request.status !== 'pending') throw Object.assign(new Error('This request has already been decided.'), { status: 409 });
    if (status === 'approved') {
      const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(request.resource_id);
      if (resource.allocated_quantity + request.quantity > resource.total_quantity) {
        throw Object.assign(new Error('There is not enough unallocated stock to approve this request.'), { status: 409 });
      }
      db.prepare('UPDATE resources SET allocated_quantity = allocated_quantity + ?, updated_at = ? WHERE id = ?')
        .run(request.quantity, new Date().toISOString(), request.resource_id);
    }
    const decidedAt = new Date().toISOString();
    db.prepare('UPDATE resource_requests SET status = ?, decided_at = ?, decision_note = ? WHERE id = ? AND status = \'pending\'')
      .run(status, decidedAt, decisionNote || null, id);
    const updated = { ...request, status, decidedAt, decisionNote: decisionNote || null };
    return { request: updated, resources: resourceRows(request.branch_id) };
  });
}
