/* ============================================================
   Thin Fetch wrapper + token storage.
   Every call attaches the JWT from localStorage and normalises errors.
   ============================================================ */

const { API_URL, TOKEN_KEY, USER_KEY } = window.APP_CONFIG;

const Auth = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY)) || null;
    } catch {
      return null;
    }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  isLoggedIn() {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },
  /** Send anyone without a token back to the login page. */
  requireLogin() {
    if (!this.isLoggedIn()) {
      window.location.replace('index.html');
      return false;
    }
    return true;
  },
  logout() {
    this.clear();
    window.location.replace('index.html');
  },
};

/** Error carrying the HTTP status and any per-field messages. */
class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors || [];
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && Auth.token) headers.Authorization = `Bearer ${Auth.token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0);
  }

  // 204 or an empty body
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};

  if (!res.ok) {
    // An expired or tampered token means the session is over.
    if (res.status === 401 && Auth.isLoggedIn()) {
      Auth.clear();
      window.location.replace('index.html?expired=1');
    }
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status, data.errors);
  }

  return data;
}

/* ---------- endpoint helpers ---------- */

const API = {
  signup: (payload) => request('/auth/signup', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => request('/auth/me'),

  listTasks: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== 'all' && v != null)
    ).toString();
    return request(`/tasks${qs ? `?${qs}` : ''}`);
  },
  stats: () => request('/tasks/stats'),
  createTask: (payload) => request('/tasks', { method: 'POST', body: payload }),
  updateTask: (id, payload) => request(`/tasks/${id}`, { method: 'PUT', body: payload }),
  toggleTask: (id) => request(`/tasks/${id}/toggle`, { method: 'PATCH' }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};

window.API = API;
window.Auth = Auth;
window.ApiError = ApiError;
