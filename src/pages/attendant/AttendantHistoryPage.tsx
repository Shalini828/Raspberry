import React from 'react';
import { CheckCircle2, History } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime, formatINR } from '@/utils/format';

export const AttendantHistoryPage: React.FC = () => {
  const orders = useAppStore((s) => s.orders);
  const pantries = useAppStore((s) => s.pantries);
  const attendantAccount = useAppStore((s) => s.attendantAccount);

  const activePantryId = attendantAccount?.assignedPantryId || pantries[0]?.id;
  const pantry = pantries.find((p) => p.id === activePantryId);

  const collected = orders.filter(
    (o) => o.pantryId === activePantryId && o.collectionStatus === 'collected'
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Collection History</h1>
        <p className="text-sm text-ink-secondary">
          Completed QR handovers at {pantry?.name}
        </p>
      </div>

      {collected.length === 0 ? (
        <EmptyState
          icon={<History className="h-7 w-7" />}
          title="No Handovers Recorded Yet"
          description="Confirmed collections at this pantry counter will appear here with timestamps."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-surface-border bg-surface-subtle text-xs font-bold uppercase text-ink-muted">
                <tr>
                  <th className="px-5 py-3.5">Receipt</th>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Items</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Collected At</th>
                  <th className="px-5 py-3.5">Verified By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {collected.map((order) => (
                  <tr key={order.id} className="hover:bg-surface-canvas/60">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-ink-primary">
                        {order.receiptCode}
                      </p>
                      <p className="text-[11px] text-ink-muted">{order.id}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink-primary">{order.studentName}</p>
                      <p className="text-xs text-ink-muted">{order.studentEmail}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-ink-primary">
                      {formatINR(order.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary">
                      {formatDateTime(order.collectedAt || order.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> {order.collectedBy || 'Attendant'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
