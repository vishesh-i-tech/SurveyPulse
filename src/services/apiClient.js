const API_BASE = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';

function getAuthToken() {
  try {
    return localStorage.getItem('surveypulse_auth_token') || null;
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem('surveypulse_auth_token', token);
    } else {
      localStorage.removeItem('surveypulse_auth_token');
    }
  } catch (e) {
    console.error('Error saving auth token:', e);
  }
}

export async function apiRequest(endpoint, { method = 'GET', body, headers = {}, retryOn401 = true } = {}) {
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

  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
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
          return await apiRequest(endpoint, { method, body, headers, retryOn401: false });
        }
      } catch {}
    }

    if (!res.ok) {
      const errorMsg = data?.error || (res.status === 500 ? 'Backend server connection error. Please verify the backend is running.' : `Request failed with status ${res.status}`);
      throw new Error(errorMsg);
    }

    return data;
  } catch (err) {
    if (err.message && !err.message.includes('failed with status')) {
      throw err;
    }
    throw new Error('Unable to connect to the backend API server.');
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
    return data;
  },

  async login({ email, password }) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    if (data?.token) setAuthToken(data.token);
    return data;
  },

  async logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {}
    setAuthToken(null);
  },

  async getMe() {
    return await apiRequest('/auth/me');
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
