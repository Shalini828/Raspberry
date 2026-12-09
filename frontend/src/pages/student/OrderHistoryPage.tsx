import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, QrCode, ReceiptText, XCircle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { canStudentCancelOrder, orderStatusBadge, paymentStatusBadge } from '@/utils/orderStatus';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { OrderCancellationModal } from '@/components/orders/OrderCancellationModal';
import { formatDateTime, formatINR } from '@/utils/format';
import { isApiMode } from '@/services/apiClient';
import { Order } from '@/types';

export const OrderHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const orders = useAppStore((s) => s.orders);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const cancelStudentOrder = useAppStore((s) => s.cancelStudentOrder);
  const apiMode = isApiMode();
  const [cancelCandidate, setCancelCandidate] = useState<Order | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const studentOrders = orders.filter((o) => o.studentId === currentStudentId);

  const confirmCancellation = async () => {
    if (!cancelCandidate || cancelBusy) return;
    setCancelBusy(true);
    setCancelError(null);
    const result = await cancelStudentOrder(cancelCandidate.id);
    setCancelBusy(false);
    if (result.success) {
      setActionMessage(result.message);
      setCancelCandidate(null);
    } else {
      setCancelError(result.message);
    }
  };

  if (studentOrders.length === 0) {
    return (
      <EmptyState
        icon={<ReceiptText className="h-7 w-7" />}
        title="No Campus Pantry Orders Yet"
        description="Once you complete a purchase at a hostel pantry, your digital QR receipt will appear here."
        actionLabel="Explore Campus Pantry"
        onAction={() => navigate('/student/pantry')}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Your Orders & Receipts</h1>
        <p className="text-sm text-ink-secondary">
          Tap any order to open its digital QR receipt for pantry counter collection.
        </p>
      </div>

      {actionMessage && <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">{actionMessage}</p>}

      <div className="space-y-3.5">
        {studentOrders.map((order) => {
          const collected = order.collectionStatus === 'collected';
          const cancelled = order.collectionStatus === 'cancelled';
          const status = orderStatusBadge(order);
          const payment = paymentStatusBadge(order.paymentStatus);
          return (
            <Card key={order.id} hover className="p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-ink-primary">
                      {order.id}
                    </span>
                    <Badge variant={status.variant}>
                      {cancelled ? <XCircle className="h-3 w-3" /> : collected ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                      {status.label}
                    </Badge>
                    <Badge variant="neutral">{order.receiptCode}</Badge>
                  </div>
                  <p className="text-sm font-bold text-ink-primary">{order.pantryName}</p>
                  <p className="text-xs text-ink-muted">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Ordered {formatDateTime(order.createdAt)} • {payment.label}
                    {order.paymentStatus === 'paid' ? ` via ${order.paymentMethod.toUpperCase()}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <div className="text-left sm:text-right">
                    <p className="text-lg font-extrabold text-ink-primary">
                      {formatINR(order.totalAmount)}
                    </p>
                    <p className="text-[11px] font-semibold text-status-success">
                      ₹0 delivery fee
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {apiMode && canStudentCancelOrder(order) && (
                      <Button
                        size="sm"
                        variant="danger"
                        leftIcon={<XCircle className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setCancelError(null);
                          setCancelCandidate(order);
                        }}
                      >
                        Cancel order
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={collected ? 'outline' : 'primary'}
                      onClick={() => navigate(`/student/orders/${order.id}`)}
                      leftIcon={<QrCode className="h-3.5 w-3.5" />}
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      View Receipt
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <OrderCancellationModal
        order={cancelCandidate}
        isOpen={Boolean(cancelCandidate)}
        isLoading={cancelBusy}
        error={cancelError}
        onClose={() => {
          if (!cancelBusy) {
            setCancelCandidate(null);
            setCancelError(null);
          }
        }}
        onConfirm={() => void confirmCancellation()}
      />
    </div>
  );
};
