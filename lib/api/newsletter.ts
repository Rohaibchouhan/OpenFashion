import api from './client';
import { ApiResponse } from '@/types';

export const newsletterApi = {
  subscribe: (email: string): Promise<ApiResponse<{ emailDelivery: string }>> =>
    api.v1Post('/newsletter/subscribe', { email }),

  confirm: (token: string): Promise<ApiResponse<{ status: string }>> =>
    api.v1Get('/newsletter/confirm', { token }),

  unsubscribe: (token: string): Promise<ApiResponse<{ status: string }>> =>
    api.v1Post('/newsletter/unsubscribe', { token }),
};
