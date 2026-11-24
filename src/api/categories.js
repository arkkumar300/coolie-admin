import api from './index';

export const categoryAPI = {
  getAll: () => api.get('/categories'),
  getById: (id) => api.get(`/categories/${id}`),
  create: (data) => api.post('/categories', data),
  update: (id, data) => api.put(`/categories/${id}`, data),
  shortUpdate: (id, data) => api.patch(`/categories/${id}/sort-order`, data),
  delete: (id) => api.delete(`/categories/${id}`),
  bulkSort: (data) => api.patch('/categories/bulk-sort', data),
};

export default categoryAPI;