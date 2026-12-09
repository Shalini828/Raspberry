import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertCircle, PackagePlus } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { Select } from '@/components/common/Select';
import { useAppStore } from '@/store/useAppStore';
import { SupplierDto, suppliersApi } from '@/services/api/suppliersApi';
import { ReplenishmentOrderDetailDto, replenishmentApi } from '@/services/api/replenishmentApi';
import { normalizeApiError } from '@/services/apiClient';
import { toApiId } from '@/services/api/backend2Api';

interface ReplenishmentOrderModalProps {
  isOpen: boolean;
  initialInventoryId?: string;
  initialRequestedQuantity?: number;
  supplierOptions?: SupplierDto[];
  onClose: () => void;
  onCreated: (order: ReplenishmentOrderDetailDto) => void;
}

export const ReplenishmentOrderModal: React.FC<ReplenishmentOrderModalProps> = ({
  isOpen,
  initialInventoryId,
  initialRequestedQuantity,
  supplierOptions,
  onClose,
  onCreated,
}) => {
  const pantries = useAppStore((state) => state.pantries);
  const inventory = useAppStore((state) => state.inventory);
  const products = useAppStore((state) => state.products);
  const [loadedSuppliers, setLoadedSuppliers] = useState<SupplierDto[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [suppliersError, setSuppliersError] = useState<string | null>(null);
  const [pantryId, setPantryId] = useState('');
  const [inventoryId, setInventoryId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [expectedDeliveryAt, setExpectedDeliveryAt] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const suppliers = supplierOptions ?? loadedSuppliers;
  const activeSuppliers = suppliers.filter((supplier) => supplier.is_active);
  const selectedInventory = inventory.find((item) => item.id === inventoryId);
  const selectedProduct = products.find((product) => product.id === selectedInventory?.productId);
  const selectedPantry = pantries.find((pantry) => pantry.id === (selectedInventory?.pantryId ?? pantryId));
  const inventoryChoices = useMemo(
    () => inventory.filter((item) => item.pantryId === pantryId),
    [inventory, pantryId]
  );
  const suppliedSupplierOptions = supplierOptions !== undefined;

  useEffect(() => {
    if (!isOpen || suppliedSupplierOptions) return undefined;
    let active = true;
    setSuppliersLoading(true);
    setSuppliersError(null);
    void suppliersApi.list()
      .then((result) => {
        if (active) setLoadedSuppliers(result);
      })
      .catch((error: unknown) => {
        if (active) setSuppliersError(normalizeApiError(error).message);
      })
      .finally(() => {
        if (active) setSuppliersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, suppliedSupplierOptions]);

  useEffect(() => {
    if (!isOpen) return;
    const preset = initialInventoryId ? inventory.find((item) => item.id === initialInventoryId) : undefined;
    const nextPantryId = preset?.pantryId ?? pantries[0]?.id ?? '';
    setPantryId(nextPantryId);
    setInventoryId(preset?.id ?? inventory.find((item) => item.pantryId === nextPantryId)?.id ?? '');
    setSupplierId('');
    setQuantity(String(initialRequestedQuantity ?? 1));
    setExpectedDeliveryAt('');
    setNotes('');
    setSubmitError(null);
  }, [initialInventoryId, initialRequestedQuantity, inventory, isOpen, pantries]);

  const handlePantryChange = (nextPantryId: string) => {
    setPantryId(nextPantryId);
    setInventoryId(inventory.find((item) => item.pantryId === nextPantryId)?.id ?? '');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const requestedQuantity = Number(quantity);
    if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1 || requestedQuantity > 100_000) {
      setSubmitError('Enter a whole-number quantity from 1 to 100,000.');
      return;
    }
    if (!selectedInventory || !supplierId) {
      setSubmitError('Choose a pantry, product and active supplier.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const order = await replenishmentApi.create({
        pantry_id: toApiId(selectedInventory.pantryId),
        supplier_id: toApiId(supplierId),
        expected_delivery_at: expectedDeliveryAt
          ? new Date(expectedDeliveryAt).toISOString()
          : null,
        notes: notes.trim() || null,
        items: [{
          inventory_id: toApiId(selectedInventory.id),
          requested_quantity: requestedQuantity,
        }],
      });
      onCreated(order);
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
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
      title="Create replenishment order"
      subtitle="Send a restock request to an active supplier."
      maxWidth="lg"
    >
      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
        {initialInventoryId ? (
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink-primary">{selectedProduct?.name ?? 'Selected product'}</p>
              <p className="text-xs text-ink-secondary">{selectedPantry?.name ?? 'Selected pantry'}</p>
              {selectedInventory && (
                <p className="mt-1 text-xs text-ink-muted">
                  {selectedInventory.availableQty} available · reorder threshold {selectedInventory.reorderThreshold}
                </p>
              )}
            </div>
            <Badge variant="warning">Low-stock alert</Badge>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Pantry"
              name="pantry_id"
              value={pantryId}
              onChange={(event) => handlePantryChange(event.target.value)}
              options={[
                { value: '', label: 'Choose a pantry' },
                ...pantries.map((pantry) => ({ value: pantry.id, label: pantry.name })),
              ]}
              required
            />
            <Select
              label="Product / inventory item"
              name="inventory_id"
              value={inventoryId}
              onChange={(event) => setInventoryId(event.target.value)}
              options={[
                { value: '', label: 'Choose a product' },
                ...inventoryChoices.map((item) => {
                  const product = products.find((candidate) => candidate.id === item.productId);
                  return {
                    value: item.id,
                    label: `${product?.name ?? `Product ${item.productId}`} (${item.availableQty} available)`,
                  };
                }),
              ]}
              required
              disabled={!pantryId || inventoryChoices.length === 0}
            />
          </div>
        )}

        <Select
          label="Supplier"
          name="supplier_id"
          value={supplierId}
          onChange={(event) => setSupplierId(event.target.value)}
          options={[
            { value: '', label: 'Choose an active supplier' },
            ...activeSuppliers.map((supplier) => ({
              value: String(supplier.supplier_id),
              label: supplier.name,
            })),
          ]}
          required
          disabled={suppliersLoading || activeSuppliers.length === 0}
          error={suppliersError ?? undefined}
        />
        {suppliersLoading && <p role="status" className="text-xs text-ink-muted">Loading suppliers…</p>}
        {!suppliersLoading && !suppliersError && activeSuppliers.length === 0 && (
          <p role="status" className="text-xs text-status-warning">Add an active supplier before creating an order.</p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Requested quantity"
            name="requested_quantity"
            type="number"
            min={1}
            max={100_000}
            step={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            required
          />
          <Input
            label="Expected delivery (optional)"
            name="expected_delivery_at"
            type="datetime-local"
            value={expectedDeliveryAt}
            onChange={(event) => setExpectedDeliveryAt(event.target.value)}
          />
        </div>
        <Input
          label="Notes (optional)"
          name="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        {submitError && (
          <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {submitError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-surface-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={submitting} onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            isLoading={submitting}
            disabled={submitting || suppliersLoading || Boolean(suppliersError) || activeSuppliers.length === 0}
            leftIcon={<PackagePlus className="h-4 w-4" />}
          >
            Create order
          </Button>
        </div>
      </form>
    </Modal>
  );
};
