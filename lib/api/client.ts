/**
 * VELORA API Client
 * Uses Laravel Sanctum cookie-based SPA authentication (HttpOnly session + CSRF).
 * Never stores authentication tokens in localStorage.
 */

import { ApiError, RequestOptions } from '@/types';

const API_V1_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');
const BACKEND_ORIGIN = API_V1_BASE_URL.replace(/\/api(\/v1)?$/, '');
const LEGACY_API_BASE_URL = `${BACKEND_ORIGIN}/api`;

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

class ApiClient {
  private v1BaseUrl: string;
  private legacyBaseUrl: string;
  private backendOrigin: string;

  constructor() {
    this.v1BaseUrl = API_V1_BASE_URL;
    this.backendOrigin = BACKEND_ORIGIN;
    this.legacyBaseUrl = LEGACY_API_BASE_URL;
  }

  getSessionToken(): string {
    if (typeof window === 'undefined') return '';
    let token = localStorage.getItem('velora_session_token');
    if (!token || token.length < 32) {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(32);
        crypto.getRandomValues(bytes);
        token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      } else {
        token = 'sess_' + Math.random().toString(36).substring(2) + Date.now().toString(36) + Math.random().toString(36).substring(2);
      }
      localStorage.setItem('velora_session_token', token);
    }
    return token;
  }

  setSessionToken(token: string): void {
    if (typeof window === 'undefined' || !token) return;
    localStorage.setItem('velora_session_token', token);
  }

  async ensureCsrfCookie(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (getCookie('XSRF-TOKEN')) return;

    await fetch(`${this.backendOrigin}/sanctum/csrf-cookie`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    });
  }

  async request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const base = options.useV1 ? this.v1BaseUrl : this.legacyBaseUrl;
    const url = `${base}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const method = (options.method || 'GET').toUpperCase();
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);

    if (isMutating && options.useV1) {
      await this.ensureCsrfCookie().catch(() => undefined);
    }

    const xsrfToken = getCookie('XSRF-TOKEN');
    const sessionToken = this.getSessionToken();
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(sessionToken ? { 'X-Session-Token': sessionToken } : {}),
      ...(xsrfToken ? { 'X-XSRF-TOKEN': xsrfToken } : {}),
      ...options.headers,
    };

    const config: RequestInit = {
      method,
      headers,
      credentials: 'include',
    };

    if (options.body && typeof options.body === 'object' && !isFormData) {
      config.body = JSON.stringify(options.body);
    } else if (options.body) {
      config.body = options.body as BodyInit;
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data.message || `HTTP error ${response.status}`) as ApiError;
        error.status = response.status;
        error.errors = data.errors || null;
        throw error;
      }

      return data as T;
    } catch (err: any) {
      if (err?.status !== 401) {
        console.warn(`[API Error: ${method} ${endpoint}]`, err.message);
      }
      throw err;
    }
  }

  private buildUrlWithParams(endpoint: string, params: Record<string, any> = {}): string {
    const query = new URLSearchParams(
      Object.entries(params).filter(([_, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return query ? `${endpoint}?${query}` : endpoint;
  }

  // Legacy /api/* helpers (used by Phase 3+ modules until migrated to v1)
  get<T = any>(endpoint: string, params: Record<string, any> = {}): Promise<T> {
    return this.request<T>(this.buildUrlWithParams(endpoint, params), { method: 'GET', useV1: false });
  }

  post<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'POST', body, useV1: false });
  }

  put<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'PUT', body, useV1: false });
  }

  del<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE', useV1: false });
  }

  // Versioned /api/v1/* helpers
  v1Get<T = any>(endpoint: string, params: Record<string, any> = {}): Promise<T> {
    return this.request<T>(this.buildUrlWithParams(endpoint, params), { method: 'GET', useV1: true });
  }

  v1Post<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'POST', body, useV1: true });
  }

  v1Put<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'PUT', body, useV1: true });
  }

  v1Patch<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'PATCH', body, useV1: true });
  }

  v1Del<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE', useV1: true });
  }
}

export const api = new ApiClient();
export default api;
