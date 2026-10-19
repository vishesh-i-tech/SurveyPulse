import { Preferences } from '@capacitor/preferences';
import {
  createBackupPayload,
  executeRestoreWithRollback,
  validateBackupPayload,
  BackupError,
  IntegrityError,
  UnsupportedSchemaError,
} from './backupEngine.js';
import { getSyncQueue, setSyncQueue } from './offlineStorage.js';

export const AUTH_KEY = 'surveypulse_local_auth_v2';
export const DATA_KEY = 'surveypulse_local_db_v2';
export const SETTINGS_KEY = 'surveypulse_app_settings_v2';

const emptyDatabase = {
  headSurveyors: [],
  consignments: [],
  surveyors: [],
  assignments: [],
  hsPayments: [],
  feedback: [],
  attachments: [], // { id, consignmentId, name, dataUrl, timestamp, sizeKb }
};

const defaultSettings = {
  language: 'en', // 'en' | 'hi'
  theme: 'light', // 'light' | 'dark'
  autoLockMinutes: 5,
  uninstallProtection: false,
  lastBackupDate: null,
  tutorialCompleted: false,
};

// ---------------------------------------------------------------------------
const memoryStore = new Map();

export async function getStorageItem(key, fallback = null) {
  try {
    const { value } = await Preferences.get({ key });
    if (value !== null && value !== undefined) {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
  } catch (err) {}

  try {
    const val = localStorage.getItem(key);
    if (val !== null && val !== undefined) return JSON.parse(val);
  } catch {}

  if (memoryStore.has(key)) {
    try {
      return JSON.parse(memoryStore.get(key));
    } catch {
      return memoryStore.get(key);
    }
  }

  return fallback;
}

export async function setStorageItem(key, value) {
  const strVal = typeof value === 'string' ? value : JSON.stringify(value);
  memoryStore.set(key, strVal);
  try {
    await Preferences.set({ key, value: strVal });
  } catch {}
  try {
    localStorage.setItem(key, strVal);
  } catch {}
}

export async function removeStorageItem(key) {
  memoryStore.delete(key);
  try {
    await Preferences.remove({ key });
  } catch {}
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function clearMemoryStore() {
  memoryStore.clear();
}

// ---------------------------------------------------------------------------
// Main Data Load & Save
export async function loadAppData() {
  let data = await getStorageItem(DATA_KEY, null);
  if (!data || !data.consignments) {
    data = JSON.parse(JSON.stringify(emptyDatabase));
    await setStorageItem(DATA_KEY, data);
  } else {
    // Purge mock demo data if previously loaded
    const hasMock = data.headSurveyors?.some(h => h.id === 'hs_1' || h.id === 'hs_2') ||
                    data.consignments?.some(c => c.id === 'c_1' || c.id === 'c_2');
    if (hasMock) {
      data.headSurveyors = (data.headSurveyors || []).filter(h => h.id !== 'hs_1' && h.id !== 'hs_2');
      data.consignments = (data.consignments || []).filter(c => c.id !== 'c_1' && c.id !== 'c_2');
      data.surveyors = (data.surveyors || []).filter(s => s.id !== 's_1' && s.id !== 's_2');
      data.assignments = (data.assignments || []).filter(a => a.id !== 'a_1' && a.id !== 'a_2');
      data.hsPayments = (data.hsPayments || []).filter(p => p.id !== 'pay_1');
      await setStorageItem(DATA_KEY, data);
    }
  }
  return data;
}

export async function resetAppData() {
  const empty = JSON.parse(JSON.stringify(emptyDatabase));
  await saveAppData(empty);
  return empty;
}

export async function saveAppData(data) {
  await setStorageItem(DATA_KEY, data);
  // Also update Android Home-Screen widget data in localStorage/Preferences for native widget
  updateWidgetSnapshot(data);
  return data;
}

// ---------------------------------------------------------------------------
// Snapshot updater for Android Home-Screen Widget
// ---------------------------------------------------------------------------
function updateWidgetSnapshot(data) {
  try {
    const consignments = data.consignments || [];
    const activeJobs = consignments.filter(c => c.status !== 'Completed' && c.status !== 'Closed').length;
    
    // Calculate total pending receivable
    let totalPendingReceivable = 0;
    consignments.forEach(c => {
      const baseCharge = Number(c.agreedCharge) || 0;
      const additional = (c.additionalCharges || []).reduce((acc, a) => acc + (Number(a.amount) || 0), 0);
      const totalCharge = baseCharge + additional;
      const received = (data.hsPayments || [])
        .filter(p => p.consignmentId === c.id)
        .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
      totalPendingReceivable += Math.max(0, totalCharge - received);
    });

    const widgetData = {
      pendingCollection: totalPendingReceivable,
      activeJobs,
      totalJobs: consignments.length,
      updatedAt: new Date().toISOString(),
    };
    setStorageItem('surveypulse_widget_snapshot', widgetData);
  } catch (err) {
    console.warn('Failed to update widget snapshot:', err);
  }
}

// ---------------------------------------------------------------------------
// Settings Management
// ---------------------------------------------------------------------------
export async function loadSettings() {
  const s = await getStorageItem(SETTINGS_KEY, defaultSettings);
  return { ...defaultSettings, ...(s || {}) };
}

export async function saveSettings(settings) {
  await setStorageItem(SETTINGS_KEY, settings);
  return settings;
}

// ---------------------------------------------------------------------------
// Local Auth Management (Mobile Number + Hashed PIN)
// ---------------------------------------------------------------------------
export const LEGACY_AUTH_KEYS = [
  'surveypulse_local_auth',
  'surveypulse_auth',
  'surveypulse_user',
  'surveypulse_local_auth_v1',
  'surveypulse_user_auth',
  'surveypulse_auth_user',
];

export function normalizeAuthRecord(raw) {
  if (!raw) return null;
  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== 'object') return null;

  // Extract user info cleanly whether flat or nested
  const rawUser = data.user || data;
  const rawMobile = rawUser.mobile || rawUser.phoneNumber || rawUser.phone || '';
  const cleanMobile = String(rawMobile).trim().replace(/\D/g, '');
  const userName = String(rawUser.name || rawUser.fullName || 'Surveyor').trim();

  const hashedPin = data.hashedPin || data.pinHash || data.passwordHash || null;
  const pin = data.pin ? String(data.pin).trim() : null;

  // An account must have at least a hashedPin or pin
  if (!hashedPin && !pin) {
    return null;
  }

  return {
    user: {
      name: userName || 'Surveyor',
      mobile: cleanMobile,
      registeredAt: rawUser.registeredAt || rawUser.createdAt || new Date().toISOString(),
    },
    hashedPin,
    pin,
    securityQuestion: data.securityQuestion || 'What is your birthplace?',
    securityAnswer: data.securityAnswer ? String(data.securityAnswer).trim().toLowerCase() : '',
  };
}

export async function loadLocalAuth() {
  // 1. Try primary AUTH_KEY first
  const primary = await getStorageItem(AUTH_KEY, null);
  if (primary) {
    const normalized = normalizeAuthRecord(primary);
    if (normalized) return normalized;
  }

  // 2. Fall back to all known legacy auth keys to preserve existing accounts
  for (const legacyKey of LEGACY_AUTH_KEYS) {
    const legacyItem = await getStorageItem(legacyKey, null);
    if (legacyItem) {
      const normalized = normalizeAuthRecord(legacyItem);
      if (normalized) {
        // Forward migrate to primary AUTH_KEY so future loads are immediate
        try {
          await setStorageItem(AUTH_KEY, normalized);
        } catch {}
        return normalized;
      }
    }
  }

  return null;
}

export async function saveLocalAuth(authData) {
  const normalized = normalizeAuthRecord(authData) || authData;
  await setStorageItem(AUTH_KEY, normalized);
  return normalized;
}

// ---------------------------------------------------------------------------
// Specific Entity CRUD helpers
// ---------------------------------------------------------------------------
const uid = () => Math.random().toString(36).slice(2, 10);

export async function saveConsignment(item) {
  const data = await loadAppData();
  const id = item.id || uid();
  const existingIdx = data.consignments.findIndex(c => c.id === id);
  const updatedItem = { ...item, id, updatedAt: new Date().toISOString() };
  
  if (existingIdx >= 0) {
    data.consignments[existingIdx] = updatedItem;
  } else {
    data.consignments.unshift({ ...updatedItem, createdAt: new Date().toISOString() });
  }
  await saveAppData(data);
  return updatedItem;
}

export async function deleteConsignment(id) {
  const data = await loadAppData();
  data.consignments = data.consignments.filter(c => c.id !== id);
  data.assignments = data.assignments.filter(a => a.consignmentId !== id);
  data.hsPayments = data.hsPayments.filter(p => p.consignmentId !== id);
  data.attachments = data.attachments.filter(at => at.consignmentId !== id);
  await saveAppData(data);
  return true;
}

export async function saveCompany(item) {
  const data = await loadAppData();
  const id = item.id || uid();
  const existingIdx = data.headSurveyors.findIndex(h => h.id === id);
  const updatedItem = { ...item, id };
  if (existingIdx >= 0) {
    data.headSurveyors[existingIdx] = updatedItem;
  } else {
    data.headSurveyors.push(updatedItem);
  }
  await saveAppData(data);
  return updatedItem;
}

export async function deleteCompany(id) {
  const data = await loadAppData();
  data.headSurveyors = data.headSurveyors.filter(h => h.id !== id);
  await saveAppData(data);
  return true;
}

export async function saveSurveyor(item) {
  const data = await loadAppData();
  const id = item.id || uid();
  const existingIdx = data.surveyors.findIndex(s => s.id === id);
  const updatedItem = { ...item, id };
  if (existingIdx >= 0) {
    data.surveyors[existingIdx] = updatedItem;
  } else {
    data.surveyors.push(updatedItem);
  }
  await saveAppData(data);
  return updatedItem;
}

export async function deleteSurveyor(id) {
  const data = await loadAppData();
  data.surveyors = data.surveyors.filter(s => s.id !== id);
  await saveAppData(data);
  return true;
}

export async function saveAssignment(item) {
  const data = await loadAppData();
  const id = item.id || uid();
  const existingIdx = data.assignments.findIndex(a => a.id === id);
  const updatedItem = { ...item, id };
  if (existingIdx >= 0) {
    data.assignments[existingIdx] = updatedItem;
  } else {
    data.assignments.push(updatedItem);
  }
  await saveAppData(data);
  return updatedItem;
}

export async function deleteAssignment(id) {
  const data = await loadAppData();
  data.assignments = data.assignments.filter(a => a.id !== id);
  await saveAppData(data);
  return true;
}

export async function savePayment(item) {
  const data = await loadAppData();
  const id = item.id || uid();
  const existingIdx = data.hsPayments.findIndex(p => p.id === id);
  const updatedItem = { ...item, id };
  if (existingIdx >= 0) {
    data.hsPayments[existingIdx] = updatedItem;
  } else {
    data.hsPayments.unshift(updatedItem);
  }
  await saveAppData(data);
  return updatedItem;
}

export async function saveFeedback(item) {
  const data = await loadAppData();
  const newFeedback = {
    id: uid(),
    date: new Date().toISOString(),
    ...item
  };
  data.feedback = data.feedback || [];
  data.feedback.push(newFeedback);
  await saveAppData(data);
  return newFeedback;
}

export async function saveAttachment(item) {
  const data = await loadAppData();
  data.attachments = data.attachments || [];
  const id = item.id || uid();
  const newAttachment = {
    id,
    consignmentId: item.consignmentId,
    name: item.name || 'Inspection Photo',
    dataUrl: item.dataUrl,
    sizeKb: item.sizeKb || Math.round((item.dataUrl?.length || 0) * 0.75 / 1024),
    timestamp: new Date().toISOString(),
  };
  data.attachments.push(newAttachment);
  await saveAppData(data);
  return newAttachment;
}

export async function deleteAttachment(id) {
  const data = await loadAppData();
  data.attachments = (data.attachments || []).filter(a => a.id !== id);
  await saveAppData(data);
  return true;
}

// ---------------------------------------------------------------------------
// Storage Statistics & Cache Manager
// ---------------------------------------------------------------------------
export async function getStorageStats() {
  const data = await loadAppData();
  const jsonStr = JSON.stringify(data);
  const totalBytes = new Blob([jsonStr]).size;
  const totalKb = (totalBytes / 1024).toFixed(1);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);

  return {
    totalKb,
    totalMb,
    consignmentsCount: (data.consignments || []).length,
    surveyorsCount: (data.surveyors || []).length,
    companiesCount: (data.headSurveyors || []).length,
    photosCount: (data.attachments || []).length,
  };
}

