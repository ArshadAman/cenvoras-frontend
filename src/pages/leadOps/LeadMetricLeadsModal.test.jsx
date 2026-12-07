// @vitest-environment jsdom

import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../api/leadOps', () => ({
  leadOpsApi: { getLeads: vi.fn() },
}));

vi.mock('../../components/common/EmptyState', () => ({
  default: ({ title, description }) => (
    <div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  ),
}));

vi.mock('./LeadOpsShared', () => ({
  AppleModal: ({ isOpen, title, subtitle, children }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        <p>{subtitle}</p>
        {children}
      </div>
    ) : null,
  CallOutcomeBadge: ({ outcome }) => <span>{outcome}</span>,
  LeadStatusBadge: ({ status }) => <span>{status}</span>,
}));

import { leadOpsApi } from '../../api/leadOps';
import LeadMetricLeadsModal from './LeadMetricLeadsModal';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderModal(props) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LeadMetricLeadsModal
        metric="closed"
        campaignIds={['campaign-b', 'campaign-a']}
        campaigns={[
          { id: 'campaign-a', name: 'Active Campaign' },
          { id: 'campaign-b', name: 'Second Campaign' },
        ]}
        onClose={() => {}}
        {...props}
      />
    </QueryClientProvider>
  );
}

describe('LeadMetricLeadsModal', () => {
  it('loads the selected metric across the selected campaigns and shows lead details in-place', async () => {
    leadOpsApi.getLeads.mockResolvedValue({
      data: {
        count: 1,
        total_pages: 1,
        current_page: 1,
        next: null,
        previous: null,
        results: [{
          id: 'lead-1',
          campaign: 'campaign-a',
          name: 'Completed Prospect',
          company: 'Acme',
          phone: '1234567890',
          email: 'prospect@example.com',
          status: 'completed',
          latest_call_outcome: 'interested',
          call_notes: 'Agreed to proceed',
          called_at: '2026-11-01T10:00:00Z',
          stages: [{
            id: 'stage-1',
            stage_name: 'Closed/Completed',
            status: 'completed',
            completed_at: '2026-11-02T10:00:00Z',
            notes: 'Signed agreement',
          }],
          call_logs: [],
        }],
      },
    });

    renderModal();

    fireEvent.click(await screen.findByRole('button', { name: 'View details for Completed Prospect' }));
    expect(await screen.findByText('Signed agreement')).toBeTruthy();
    expect(screen.getByText('Agreed to proceed')).toBeTruthy();
    expect(screen.getByText(/Active Campaign/)).toBeTruthy();
    expect(leadOpsApi.getLeads).toHaveBeenCalledWith({
      campaign_ids: 'campaign-a,campaign-b',
      metric: 'closed',
      page: 1,
      page_size: 15,
    });
  });

  it('requests the next server page when Next is selected', async () => {
    leadOpsApi.getLeads.mockImplementation(({ page }) => Promise.resolve({
      data: {
        count: 16,
        total_pages: 2,
        current_page: page,
        next: page === 1 ? '/leads/?page=2' : null,
        previous: page === 2 ? '/leads/?page=1' : null,
        results: [{
          id: `lead-${page}`,
          campaign: 'campaign-a',
          name: `Lead page ${page}`,
          status: 'completed',
          stages: [],
          call_logs: [],
        }],
      },
    }));

    renderModal({ metric: 'total' });
    expect(await screen.findByText('Lead page 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Lead page 2')).toBeTruthy();
    await waitFor(() => {
      expect(leadOpsApi.getLeads).toHaveBeenLastCalledWith({
        campaign_ids: 'campaign-a,campaign-b',
        metric: 'total',
        page: 2,
        page_size: 15,
      });
    });
  });
});
