import api from './client';
import { ApiResponse, User } from '@/types';

export const authApi = {
  login: async (email: string, password: string): Promise<ApiResponse> => {
    const res = await api.post('/auth/login', {
      email,
      password,
      session_token: api.getSessionToken(),
    });
    if (res.token) {
      api.setToken(res.token);
    }
    return res;
  },

  register: async (data: Record<string, any>): Promise<ApiResponse> => {
    const res = await api.post('/auth/register', {
      ...data,
      session_token: api.getSessionToken(),
    });
    if (res.token) {
      api.setToken(res.token);
    }
    return res;
  },

  logout: async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } finally {
      api.setToken(null);
    }
  },

  getMe: (): Promise<ApiResponse<{ user: User }>> => api.get('/auth/me'),

  updateProfile: (data: Partial<User>): Promise<ApiResponse<{ user: User }>> =>
    api.put('/auth/profile', data),

  addAddress: (data: Record<string, any>): Promise<ApiResponse> =>
    api.post('/auth/addresses', data),

  setDefaultAddress: (id: string | number): Promise<ApiResponse> =>
    api.put(`/auth/addresses/${id}/default`),

  deleteAddress: (id: string | number): Promise<ApiResponse> =>
    api.del(`/auth/addresses/${id}`),
};
