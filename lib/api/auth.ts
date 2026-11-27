import api from './client';
import { ApiResponse, User } from '@/types';

export const authApi = {
  login: async (email: string, password: string, remember = false): Promise<ApiResponse<{ user: User }>> => {
    return api.v1Post('/auth/login', {
      email,
      password,
      remember,
      session_token: api.getSessionToken(),
    });
  },

  register: async (data: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
  }): Promise<ApiResponse<{ user: User }>> => {
    return api.v1Post('/auth/register', {
      ...data,
      session_token: api.getSessionToken(),
    });
  },

  logout: async (): Promise<void> => {
    await api.v1Post('/auth/logout');
  },

  getMe: (): Promise<ApiResponse<{ user: User }>> => api.v1Get('/auth/me'),

  updateProfile: (data: Partial<User>): Promise<ApiResponse<{ user: User }>> =>
    api.v1Put('/auth/profile', data),

  changePassword: (data: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Promise<ApiResponse> => api.v1Put('/auth/password', data),

  forgotPassword: (email: string): Promise<ApiResponse> =>
    api.v1Post('/auth/forgot-password', { email }),

  resetPassword: (data: {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
  }): Promise<ApiResponse> => api.v1Post('/auth/reset-password', data),

  resendVerification: (): Promise<ApiResponse> =>
    api.v1Post('/auth/email/verification-notification'),

  addAddress: (data: Record<string, any>): Promise<ApiResponse> =>
    api.post('/auth/addresses', data),

  setDefaultAddress: (id: string | number): Promise<ApiResponse> =>
    api.put(`/auth/addresses/${id}/default`),

  deleteAddress: (id: string | number): Promise<ApiResponse> =>
    api.del(`/auth/addresses/${id}`),
};

export const adminAuthApi = {
  login: (email: string, password: string, remember = false): Promise<ApiResponse<{ user: User }>> =>
    api.v1Post('/admin/auth/login', { email, password, remember }),

  logout: (): Promise<ApiResponse> => api.v1Post('/admin/auth/logout'),

  getMe: (): Promise<ApiResponse<{ user: User }>> => api.v1Get('/admin/auth/me'),
};
