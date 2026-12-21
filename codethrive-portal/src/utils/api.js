import axios from 'axios';

const getApiUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:5000/api/v1';
  }
  return 'https://codethrive-backend.onrender.com/api/v1';
};

export const getBaseServerUrl = () => {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:5000';
  }
  return 'https://codethrive-backend.onrender.com';
};

const API_URL = getApiUrl();

export const getFileUrl = (fileUrl) => {
  if (!fileUrl) return '#';
  if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) return fileUrl;
  const baseUrl = API_URL.replace('/api/v1', '');
  return `${baseUrl}/${fileUrl.replace(/^\//, '')}`;
};

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Fast in-memory GET response cache + in-flight request deduplication
// Eliminates redundant 2-3s roundtrips when switching pages while staying fresh after any write.
const GET_CACHE_TTL_MS = 25000;
const apiGetCache = new Map();
const inFlightRequests = new Map();

const SKIP_CACHE_PATHS = [
  '/auth/',
  '/notifications',
  '/attendance/today',
  '/health',
];

const shouldCacheRequest = (config) => {
  const method = String(config?.method || 'get').toLowerCase();
  if (method !== 'get') return false;
  if (config?.headers?.['x-no-cache'] || config?.noCache) return false;
  const url = String(config?.url || '');
  return !SKIP_CACHE_PATHS.some((p) => url.includes(p));
};

const getCacheKey = (config) => {
  const url = String(config?.url || '');
  const params = config?.params ? JSON.stringify(config.params) : '';
  const token = (typeof localStorage !== 'undefined' && localStorage.getItem('token')) || '';
  const userScope = token ? token.slice(-12) : 'anon';
  return `${userScope}:${url}?${params}`;
};

export const clearApiCache = (prefix) => {
  if (!prefix) {
    apiGetCache.clear();
    return;
  }
  for (const key of apiGetCache.keys()) {
    if (key.includes(prefix)) {
      apiGetCache.delete(key);
    }
  }
};

// Clear cache whenever user triggers manual global refresh
if (typeof window !== 'undefined') {
  window.addEventListener('cti_global_refresh', () => clearApiCache());
  window.addEventListener('cti_tasks_updated', () => clearApiCache('/tasks'));
  window.addEventListener('cti_payroll_updated', () => clearApiCache('/payroll'));
  window.addEventListener('cti_company_profile_updated', () => clearApiCache('/company'));
}

// Wrap api.get with instant memory cache + in-flight deduplication
const rawGet = api.get.bind(api);
api.get = (url, config = {}) => {
  const mergedConfig = { ...config, method: 'get', url };
  if (!shouldCacheRequest(mergedConfig)) {
    return rawGet(url, config);
  }

  const key = getCacheKey(mergedConfig);
  const cached = apiGetCache.get(key);
  if (cached && Date.now() - cached.ts < GET_CACHE_TTL_MS) {
    // Return cached response immediately (0ms page switch)
    return Promise.resolve(cached.response);
  }

  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const reqPromise = rawGet(url, config)
    .then((response) => {
      apiGetCache.set(key, { ts: Date.now(), response });
      return response;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, reqPromise);
  return reqPromise;
};

// Add a request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const method = String(config.method || 'get').toLowerCase();
    const url = String(config.url || '');
    const isWriteMethod = ['post', 'put', 'patch', 'delete'].includes(method);
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/logout') || url.includes('/auth/admin');
    if (isWriteMethod && !isAuthEndpoint) {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
        const st = String(storedUser?.status || '').toLowerCase();
        if (['inactive', 'suspended', 'blocked'].includes(st)) {
          window.dispatchEvent(new CustomEvent('cti_blocked_action'));
          const blockedError = new Error('Your account has been blocked by Admin. New actions are disabled.');
          blockedError.response = {
            status: 403,
            data: {
              success: false,
              accountBlocked: true,
              message: 'Your account has been blocked by Admin. You can view your records up to your last active session, but new actions are disabled.'
            }
          };
          return Promise.reject(blockedError);
        }
      } catch {}
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor
api.interceptors.response.use(
  (response) => {
    const method = String(response?.config?.method || 'get').toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      // Immediately clear GET cache so mutations show up fresh everywhere
      clearApiCache();
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      const isMock = localStorage.getItem('isMock');
      if (!isMock) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/employee/login';
        }
      } else {
        console.warn('Mock mode: Suppressed 401 Unauthorized redirect');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
