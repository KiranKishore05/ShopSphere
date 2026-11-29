import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1',
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  }
});

// Request Interceptor to attach Authorization Bearer header for cross-domain auth
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('shopsphere_auth_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response Interceptor for Error Normalization
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // If unauthorized and session expired, clear stored token
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const url = error.config?.url || '';
      // Clear token when session validation fails
      if (url.includes('/auth/me')) {
        localStorage.removeItem('shopsphere_auth_token');
      }
    }
    const errorPayload = error.response?.data?.error || {
      code: 'NETWORK_ERROR',
      message: error.message || 'Unable to connect to the ShopSphere server.',
      details: []
    };
    if (error.response?.status) {
      errorPayload.status = error.response.status;
    }
    return Promise.reject(errorPayload);
  }
);

export default api;
