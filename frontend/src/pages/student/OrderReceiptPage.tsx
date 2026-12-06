import React from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Receipt,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { QrCodeView } from '@/components/common/QrCodeView';
import { formatDateTime, formatINR } from '@/utils/format';

export const OrderReceiptPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const justPaid = (location.state as { justPaid?: boolean } | null)?.justPaid;

  const orders = useAppStore((s) => s.orders);
  const switchDemoRole = useAppStore((s) => s.switchDemoRole);

  const order = orders.find((o) => o.id === orderId);

  if (!order) {
    return (
      <EmptyState
        title="Receipt Not Found"
        description="We could not locate this order receipt in your local session."
        actionLabel="Back to Order History"
        onAction={() => navigate('/student/orders')}
      />
    );
  }

  const isCollected = order.collectionStatus === 'collected';
  const isCancelled = order.collectionStatus === 'cancelled';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/student/orders')}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Orders
        </Button>

        {!isCollected && !isCancelled && (
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Store className="h-4 w-4 text-brand-orange-hover" />}
            onClick={() => {
              switchDemoRole('attendant');
              navigate('/attendant/scan', { state: { prefillCode: order.receiptCode } });
            }}
          >
            Test Attendant Verification
          </Button>
        )}
      </div>

      {justPaid && (
        <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-status-success-bg p-4 text-status-success">
          <CheckCircle2 className="h-6 w-6 shrink-0" />
          <div>
            <p className="text-sm font-extrabold">Simulated Payment Successful!</p>
            <p className="text-xs">
              Show this digital QR receipt at {order.pantryName} to collect your items.
            </p>
          </div>
        </div>
      )}

      <Card className="min-w-0 overflow-hidden" padding="none">
        {/* Top Receipt Header */}
        <div className="border-b border-surface-border bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-brand-orange-hover" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Digital Pantry Receipt
                </span>
              </div>
              <h1 className="mt-1 text-2xl font-extrabold text-ink-primary">{order.id}</h1>
              <p className="mt-0.5 text-xs text-ink-muted">
                Transaction {order.transactionId} • {formatDateTime(order.createdAt)}
              </p>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <Badge variant={isCancelled ? 'danger' : isCollected ? 'success' : 'orange'}>
                {isCancelled ? <>Cancelled</> : isCollected ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Collected
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" /> Ready for Collection
                  </>
                )}
              </Badge>
              <Badge variant="success">Payment: {order.paymentStatus.toUpperCase()}</Badge>
            </div>
          </div>
        </div>

        {/* QR Code + Collection Instructions */}
        <div className="grid gap-6 border-b border-surface-border bg-surface-canvas p-4 sm:p-6 md:grid-cols-12 md:items-center">
          {isCancelled && <div role="status" className="md:col-span-12 rounded-control border border-status-danger/25 bg-status-danger-bg p-3 text-sm text-status-danger">This order was cancelled and its QR receipt is no longer valid.</div>}
          {!isCancelled && <div className="flex justify-center md:col-span-5">
            <QrCodeView
              value={order.qrPayload}
              size={Math.min(180, typeof window === 'undefined' ? 180 : window.innerWidth - 64)}
              label={order.receiptCode}
            />
          </div>}
          <div className="space-y-3 md:col-span-7">
            <h2 className="text-base font-extrabold text-ink-primary">
              {isCancelled ? 'Order Cancelled' : isCollected ? 'Items Handed Over' : 'Collection Instructions'}
            </h2>
            {isCancelled ? (
              <p className="text-sm font-semibold text-status-danger">This order cannot be collected. Refer to the order history for its payment record.</p>
            ) : isCollected ? (
              <p className="text-sm text-status-success font-semibold">
                Collected on {formatDateTime(order.collectedAt || order.createdAt)} (Verified by{' '}
                {order.collectedBy || 'Pantry Attendant'}). This QR receipt is now redeemed.
              </p>
            ) : (
              <ol className="list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-ink-secondary">
                <li>
                  Walk to <strong>{order.pantryName}</strong> ({order.pantryLocation}).
                </li>
                <li>
                  Show this QR code or share receipt code{' '}
                  <strong className="font-mono text-ink-primary">{order.receiptCode}</strong> with the counter attendant.
                </li>
                <li>Collect your verified items after single-use QR validation.</li>
              </ol>
            )}

            <div className="flex items-center gap-2 rounded-xl border border-surface-border bg-white px-3.5 py-2.5 text-xs font-medium text-ink-secondary">
              <MapPin className="h-4 w-4 shrink-0 text-brand-orange-hover" />
              <span>{order.pantryName} • {order.pantryLocation}</span>
            </div>
          </div>
        </div>

        {/* Purchased Items & Totals */}
        <div className="p-6 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
            Purchased Items ({order.items.length})
          </h3>
          <div className="divide-y divide-surface-border">
            {order.items.map((item) => (
              <div key={item.productId} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-12 w-12 rounded-xl bg-surface-subtle object-contain p-1"
                  />
                  <div>
                    <p className="text-sm font-bold text-ink-primary">{item.name}</p>
                    <p className="text-xs text-ink-muted">
                      {item.quantity} × {formatINR(item.unitPrice)} ({item.unit})
                    </p>
                  </div>
                </div>
                <p className="text-sm font-extrabold text-ink-primary">
                  {formatINR(item.lineTotal)}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-surface-border pt-4 text-xs">
            <div className="flex justify-between text-ink-secondary">
              <span>MRP Total</span>
              <span>{formatINR(order.subtotalMrp)}</span>
            </div>
            {order.itemDiscount > 0 && (
              <div className="flex justify-between text-status-success">
                <span>Bundle & Product Savings</span>
                <span>- {formatINR(order.itemDiscount)}</span>
              </div>
            )}
            {order.promoDiscount > 0 && (
              <div className="flex justify-between text-status-success">
                <span>Promo ({order.promoCode})</span>
                <span>- {formatINR(order.promoDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-ink-secondary">
              <span>GST</span>
              <span>{formatINR(order.taxAmount)}</span>
            </div>
            <div className="flex justify-between font-semibold text-status-success">
              <span>Delivery Fee</span>
              <span>₹0</span>
            </div>
            <div className="flex justify-between border-t border-surface-border pt-2.5 text-base font-extrabold text-ink-primary">
              <span>Total Paid ({order.paymentMethod.toUpperCase()})</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 text-[11px] text-ink-muted">
            <ShieldCheck className="h-4 w-4 text-status-success" />
            <span>Single-use encrypted receipt token • Simulated prototype transaction</span>
          </div>
        </div>
      </Card>
    </div>
  );
};
