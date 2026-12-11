import api, { ADMIN_TOKEN_KEY } from './api.js';

export const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];

export function bnDate(d) {
  if (!d) return '';
  try {
    return new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return ''; }
}

export function bnNum(n) {
  return (Number(n) || 0).toLocaleString('bn-BD');
}

export async function fetchPhotos(year, q, page = 1) {
  const params = new URLSearchParams({ page: String(page), limit: '30' });
  if (year) params.set('year', String(year));
  if (q) params.set('q', q);
  const { data } = await api.get('/photos?' + params.toString());
  return data;
}

export async function fetchYears() {
  const { data } = await api.get('/photos/years');
  return data.years && data.years.length ? data.years : YEARS;
}

export function adminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function setAdminToken(t) {
  if (t) localStorage.setItem(ADMIN_TOKEN_KEY, t);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}
