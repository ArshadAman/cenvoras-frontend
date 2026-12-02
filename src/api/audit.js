import api from './api';

export const getAuditLogs = (params = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  return api.get('/audit/logs/', { params: clean }).then((res) => res.data);
};

export const getAuditLogFacets = () =>
  api.get('/audit/logs/facets/').then((res) => res.data);
