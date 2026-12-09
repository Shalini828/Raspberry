import React, { useEffect, useState } from 'react';
import { Package, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Modal } from '@/components/common/Modal';
import { Badge } from '@/components/common/Badge';
import { InventoryBatchDto, inventoryHistoryApi, StockMovementDto } from '@/services/api/inventoryHistoryApi';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import { formatDateTime } from '@/utils/format';
import { toApiId } from '@/services/api/backend2Api';

interface StockHistoryDrawerProps {
  isOpen: boolean;
  inventoryId: string | null;
  productName: string;
  pantryName: string;
  onClose: () => void;
}

function dateLabel(value: string | null): string {
  return value ? formatDateTime(value) : '—';
}

export const StockHistoryDrawer: React.FC<StockHistoryDrawerProps> = ({
  isOpen,
  inventoryId,
  productName,
  pantryName,
  onClose,
}) => {
  const [batches, setBatches] = useState<InventoryBatchDto[]>([]);
  const [movements, setMovements] = useState<StockMovementDto[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [batchesError, setBatchesError] = useState<string | null>(null);
  const [movementsError, setMovementsError] = useState<string | null>(null);
  const apiMode = isApiMode();

  useEffect(() => {
    if (!isOpen || !inventoryId || !apiMode) {
      setBatchesLoading(false);
      setMovementsLoading(false);
      return undefined;
    }
    let active = true;
    const id = toApiId(inventoryId);
    setBatches([]);
    setMovements([]);
    setBatchesError(null);
    setMovementsError(null);
    setBatchesLoading(true);
    setMovementsLoading(true);
    void inventoryHistoryApi.batches(id)
      .then((result) => {
        if (active) setBatches(result);
      })
      .catch((error: unknown) => {
        if (active) setBatchesError(normalizeApiError(error).message);
      })
      .finally(() => {
        if (active) setBatchesLoading(false);
      });
    void inventoryHistoryApi.movements(id)
      .then((result) => {
        if (active) setMovements(result);
      })
      .catch((error: unknown) => {
        if (active) setMovementsError(normalizeApiError(error).message);
      })
      .finally(() => {
        if (active) setMovementsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiMode, inventoryId, isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Stock history: ${productName}`}
      subtitle={pantryName}
      maxWidth="xl"
      presentation="drawer"
    >
      {!apiMode ? (
        <EmptyState
          icon={<Package className="h-7 w-7" />}
          title="Stock history is unavailable in mock mode"
          description="Connect to the Campus Pantry service to load batch and movement history."
        />
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="stock-batches-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 id="stock-batches-heading" className="text-base font-bold text-ink-primary">Inventory batches</h4>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                disabled={batchesLoading}
                onClick={() => {
                  if (inventoryId) {
                    setBatchesLoading(true);
                    setBatchesError(null);
                    void inventoryHistoryApi.batches(toApiId(inventoryId))
                      .then(setBatches)
                      .catch((error: unknown) => setBatchesError(normalizeApiError(error).message))
                      .finally(() => setBatchesLoading(false));
                  }
                }}
              >
                Refresh
              </Button>
            </div>
            {batchesError && <p role="alert" className="rounded-control bg-status-danger-bg px-3 py-2 text-sm text-status-danger">{batchesError}</p>}
            {batchesLoading ? <LoadingSpinner label="Loading inventory batches..." /> : batches.length === 0 ? (
              <EmptyState title={batchesError ? 'Batches could not be loaded' : 'No inventory batches'} description={batchesError ? 'Retry to load the batch history.' : 'No non-empty batches are currently recorded for this inventory item.'} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {batches.map((batch) => (
                  <Card key={batch.batch_id} className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-xs font-bold text-ink-primary">Batch #{batch.batch_id}</p>
                      <Badge variant="info">{batch.quantity} units</Badge>
                    </div>
                    <p className="text-xs text-ink-secondary">Expiry: {dateLabel(batch.expiry_date)}</p>
                    <p className="text-xs text-ink-secondary">Received: {dateLabel(batch.received_at)}</p>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="stock-movements-heading" className="space-y-3">
            <h4 id="stock-movements-heading" className="text-base font-bold text-ink-primary">Stock movements</h4>
            {movementsError && <p role="alert" className="rounded-control bg-status-danger-bg px-3 py-2 text-sm text-status-danger">{movementsError}</p>}
            {movementsLoading ? <LoadingSpinner label="Loading stock movements..." /> : movements.length === 0 ? (
              <EmptyState title={movementsError ? 'Movements could not be loaded' : 'No stock movements'} description={movementsError ? 'Retry by closing and reopening the stock history.' : 'No stock ledger entries are recorded for this item.'} />
            ) : (
              <div className="space-y-2">
                {movements.map((movement) => (
                  <Card key={movement.transaction_id} className="flex flex-wrap items-start justify-between gap-3 p-3 sm:p-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="neutral">{movement.transaction_type.replace(/_/g, ' ')}</Badge>
                        <span className={`font-mono text-sm font-bold ${movement.quantity_change >= 0 ? 'text-status-success' : 'text-status-danger'}`}>
                          {movement.quantity_change > 0 ? '+' : ''}{movement.quantity_change}
                        </span>
                      </div>
                      {movement.reference && <p className="mt-1 break-words text-xs text-ink-secondary">Reference: {movement.reference}</p>}
                      {movement.notes && <p className="mt-1 break-words text-xs text-ink-secondary">{movement.notes}</p>}
                    </div>
                    <time className="text-xs text-ink-muted">{dateLabel(movement.created_at)}</time>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
};
