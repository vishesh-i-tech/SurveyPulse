import { Preferences } from '@capacitor/preferences';

const DATA_CACHE_PREFIX = 'surveypulse_data_cache_';
const SYNC_QUEUE_KEY = 'surveypulse_sync_queue';
const AUTH_TOKEN_KEY = 'surveypulse_auth_token';
const AUTH_USER_KEY = 'surveypulse_auth_user';

/**
 * Universal key-value storage wrapper
 * Uses Capacitor Preferences (Native SharedPreferences on Android) with automatic fallback to localStorage
 */
export async function storageGet(key, defaultValue = null) {
  try {
    const { value } = await Preferences.get({ key });
    if (value !== null && value !== undefined) {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
  } catch (err) {
    // Fallback to localStorage if Capacitor Preferences fails
    try {
      const val = localStorage.getItem(key);
      if (val !== null) {
        try {
          return JSON.parse(val);
        } catch {
          return val;
        }
      }
    } catch {}
  }
  return defaultValue;
}

export async function storageSet(key, value) {
  const strVal = typeof value === 'string' ? value : JSON.stringify(value);
  try {
    await Preferences.set({ key, value: strVal });
  } catch (err) {
    // Fallback
    try {
      localStorage.setItem(key, strVal);
    } catch {}
  }
  // Mirror to localStorage synchronously for immediate browser reads
  try {
    localStorage.setItem(key, strVal);
  } catch {}
}

export async function storageRemove(key) {
  try {
    await Preferences.remove({ key });
  } catch (err) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  try {
    localStorage.removeItem(key);
  } catch {}
}

// -------------------------------------------------------------
// Auth Token & User Caching
// -------------------------------------------------------------
export async function getStoredToken() {
  return await storageGet(AUTH_TOKEN_KEY, null);
}

export async function setStoredToken(token) {
  if (token) {
    await storageSet(AUTH_TOKEN_KEY, token);
  } else {
    await storageRemove(AUTH_TOKEN_KEY);
  }
}

export async function getStoredUser() {
  return await storageGet(AUTH_USER_KEY, null);
}

export async function setStoredUser(user) {
  if (user) {
    await storageSet(AUTH_USER_KEY, user);
  } else {
    await storageRemove(AUTH_USER_KEY);
  }
}

// -------------------------------------------------------------
// Data Cache Storage (Scoped to current user)
// -------------------------------------------------------------
export async function getCachedUserData(userId) {
  const key = `${DATA_CACHE_PREFIX}${userId || 'anonymous'}`;
  return await storageGet(key, null);
}

export async function setCachedUserData(userId, data) {
  const key = `${DATA_CACHE_PREFIX}${userId || 'anonymous'}`;
  await storageSet(key, data);
}

// -------------------------------------------------------------
// Offline Action Queue Storage
// -------------------------------------------------------------
export async function getSyncQueue() {
  const queue = await storageGet(SYNC_QUEUE_KEY, []);
  return Array.isArray(queue) ? queue : [];
}

export async function addToSyncQueue(item) {
  const queue = await getSyncQueue();
  const queueItem = {
    id: `queue_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...item,
  };
  queue.push(queueItem);
  await storageSet(SYNC_QUEUE_KEY, queue);
  return queueItem;
}

export async function removeFromSyncQueue(queueId) {
  const queue = await getSyncQueue();
  const updated = queue.filter(q => q.id !== queueId);
  await storageSet(SYNC_QUEUE_KEY, updated);
  return updated;
}

export async function setSyncQueue(queue) {
  await storageSet(SYNC_QUEUE_KEY, Array.isArray(queue) ? queue : []);
}

export async function clearSyncQueue() {
  await storageSet(SYNC_QUEUE_KEY, []);
}

