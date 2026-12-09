import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { Order } from '@/types';
import { formatINR } from '@/utils/format';
import { paymentStatusBadge } from '@/utils/orderStatus';

interface OrderCancellationModalProps {
  order: Order | null;
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export const OrderCancellationModal: React.FC<OrderCancellationModalProps> = ({
  order,
  isOpen,
  isLoading,
  error,
  onClose,
  onConfirm,
}) => {
  if (!order) return null;

  const payment = paymentStatusBadge(order.paymentStatus);
  const paid = order.paymentStatus === 'paid';

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isLoading) onClose();
      }}
      title="Cancel this order?"
      subtitle={`Order ${order.id} at ${order.pantryName}`}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-status-warning/25 bg-status-warning-bg p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink-primary">Please confirm order cancellation</p>
            <p className="mt-1 text-xs text-ink-secondary">
              {paid
                ? 'The backend demo flow simulates a refund for a successful payment and returns the resulting payment status. It does not initiate a real payment-provider refund.'
                : 'No successful payment is recorded, so no refund is expected. The backend will cancel the order and release its reserved stock.'}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-surface-canvas p-4 text-sm">
          <div>
            <dt className="text-xs font-semibold text-ink-muted">
              {paid ? 'Amount paid' : 'Order total'}
            </dt>
            <dd className="mt-0.5 font-extrabold text-ink-primary">{formatINR(order.totalAmount)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-ink-muted">Payment status</dt>
            <dd className="mt-1"><Badge variant={payment.variant}>{payment.label}</Badge></dd>
          </div>
        </dl>

        {error && (
          <p role="alert" className="rounded-control border border-status-danger/25 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-surface-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={isLoading} onClick={onClose}>
            Keep order
          </Button>
          <Button
            variant="danger"
            isLoading={isLoading}
            disabled={isLoading}
            onClick={onConfirm}
          >
            Confirm cancellation
          </Button>
        </div>
      </div>
    </Modal>
  );
};
