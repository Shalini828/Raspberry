import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';

const pendingRequest = vi.hoisted(() => vi.fn());

vi.mock('@/services/api/verificationAdminApi', () => ({
  verificationAdminApi: {
    pending: pendingRequest,
  },
}));

describe('AdminLayout verification navigation', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'admin',
      adminAccount: { id: 'admin-1', name: 'Admin', email: 'admin@example.test', title: 'Administrator' },
    });
    pendingRequest.mockReset();
    pendingRequest.mockResolvedValue([
      { attempt_id: 1 },
      { attempt_id: 2 },
    ]);
  });

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  it('displays the pending verification count in the admin navigation', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/overview']}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="overview" element={<p>Admin overview</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByLabelText('2 pending verifications')).toBeInTheDocument();
    expect(screen.getByText('Verification Queue')).toBeInTheDocument();
  });

  it('limits pantry-manager navigation and does not request admin verification data', () => {
    useAppStore.setState({
      activeRole: 'pantry_manager',
      adminAccount: { id: 'manager-1', name: 'Manager', email: 'manager@example.test', title: 'Pantry Manager' },
    });

    render(
      <MemoryRouter initialEntries={['/admin/overview']}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="overview" element={<p>Operations overview</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Suppliers & Restocking')).toBeInTheDocument();
    expect(screen.queryByText('Analytics')).not.toBeInTheDocument();
    expect(screen.queryByText('Verification Queue')).not.toBeInTheDocument();
    expect(screen.queryByText('Settings')).not.toBeInTheDocument();
    expect(pendingRequest).not.toHaveBeenCalled();
  });
});
