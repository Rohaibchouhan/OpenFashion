import { User, Customer } from './user';
import { Product } from './product';
import { AppliedPromo } from './cart';

export interface ApiResponse<T = unknown> {
  success?: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]> | null;
  status?: number;
  token?: string;
  user?: User;
  users?: User[];
  customers?: Customer[];
  product?: Product;
  cart?: {
    appliedPromo?: AppliedPromo;
    [key: string]: unknown;
  };
  kpis?: {
    totalRevenue: number;
    totalOrders: number;
    totalClients: number;
  };
  meta?: {
    total?: number;
    page?: number;
    current_page?: number;
    per_page?: number;
    last_page?: number;
  };
  [key: string]: unknown;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  per_page: number;
  last_page: number;
}

export interface ApiError extends Error {
  status?: number;
  errors?: Record<string, string[]> | null;
}

export interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: BodyInit | Record<string, unknown> | null;
  params?: Record<string, string | number | boolean | undefined>;
  useV1?: boolean;
}
