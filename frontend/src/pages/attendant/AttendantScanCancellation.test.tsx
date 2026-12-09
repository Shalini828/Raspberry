import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Order } from '@/types';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AttendantScanPage } from './AttendantScanPage';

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
  collectionStatus: 'ready_for_collection',
  backendStatus: 'ready',
  createdAt: '2026-12-09T08:00:00Z',
};

describe('attendant order cancellation controls', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'attendant',
      attendantAccount: {
        id: 'attendant-1',
        name: 'Counter Staff',
        email: 'staff@campus.example',
        assignedPantryId: 'pantry-1',
        shift: 'Morning',
      },
      pantries: [],
      orders: [],
      lookupReceipt: vi.fn().mockResolvedValue({ success: true, message: '', order: staffOrder }),
    });
  });

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  it('lets an attendant cancel an eligible order through the staff endpoint action', async () => {
    const cancelStaffOrder = vi.fn().mockResolvedValue({
      success: true,
      order: { ...staffOrder, backendStatus: 'cancelled', collectionStatus: 'cancelled', paymentStatus: 'refunded' },
      message: 'Order cancelled. The backend reports the simulated payment refund as complete.',
    });
    useAppStore.setState({ cancelStaffOrder });

    render(
      <MemoryRouter initialEntries={['/attendant/scan']}>
        <Routes>
          <Route path="/attendant/scan" element={<AttendantScanPage />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText('Manual Receipt / Order Code'), {
      target: { value: 'SCP-RECEIPT:token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify Receipt Code' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByText(/simulated payment refund as complete/)).toBeInTheDocument();
    expect(cancelStaffOrder).toHaveBeenCalledWith(staffOrder.id);
  });
});
