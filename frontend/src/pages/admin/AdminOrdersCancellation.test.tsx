import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Order } from '@/types';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminOrdersPage } from './AdminOrdersPage';

const staffOrder: Order = {
  id: '84',
  receiptCode: 'RCPT-0084',
  qrPayload: 'receipt-token',
  studentId: 'student-1',
  studentName: 'Arun Das',
  studentEmail: 'arun@campus.example',
  universityId: 'university-1',
  pantryId: 'pantry-1',
  pantryName: 'North Campus Pantry',
  pantryLocation: 'Block A',
  items: [],
  subtotalMrp: 80,
  itemDiscount: 0,
  promoDiscount: 0,
  taxAmount: 4,
  deliveryFee: 0,
  totalAmount: 84,
  paymentMethod: 'upi',
  paymentStatus: 'paid',
  transactionId: 'SIM-84',
  collectionStatus: 'preparing',
  backendStatus: 'confirmed',
  createdAt: '2026-12-09T08:00:00Z',
};

describe('admin order cancellation controls', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      orders: [staffOrder],
      activeRole: 'admin',
      markOrderReady: vi.fn().mockResolvedValue(true),
    });
  });

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  it('lets an admin confirm cancellation for a paid, active order', async () => {
    const cancelStaffOrder = vi.fn().mockResolvedValue({
      success: true,
      order: { ...staffOrder, backendStatus: 'cancelled', collectionStatus: 'cancelled', paymentStatus: 'refunded' },
      message: 'Order cancelled. The backend reports the simulated payment refund as complete.',
    });
    useAppStore.setState({ cancelStaffOrder });

    render(
      <MemoryRouter>
        <AdminOrdersPage />
      </MemoryRouter>
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Amount paid')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByText(/simulated payment refund as complete/)).toBeInTheDocument();
    expect(cancelStaffOrder).toHaveBeenCalledWith(staffOrder.id);
  });

  it('does not expose the admin order cancellation action to attendants', () => {
    useAppStore.setState({ activeRole: 'attendant' });

    render(
      <MemoryRouter>
        <AdminOrdersPage />
      </MemoryRouter>
    );

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });
});
