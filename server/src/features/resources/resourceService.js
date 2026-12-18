import { randomUUID } from 'node:crypto';
import { firestore, isMissingIndexError } from '../../auth/firebaseAdmin.js';

const resourcesRef = (organizationId) => firestore.collection('organizations').doc(organizationId).collection('resources');
const requestsRef = (organizationId) => firestore.collection('organizations').doc(organizationId).collection('resource_requests');
export const available = (item) => Math.max(0, item.totalQuantity - item.allocatedQuantity - (item.reservedQuantity || 0));

export const DEFAULT_RESOURCES = [
  ['paper-reams', 'Printer paper', 'Supplies', 50, 14, 'reams'],
  ['meeting-room', 'Meeting rooms', 'Space', 3, 1, 'rooms'],
  ['laptop', 'Laptops', 'Equipment', 18, 11, 'devices'],
  ['projector', 'Projectors', 'Equipment', 5, 2, 'devices'],
  ['ergonomic-chair', 'Ergonomic chairs', 'Furniture', 22, 15, 'chairs'],
];

export async function seedBranchResources(orgId, branchId) {
  const batch = firestore.batch();
  for (const [id, name, category, totalQuantity, allocatedQuantity, unit] of DEFAULT_RESOURCES) {
    const ref = resourcesRef(orgId).doc(`${branchId}-${id}`);
    batch.set(ref, { id: ref.id, organizationId: orgId, branchId, name, category, totalQuantity, allocatedQuantity, reservedQuantity: 0, unit, updatedAt: new Date().toISOString() }, { merge: true });
  }
  await batch.commit();
}

async function ensureDefaultResources(orgId, branchId, existingDocs) {
  const existingIds = new Set(existingDocs.map((doc) => doc.id));
  const missing = DEFAULT_RESOURCES.filter(([suffix]) => !existingIds.has(`${branchId}-${suffix}`));
  if (!missing.length) return false;
  const batch = firestore.batch();
  for (const [id, name, category, totalQuantity, allocatedQuantity, unit] of missing) {
    const ref = resourcesRef(orgId).doc(`${branchId}-${id}`);
    batch.set(ref, { id: ref.id, organizationId: orgId, branchId, name, category, totalQuantity, allocatedQuantity, reservedQuantity: 0, unit, updatedAt: new Date().toISOString() }, { merge: true });
  }
  await batch.commit();
  return true;
}

export async function listResources(organizationId, branchId) {
  if (branchId === 'all') {
    const branchesSnap = await firestore.collection('organizations').doc(organizationId).collection('branches').get();
    await Promise.all(branchesSnap.docs.map(async (b) => {
      const snap = await resourcesRef(organizationId).where('branchId', '==', b.id).get();
      if (snap.empty) await seedBranchResources(organizationId, b.id);
      else await ensureDefaultResources(organizationId, b.id, snap.docs);
    }));
    const allSnap = await resourcesRef(organizationId).get();
    return allSnap.docs.map((doc) => ({ ...doc.data(), availableQuantity: available(doc.data()) }))
      .sort((a, b) => a.branchId.localeCompare(b.branchId) || a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }
  let snapshot = await resourcesRef(organizationId).where('branchId', '==', branchId).get();
  if (snapshot.empty) {
    await seedBranchResources(organizationId, branchId);
    snapshot = await resourcesRef(organizationId).where('branchId', '==', branchId).get();
  } else if (await ensureDefaultResources(organizationId, branchId, snapshot.docs)) {
    snapshot = await resourcesRef(organizationId).where('branchId', '==', branchId).get();
  }
  return snapshot.docs.map((doc) => ({ ...doc.data(), availableQuantity: available(doc.data()) })).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export async function listRequests(organizationId, branchId) {
  if (branchId === 'all') {
    const snapshot = await requestsRef(organizationId).orderBy('requestedAt', 'desc').limit(100).get();
    return snapshot.docs.map((doc) => doc.data());
  }
  try {
    const snapshot = await requestsRef(organizationId).where('branchId', '==', branchId).orderBy('requestedAt', 'desc').limit(100).get();
    return snapshot.docs.map((doc) => doc.data());
  } catch (error) {
    if (!isMissingIndexError(error)) throw error;
    const snapshot = await requestsRef(organizationId).where('branchId', '==', branchId).get();
    return snapshot.docs
      .map((doc) => doc.data())
      .sort((a, b) => String(b.requestedAt || '').localeCompare(String(a.requestedAt || '')))
      .slice(0, 100);
  }
}

export async function createRequest({ organizationId, branchId, resourceId, quantity, reason, uid, userName }) {
  const resourceRef = resourcesRef(organizationId).doc(resourceId);
  const requestRef = requestsRef(organizationId).doc(randomUUID());
  const request = await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(resourceRef);
    const resource = snapshot.data();
    if (!resource || resource.branchId !== branchId) throw Object.assign(new Error('Resource was not found for this branch.'), { status: 404 });
    if (quantity > available(resource)) throw Object.assign(new Error(`Only ${available(resource)} ${resource.unit} are available.`), { status: 409 });
    const created = { id: requestRef.id, organizationId, branchId, resourceId, resourceName: resource.name, quantity, reason, requestedBy: uid, requestedByName: userName, status: 'pending', requestedAt: new Date().toISOString(), decidedAt: null, decisionNote: null };
    transaction.update(resourceRef, { reservedQuantity: (resource.reservedQuantity || 0) + quantity, updatedAt: new Date().toISOString() });
    transaction.create(requestRef, created);
    return created;
  });
  return { request, resources: await listResources(organizationId, branchId) };
}

export async function decideRequest({ organizationId, requestId, status, decisionNote, uid }) {
  const requestRef = requestsRef(organizationId).doc(requestId);
  const result = await firestore.runTransaction(async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    const request = requestSnapshot.data();
    if (!request) throw Object.assign(new Error('Resource request was not found.'), { status: 404 });
    if (request.status !== 'pending') throw Object.assign(new Error('This request has already been decided.'), { status: 409 });
    const resourceRef = resourcesRef(organizationId).doc(request.resourceId);
    const resourceSnapshot = await transaction.get(resourceRef);
    const resource = resourceSnapshot.data();
    if (!resource || resource.branchId !== request.branchId) throw Object.assign(new Error('The resource record could not be found.'), { status: 409 });
    if (status === 'approved' && resource.allocatedQuantity + request.quantity > resource.totalQuantity) throw Object.assign(new Error('There is not enough unallocated stock to approve this request.'), { status: 409 });
    const decidedAt = new Date().toISOString();
    const updated = { ...request, status, decidedAt, decisionNote: decisionNote || null, decidedBy: uid };
    transaction.update(resourceRef, {
      reservedQuantity: Math.max(0, (resource.reservedQuantity || 0) - request.quantity),
      ...(status === 'approved' ? { allocatedQuantity: resource.allocatedQuantity + request.quantity } : {}),
      updatedAt: decidedAt,
    });
    transaction.update(requestRef, updated);
    return updated;
  });
  return { request: result, resources: await listResources(organizationId, result.branchId) };
}
