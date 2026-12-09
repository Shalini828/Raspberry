import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/store/useAppStore';
import { PendingRefundsPanel } from './PendingRefundsPanel';
import { UniversityAccessCard } from './UniversityAccessCard';
import type { PendingRefundDto, UniversityAccessOverviewDto } from '@/services/api/adminOpsApi';

const api = vi.hoisted(() => ({
  pendingRefunds: vi.fn(),
  retryRefund: vi.fn(),
  universityAccess: vi.fn(),
  grantUniversityAccess: vi.fn(),
  revokeUniversityAccess: vi.fn(),
}));

vi.mock('@/services/api/adminOpsApi', () => ({ adminOpsApi: api }));

const stuck: PendingRefundDto = {
  order_id: 41,
  pantry_id: 1,
  pantry_name: 'Vivekananda Hostel Pantry',
  payment_id: 9,
  payment_method: 'upi',
  amount: '120.00',
  refund_id: 3,
  refund_status: 'failed',
  failure_reason: 'Simulated refund failure',
  last_attempt_at: '2026-12-09T10:00:00Z',
  cancelled_at: '2026-12-09T09:55:00Z',
};

const refreshFromApi = vi.fn().mockResolvedValue(undefined);

describe('Refunds needing attention', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    refreshFromApi.mockClear();
    useAppStore.setState({ refreshFromApi });
  });

  it('stays hidden when nothing is waiting', async () => {
    api.pendingRefunds.mockResolvedValue([]);
    const { container } = render(<PendingRefundsPanel />);
    await vi.waitFor(() => expect(api.pendingRefunds).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('lists a stuck refund with why it failed', async () => {
    api.pendingRefunds.mockResolvedValue([stuck]);
    render(<PendingRefundsPanel />);
    expect(await screen.findByText(/Order 41 · ₹120/)).toBeInTheDocument();
    expect(screen.getByText('Last attempt failed: Simulated refund failure')).toBeInTheDocument();
    expect(screen.getByText(/paid by upi/)).toBeInTheDocument();
  });

  it('retries, reports the refund and reloads orders', async () => {
    api.pendingRefunds.mockResolvedValueOnce([stuck]).mockResolvedValueOnce([]);
    api.retryRefund.mockResolvedValue({ status: 'success', failure_reason: null });
    render(<PendingRefundsPanel />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry refund for order 41' }));

    expect(await screen.findByText('Order 41: ₹120 refunded.')).toBeInTheDocument();
    expect(api.retryRefund).toHaveBeenCalledWith(41);
    expect(refreshFromApi).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Retry refund/ })).not.toBeInTheDocument();
  });

  it('says so when the retry fails again, and keeps the order listed', async () => {
    api.pendingRefunds.mockResolvedValue([stuck]);
    api.retryRefund.mockResolvedValue({ status: 'failed', failure_reason: 'Gateway timeout' });
    render(<PendingRefundsPanel />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry refund for order 41' }));

    expect(await screen.findByText(/refund failed again \(Gateway timeout\)/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry refund for order 41' })).toBeInTheDocument();
  });

  it('shows a server refusal', async () => {
    api.pendingRefunds.mockResolvedValue([stuck]);
    api.retryRefund.mockRejectedValue(new Error('This order is not awaiting a refund (status: cancelled)'));
    render(<PendingRefundsPanel />);

    fireEvent.click(await screen.findByRole('button', { name: 'Retry refund for order 41' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('not awaiting a refund');
  });
});

const overview: UniversityAccessOverviewDto = {
  universities: [{
    university_id: 1,
    name: 'Gautam Buddha University',
    admins: [{ user_id: 7, name: 'Kavya Rao', email: 'kavya@example.test', assigned_at: null }],
  }],
  available_admins: [
    { user_id: 7, name: 'Kavya Rao', email: 'kavya@example.test' },
    { user_id: 8, name: 'Bala Admin', email: 'bala@example.test' },
  ],
};

describe('University access', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    useAppStore.setState({ adminAccount: { id: '7', name: 'Kavya Rao', email: 'kavya@example.test', title: 'Admin' } });
  });

  it('shows who looks after each university and blocks removing the last admin', async () => {
    api.universityAccess.mockResolvedValue(overview);
    render(<UniversityAccessCard />);

    const section = await screen.findByRole('region', { name: 'Gautam Buddha University' });
    expect(within(section).getByText('Kavya Rao')).toBeInTheDocument();
    expect(within(section).getByText('(you)')).toBeInTheDocument();
    expect(within(section).getByRole('button', { name: 'Remove Kavya Rao from Gautam Buddha University' })).toBeDisabled();
  });

  it('gives another admin access', async () => {
    api.universityAccess.mockResolvedValue(overview);
    api.grantUniversityAccess.mockResolvedValue({
      ...overview,
      universities: [{
        ...overview.universities[0],
        admins: [...overview.universities[0].admins, { user_id: 8, name: 'Bala Admin', email: 'bala@example.test', assigned_at: null }],
      }],
    });
    render(<UniversityAccessCard />);

    fireEvent.change(await screen.findByLabelText('Admin to add to Gautam Buddha University'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give access' }));

    expect(await screen.findByText('Bala Admin now looks after Gautam Buddha University.')).toBeInTheDocument();
    expect(api.grantUniversityAccess).toHaveBeenCalledWith(1, 8);
    expect(screen.getByRole('button', { name: 'Remove Bala Admin from Gautam Buddha University' })).toBeEnabled();
  });

  it('removes an admin and shows a refusal from the server', async () => {
    const withBala = {
      ...overview,
      universities: [{
        ...overview.universities[0],
        admins: [...overview.universities[0].admins, { user_id: 8, name: 'Bala Admin', email: 'bala@example.test', assigned_at: null }],
      }],
    };
    api.universityAccess.mockResolvedValue(withBala);
    api.revokeUniversityAccess.mockRejectedValue(new Error('A university must keep at least one admin. Add another admin first.'));
    render(<UniversityAccessCard />);

    fireEvent.click(await screen.findByRole('button', { name: 'Remove Bala Admin from Gautam Buddha University' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('at least one admin');
    expect(api.revokeUniversityAccess).toHaveBeenCalledWith(1, 8);
  });

  it('shows a load error instead of an empty list', async () => {
    api.universityAccess.mockRejectedValue(new Error('No university is assigned to this admin'));
    render(<UniversityAccessCard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No university is assigned to this admin');
  });
});
