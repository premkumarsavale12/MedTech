import axios from 'axios';
import { showError } from './swal';

const defaultApiUrl = typeof window !== 'undefined' && window.location.hostname === 'localhost'
  ? 'http://localhost:5000'
  : 'https://medtech-backend-z96r.onrender.com';

const API_BASE_URL = (import.meta.env.VITE_API_URL || defaultApiUrl).replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 180000, 
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      if (!error.config?.skipErrorAlert) {
        showError('Request timed out', 'Server may be starting up — please try again.');
      }
      return Promise.reject(error);
    }

    const message = error.response?.data?.message || 'Something went wrong. Please try again.';

    const isLoginRequest = error.config?.url?.endsWith('/auth/login');

    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    } else if (!error.config?.skipErrorAlert) {
      if (error.response?.status === 403) {
        showError('Access denied', 'You do not have permission.');
      } else if (error.response?.status === 500) {
        showError('Server error', message !== 'Something went wrong. Please try again.' ? message : 'Server error. Please try again later.');
      } else {
        showError('Request failed', message);
      }
    }

    return Promise.reject(error);
  }
);
export default api;