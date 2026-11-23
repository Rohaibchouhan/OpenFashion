export interface ApiResponse<T = any> {
  success?: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]> | null;
  status?: number;
  token?: string;
  user?: any;
  users?: any[];
  customers?: any[];
  cart?: any;
  kpis?: any;
  meta?: {
    total?: number;
    page?: number;
    per_page?: number;
    last_page?: number;
  };
  [key: string]: any;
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
  body?: any;
  params?: Record<string, any>;
}
