// @vitest-environment jsdom

import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../api/hr', () => ({
  hrApi: {
    getDepartments: vi.fn().mockResolvedValue({ data: { results: [{ id: 'dept-1', name: 'Sales' }] } }),
    getDesignations: vi.fn().mockResolvedValue({ data: { results: [{ id: 'desig-1', name: 'Executive' }] } }),
    getEmployees: vi.fn().mockResolvedValue({ data: { results: [] } }),
    updateEmployee: vi.fn(),
  },
}));

vi.mock('../../api/inventory', () => ({
  getWarehouses: vi.fn().mockResolvedValue({ results: [] }),
}));

vi.mock('../../api/users', () => ({
  getUserProfile: vi.fn().mockResolvedValue({}),
}));

vi.mock('../../components/hr/SalaryBreakdownCalculator', () => ({
  default: () => (
    <label>
      Test salary field
      <input type="text" />
    </label>
  ),
  INDIAN_STATES: ['Maharashtra'],
}));

import { hrApi } from '../../api/hr';
import EmployeeFormModal from './EmployeeFormModal';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('EmployeeFormModal', () => {
  it('saves only after an explicit action on the final step and keeps the editor open', async () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    hrApi.updateEmployee.mockResolvedValue({ data: { id: 'employee-1' } });
    const employee = {
      id: 'employee-1',
      full_name: 'Test Employee',
      personal_email: 'old@example.com',
      personal_phone: '9876543210',
      date_of_birth: '1990-01-01',
      date_of_joining: '2023-01-01',
      gender: 'F',
      employment_type: 'full_time',
      status: 'active',
      department: 'dept-1',
      designation: 'desig-1',
      work_state: 'Maharashtra',
      bank_name: 'Test Bank',
      bank_account_number: '1234567890',
      bank_ifsc: 'TEST0001234',
      account_holder_name: 'Test Employee',
      current_ctc: 50000,
      salary_details: {
        monthly_ctc: 50000,
        earnings: {},
        components: {},
      },
    };
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <EmployeeFormModal
          isOpen
          onClose={onClose}
          employee={employee}
          onSuccess={onSuccess}
        />
      </QueryClientProvider>
    );

    await screen.findByText('Step 1 of 6');
    for (let step = 0; step < 5; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    }

    expect(hrApi.updateEmployee).not.toHaveBeenCalled();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText('Test salary field'));
    await user.keyboard('{Enter}');
    expect(hrApi.updateEmployee).not.toHaveBeenCalled();

    fireEvent.submit(document.body.querySelector('form'));
    expect(hrApi.updateEmployee).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save Employee' }));
    await waitFor(() => expect(hrApi.updateEmployee).toHaveBeenCalledWith('employee-1', expect.any(Object)));

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(await screen.findByText('Changes saved')).toBeTruthy();
    expect(screen.getByText('Step 6 of 6')).toBeTruthy();
  });
});
