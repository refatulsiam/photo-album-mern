import axios from 'axios';

// Vercel: relative /api (same origin). Local dev: Vite proxies /api to :5000.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.response.use(
  (r) => r,
  (e) => {
    const msg = e.response?.data?.error || e.message || 'নেটওয়ার্ক সমস্যা হয়েছে';
    const err = new Error(msg);
    err.status = e.response?.status;
    err.data = e.response?.data;
    return Promise.reject(err);
  },
);

export const ADMIN_TOKEN_KEY = 'our-story-admin-token';

export function authHeaders(token) {
  return token ? { Authorization: 'Bearer ' + token } : {};
}

export default api;
