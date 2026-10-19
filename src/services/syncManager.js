import {
  companiesApi,
  consignmentsApi,
  surveyorsApi,
  assignmentsApi,
  paymentsApi,
  visitsApi,
  feedbackApi,
  NetworkError,
} from './apiClient.js';
import {
  getSyncQueue,
  addToSyncQueue,
  removeFromSyncQueue,
  clearSyncQueue,
  getCachedUserData,
  setCachedUserData,
} from './offlineStorage.js';

// Event listeners for sync state changes and notifications
const syncListeners = new Set();
let isCurrentlySyncing = false;

export function subscribeToSync(listener) {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

function notifySyncListeners(event) {
  syncListeners.forEach(listener => {
    try {
      listener(event);
    } catch (e) {
      console.error('Error in sync listener:', e);
    }
  });
}

/**
 * Check if the browser / device currently has network connectivity
 */
export function isNetworkAvailable() {
  if (typeof navigator !== 'undefined' && 'onLine' in navigator) {
    return navigator.onLine;
  }
  return true;
}

/**
 * Apply a mutation optimistically to the cached user dataset
 */
export async function applyOptimisticUpdate(userId, actionType, payload, entityId, isDelete = false) {
  const cached = (await getCachedUserData(userId)) || {
    headSurveyors: [],
    consignments: [],
    surveyors: [],
    assignments: [],
    hsPayments: [],
    feedback: [],
  };

  const updated = { ...cached };

  switch (actionType) {
    case 'saveCompany': {
      const list = [...(updated.headSurveyors || [])];
      const idx = list.findIndex(item => item.id === entityId);
      const companyItem = {
        id: entityId,
        name: payload.name,
        contactPerson: payload.contact_person || '',
        mobile: payload.mobile || '',
        whatsapp: payload.whatsapp || '',
        email: payload.email || '',
        officeLocation: payload.office_location || '',
        paymentTerms: payload.payment_terms || '',
        defaultCharge: payload.default_charge || 0,
        notes: payload.notes || '',
      };
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...companyItem };
      } else {
        list.push(companyItem);
      }
      updated.headSurveyors = list;
      break;
    }

    case 'saveConsignment': {
      const list = [...(updated.consignments || [])];
      const idx = list.findIndex(item => item.id === entityId);
      const consignmentItem = {
        id: entityId,
        headSurveyorId: payload.company_id,
        refId: payload.ref_id || '',
        receivedDate: payload.received_date || '',
        product: payload.product || '',
        location: payload.location || '',
        state: payload.state || '',
        insuredName: payload.insured_name || '',
        contactPerson: payload.contact_person || '',
        contactNumber: payload.contact_number || '',
        agreedCharge: payload.agreed_charge || 0,
        additionalCharges: payload.additional_charges || [],
        status: payload.status || 'New',
        remarks: payload.remarks || '',
        custom: payload.custom || '',
      };
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...consignmentItem };
      } else {
        list.unshift(consignmentItem);
      }
      updated.consignments = list;
      break;
    }

    case 'saveSurveyor': {
      const list = [...(updated.surveyors || [])];
      const idx = list.findIndex(item => item.id === entityId);
      const surveyorItem = {
        id: entityId,
        name: payload.name,
        mobile: payload.mobile || '',
        whatsapp: payload.whatsapp || '',
        city: payload.city || '',
        state: payload.state || '',
        address: payload.address || '',
        bankDetails: payload.bank_details || '',
        upiId: payload.upi_id || '',
        perVisitCharge: payload.per_visit_charge || 0,
        travelCharge: payload.travel_charge || 0,
        experience: payload.experience || '',
        availability: payload.availability || '',
        notes: payload.notes || '',
      };
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...surveyorItem };
      } else {
        list.push(surveyorItem);
      }
      updated.surveyors = list;
      break;
    }

    case 'saveAssignment': {
      const list = [...(updated.assignments || [])];
      const idx = list.findIndex(item => item.id === entityId);
      const assignmentItem = {
        id: entityId,
        consignmentId: payload.consignment_id,
        surveyorId: payload.surveyor_id || null,
        adHocName: payload.ad_hoc_name || '',
        adHocMobile: payload.ad_hoc_mobile || '',
        status: payload.status || 'Assigned',
        payable: payload.payable || 0,
        paid: payload.paid || 0,
        advance: payload.advance || 0,
        notes: payload.notes || '',
        lastPaymentMode: payload.last_payment_mode || '',
        lastPaymentDate: payload.last_payment_date || '',
        lastTxnId: payload.last_txn_id || '',
        visits: (payload.visits || []).map((v, i) => ({
          id: v.id || `visit_${Date.now()}_${i}`,
          date: v.date || v.visit_date || new Date().toISOString().slice(0, 10),
          note: v.note || v.notes || '',
        })),
      };
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...assignmentItem };
      } else {
        list.push(assignmentItem);
      }
      updated.assignments = list;
      break;
    }

    case 'deleteAssignment': {
      updated.assignments = (updated.assignments || []).filter(a => a.id !== entityId);
      break;
    }

    case 'savePayment': {
      const list = [...(updated.hsPayments || [])];
      const idx = list.findIndex(item => item.id === entityId);
      const paymentItem = {
        id: entityId,
        consignmentId: payload.consignment_id,
        headSurveyorId: payload.head_surveyor_id,
        amount: payload.amount,
        date: payload.date,
        mode: payload.mode,
        txnId: payload.txn_id || '',
        notes: payload.notes || '',
      };
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...paymentItem };
      } else {
        list.push(paymentItem);
      }
      updated.hsPayments = list;
      break;
    }

    case 'saveFeedback': {
      const list = [...(updated.feedback || [])];
      list.push({
        id: entityId,
        type: payload.type || 'Suggestion',
        message: payload.message,
        date: new Date().toISOString().slice(0, 10),
      });
      updated.feedback = list;
      break;
    }

    default:
      break;
  }

  await setCachedUserData(userId, updated);
  return updated;
}

