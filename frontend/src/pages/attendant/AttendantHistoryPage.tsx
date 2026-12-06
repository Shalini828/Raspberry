import React, { useMemo, useState } from 'react';
import { CheckCircle2, History, Search } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDateTime, formatINR } from '@/utils/format';

export const AttendantHistoryPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const orders = useAppStore((s) => s.orders);
  const pantries = useAppStore((s) => s.pantries);
  const attendantAccount = useAppStore((s) => s.attendantAccount);

  const activePantryId = attendantAccount?.assignedPantryId || pantries[0]?.id;
  const pantry = pantries.find((p) => p.id === activePantryId);

  const collected = orders.filter(
    (o) => o.pantryId === activePantryId && o.collectionStatus === 'collected'
  ).sort((a, b) => new Date(b.collectedAt || b.createdAt).getTime() - new Date(a.collectedAt || a.createdAt).getTime());
  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return collected;
    return collected.filter((order) =>
      [order.receiptCode, order.id, order.studentName, order.studentEmail, order.collectedBy]
        .some((value) => value?.toLowerCase().includes(query))
    );
  }, [collected, search]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Collection History</h1>
        <p className="text-sm text-ink-secondary">
          Completed QR handovers at {pantry?.name}
        </p>
      </div>

      {collected.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input aria-label="Search collection history" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search receipt, order, or student" className="w-full rounded-2xl border border-surface-border bg-white py-3 pl-11 pr-20 text-sm shadow-soft placeholder:text-ink-muted focus:border-brand-orange-strong focus:outline-none focus:ring-2 focus:ring-brand-orange/20" />
          {search && <button type="button" onClick={() => setSearch('')} className="absolute right-3 top-1/2 min-h-11 -translate-y-1/2 rounded-control px-2 text-sm font-semibold text-brand-orange-hover focus-visible:outline-none">Clear</button>}
        </div>
      )}
      {collected.length === 0 ? (
        <EmptyState
          icon={<History className="h-7 w-7" />}
          title="No Handovers Recorded Yet"
          description="Confirmed collections at this pantry counter will appear here with timestamps."
        />
      ) : visibleOrders.length === 0 ? (
        <EmptyState icon={<History className="h-7 w-7" />} title="No matching collections" description="Try a different receipt code, order ID, or student name." />
      ) : (
        <>
        <p className="text-xs text-ink-secondary" role="status">Showing {visibleOrders.length} of {collected.length} completed collections.</p>
        <div className="space-y-3 lg:hidden">
          {visibleOrders.map((order) => (
            <Card key={order.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-bold text-ink-primary">{order.receiptCode}</p>
                  <p className="break-all text-[11px] text-ink-muted">{order.id}</p>
                </div>
                <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Collected</Badge>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs">
                <span className="font-semibold text-ink-primary">{order.studentName}</span>
                <span className="font-bold text-ink-primary">{formatINR(order.totalAmount)}</span>
              </div>
              <p className="text-xs text-ink-secondary">{order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3 text-[11px] text-ink-muted">
                <span>{formatDateTime(order.collectedAt || order.createdAt)}</span>
                <span>By {order.collectedBy || 'Attendant'}</span>
              </div>
            </Card>
          ))}
        </div>
        <Card padding="none" className="hidden overflow-hidden lg:block">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Receipt</th>
                  <th scope="col">Student</th>
                  <th scope="col">Items</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Collected At</th>
                  <th scope="col">Status</th>
                  <th scope="col">Verified By</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-surface-canvas/60">
                    <td>
                      <p className="font-mono text-xs font-bold text-ink-primary">
                        {order.receiptCode}
                      </p>
                      <p className="text-[11px] text-ink-muted">{order.id}</p>
                    </td>
                    <td>
                      <p className="font-semibold text-ink-primary">{order.studentName}</p>
                      <p className="text-xs text-ink-muted">{order.studentEmail}</p>
                    </td>
                    <td className="text-xs text-ink-secondary">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="font-bold text-ink-primary">
                      {formatINR(order.totalAmount)}
                    </td>
                    <td className="text-xs text-ink-secondary">
                      {formatDateTime(order.collectedAt || order.createdAt)}
                    </td>
                    <td><Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Collected</Badge></td>
                    <td>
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
        </>
      )}
    </div>
  );
};
