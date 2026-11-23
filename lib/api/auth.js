import api from './client';

export const authApi = {
  login: async (email, password) => {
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

  register: async (data) => {
    const res = await api.post('/auth/register', {
      ...data,
      session_token: api.getSessionToken(),
    });
    if (res.token) {
      api.setToken(res.token);
    }
    return res;
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      api.setToken(null);
    }
  },

  getMe: () => api.get('/auth/me'),

  updateProfile: (data) => api.put('/auth/profile', data),

  addAddress: (data) => api.post('/auth/addresses', data),

  setDefaultAddress: (id) => api.put(`/auth/addresses/${id}/default`),

  deleteAddress: (id) => api.del(`/auth/addresses/${id}`),
};
