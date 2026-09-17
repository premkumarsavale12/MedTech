import axios from 'axios';
import toast from 'react-hot-toast';

// ─── Live Backend URL ─────────────────────────────────────────────────────────
// Primary: your live Render.com backend
// Override via .env: VITE_API_URL=http://localhost:5000 for local dev
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://med-soft-backend.onrender.com').replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 30000, // 30 seconds — Render free tier cold starts can be slow
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Attach JWT on every request ──────────────────────────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Global error handler ─────────────────────────────────────────────────────
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      toast.error('Request timed out. Server may be starting up — please try again.');
      return Promise.reject(error);
    }

    const message = error.response?.data?.message || 'Something went wrong. Please try again.';

    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    } else if (error.response?.status === 403) {
      toast.error('Access denied. You do not have permission.');
    } else if (error.response?.status === 500) {
      toast.error('Server error. Please try again later.');
    } else {
      toast.error(message);
    }

    return Promise.reject(error);
  }
);

export default api;
