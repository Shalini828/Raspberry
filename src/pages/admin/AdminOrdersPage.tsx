import React, { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { Order } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Modal } from '@/components/common/Modal';
import { formatDateTime, formatINR } from '@/utils/format';

export const AdminOrdersPage: React.FC = () => {
  const orders = useAppStore((s) => s.orders);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready_for_collection' | 'collected'>(
    'all'
  );
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesStatus =
        statusFilter === 'all' || o.collectionStatus === statusFilter;
      const matchesSearch =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.receiptCode.toLowerCase().includes(q) ||
        o.studentName.toLowerCase().includes(q) ||
        o.pantryName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-ink-primary">Order Management</h2>
        <p className="text-sm text-ink-secondary">
          Search by Order ID or receipt code, filter collection states, and inspect itemized receipts
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID (e.g. ORD-2612-8421), student, or pantry..."
              className="w-full rounded-xl border border-surface-border py-2 pl-9 pr-3 text-sm focus:border-brand-orange focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5">
            {(
              [
                { id: 'all', label: 'All Orders' },
                { id: 'ready_for_collection', label: 'Ready for Collection' },
                { id: 'collected', label: 'Collected' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === opt.id
                    ? 'bg-brand-orange text-white'
                    : 'bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-surface-border bg-surface-subtle text-xs font-bold uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3.5">Order ID</th>
                <th className="px-4 py-3.5">Student</th>
                <th className="px-4 py-3.5">Pantry</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Payment</th>
                <th className="px-4 py-3.5">Collection</th>
                <th className="px-4 py-3.5">Created</th>
                <th className="px-4 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-surface-canvas/70">
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-bold text-ink-primary">{order.id}</p>
                    <p className="text-[11px] text-ink-muted">{order.receiptCode}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink-primary">{order.studentName}</p>
                    <p className="text-xs text-ink-muted">{order.studentEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-ink-secondary">
                    {order.pantryName}
                  </td>
                  <td className="px-4 py-3 font-extrabold text-ink-primary">
                    {formatINR(order.totalAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="success">{order.paymentStatus.toUpperCase()}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        order.collectionStatus === 'collected' ? 'success' : 'orange'
                      }
                    >
                      {order.collectionStatus === 'collected' ? 'Collected' : 'Ready'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {formatDateTime(order.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedOrder(order)}
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      Inspect
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order ${selectedOrder.id}` : ''}
        subtitle={
          selectedOrder
            ? `${selectedOrder.pantryName} • TXN ${selectedOrder.transactionId}`
            : ''
        }
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="neutral">Receipt: {selectedOrder.receiptCode}</Badge>
              <Badge variant="success">Payment: {selectedOrder.paymentStatus}</Badge>
              <Badge
                variant={
                  selectedOrder.collectionStatus === 'collected' ? 'success' : 'orange'
                }
              >
                {selectedOrder.collectionStatus === 'collected'
                  ? 'Collected'
                  : 'Ready for Collection'}
              </Badge>
            </div>

            <div className="divide-y divide-surface-border rounded-xl border border-surface-border">
              {selectedOrder.items.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between px-4 py-2.5 text-xs"
                >
                  <span className="font-semibold text-ink-primary">
                    {item.quantity} × {item.name} ({item.unit})
                  </span>
                  <span className="font-bold">{formatINR(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-ink-secondary">
                <span>Delivery Fee</span>
                <span className="font-semibold text-status-success">₹0</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Taxes (GST)</span>
                <span>{formatINR(selectedOrder.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-surface-border pt-2 text-sm font-extrabold text-ink-primary">
                <span>Total Paid</span>
                <span>{formatINR(selectedOrder.totalAmount)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
