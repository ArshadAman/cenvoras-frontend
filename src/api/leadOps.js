import api from './api';

export const leadOpsApi = {
  // Employee Portal & Access Check
  getMyLeadOps: () => api.get('/lead-ops/my-portal/'),

  // Employee Groups
  getGroups: (params) => api.get('/lead-ops/groups/', { params }),
  getGroup: (id) => api.get(`/lead-ops/groups/${id}/`),
  createGroup: (data) => api.post('/lead-ops/groups/', data),
  updateGroup: (id, data) => api.patch(`/lead-ops/groups/${id}/`, data),
  deleteGroup: (id) => api.delete(`/lead-ops/groups/${id}/`),
  setCoordinator: (groupId, employeeId) =>
    api.post(`/lead-ops/groups/${groupId}/set-coordinator/`, { employee_id: employeeId }),
  getGroupActivityLogs: (groupId, params) =>
    api.get(`/lead-ops/groups/${groupId}/activity-logs/`, { params }),

  // Campaigns
  getCampaigns: (params) => api.get('/lead-ops/campaigns/', { params }),
  getCampaign: (id) => api.get(`/lead-ops/campaigns/${id}/`),
  createCampaign: (data) => api.post('/lead-ops/campaigns/', data),
  updateCampaign: (id, data) => api.patch(`/lead-ops/campaigns/${id}/`, data),
  deleteCampaign: (id) => api.delete(`/lead-ops/campaigns/${id}/`),
  toggleCampaignLock: (id) => api.post(`/lead-ops/campaigns/${id}/toggle-lock/`),
  getCampaignStageTemplates: (campaignId) =>
    api.get(`/lead-ops/campaigns/${campaignId}/stage-templates/`),
  saveCampaignStageTemplates: (campaignId, stages) =>
    api.post(`/lead-ops/campaigns/${campaignId}/stage-templates/`, { stages }),
  getCampaignActivityLogs: (campaignId, params) =>
    api.get(`/lead-ops/campaigns/${campaignId}/activity-logs/`, { params }),
  getCampaignCallerStats: (campaignId) =>
    api.get(`/lead-ops/campaigns/${campaignId}/caller-stats/`),
  manualDistributeLeads: (campaignId, data) =>
    api.post(`/lead-ops/campaigns/${campaignId}/manual-distribute/`, data),
  fetchMetaLeads: (campaignId, data) =>
    api.post(`/lead-ops/campaigns/${campaignId}/fetch-meta-leads/`, data),

  // Excel / CSV Import
  downloadImportTemplate: (campaignId) =>
    api.get(`/lead-ops/campaigns/${campaignId}/import-template/`, {
      responseType: 'blob',
    }),
  previewLeadImport: (campaignId, formData) =>
    api.post(`/lead-ops/campaigns/${campaignId}/import-preview/`, formData),
  commitLeadImport: (campaignId, payload) =>
    api.post(`/lead-ops/campaigns/${campaignId}/import-commit/`, payload),
  getImportBatches: (campaignId) =>
    api.get(`/lead-ops/campaigns/${campaignId}/import-batches/`),
  downloadImportBatchErrorsCsv: (campaignId, batchId) =>
    api.get(`/lead-ops/campaigns/${campaignId}/import-batches/${batchId}/errors-csv/`, {
      responseType: 'blob',
    }),
  rollbackImportBatch: (campaignId, batchId) =>
    api.post(`/lead-ops/campaigns/${campaignId}/import-batches/${batchId}/rollback/`),

  // Leads & Pipeline
  getLeads: (params) => api.get('/lead-ops/leads/', { params }),
  getLead: (id) => api.get(`/lead-ops/leads/${id}/`),
  createLead: (data) => api.post('/lead-ops/leads/', data),
  updateLead: (id, data) => api.patch(`/lead-ops/leads/${id}/`, data),
  deleteLead: (id) => api.delete(`/lead-ops/leads/${id}/`),
  bulkAssignLeads: (data) => api.post('/lead-ops/leads/bulk-assign/', data),
  autoDistributeLeads: (data) => api.post('/lead-ops/leads/auto-distribute/', data),
  logCallAttempt: (leadId, data) => api.post(`/lead-ops/leads/${leadId}/log-call/`, data),
  submitForApproval: (leadId) => api.post(`/lead-ops/leads/${leadId}/submit-approval/`),
  approveLead: (leadId, data = {}) => api.post(`/lead-ops/leads/${leadId}/approve/`, data),
  rejectLead: (leadId, data = {}) => api.post(`/lead-ops/leads/${leadId}/reject/`, data),
  reassignCloser: (leadId, closerId) =>
    api.post(`/lead-ops/leads/${leadId}/reassign-closer/`, { employee_id: closerId }),
  updateLeadStage: (leadId, stageId, data) =>
    api.post(`/lead-ops/leads/${leadId}/update-stage/`, { stage_id: stageId, ...data }),
  toggleLeadLock: (leadId) => api.post(`/lead-ops/leads/${leadId}/toggle-lock/`),

  // Inline HRMS Setup endpoints
  getDepartments: (params) => api.get('/hr/departments/', { params }),
  createDepartment: (data) => api.post('/hr/departments/', data),
  updateDepartment: (id, data) => api.patch(`/hr/departments/${id}/`, data),
  getEmployees: (params) => api.get('/hr/employees/', { params }),
  createEmployeePortalLogin: (employeeId, data = {}) =>
    api.post(`/hr/employees/${employeeId}/create-portal-login/`, data),
  resetEmployeePortalPassword: (employeeId, data = {}) =>
    api.post(`/hr/employees/${employeeId}/reset-portal-password/`, data),
};

export default leadOpsApi;
