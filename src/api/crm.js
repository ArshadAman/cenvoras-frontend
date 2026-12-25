import api from './api'

export const crmApi = {
  // Settings & Onboarding
  getSettings: () => api.get('/crm/settings/').then((r) => r.data),
  updateSettings: (data) => api.patch('/crm/settings/', data).then((r) => r.data),
  uploadBrandingLogo: (file) => {
    const formData = new FormData()
    formData.append('logo', file)
    return api
      .post('/crm/settings/branding-logo/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },
  applyIndustryTemplate: (template) =>
    api.post('/crm/onboarding/apply-template/', { template }).then((r) => r.data),

  // Custom Fields
  listCustomFields: (entityType) =>
    api.get('/crm/custom-fields/', { params: entityType ? { entity_type: entityType } : {} }).then((r) => r.data),
  createCustomField: (data) => api.post('/crm/custom-fields/', data).then((r) => r.data),
  updateCustomField: (id, data) => api.patch(`/crm/custom-fields/${id}/`, data).then((r) => r.data),
  deleteCustomField: (id) => api.delete(`/crm/custom-fields/${id}/`),

  // Role Privacy & RBAC Matrix
  listRolePrivacy: () => api.get('/crm/settings/role-privacy/').then((r) => r.data),
  createRolePrivacy: (data) => api.post('/crm/settings/role-privacy/', data).then((r) => r.data),
  updateRolePrivacy: (id, data) => api.patch(`/crm/settings/role-privacy/${id}/`, data).then((r) => r.data),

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

  // Meta Ads / Inbox Integration
  getMetaAuthUrl: (params) => api.get('/crm/integrations/meta/auth-url/', { params }).then((r) => r.data),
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

  // Layer 1: Client Portal, E-Sign, Promo, Checkout, Approvals & Deal Profit
  getPortalSettings: () => api.get('/crm/portal/settings/').then((r) => r.data),
  updatePortalSettings: (data) => api.patch('/crm/portal/settings/', data).then((r) => r.data),

  requestPortalOtp: (slug, channel, destination) =>
    api.post(`/crm/portal/${slug}/request-otp/`, { channel, destination }).then((r) => r.data),
  verifyPortalOtp: (slug, destination, code) =>
    api.post(`/crm/portal/${slug}/verify-otp/`, { destination, code }).then((r) => r.data),
  getPortalSummary: (slug, portalToken) =>
    api
      .get(`/crm/portal/${slug}/summary/`, {
        headers: { 'X-Portal-Token': portalToken },
      })
      .then((r) => r.data),
  decidePortalApproval: (slug, portalToken, approvalId, status, client_comment = '') =>
    api
      .post(
        `/crm/portal/${slug}/approvals/${approvalId}/decide/`,
        { status, client_comment },
        { headers: { 'X-Portal-Token': portalToken } }
      )
      .then((r) => r.data),

  previewPublicQuoteTotal: (token, selected_package_id, selected_addon_ids = []) =>
    api
      .post(`/crm/public/quotes/${token}/preview-total/`, {
        selected_package_id,
        selected_addon_ids,
      })
      .then((r) => r.data),
  signPublicQuote: (token, payload) =>
    api.post(`/crm/public/quotes/${token}/sign/`, payload).then((r) => r.data),

  applyInvoicePromo: (invoiceId, code) =>
    api.post(`/crm/public/invoices/${invoiceId}/apply-promo/`, { code }).then((r) => r.data),
  checkoutPublicInvoice: (invoiceId, tip_amount = 0) =>
    api.post(`/crm/public/invoices/${invoiceId}/checkout/`, { tip_amount }).then((r) => r.data),

  listPromoCodes: () => api.get('/crm/promo-codes/').then((r) => r.data),
  createPromoCode: (data) => api.post('/crm/promo-codes/', data).then((r) => r.data),
  deletePromoCode: (id) => api.delete(`/crm/promo-codes/${id}/`),

  listAssetCollections: () => api.get('/crm/asset-collections/').then((r) => r.data),
  createAssetCollection: (data) => api.post('/crm/asset-collections/', data).then((r) => r.data),

  listApprovals: (dealId) =>
    api.get('/crm/approvals/', { params: dealId ? { deal: dealId } : {} }).then((r) => r.data),
  createApproval: (data) => api.post('/crm/approvals/', data).then((r) => r.data),
  deleteApproval: (id) => api.delete(`/crm/approvals/${id}/`),

  listDealExpenses: (dealId) =>
    api.get('/crm/deal-expenses/', { params: dealId ? { deal: dealId } : {} }).then((r) => r.data),
  createDealExpense: (data) => api.post('/crm/deal-expenses/', data).then((r) => r.data),
  deleteDealExpense: (id) => api.delete(`/crm/deal-expenses/${id}/`),
  approveDealExpense: (id) => api.post(`/crm/deal-expenses/${id}/approve/`).then((r) => r.data),
  rejectDealExpense: (id) => api.post(`/crm/deal-expenses/${id}/reject/`).then((r) => r.data),

  getDealProfitReport: () => api.get('/crm/analytics/deal-profit/').then((r) => r.data),
  getDealProfitCsvBlob: () =>
    api.get('/crm/analytics/deal-profit/', { params: { export: 'csv' }, responseType: 'blob' }).then((r) => r.data),

  // Layer 2: Unified Inbox & Helpdesk
  listInboxChannels: () => api.get('/crm/inbox/channels/').then((r) => r.data),
  createInboxChannel: (data) => api.post('/crm/inbox/channels/', data).then((r) => r.data),
  syncInboxChannel: (id) => api.post(`/crm/inbox/channels/${id}/sync/`).then((r) => r.data),
  deleteInboxChannel: (id) => api.delete(`/crm/inbox/channels/${id}/`),
  listConversations: (params) => api.get('/crm/inbox/conversations/', { params }).then((r) => r.data),
  getConversation: (id) => api.get(`/crm/inbox/conversations/${id}/`).then((r) => r.data),
  replyConversation: (id, body) =>
    api.post(`/crm/inbox/conversations/${id}/reply/`, { body }).then((r) => r.data),
  markConversationRead: (id) =>
    api.post(`/crm/inbox/conversations/${id}/mark-read/`).then((r) => r.data),

  listTickets: (params) => api.get('/crm/helpdesk/tickets/', { params }).then((r) => r.data),
  createTicket: (data) => api.post('/crm/helpdesk/tickets/', data).then((r) => r.data),
  updateTicket: (id, data) => api.patch(`/crm/helpdesk/tickets/${id}/`, data).then((r) => r.data),
  resolveTicket: (id) => api.post(`/crm/helpdesk/tickets/${id}/resolve/`).then((r) => r.data),
  listTicketComments: (id) => api.get(`/crm/helpdesk/tickets/${id}/comments/`).then((r) => r.data),
  addTicketComment: (id, body, is_internal = false) =>
    api.post(`/crm/helpdesk/tickets/${id}/comments/`, { body, is_internal }).then((r) => r.data),

  listSlaPolicies: () => api.get('/crm/helpdesk/sla-policies/').then((r) => r.data),
  createSlaPolicy: (data) => api.post('/crm/helpdesk/sla-policies/', data).then((r) => r.data),
  updateSlaPolicy: (id, data) => api.patch(`/crm/helpdesk/sla-policies/${id}/`, data).then((r) => r.data),

  listKBArticles: (q) =>
    api.get('/crm/helpdesk/kb/', { params: q ? { q } : {} }).then((r) => r.data),
  createKBArticle: (data) => api.post('/crm/helpdesk/kb/', data).then((r) => r.data),
  updateKBArticle: (id, data) => api.patch(`/crm/helpdesk/kb/${id}/`, data).then((r) => r.data),
  deleteKBArticle: (id) => api.delete(`/crm/helpdesk/kb/${id}/`),

  createPortalTicket: (slug, portalToken, data) =>
    api
      .post(`/crm/portal/${slug}/tickets/`, data, { headers: { 'X-Portal-Token': portalToken } })
      .then((r) => r.data),
  replyPortalTicket: (slug, portalToken, ticketId, body) =>
    api
      .post(
        `/crm/portal/${slug}/tickets/${ticketId}/reply/`,
        { body },
        { headers: { 'X-Portal-Token': portalToken } }
      )
      .then((r) => r.data),

  // Layer 3: Booking Rules, Resources, Open-Shift Scheduling & Privacy
  listBookingRules: () => api.get('/crm/scheduling/booking-rules/').then((r) => r.data),
  createBookingRule: (data) => api.post('/crm/scheduling/booking-rules/', data).then((r) => r.data),
  deleteBookingRule: (id) => api.delete(`/crm/scheduling/booking-rules/${id}/`),
  listBookings: () => api.get('/crm/scheduling/bookings/').then((r) => r.data),
  createBooking: (data) => api.post('/crm/scheduling/bookings/', data).then((r) => r.data),
  deleteBooking: (id) => api.delete(`/crm/scheduling/bookings/${id}/`),
  listResources: () => api.get('/crm/scheduling/resources/').then((r) => r.data),
  createResource: (data) => api.post('/crm/scheduling/resources/', data).then((r) => r.data),
  deleteResource: (id) => api.delete(`/crm/scheduling/resources/${id}/`),
  listReservations: (params) => api.get('/crm/scheduling/reservations/', { params }).then((r) => r.data),
  createReservation: (data) => api.post('/crm/scheduling/reservations/', data).then((r) => r.data),
  deleteReservation: (id) => api.delete(`/crm/scheduling/reservations/${id}/`),
  claimOpenShift: (id) => api.post(`/crm/scheduling/reservations/${id}/claim/`).then((r) => r.data),
  getPublicBookingRule: (slug) => api.get(`/crm/public/book/${slug}/`).then((r) => r.data),
  reservePublicBooking: (slug, data) => api.post(`/crm/public/book/${slug}/reserve/`, data).then((r) => r.data),

  // Layer 4: Approval-Gated Automations, BYO SMTP Campaigns & Referrals
  listAutomationFlows: () => api.get('/crm/automations/flows/').then((r) => r.data),
  createAutomationFlow: (data) => api.post('/crm/automations/flows/', data).then((r) => r.data),
  updateAutomationFlow: (id, data) => api.patch(`/crm/automations/flows/${id}/`, data).then((r) => r.data),
  deleteAutomationFlow: (id) => api.delete(`/crm/automations/flows/${id}/`),
  triggerAutomationFlow: (id, payload) =>
    api.post(`/crm/automations/flows/${id}/trigger/`, payload || {}).then((r) => r.data),
  listAutomationRuns: (status) =>
    api.get('/crm/automations/runs/', { params: status ? { status } : {} }).then((r) => r.data),
  approveAutomationRun: (id) => api.post(`/crm/automations/runs/${id}/approve/`).then((r) => r.data),
  rejectAutomationRun: (id) => api.post(`/crm/automations/runs/${id}/reject/`).then((r) => r.data),

  listEmailCampaigns: () => api.get('/crm/campaigns/email/').then((r) => r.data),
  createEmailCampaign: (data) => api.post('/crm/campaigns/email/', data).then((r) => r.data),
  deleteEmailCampaign: (id) => api.delete(`/crm/campaigns/email/${id}/`),

  listReferrals: () => api.get('/crm/referrals/').then((r) => r.data),
  createReferral: (data) => api.post('/crm/referrals/', data).then((r) => r.data),
  approveReferral: (id) => api.post(`/crm/referrals/${id}/approve/`).then((r) => r.data),
  markReferralPaid: (id) => api.post(`/crm/referrals/${id}/mark-paid/`).then((r) => r.data),
  getReferralsCsvBlob: () =>
    api.get('/crm/referrals/export-csv/', { responseType: 'blob' }).then((r) => r.data),
}
