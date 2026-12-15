import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import DataMigrationPage from './DataMigrationPage';
import * as migrationApi from '../../api/migration';
import * as usersApi from '../../api/users';

vi.mock('../../api/migration', () => ({
  previewMargFile: vi.fn(),
  dryRunMargFile: vi.fn(),
  commitMargFile: vi.fn(),
  dryRunMargDbf: vi.fn(),
  commitMargDbf: vi.fn(),
  dryRunTallyXml: vi.fn(),
  commitTallyXml: vi.fn(),
  downloadCompleteBackupZip: vi.fn(),
  listArchivedDocuments: vi.fn(),
  getArchivedDocumentDetail: vi.fn(),
}));

vi.mock('../../api/users', () => ({
  getUserProfile: vi.fn(),
}));

const renderPage = (initialRoute = '/settings/migration') => {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MotionConfig reducedMotion="always">
        <MemoryRouter initialEntries={[initialRoute]}>
          <DataMigrationPage />
        </MemoryRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
};

describe('DataMigrationPage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    usersApi.getUserProfile.mockResolvedValue({
      profile: { role: 'admin', parent_id: null },
    });
    migrationApi.listArchivedDocuments.mockResolvedValue({
      count: 0,
      results: [],
    });
  });

  it('renders all 3 tabs and supported Tally/Marg sources (no Odoo option)', () => {
    renderPage();

    expect(screen.getByRole('tab', { name: /Import Data/i })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Legacy Archive/i })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Backup & Export/i })).toBeTruthy();

    expect(screen.getByRole('radio', { name: /TallyPrime \/ ERP 9 XML/i })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Marg Excel \/ CSV/i })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Marg FoxPro DBF Folder/i })).toBeTruthy();
    expect(screen.queryByText(/Odoo/i)).toBeNull();
  });

  it('runs Tally XML dry-run and displays historical_vouchers_count badge', async () => {
    const user = userEvent.setup();
    migrationApi.dryRunTallyXml.mockResolvedValue({
      can_commit: true,
      historical_vouchers_count: 14,
      summary: { total_rows: 20, clean_count: 18, auto_fixed_count: 2, blocker_count: 0 },
      blockers: [],
      warnings: [{ entity: 'product', row: 3, field: 'gstin', message: 'Normalized whitespace' }],
    });

    renderPage();

    const fileInput = screen.getByLabelText(/Upload TallyPrime \/ ERP 9 XML file/i);
    const file = new File(['<ENVELOPE></ENVELOPE>'], 'Master.xml', { type: 'text/xml' });
    await user.upload(fileInput, file);

    await user.click(screen.getByRole('button', { name: /Run Validation Dry-Run/i }));

    await waitFor(() => {
      expect(migrationApi.dryRunTallyXml).toHaveBeenCalledWith(file);
    });

    expect(await screen.findByText(/historical vouchers queued for Archive/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Commit Migration/i }).disabled).toBe(false);
  });

  it('disables Commit button when dry-run returns blockers', async () => {
    const user = userEvent.setup();
    migrationApi.dryRunTallyXml.mockResolvedValue({
      can_commit: false,
      summary: { total_rows: 5, clean_count: 4, auto_fixed_count: 0, blocker_count: 1 },
      blockers: [{ entity: 'product', row: 2, field: 'price', message: 'Unparseable price' }],
      warnings: [],
    });

    renderPage();

    const fileInput = screen.getByLabelText(/Upload TallyPrime \/ ERP 9 XML file/i);
    await user.upload(fileInput, new File(['<ENVELOPE/>'], 'bad.xml', { type: 'text/xml' }));
    await user.click(screen.getByRole('button', { name: /Run Validation Dry-Run/i }));

    expect((await screen.findAllByText(/Unparseable price/i)).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Commit Migration/i }).disabled).toBe(true);
  });

  it('runs Marg Excel preview -> column map -> dry-run and passes customMapping', async () => {
    const user = userEvent.setup();
    migrationApi.previewMargFile.mockResolvedValue({
      filename: 'Item.xlsx',
      detected_type: 'products',
      total_rows: 1,
      headers: ['P_NAME', 'MRP'],
      suggested_mapping: { P_NAME: 'name', MRP: 'mrp' },
      sample_rows: [{ P_NAME: 'Augmentin 625', MRP: '220' }],
    });
    migrationApi.dryRunMargFile.mockResolvedValue({
      can_commit: true,
      summary: { total_rows: 1, clean_count: 1, auto_fixed_count: 0, blocker_count: 0 },
      blockers: [],
      warnings: [],
    });

    renderPage();
    await user.click(screen.getByRole('radio', { name: /Marg Excel \/ CSV/i }));

    const fileInput = screen.getByLabelText(/Upload Marg Excel \/ CSV file/i);
    const xlsx = new File(['dummy'], 'Item.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await user.upload(fileInput, xlsx);
    await user.click(screen.getByRole('button', { name: /Preview & Map Columns/i }));

    expect(await screen.findByText(/Confirm column mapping/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Run Validation Dry-Run/i }));

    await waitFor(() => {
      expect(migrationApi.dryRunMargFile).toHaveBeenCalledWith(xlsx, {
        sheetType: 'products',
        customMapping: { P_NAME: 'name', MRP: 'mrp' },
      });
    });
  });

  it('shows inline 422 blockers when commit fails validation', async () => {
    const user = userEvent.setup();
    migrationApi.dryRunTallyXml.mockResolvedValue({
      can_commit: true,
      summary: { total_rows: 2, clean_count: 2, auto_fixed_count: 0, blocker_count: 0 },
      blockers: [],
      warnings: [],
    });
    migrationApi.commitTallyXml.mockRejectedValue({
      response: {
        status: 422,
        data: {
          error: 'Commit blocked by duplicate item codes.',
          blockers: [{ entity: 'product', row: 1, field: 'item_code', message: 'Duplicate code AUG625' }],
        },
      },
    });

    renderPage();
    const fileInput = screen.getByLabelText(/Upload TallyPrime \/ ERP 9 XML file/i);
    await user.upload(fileInput, new File(['<ENVELOPE/>'], 'Master.xml', { type: 'text/xml' }));
    await user.click(screen.getByRole('button', { name: /Run Validation Dry-Run/i }));

    const commitBtn = await screen.findByRole('button', { name: /Commit Migration/i });
    await user.click(commitBtn);
    await user.click(await screen.findByRole('button', { name: /Yes, Commit Now/i }));

    expect((await screen.findAllByText(/Duplicate code AUG625/i)).length).toBeGreaterThan(0);
  });

  it('shows non-root admin guard on Import tab while allowing Archive tab', async () => {
    usersApi.getUserProfile.mockResolvedValue({
      profile: { role: 'admin', parent_id: 'root-uuid-123' },
    });

    renderPage('/settings/migration');
    expect(await screen.findByText(/Primary business admin required/i)).toBeTruthy();
  });

  it('triggers backup ZIP download from Backup & Export tab', async () => {
    const user = userEvent.setup();
    migrationApi.downloadCompleteBackupZip.mockResolvedValue({
      filename: 'cenvora_backup_2026-12-15.zip',
    });

    renderPage('/settings/migration?tab=backup');
    await user.click(screen.getByRole('button', { name: /Download Complete Backup/i }));

    await waitFor(() => {
      expect(migrationApi.downloadCompleteBackupZip).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/cenvora_backup_2026-12-15\.zip/i)).toBeTruthy();
  });
});
