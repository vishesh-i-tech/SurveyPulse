import { getStoredToken, setStoredToken, getStoredUser, setStoredUser } from './offlineStorage.js';

// Configurable API base URL: defaults to '/api' for web & vite proxy, or absolute URL for standalone mobile APK
const envApiUrl = typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL ? import.meta.env.VITE_API_URL : '';
const API_BASE = envApiUrl ? `${envApiUrl.replace(/\/+$/, '')}/api` : '/api';

export class NetworkError extends Error {
  constructor(message = 'Network error: unable to connect to server') {
    super(message);
    this.name = 'NetworkError';
    this.isNetworkError = true;
  }
}

let inMemoryToken = null;

// Initialize token from storage
getStoredToken().then(t => {
  if (t) inMemoryToken = t;
});

export function getAuthToken() {
  if (inMemoryToken) return inMemoryToken;
  try {
    const local = localStorage.getItem('surveypulse_auth_token');
    if (local) {
      inMemoryToken = local;
      return local;
    }
  } catch {}
  return null;
}

export function setAuthToken(token) {
  inMemoryToken = token || null;
  setStoredToken(token);
}

export async function apiRequest(endpoint, { method = 'GET', body, headers = {}, retryOn401 = true, timeoutMs = 8000 } = {}) {
  const token = getAuthToken();
  const config = {
    method,
    credentials: 'include', // Automatically send & receive HTTP-only secure cookies
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...headers,
    },
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  // Setup timeout controller to prevent hanging offline requests
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  config.signal = controller.signal;

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    clearTimeout(timeoutId);
    const data = await res.json().catch(() => ({}));

    // Auto-refresh token if 401 expired
    if (res.status === 401 && retryOn401 && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
      try {
        const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        const refreshData = await refreshRes.json().catch(() => ({}));
        if (refreshRes.ok && refreshData.token) {
          setAuthToken(refreshData.token);
          // Retry original request once
          return await apiRequest(endpoint, { method, body, headers, retryOn401: false, timeoutMs });
        }
      } catch {}
    }

    if (!res.ok) {
      const errorMsg = data?.error || (res.status === 500 ? 'Backend server connection error.' : `Request failed with status ${res.status}`);
      const err = new Error(errorMsg);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    // If it's an abort error or standard fetch connection error, wrap as NetworkError
    if (err.name === 'AbortError' || err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError') || !window.navigator.onLine) {
      throw new NetworkError('Unable to connect to the backend server. You appear to be offline.');
    }
    if (err.status) {
      throw err;
    }
    throw new NetworkError(err.message || 'Unable to connect to backend server.');
  }
}

// -------------------------------------------------------------
// Auth API Endpoints
// -------------------------------------------------------------
export const authApi = {
  async register({ name, email, password, confirmPassword, role }) {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password, confirmPassword, role },
    });
    if (data?.token) setAuthToken(data.token);
    if (data?.user) setStoredUser(data.user);
    return data;
  },

  async login({ email, password }) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    if (data?.token) setAuthToken(data.token);
    if (data?.user) setStoredUser(data.user);
    return data;
  },

  async logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {}
    setAuthToken(null);
    setStoredUser(null);
  },

  async getMe() {
    try {
      const data = await apiRequest('/auth/me');
      if (data?.user) setStoredUser(data.user);
      return data;
    } catch (err) {
      // If offline, check if we have a stored user session
      if (err.isNetworkError) {
        const storedUser = await getStoredUser();
        if (storedUser) {
          return { user: storedUser, offline: true };
        }
      }
      throw err;
    }
  },

  async forgotPassword(email) {
    return await apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  },

  async resetPassword({ password, confirmPassword }) {
    return await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { password, confirmPassword },
    });
  },

  async refresh() {
    return await apiRequest('/auth/refresh', { method: 'POST' });
  },
};

// -------------------------------------------------------------
// Resources API Endpoints
// -------------------------------------------------------------
export const companiesApi = {
  getAll: () => apiRequest('/companies'),
  getById: (id) => apiRequest(`/companies/${id}`),
  create: (data) => apiRequest('/companies', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/companies/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/companies/${id}`, { method: 'DELETE' }),
};

export const consignmentsApi = {
  getAll: () => apiRequest('/consignments'),
  getById: (id) => apiRequest(`/consignments/${id}`),
  create: (data) => apiRequest('/consignments', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/consignments/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/consignments/${id}`, { method: 'DELETE' }),
};

export const surveyorsApi = {
  getAll: () => apiRequest('/surveyors'),
  getById: (id) => apiRequest(`/surveyors/${id}`),
  create: (data) => apiRequest('/surveyors', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/surveyors/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/surveyors/${id}`, { method: 'DELETE' }),
};

export const assignmentsApi = {
  getAll: () => apiRequest('/assignments'),
  getById: (id) => apiRequest(`/assignments/${id}`),
  create: (data) => apiRequest('/assignments', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/assignments/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/assignments/${id}`, { method: 'DELETE' }),
};

export const paymentsApi = {
  getAll: () => apiRequest('/payments'),
  getById: (id) => apiRequest(`/payments/${id}`),
  create: (data) => apiRequest('/payments', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/payments/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/payments/${id}`, { method: 'DELETE' }),
};

export const visitsApi = {
  getAll: () => apiRequest('/visits'),
  getById: (id) => apiRequest(`/visits/${id}`),
  create: (data) => apiRequest('/visits', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/visits/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/visits/${id}`, { method: 'DELETE' }),
};

export const feedbackApi = {
  getAll: () => apiRequest('/feedback'),
  getById: (id) => apiRequest(`/feedback/${id}`),
  create: (data) => apiRequest('/feedback', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/feedback/${id}`, { method: 'PUT', body: data }),
  delete: (id) => apiRequest(`/feedback/${id}`, { method: 'DELETE' }),
};
