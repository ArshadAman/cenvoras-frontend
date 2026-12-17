import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SalesForm from './SalesForm';
import { getSalesInvoice } from '../../api/sales';

vi.mock('lottie-react', () => ({ default: () => null, Lottie: () => null }));
vi.mock('lottie-web', () => ({ default: { loadAnimation: vi.fn() } }));

vi.mock('../motion/milestoneBus', () => ({
  triggerMilestone: vi.fn(),
}));

vi.mock('../../api/sales', () => ({
  createSalesInvoice: vi.fn(),
  updateSalesInvoice: vi.fn(),
  getSalesInvoice: vi.fn(),
  getProducts: vi.fn().mockResolvedValue([]),
  getNextInvoiceNumber: vi.fn().mockResolvedValue({ next_number: 'KE/26-27/187' }),
}));

vi.mock('../../api/customers', () => ({
  getCustomers: vi.fn().mockResolvedValue([]),
  patchCustomer: vi.fn().mockResolvedValue({}),
}));

vi.mock('../../api/inventory', () => ({
  getWarehouses: vi.fn().mockResolvedValue([]),
  getStockPoints: vi.fn().mockResolvedValue([]),
  getSchemes: vi.fn().mockResolvedValue([]),
  createProduct: vi.fn(),
  patchProduct: vi.fn(),
}));

vi.mock('../../api/invoice_settings', () => ({
  getInvoiceSettings: vi.fn().mockResolvedValue({}),
  updateInvoiceSettings: vi.fn(),
}));

vi.mock('../../api/subscription', () => ({
  getSubscriptionEntitlements: vi.fn().mockResolvedValue({ data: { plan_code: 'pro', can: { inventory: true } } }),
}));

vi.mock('../../api/users', () => ({
  getUserProfile: vi.fn().mockResolvedValue({
    billing_profile: { state: 'Odisha', gstin: '21BHMPD9226P1Z0', auto_round_off: true },
  }),
}));

vi.mock('../../api/quotation', () => ({
  getQuotation: vi.fn(),
}));

vi.mock('../../api/sales_order', () => ({
  getSalesOrder: vi.fn(),
}));

vi.mock('../../api/delivery_challan', () => ({
  getDeliveryChallan: vi.fn(),
}));

describe('SalesForm edit mode detail hydration', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('fetches full invoice details by ID when editData has no items and populates item rows', async () => {
    getSalesInvoice.mockResolvedValue({
      id: 'inv-186',
      invoice_number: 'KE/26-27/186',
      invoice_date: '2026-12-14',
      customer_name: 'SLM TECHNOLOGY PRIVATE LIMITED',
      customer_gstin: '21AAMCS2696F1Z8',
      place_of_supply: 'OR',
      total_amount: '7104.00',
      round_off: '0.40',
      items: [
        {
          id: 'item-1',
          row_type: 'item',
          product: 'prod-1',
          product_detail: { id: 'prod-1', name: '15168-2.5L: Acetone ACS, 99.5%' },
          hsn_sac_code: '29141100',
          quantity: '4.000',
          unit: 'pcs',
          price: '1250.0000',
          discount: '0.00',
          tax: '18.00',
          amount: '3500.00',
        },
        {
          id: 'item-2',
          row_type: 'item',
          product: 'prod-2',
          product_detail: { id: 'prod-2', name: '93314-500ml: Tetraethyl Orthosilicate (TEOS), 98%, 28-28.8% SiO2' },
          hsn_sac_code: '29209000',
          quantity: '2.000',
          unit: 'pcs',
          price: '1800.0000',
          discount: '0.00',
          tax: '18.00',
          amount: '2520.00',
        },
      ],
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    // List row without nested items
    const listRowEditData = {
      id: 'inv-186',
      invoice_number: 'KE/26-27/186',
      invoice_date: '2026-12-14',
      customer_name: 'SLM TECHNOLOGY PRIVATE LIMITED',
    };

    render(
      <QueryClientProvider client={queryClient}>
        <SalesForm
          isOpen={true}
          onClose={vi.fn()}
          editData={listRowEditData}
          invoicePrefix="KE/26-27/"
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(getSalesInvoice).toHaveBeenCalledWith('inv-186');
    });

    await waitFor(() => {
      expect(screen.getAllByDisplayValue('15168-2.5L: Acetone ACS, 99.5%').length).toBeGreaterThan(0);
      expect(screen.getAllByDisplayValue('93314-500ml: Tetraethyl Orthosilicate (TEOS), 98%, 28-28.8% SiO2').length).toBeGreaterThan(0);
    });

    expect(screen.getAllByDisplayValue('29141100').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('29209000').length).toBeGreaterThan(0);
  });
});
