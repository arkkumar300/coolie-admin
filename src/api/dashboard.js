import api from './index';

export const dashboardAPI = {
  getStats: () => api.get('/admin/dashboard'),
};

export default dashboardAPI;