export async function clearCacheData() {
  try {
    sessionStorage.clear();
    // Keep local DB and auth intact, only clear temp keys
    localStorage.removeItem('surveypulse_temp_cache');
    localStorage.removeItem('surveypulse_sync_queue');
    return true;
  } catch (err) {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Hardened Backup & Restore Engine with SHA-256 Checksum & Rollback
export const appStorageAdapter = {
  loadAppData,
  saveAppData,
  loadSettings,
  saveSettings,
  loadLocalAuth,
  getSyncQueue: async () => {
    try {
      return await getSyncQueue();
    } catch {
      return [];
    }
  },
  saveSyncQueue: async (q) => {
    try {
      await setSyncQueue(q);
    } catch {}
  },
  setSnapshot: async (key, val) => {
    await setStorageItem(key, val);
  },
  removeSnapshot: async (key) => {
    try {
      await Preferences.remove({ key });
    } catch {}
    try {
      localStorage.removeItem(key);
    } catch {}
  },
};

const backupStorageAdapter = appStorageAdapter;


export async function generateBackupPayload() {
  const data = await loadAppData();
  const settings = await loadSettings();
  const auth = await loadLocalAuth();
  let syncQueue = [];
  try {
    syncQueue = await getSyncQueue();
  } catch {}

  return await createBackupPayload({ data, settings, auth, syncQueue });
}

export async function restoreFromBackupPayload(payload) {
  return await executeRestoreWithRollback(payload, backupStorageAdapter);
}

export {
  validateBackupPayload,
  BackupError,
  IntegrityError,
  UnsupportedSchemaError,
};


// ---------------------------------------------------------------------------
// CSV Export Generators
// ---------------------------------------------------------------------------
export function generateConsignmentsCSV(data) {
  const rows = [
    ['Ref ID', 'Received Date', 'Company', 'Product', 'Location', 'State', 'Insured Name', 'Contact', 'Agreed Charge', 'Status', 'Remarks'],
  ];

  (data.consignments || []).forEach(c => {
    const comp = (data.headSurveyors || []).find(h => h.id === c.headSurveyorId);
    rows.push([
      `"${c.refId || ''}"`,
      `"${c.receivedDate || ''}"`,
      `"${comp?.name || ''}"`,
      `"${c.product || ''}"`,
      `"${c.location || ''}"`,
      `"${c.state || ''}"`,
      `"${c.insuredName || ''}"`,
      `"${c.contactNumber || ''}"`,
      Number(c.agreedCharge) || 0,
      `"${c.status || ''}"`,
      `"${(c.remarks || '').replace(/"/g, '""')}"`,
    ]);
  });

  return rows.map(r => r.join(',')).join('\n');
}


