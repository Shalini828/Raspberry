import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RotateCw, Undo2 } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { normalizeApiError } from '@/services/apiClient';
import { adminOpsApi, PendingRefundDto } from '@/services/api/adminOpsApi';
import { useAppStore } from '@/store/useAppStore';
import { formatDateTime, formatINR } from '@/utils/format';

/**
 * Admins, API mode: cancelled orders whose money has not gone back yet, with a Retry button.
 * Shows nothing while the list is empty, so it stays out of the way on a normal day.
 */
export const PendingRefundsPanel: React.FC = () => {
  const [rows, setRows] = useState<PendingRefundDto[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // keepError: reload after a failed retry without wiping the message that explains it.
  const load = useCallback(async (keepError = false) => {
    if (!keepError) setError(null);
    try {
      setRows(await adminOpsApi.pendingRefunds());
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (row: PendingRefundDto) => {
    if (busyOrderId !== null) return;
    setBusyOrderId(row.order_id);
    setMessage(null);
    setError(null);
    try {
      const refund = await adminOpsApi.retryRefund(row.order_id);
      setMessage(
        refund.status === 'success'
          ? `Order ${row.order_id}: ${formatINR(Number(row.amount))} refunded.`
          : `Order ${row.order_id}: refund failed again (${refund.failure_reason ?? 'no reason given'}).`
      );
      await Promise.all([load(), useAppStore.getState().refreshFromApi()]);
    } catch (err) {
      setError(normalizeApiError(err).message);
      await load(true);
    } finally {
      setBusyOrderId(null);
    }
  };

  if (!loaded || (rows.length === 0 && !error && !message)) return null;

  return (
    <Card className="space-y-3 border-status-warning/30 p-4">
      <div className="flex items-center gap-2">
        <Undo2 className="h-4 w-4 text-status-warning" aria-hidden="true" />
        <h3 className="text-base font-extrabold text-ink-primary">Refunds needing attention</h3>
        {rows.length > 0 && <Badge variant="warning">{rows.length}</Badge>}
      </div>
      <p className="text-xs text-ink-secondary">
        These orders were cancelled after payment, but the money has not gone back to the student yet.
      </p>

      {message && (
        <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-surface-border">
          {rows.map((row) => (
            <li key={row.order_id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-ink-primary">
                  Order {row.order_id} · {formatINR(Number(row.amount))}
                </p>
                <p className="text-xs text-ink-secondary">
                  {row.pantry_name}
                  {row.payment_method ? ` · paid by ${row.payment_method.replace('_', ' ')}` : ''}
                  {row.cancelled_at ? ` · cancelled ${formatDateTime(row.cancelled_at)}` : ''}
                </p>
                <p className="text-xs font-semibold text-status-danger">
                  {row.refund_status === 'failed'
                    ? `Last attempt failed${row.failure_reason ? `: ${row.failure_reason}` : ''}`
                    : row.refund_status === 'pending'
                      ? 'A refund attempt did not finish'
                      : 'No refund attempt recorded'}
                </p>
              </div>
              <Button
                size="sm"
                variant="primary"
                leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                isLoading={busyOrderId === row.order_id}
                disabled={busyOrderId !== null}
                aria-label={`Retry refund for order ${row.order_id}`}
                onClick={() => void retry(row)}
              >
                Retry refund
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
