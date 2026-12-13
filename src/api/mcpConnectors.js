import api from './api';

export const getMcpConnectors = () => api.get('/oauth/tokens/').then((res) => res.data);
export const createScopedApiKey = (payload) => api.post('/oauth/tokens/', payload).then((res) => res.data);
export const revokeMcpToken = (id) => api.delete(`/oauth/tokens/${id}/`).then((res) => res.data);
export const getMcpAuditLogs = (limit = 50) =>
  api.get('/oauth/audit/', { params: { limit } }).then((res) => res.data);
