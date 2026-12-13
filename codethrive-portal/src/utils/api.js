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

export const clearApiCache = () => {
  // Safe no-op for backward compatibility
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
