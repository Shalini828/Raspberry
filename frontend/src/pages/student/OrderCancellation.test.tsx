import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Order } from '@/types';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { OrderHistoryPage } from './OrderHistoryPage';
import { OrderReceiptPage } from './OrderReceiptPage';

const paidOrder: Order = {
  id: '57',
  receiptCode: 'RCPT-0057',
  qrPayload: 'private-receipt-token',
  studentId: 'student-1',
  studentName: 'Maya Rao',
  studentEmail: 'maya@campus.example',
  universityId: 'university-1',
  pantryId: 'pantry-1',
  pantryName: 'North Campus Pantry',
  pantryLocation: 'Block A',
  items: [],
  subtotalMrp: 100,
  itemDiscount: 0,
  promoDiscount: 0,
  taxAmount: 5,
  deliveryFee: 0,
  totalAmount: 105,
  paymentMethod: 'upi',
  paymentStatus: 'paid',
  transactionId: 'SIM-57',
  collectionStatus: 'preparing',
  backendStatus: 'confirmed',
  createdAt: '2026-12-09T08:00:00Z',
};

function renderHistory() {
  return render(
    <MemoryRouter initialEntries={['/student/orders']}>
      <Routes>
        <Route path="/student/orders" element={<OrderHistoryPage />} />
      </Routes>
    </MemoryRouter>
  );
}

function renderReceipt() {
  return render(
    <MemoryRouter initialEntries={['/student/orders/57']}>
      <Routes>
        <Route path="/student/orders/:orderId" element={<OrderReceiptPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('student order cancellation UI', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'student',
      currentStudentId: 'student-1',
      orders: [paidOrder],
      loadOrderReceipt: vi.fn().mockResolvedValue(true),
    });
  });

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  it('confirms cancellation with the backend payment amount and updates the history state', async () => {
    const cancelStudentOrder = vi.fn(async () => {
      useAppStore.setState((state) => ({
        orders: state.orders.map((order) => order.id === paidOrder.id
          ? {
              ...order,
              backendStatus: 'cancelled',
              collectionStatus: 'cancelled',
              paymentStatus: 'refunded',
              qrPayload: '',
            }
          : order),
      }));
      return {
        success: true,
        message: 'Order cancelled. The backend reports the simulated payment refund as complete.',
      };
    });
    useAppStore.setState({ cancelStudentOrder });

    renderHistory();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Amount paid')).toBeInTheDocument();
    expect(screen.getAllByText('₹105')).toHaveLength(2);
    expect(screen.getByText(/does not initiate a real payment-provider refund/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByText(/Order cancelled\. The backend reports the simulated payment refund as complete/)).toBeInTheDocument();
    expect(cancelStudentOrder).toHaveBeenCalledWith('57');
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });

  it('keeps the confirmation open and displays cancellation errors', async () => {
    const cancelStudentOrder = vi.fn().mockResolvedValue({
      success: false,
      message: 'This order has already been collected.',
    });
    useAppStore.setState({ cancelStudentOrder });

    renderHistory();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByText('This order has already been collected.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('prevents a second cancellation submission while the first is in flight', async () => {
    let resolveCancellation!: (result: { success: boolean; message: string }) => void;
    const cancelStudentOrder = vi.fn(() => new Promise<{ success: boolean; message: string }>((resolve) => {
      resolveCancellation = resolve;
    }));
    useAppStore.setState({ cancelStudentOrder });

    renderHistory();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(cancelStudentOrder).toHaveBeenCalledTimes(1);
    resolveCancellation({ success: true, message: 'Order cancelled.' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('refreshes receipt state after cancellation and hides its QR', async () => {
    const cancelStudentOrder = vi.fn(async () => {
      useAppStore.setState((state) => ({
        orders: state.orders.map((order) => order.id === paidOrder.id
          ? {
              ...order,
              backendStatus: 'cancelled',
              collectionStatus: 'cancelled',
              paymentStatus: 'refunded',
              qrPayload: '',
            }
          : order),
      }));
      return {
        success: true,
        message: 'Order cancelled. The backend reports the simulated payment refund as complete.',
      };
    });
    useAppStore.setState({ cancelStudentOrder });

    renderReceipt();
    expect(await screen.findByRole('img', { name: 'QR code for receipt RCPT-0057' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByText('This order was cancelled and its QR receipt is no longer valid.')).toBeInTheDocument();
    expect(screen.getByText('Payment: Refunded')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'QR code for receipt RCPT-0057' })).not.toBeInTheDocument();
  });
});
