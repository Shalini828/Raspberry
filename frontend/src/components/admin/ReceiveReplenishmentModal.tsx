import React, { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, PackageCheck } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ReplenishmentOrderDetailDto, replenishmentApi } from '@/services/api/replenishmentApi';
import { normalizeApiError } from '@/services/apiClient';

interface ReceiveLineForm {
  itemId: number;
  productName: string;
  remaining: number;
  quantity: string;
  expiryDate: string;
  include: boolean;
}

interface ReceiveReplenishmentModalProps {
  order: ReplenishmentOrderDetailDto | null;
  isOpen: boolean;
  onClose: () => void;
  onReceived: (order: ReplenishmentOrderDetailDto) => void;
}

export const ReceiveReplenishmentModal: React.FC<ReceiveReplenishmentModalProps> = ({
  order,
  isOpen,
  onClose,
  onReceived,
}) => {
  const [lines, setLines] = useState<ReceiveLineForm[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !order) return;
    setLines(order.items
      .map((item) => ({
        itemId: item.item_id,
        productName: item.product_name,
        remaining: item.requested_quantity - item.received_quantity,
        quantity: String(item.requested_quantity - item.received_quantity),
        expiryDate: '',
        include: item.requested_quantity > item.received_quantity,
      }))
      .filter((item) => item.remaining > 0));
    setError(null);
  }, [isOpen, order]);

  const toggleLine = (itemId: number, include: boolean) => {
    setLines((current) => current.map((line) => line.itemId === itemId ? { ...line, include } : line));
  };

  const updateLine = (itemId: number, field: 'quantity' | 'expiryDate', value: string) => {
    setLines((current) => current.map((line) => line.itemId === itemId ? { ...line, [field]: value } : line));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!order || submitting) return;
    const included = lines.filter((line) => line.include);
    if (included.length === 0) {
      setError('Select at least one item to receive.');
      return;
    }
    const receiveItems = [];
    for (const line of included) {
      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > line.remaining) {
        setError(`Enter a whole-number quantity from 1 to ${line.remaining} for ${line.productName}.`);
        return;
      }
      receiveItems.push({
        item_id: line.itemId,
        quantity,
        ...(line.expiryDate ? { expiry_date: line.expiryDate } : {}),
      });
    }

    setSubmitting(true);
    setError(null);
    try {
      const updated = await replenishmentApi.receive(order.replenishment_id, { items: receiveItems });
      onReceived(updated);
    } catch (requestError) {
      setError(normalizeApiError(requestError).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Receive delivery"
      subtitle={order ? `Replenishment order ${order.replenishment_id}` : undefined}
      maxWidth="lg"
    >
      {order && (
        <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <p className="text-sm text-ink-secondary">
            Record delivered quantities. Expiry dates are optional and are recorded per received stock batch.
          </p>
          <div className="space-y-3">
            {lines.map((line) => (
              <Card key={line.itemId} className="space-y-3 p-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={line.include}
                    disabled={submitting}
                    onChange={(event) => toggleLine(line.itemId, event.target.checked)}
                    aria-label={`Receive ${line.productName}`}
                    className="mt-1 h-4 w-4 rounded border-surface-border text-brand-orange-strong focus:ring-brand-orange-strong"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-primary">{line.productName}</span>
                    <span className="block text-xs text-ink-muted">
                      {line.remaining} remaining of {line.remaining + (order.items.find((item) => item.item_id === line.itemId)?.received_quantity ?? 0)} requested
                    </span>
                  </span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Quantity received"
                    name={`receive_quantity_${line.itemId}`}
                    type="number"
                    min={1}
                    max={line.remaining}
                    step={1}
                    value={line.quantity}
                    onChange={(event) => updateLine(line.itemId, 'quantity', event.target.value)}
                    disabled={!line.include || submitting}
                  />
                  <Input
                    label="Expiry date (optional)"
                    name={`expiry_date_${line.itemId}`}
                    type="date"
                    value={line.expiryDate}
                    onChange={(event) => updateLine(line.itemId, 'expiryDate', event.target.value)}
                    disabled={!line.include || submitting}
                  />
                </div>
              </Card>
            ))}
          </div>
          {lines.length === 0 && (
            <p role="status" className="rounded-control bg-surface-subtle p-3 text-sm text-ink-secondary">
              No outstanding items are available to receive.
            </p>
          )}
          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 border-t border-surface-border pt-4 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={submitting} onClick={onClose}>Cancel</Button>
            <Button
              type="submit"
              isLoading={submitting}
              disabled={submitting || lines.length === 0 || !lines.some((line) => line.include)}
              leftIcon={<PackageCheck className="h-4 w-4" />}
            >
              Save received quantities
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
