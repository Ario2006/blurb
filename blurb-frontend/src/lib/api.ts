import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Handle token refresh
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

export const videoApi = {
  upload: (file: File, title?: string, onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    formData.append('video', file);
    if (title) formData.append('title', title);
    return api.post('/videos', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
  },
  getAll: (params?: { page?: number; limit?: number }) =>
    api.get('/videos', { params }),
  getOne: (id: string) => api.get(`/videos/${id}`),
  delete: (id: string) => api.delete(`/videos/${id}`),
  transcribe: (id: string, language?: string) =>
    api.post(`/videos/${id}/transcribe`, { language }),
  getTranscriptionStatus: (id: string) =>
    api.get(`/videos/${id}/transcribe/status`),
  exportVideo: (id: string) =>
    api.get(`/videos/${id}/export`, { responseType: 'blob' }),
};

export const captionApi = {
  getAll: (videoId: string) => api.get(`/videos/${videoId}/captions`),
  update: (captionId: string, data: { text?: string; startTime?: number; endTime?: number }) =>
    api.put(`/captions/${captionId}`, data),
  delete: (captionId: string) => api.delete(`/captions/${captionId}`),
};

export default api;
