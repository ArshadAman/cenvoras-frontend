import api from './api';

const buildMigrationFormData = (file, extra = {}) => {
  const formData = new FormData();
  formData.append('file', file);
  if (extra.sheetType) {
    formData.append('sheet_type', extra.sheetType);
  }
  if (extra.customMapping && Object.keys(extra.customMapping).length > 0) {
    formData.append('custom_mapping', JSON.stringify(extra.customMapping));
  }
  return formData;
};

// Longer timeout for large spreadsheet / DBF / XML uploads & atomic commits
const UPLOAD_TIMEOUT = 120000;

export const previewMargFile = async (file) => {
  const res = await api.post('/users/migration/marg-preview/', buildMigrationFormData(file), {
    timeout: UPLOAD_TIMEOUT,
  });
  return res.data;
};

export const dryRunMargFile = async (file, { sheetType = null, customMapping = null } = {}) => {
  const res = await api.post(
    '/users/migration/marg-dry-run/',
    buildMigrationFormData(file, { sheetType, customMapping }),
    { timeout: UPLOAD_TIMEOUT }
  );
  return res.data;
};

export const commitMargFile = async (file, { sheetType = null, customMapping = null } = {}) => {
  const res = await api.post(
    '/users/migration/marg-commit/',
    buildMigrationFormData(file, { sheetType, customMapping }),
    { timeout: UPLOAD_TIMEOUT }
  );
  return res.data;
};

export const dryRunMargDbf = async (file) => {
  const res = await api.post('/users/migration/marg-dbf-dry-run/', buildMigrationFormData(file), {
    timeout: UPLOAD_TIMEOUT,
  });
  return res.data;
};

export const commitMargDbf = async (file) => {
  const res = await api.post('/users/migration/marg-dbf-commit/', buildMigrationFormData(file), {
    timeout: UPLOAD_TIMEOUT,
  });
  return res.data;
};

export const dryRunTallyXml = async (file) => {
  const res = await api.post('/users/migration/tally-dry-run/', buildMigrationFormData(file), {
    timeout: UPLOAD_TIMEOUT,
  });
  return res.data;
};

export const commitTallyXml = async (file) => {
  const res = await api.post('/users/migration/tally-commit/', buildMigrationFormData(file), {
    timeout: UPLOAD_TIMEOUT,
  });
  return res.data;
};

export const parseDownloadFilename = (dispositionHeader, fallback = 'cenvora_backup.zip') => {
  if (!dispositionHeader || typeof dispositionHeader !== 'string') {
    return fallback;
  }
  const utfMatch = dispositionHeader.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utfMatch && utfMatch[1]) {
    try {
      return decodeURIComponent(utfMatch[1].replace(/["']/g, '').trim());
    } catch {
      return utfMatch[1].replace(/["']/g, '').trim();
    }
  }
  const match = dispositionHeader.match(/filename="?([^";\n]+)"?/i);
  return match && match[1] ? match[1].trim() : fallback;
};

export const downloadCompleteBackupZip = async () => {
  const res = await api.get('/users/backup/download-zip/', {
    responseType: 'blob',
    timeout: UPLOAD_TIMEOUT,
  });
  const filename = parseDownloadFilename(
    res.headers?.['content-disposition'],
    `cenvora_backup_${new Date().toISOString().slice(0, 10)}.zip`
  );
  const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
  return { filename };
};

export const listArchivedDocuments = async ({ q, voucher_type, start_date, end_date, limit = 100 } = {}) => {
  const params = { limit };
  if (q && q.trim()) params.q = q.trim();
  if (voucher_type) params.voucher_type = voucher_type;
  if (start_date) params.start_date = start_date;
  if (end_date) params.end_date = end_date;
  const res = await api.get('/billing/archive/documents/', { params });
  return res.data;
};

export const getArchivedDocumentDetail = async (id) => {
  const res = await api.get(`/billing/archive/documents/${id}/`);
  return res.data;
};
