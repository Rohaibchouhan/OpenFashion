/**
 * VELORA API Client
 * Seamlessly interfaces with the Laravel REST API backend.
 */

import { ApiResponse, ApiError, RequestOptions } from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

class ApiClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('velora_token');
  }

  setToken(token: string | null): void {
    if (typeof window === 'undefined') return;
    if (token) {
      localStorage.setItem('velora_token', token);
    } else {
      localStorage.removeItem('velora_token');
    }
  }

  getSessionToken(): string {
    if (typeof window === 'undefined') return '';
    let token = localStorage.getItem('velora_session_token');
    if (!token) {
      token = 'sess_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      localStorage.setItem('velora_session_token', token);
    }
    return token;
  }

  async request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const token = this.getToken();
    const sessionToken = this.getSessionToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Session-Token': sessionToken,
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config: RequestInit = {
      method: options.method || 'GET',
      headers,
    };

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      config.body = JSON.stringify(options.body);
    } else if (options.body) {
      config.body = options.body;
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
      console.warn(`[API Error: ${options.method || 'GET'} ${endpoint}]`, err.message);
      throw err;
    }
  }

  get<T = any>(endpoint: string, params: Record<string, any> = {}): Promise<T> {
    const query = new URLSearchParams(
      Object.entries(params).filter(([_, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    const url = query ? `${endpoint}?${query}` : endpoint;
    return this.request<T>(url, { method: 'GET' });
  }

  post<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'POST', body });
  }

  put<T = any>(endpoint: string, body: any = {}): Promise<T> {
    return this.request<T>(endpoint, { method: 'PUT', body });
  }

  del<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const api = new ApiClient();
export default api;
