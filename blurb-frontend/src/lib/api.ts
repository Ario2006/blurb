import axios from 'axios';

const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';
const API_URL = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  signup: (data: { email: string; password: string; name?: string }) =>
    api.post('/auth/signup', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  logout: (refreshToken: string) =>
    api.post('/auth/logout', { refreshToken }),
  getMe: () => api.get('/auth/me'),
};

export const captionApi = {
  update: (captionId: string, data: { text?: string; startTime?: number; endTime?: number }) =>
    api.put(`/captions/${captionId}`, data),
  delete: (captionId: string) => api.delete(`/captions/${captionId}`),
};

export const youtubeApi = {
  addVideo: (url: string, language?: string) =>
    api.post('/youtube', { url, language }),
  getAll: (params?: { page?: number; limit?: number; search?: string }) =>
    api.get('/youtube', { params }),
  getOne: (id: string) => api.get(`/youtube/${id}`),
  delete: (id: string) => api.delete(`/youtube/${id}`),
  validate: (url: string) => api.post('/youtube/validate', { url }),
  getModes: () => api.get('/youtube/modes'),
  transform: (id: string, mode: string) =>
    api.post(`/youtube/${id}/transform`, { mode }),
  refetch: (id: string, language?: string) =>
    api.post(`/youtube/${id}/refetch`, { language }),
  getSummary: (id: string) => api.get(`/youtube/${id}/summary`),
};

export default api;
