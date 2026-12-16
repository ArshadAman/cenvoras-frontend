import api from './api'

export const crmApi = {
  // Settings & Onboarding
  getSettings: () => api.get('/crm/settings/').then((r) => r.data),
  updateSettings: (data) => api.patch('/crm/settings/', data).then((r) => r.data),
  applyIndustryTemplate: (template) =>
    api.post('/crm/onboarding/apply-template/', { template }).then((r) => r.data),

  // Custom Fields
  listCustomFields: (entityType) =>
    api.get('/crm/custom-fields/', { params: entityType ? { entity_type: entityType } : {} }).then((r) => r.data),
  createCustomField: (data) => api.post('/crm/custom-fields/', data).then((r) => r.data),
  deleteCustomField: (id) => api.delete(`/crm/custom-fields/${id}/`),

  // Accounts & Contacts
  listAccounts: (params) => api.get('/crm/accounts/', { params }).then((r) => r.data),
  createAccount: (data) => api.post('/crm/accounts/', data).then((r) => r.data),
  updateAccount: (id, data) => api.patch(`/crm/accounts/${id}/`, data).then((r) => r.data),
  mergeAccounts: (sourceId, targetId) =>
    api.post('/crm/accounts/merge/', { source_id: sourceId, target_id: targetId }).then((r) => r.data),

  listContacts: (params) => api.get('/crm/contacts/', { params }).then((r) => r.data),
  createContact: (data) => api.post('/crm/contacts/', data).then((r) => r.data),
  updateContact: (id, data) => api.patch(`/crm/contacts/${id}/`, data).then((r) => r.data),
  mergeContacts: (sourceId, targetId) =>
    api.post('/crm/contacts/merge/', { source_id: sourceId, target_id: targetId }).then((r) => r.data),

  // Pipelines & Deals
  listPipelines: () => api.get('/crm/pipelines/').then((r) => r.data),
  createPipeline: (data) => api.post('/crm/pipelines/', data).then((r) => r.data),
  savePipelineStages: (pipelineId, stages) =>
    api.post(`/crm/pipelines/${pipelineId}/stages/`, { stages }).then((r) => r.data),

  listDeals: (params) => api.get('/crm/deals/', { params }).then((r) => r.data),
  createDeal: (data) => api.post('/crm/deals/', data).then((r) => r.data),
  updateDeal: (id, data) => api.patch(`/crm/deals/${id}/`, data).then((r) => r.data),
  deleteDeal: (id) => api.delete(`/crm/deals/${id}/`).then((r) => r.data),
  moveDealStage: (id, stageId, lostReason = '') =>
    api.post(`/crm/deals/${id}/move-stage/`, { stage_id: stageId, lost_reason: lostReason }).then((r) => r.data),
  convertLead: (leadId, payload) =>
    api.post(`/crm/leads/${leadId}/convert/`, payload).then((r) => r.data),

  // 360 Timeline & Tasks
  listActivities: (params) => api.get('/crm/activities/', { params }).then((r) => r.data),
  createActivity: (data) => api.post('/crm/activities/', data).then((r) => r.data),
  togglePinActivity: (id) => api.post(`/crm/activities/${id}/toggle-pin/`).then((r) => r.data),

  listTasks: (params) => api.get('/crm/tasks/', { params }).then((r) => r.data),
  getTaskAgenda: () => api.get('/crm/tasks/agenda/').then((r) => r.data),
  createTask: (data) => api.post('/crm/tasks/', data).then((r) => r.data),
  completeTask: (id) => api.post(`/crm/tasks/${id}/complete/`).then((r) => r.data),

  // Scripts, Templates & Outreach
  listCallScripts: (params) => api.get('/crm/scripts/', { params }).then((r) => r.data),
  listTemplates: (params) => api.get('/crm/templates/', { params }).then((r) => r.data),
  createTemplate: (data) => api.post('/crm/templates/', data).then((r) => r.data),
  renderTemplatePreview: (id, contextIds) =>
    api.post(`/crm/templates/${id}/render-preview/`, contextIds).then((r) => r.data),
  logOutreach: (data) => api.post('/crm/outreach/log/', data).then((r) => r.data),

  // WebForms & Bulk Imports
  listWebForms: () => api.get('/crm/webforms/').then((r) => r.data),
  createWebForm: (data) => api.post('/crm/webforms/', data).then((r) => r.data),
  updateWebForm: (id, data) => api.patch(`/crm/webforms/${id}/`, data).then((r) => r.data),
  listWebFormSubmissions: (id) => api.get(`/crm/webforms/${id}/submissions/`).then((r) => r.data),
  testWebForm: (id, data) => api.post(`/crm/webforms/${id}/test-submit/`, data || {}).then((r) => r.data),
  getPublicFormSchema: (slug) => api.get(`/crm/public/forms/${slug}/`).then((r) => r.data),
  submitPublicForm: (slug, payload) => api.post(`/crm/public/forms/${slug}/submit/`, payload).then((r) => r.data),
  createImportJob: (data) => api.post('/crm/imports/', data).then((r) => r.data),

  // Agency Quotes & Service Invoices
  listQuotes: (params) => api.get('/crm/quotes/', { params }).then((r) => r.data),
  createQuote: (data) => api.post('/crm/quotes/', data).then((r) => r.data),
  getQuotePdfBlob: (id) => api.get(`/crm/quotes/${id}/pdf/`, { responseType: 'blob' }).then((r) => r.data),
  convertQuoteToInvoice: (id, data) =>
    api.post(`/crm/quotes/${id}/convert-to-invoice/`, data).then((r) => r.data),
  getPublicQuote: (token) => api.get(`/crm/public/quotes/${token}/`).then((r) => r.data),
  respondPublicQuote: (token, action, note = '') =>
    api.post(`/crm/public/quotes/${token}/respond/`, { action, note }).then((r) => r.data),

  listInvoices: (params) => api.get('/crm/invoices/', { params }).then((r) => r.data),
  getInvoicePdfBlob: (id) => api.get(`/crm/invoices/${id}/pdf/`, { responseType: 'blob' }).then((r) => r.data),
  recordInvoicePayment: (id, data) =>
    api.post(`/crm/invoices/${id}/record-payment/`, data).then((r) => r.data),

  // Smart Dashboard, ML Forecast & Leaderboard
  getAnalyticsOverview: (range = '30d', refresh = false) =>
    api.get('/crm/analytics/overview/', { params: { range, refresh: refresh ? 1 : 0 } }).then((r) => r.data),
  getRevenueForecast: () => api.get('/crm/analytics/forecast/').then((r) => r.data),
  getRepLeaderboard: (range = '30d') =>
    api.get('/crm/analytics/leaderboard/', { params: { range } }).then((r) => r.data),

  // Meta Ads Integration
  getMetaAuthUrl: () => api.get('/crm/integrations/meta/auth-url/').then((r) => r.data),
  getMetaPendingAssets: (sessionKey) =>
    api.get('/crm/integrations/meta/pending-assets/', { params: { session_key: sessionKey } }).then((r) => r.data),
  listMetaConnections: () => api.get('/crm/integrations/meta/connections/').then((r) => r.data),
  createMetaConnection: (data) => api.post('/crm/integrations/meta/connections/', data).then((r) => r.data),
  updateMetaConnection: (id, data) => api.patch(`/crm/integrations/meta/connections/${id}/`, data).then((r) => r.data),
  deleteMetaConnection: (id) => api.delete(`/crm/integrations/meta/connections/${id}/`),
  syncMetaInsights: (id) => api.post(`/crm/integrations/meta/connections/${id}/sync-insights/`).then((r) => r.data),
  listMetaWebhookEvents: (params) => api.get('/crm/integrations/meta/events/', { params }).then((r) => r.data),
  retryMetaWebhookEvent: (id) => api.post(`/crm/integrations/meta/events/${id}/retry/`).then((r) => r.data),
  getMetaInsightsSummary: (days = 30) =>
    api.get('/crm/integrations/meta/insights/', { params: { days } }).then((r) => r.data),
  getMetaCampaignInsights: (days = 30) =>
    api.get('/crm/integrations/meta/insights/campaigns/', { params: { days } }).then((r) => r.data),
  getMetaConnectionForms: (connectionId) =>
    api.get(`/crm/integrations/meta/connections/${connectionId}/forms/`).then((r) => r.data),
  getMetaConnectionPixels: (connectionId) =>
    api.get(`/crm/integrations/meta/connections/${connectionId}/pixels/`).then((r) => r.data),
  saveMetaConnectionForms: (connectionId, mappings) =>
    api.put(`/crm/integrations/meta/connections/${connectionId}/forms/`, { mappings }).then((r) => r.data),
  backfillMetaLeads: (connectionId, days = 30) =>
    api.post(`/crm/integrations/meta/connections/${connectionId}/backfill/`, { days }).then((r) => r.data),
  listMetaCapiEvents: (params) =>
    api.get('/crm/integrations/meta/capi-events/', { params }).then((r) => r.data),
  retryMetaCapiEvent: (id) =>
    api.post(`/crm/integrations/meta/capi-events/${id}/retry/`).then((r) => r.data),
  listMetaAudiences: () =>
    api.get('/crm/integrations/meta/audiences/').then((r) => r.data),
  createLookalikeAudience: (audienceId, payload) =>
    api.post(`/crm/integrations/meta/audiences/${audienceId}/lookalike/`, payload).then((r) => r.data),
  listManagedMetaCampaigns: () =>
    api.get('/crm/integrations/meta/managed-campaigns/').then((r) => r.data),
  launchMetaCampaign: (connectionId, formData) =>
    api.post(`/crm/integrations/meta/connections/${connectionId}/launch-campaign/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data),
  updateMetaCampaign: (metaCampaignId, data) =>
    api.patch(`/crm/integrations/meta/campaigns/${metaCampaignId}/`, data).then((r) => r.data),
  duplicateMetaCampaign: (metaCampaignId) =>
    api.post(`/crm/integrations/meta/campaigns/${metaCampaignId}/duplicate/`).then((r) => r.data),
  createMetaLeadForm: (connectionId, data) =>
    api.post(`/crm/integrations/meta/connections/${connectionId}/forms/create/`, data).then((r) => r.data),
  getMetaAdInsights: (metaCampaignId, days = 30) =>
    api.get('/crm/integrations/meta/insights/ads/', { params: { meta_campaign_id: metaCampaignId, days } }).then((r) => r.data),
  searchMetaTargeting: (type, q) =>
    api.get('/crm/integrations/meta/targeting/search/', { params: { type, q } }).then((r) => r.data),
  listMetaAdSets: () => api.get('/crm/integrations/meta/adsets/').then((r) => r.data),
  listMetaAds: () => api.get('/crm/integrations/meta/ads/').then((r) => r.data),
  listMetaMedia: (connectionId) =>
    api.get(`/crm/integrations/meta/connections/${connectionId}/media/`).then((r) => r.data),
  uploadMetaMedia: (connectionId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post(`/crm/integrations/meta/connections/${connectionId}/media/`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data);
  },
  launchMetaStudio: (connectionId, payload) =>
    api.post(`/crm/integrations/meta/connections/${connectionId}/launch-studio/`, payload).then((r) => r.data),
  listMetaRules: () => api.get('/crm/integrations/meta/rules/').then((r) => r.data),
  createMetaRule: (data) => api.post('/crm/integrations/meta/rules/', data).then((r) => r.data),
  updateMetaRule: (id, data) => api.patch(`/crm/integrations/meta/rules/${id}/`, data).then((r) => r.data),
  deleteMetaRule: (id) => api.delete(`/crm/integrations/meta/rules/${id}/`),

  // Cross-subdomain auth handoff
  exchangeHandoff: (code, targetSurface) =>
    api
      .post('/users/exchange-handoff/', {
        code,
        ...(targetSurface ? { target_surface: targetSurface } : {}),
      })
      .then((r) => r.data),
}