/**
 * Execute an API operation with automatic offline fallback and queueing
 */
export async function executeWithOfflineSupport({
  actionType,
  apiCall,
  payload,
  entityId,
  userId,
  isDelete = false,
}) {
  const online = isNetworkAvailable();

  // If online, attempt the network API call first
  if (online) {
    try {
      const result = await apiCall();
      // On success, notify queue count
      const queue = await getSyncQueue();
      notifySyncListeners({ type: 'queue_updated', count: queue.length });
      return { success: true, data: result, offline: false };
    } catch (err) {
      // If error is not a network failure (e.g. 400 Bad Request, validation failure), rethrow
      if (!err.isNetworkError && err.status && err.status < 500) {
        throw err;
      }
      // Otherwise fall through to offline queue handling
      console.warn('Network request failed, falling back to offline queue:', err.message);
    }
  }

  // Generate a local temp ID for new items created offline
  const effectiveId = entityId || `offline_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // Enqueue the action
  const queueItem = await addToSyncQueue({
    actionType,
    payload,
    entityId: effectiveId,
    originalId: entityId || null,
    isDelete,
    userId,
  });

  // Apply optimistic update to local cache
  await applyOptimisticUpdate(userId, actionType, payload, effectiveId, isDelete);

  // Notify UI
  const queue = await getSyncQueue();
  notifySyncListeners({
    type: 'offline_saved',
    message: 'Saved offline — will sync when online',
    item: queueItem,
    count: queue.length,
  });

  return {
    success: true,
    data: { id: effectiveId, ...payload },
    offline: true,
    queued: true,
  };
}

/**
 * Find an existing server entity that matches the payload by natural keys
 * to prevent duplicate server records when restoring or replaying operations.
 */
export async function findDuplicateServerRecord(actionType, payload) {
  if (!payload || typeof payload !== 'object') return null;

  try {
    switch (actionType) {
      case 'saveCompany': {
        if (!payload.name) return null;
        const list = await companiesApi.getAll();
        const searchName = String(payload.name).trim().toLowerCase();
        return (list || []).find(c => c.name && c.name.trim().toLowerCase() === searchName) || null;
      }

      case 'saveConsignment': {
        const list = await consignmentsApi.getAll();
        const ref = payload.ref_id ? String(payload.ref_id).trim() : null;
        if (ref) {
          const matchRef = (list || []).find(c => c.ref_id && c.ref_id.trim() === ref);
          if (matchRef) return matchRef;
        }
        if (payload.insured_name && payload.received_date) {
          const matchInsured = (list || []).find(
            c => c.insured_name === payload.insured_name &&
                 c.received_date === payload.received_date &&
                 (payload.company_id ? c.company_id === payload.company_id : true)
          );
          if (matchInsured) return matchInsured;
        }
        return null;
      }

      case 'saveSurveyor': {
        const list = await surveyorsApi.getAll();
        const mobile = payload.mobile ? String(payload.mobile).trim() : null;
        if (mobile) {
          const matchMobile = (list || []).find(s => s.mobile && s.mobile.trim() === mobile);
          if (matchMobile) return matchMobile;
        }
        if (payload.name) {
          const name = String(payload.name).trim().toLowerCase();
          const matchName = (list || []).find(s => s.name && s.name.trim().toLowerCase() === name);
          if (matchName) return matchName;
        }
        return null;
      }

      case 'saveAssignment': {
        if (!payload.consignment_id) return null;
        const list = await assignmentsApi.getAll();
        return (list || []).find(
          a => a.consignment_id === payload.consignment_id &&
               ((payload.surveyor_id && a.surveyor_id === payload.surveyor_id) ||
                (payload.ad_hoc_name && a.ad_hoc_name === payload.ad_hoc_name))
        ) || null;
      }

      case 'savePayment': {
        const list = await paymentsApi.getAll();
        const txnId = payload.txn_id ? String(payload.txn_id).trim() : null;
        if (txnId) {
          const matchTxn = (list || []).find(p => p.txn_id && p.txn_id.trim() === txnId);
          if (matchTxn) return matchTxn;
        }
        if (payload.consignment_id && payload.amount && payload.date) {
          const matchPay = (list || []).find(
            p => p.consignment_id === payload.consignment_id &&
                 Number(p.amount) === Number(payload.amount) &&
                 p.date === payload.date
          );
          if (matchPay) return matchPay;
        }
        return null;
      }

      default:
        return null;
    }
  } catch (err) {
    return null;
  }
}

/**
 * Check if the server record is newer than the local queued mutation timestamp
 * to prevent restored older operations from overwriting newer server records.
 */
export async function isServerRecordNewer(actionType, id, localTimestamp) {
  if (!id || !localTimestamp) return false;

  try {
    let serverRecord = null;
    switch (actionType) {
      case 'saveCompany':
        serverRecord = await companiesApi.getById(id);
        break;
      case 'saveConsignment':
        serverRecord = await consignmentsApi.getById(id);
        break;
      case 'saveSurveyor':
        serverRecord = await surveyorsApi.getById(id);
        break;
      case 'saveAssignment':
        serverRecord = await assignmentsApi.getById(id);
        break;
      case 'savePayment':
        serverRecord = await paymentsApi.getById(id);
        break;
      default:
        return false;
    }

    if (!serverRecord) return false;

    const serverTimeStr = serverRecord.updated_at || serverRecord.created_at;
    if (!serverTimeStr) return false;

    const serverTime = new Date(serverTimeStr).getTime();
    const localTime = new Date(localTimestamp).getTime();

    return !isNaN(serverTime) && !isNaN(localTime) && serverTime > localTime;
  } catch (err) {
    return false;
  }
}

/**
 * Sync all pending offline actions with the backend server
 */
export async function syncPendingActions(onProgress) {
  if (isCurrentlySyncing || !isNetworkAvailable()) {
    return { synced: 0, pending: (await getSyncQueue()).length };
  }

  const queue = await getSyncQueue();
  if (queue.length === 0) return { synced: 0, pending: 0 };

  isCurrentlySyncing = true;
  notifySyncListeners({ type: 'sync_start', total: queue.length });

  let syncedCount = 0;
  // Map of temporary IDs to server IDs (e.g., { "offline_123": "srv_uuid_456" })
  const idMap = {};

  try {
    for (const item of [...queue]) {
      try {
        // Remap any foreign key references that were created offline
        const mappedPayload = { ...item.payload };
        if (mappedPayload.company_id && idMap[mappedPayload.company_id]) {
          mappedPayload.company_id = idMap[mappedPayload.company_id];
        }
        if (mappedPayload.consignment_id && idMap[mappedPayload.consignment_id]) {
          mappedPayload.consignment_id = idMap[mappedPayload.consignment_id];
        }
        if (mappedPayload.surveyor_id && idMap[mappedPayload.surveyor_id]) {
          mappedPayload.surveyor_id = idMap[mappedPayload.surveyor_id];
        }
        if (mappedPayload.head_surveyor_id && idMap[mappedPayload.head_surveyor_id]) {
          mappedPayload.head_surveyor_id = idMap[mappedPayload.head_surveyor_id];
        }

        const isNew = !item.originalId || String(item.originalId).startsWith('offline_');
        let serverRes = null;

        // 1. Conflict Check: Prevent duplicate server records (especially for restored operations)
        if (isNew) {
          const existingDuplicate = await findDuplicateServerRecord(item.actionType, mappedPayload);
          if (existingDuplicate?.id) {
            console.warn(`Prevented duplicate server record for ${item.actionType}: mapping ${item.entityId} to server ID ${existingDuplicate.id}`);
            if (item.entityId) {
              idMap[item.entityId] = existingDuplicate.id;
            }
            await removeFromSyncQueue(item.id);
            syncedCount++;
            notifySyncListeners({
              type: 'conflict_resolved',
              reason: 'duplicate_prevented',
              actionType: item.actionType,
              entityId: item.entityId,
              serverId: existingDuplicate.id,
            });
            if (typeof onProgress === 'function') {
              onProgress({ synced: syncedCount, total: queue.length });
            }
            continue;
          }
        } else {
          // 2. Conflict Check: Prevent overwriting newer server data with stale restored mutations
          const serverIsNewer = await isServerRecordNewer(item.actionType, item.originalId, item.timestamp);
          if (serverIsNewer) {
            console.warn(`Server record is newer than queued mutation for ${item.actionType} (${item.originalId}). Skipping overwrite to protect server integrity.`);
            await removeFromSyncQueue(item.id);
            syncedCount++;
            notifySyncListeners({
              type: 'conflict_resolved',
              reason: 'server_is_newer',
              actionType: item.actionType,
              entityId: item.originalId,
            });
            if (typeof onProgress === 'function') {
              onProgress({ synced: syncedCount, total: queue.length });
            }
            continue;
          }
        }

        switch (item.actionType) {
          case 'saveCompany':
            if (isNew) {
              serverRes = await companiesApi.create(mappedPayload);
            } else {
              serverRes = await companiesApi.update(item.originalId, mappedPayload);
            }
            break;

          case 'saveConsignment':
            if (isNew) {
              serverRes = await consignmentsApi.create(mappedPayload);
            } else {
              serverRes = await consignmentsApi.update(item.originalId, mappedPayload);
            }
            break;

          case 'saveSurveyor':
            if (isNew) {
              serverRes = await surveyorsApi.create(mappedPayload);
            } else {
              serverRes = await surveyorsApi.update(item.originalId, mappedPayload);
            }
            break;

          case 'saveAssignment':
            if (isNew) {
              serverRes = await assignmentsApi.create(mappedPayload);
            } else {
              serverRes = await assignmentsApi.update(item.originalId, mappedPayload);
            }
            break;

          case 'deleteAssignment':
            await assignmentsApi.delete(item.originalId);
            break;

          case 'savePayment':
            if (isNew) {
              serverRes = await paymentsApi.create(mappedPayload);
            } else {
              serverRes = await paymentsApi.update(item.originalId, mappedPayload);
            }
            break;

          case 'saveFeedback':
            serverRes = await feedbackApi.create(mappedPayload);
            break;

          default:
            break;
        }

        // If a new item was created and server returned an ID, record the mapping
        if (serverRes?.id && item.entityId) {
          idMap[item.entityId] = serverRes.id;
        }

        // Remove successfully processed item from queue
        await removeFromSyncQueue(item.id);
        syncedCount++;

        if (typeof onProgress === 'function') {
          onProgress({ synced: syncedCount, total: queue.length });
        }
      } catch (err) {
        console.error('Failed to sync queue item:', item, err);
        // If it's a network error, stop syncing for now until connectivity is stable
        if (err.isNetworkError || !isNetworkAvailable()) {
          break;
        }
        // If it's a 4xx permanent error (bad input/record deleted), drop item to prevent stuck queue
        if (err.status && err.status >= 400 && err.status < 500) {
          await removeFromSyncQueue(item.id);
        }
      }
    }
  } finally {
    isCurrentlySyncing = false;
    const remaining = await getSyncQueue();
    notifySyncListeners({
      type: 'sync_complete',
      synced: syncedCount,
      remaining: remaining.length,
    });
  }

  return { synced: syncedCount, pending: (await getSyncQueue()).length };
}
