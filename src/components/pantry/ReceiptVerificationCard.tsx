import React from 'react';
import { CheckCircle2, PackageCheck, UserCheck } from 'lucide-react';
import { Order } from '@/types';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { formatDateTime, formatINR } from '@/utils/format';

interface ReceiptVerificationCardProps {
  order: Order;
  onConfirmHandover: (orderId: string) => void;
}

export const ReceiptVerificationCard: React.FC<ReceiptVerificationCardProps> = ({
  order,
  onConfirmHandover,
}) => {
  const isCollected = order.collectionStatus === 'collected';

  return (
    <Card className="border-2 border-status-success/40 p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant={isCollected ? 'neutral' : 'success'}>
              {isCollected ? 'Already Collected' : 'Valid & Ready for Handover'}
            </Badge>
            <span className="font-mono text-xs font-bold text-ink-muted">
              {order.receiptCode}
            </span>
          </div>
          <h3 className="mt-2 text-lg font-extrabold text-ink-primary">{order.id}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-secondary">
            <UserCheck className="h-3.5 w-3.5 text-brand-orange" />
            <span>
              {order.studentName} ({order.studentEmail}) • Paid {formatINR(order.totalAmount)}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Ordered {formatDateTime(order.createdAt)} • TXN {order.transactionId}
          </p>
        </div>
      </div>

      <div>
        <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
          Items to Hand Over ({order.items.reduce((s, i) => s + i.quantity, 0)} units)
        </h4>
        <div className="space-y-2">
          {order.items.map((item) => (
            <div
              key={item.productId}
              className="flex items-center justify-between rounded-xl border border-surface-border bg-surface-canvas px-4 py-2.5"
            >
              <div className="flex items-center gap-3">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-10 w-10 rounded-lg bg-white object-contain p-0.5"
                />
                <div>
                  <p className="text-sm font-bold text-ink-primary">{item.name}</p>
                  <p className="text-xs text-ink-muted">{item.unit}</p>
                </div>
              </div>
              <span className="rounded-xl bg-brand-orange-light px-3 py-1 text-sm font-extrabold text-brand-orange-hover">
                Qty: {item.quantity}
              </span>
            </div>
          ))}
        </div>
      </div>

      {isCollected ? (
        <div className="flex items-center gap-2 rounded-xl bg-surface-subtle p-3.5 text-xs font-semibold text-ink-secondary">
          <CheckCircle2 className="h-4 w-4 text-status-success" />
          <span>
            Handed over on {formatDateTime(order.collectedAt || order.createdAt)} by{' '}
            {order.collectedBy || 'Attendant'}.
          </span>
        </div>
      ) : (
        <Button
          size="lg"
          variant="success"
          className="w-full"
          leftIcon={<PackageCheck className="h-5 w-5" />}
          onClick={() => onConfirmHandover(order.id)}
        >
          Confirm Physical Handover & Mark Collected
        </Button>
      )}
    </Card>
  );
};
