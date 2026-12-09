import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import { AdjustReason, stockOpsApi } from '@/services/api/stockOpsApi';
import { useAppStore } from '@/store/useAppStore';

interface StockAdjustModalProps {
  isOpen: boolean;
  inventoryId: string | null;
  productName: string;
  pantryName: string;
  availableQty: number;
  onClose: () => void;
  onAdjusted: (message: string) => void;
}

const REASONS: { id: AdjustReason; label: string; hint: string }[] = [
  { id: 'damage', label: 'Damaged', hint: 'Removes stock' },
  { id: 'expiry', label: 'Expired', hint: 'Removes stock' },
  { id: 'return', label: 'Returned to shelf', hint: 'Adds stock' },
  { id: 'adjustment', label: 'Other correction', hint: 'Add or remove' },
];

const MAX_CHANGE = 10_000; // same limit as the server

/** Which way a reason moves stock: the server rejects damage/expiry that add, or returns that remove. */
function fixedDirection(reason: AdjustReason): 'add' | 'remove' | null {
  if (reason === 'damage' || reason === 'expiry') return 'remove';
  if (reason === 'return') return 'add';
  return null;
}

export const StockAdjustModal: React.FC<StockAdjustModalProps> = ({
  isOpen,
  inventoryId,
  productName,
  pantryName,
  availableQty,
  onClose,
  onAdjusted,
}) => {
  const apiMode = isApiMode();
  const [reason, setReason] = useState<AdjustReason>('damage');
  const [direction, setDirection] = useState<'add' | 'remove'>('remove');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setReason('damage');
    setDirection('remove');
    setQuantity('');
    setNotes('');
    setError(null);
    setSaving(false);
  }, [isOpen, inventoryId]);

  const effectiveDirection = fixedDirection(reason) ?? direction;
  const amount = Number(quantity);
  const amountValid = quantity.trim() !== '' && Number.isInteger(amount) && amount > 0 && amount <= MAX_CHANGE;
  const tooMany = effectiveDirection === 'remove' && amountValid && amount > availableQty;
  const notesValid = notes.trim().length >= 3;
  const canSave = Boolean(inventoryId) && amountValid && !tooMany && notesValid && !saving;
  const change = effectiveDirection === 'remove' ? -amount : amount;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave || !inventoryId) return;
    setSaving(true);
    setError(null);
    const label = REASONS.find((r) => r.id === reason)?.label ?? reason;
    const message = `${productName}: ${change > 0 ? '+' : ''}${change} (${label.toLowerCase()}) recorded.`;
    try {
      if (apiMode) {
        await stockOpsApi.adjust(inventoryId, change, reason, notes);
        await useAppStore.getState().refreshFromApi();
      } else {
        const ok = await useAppStore.getState().updateInventoryItem(inventoryId, {
          availableQty: availableQty + change,
        });
        if (!ok) throw new Error('This inventory record no longer exists.');
      }
      onAdjusted(message);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={saving ? () => undefined : onClose}
      title={`Adjust stock — ${productName}`}
      subtitle={`${pantryName} · ${availableQty} available to sell`}
      maxWidth="sm"
    >
      <form className="space-y-4" onSubmit={(e) => void submit(e)} noValidate>
        <label className="block text-xs font-semibold text-ink-secondary">
          Reason
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as AdjustReason)}
            className="mt-1 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm font-semibold text-ink-primary focus:border-brand-orange-strong focus:outline-none"
          >
            {REASONS.map((r) => (
              <option key={r.id} value={r.id}>{r.label} ({r.hint.toLowerCase()})</option>
            ))}
          </select>
        </label>

        {fixedDirection(reason) === null && (
          <fieldset className="text-xs font-semibold text-ink-secondary">
            <legend>Direction</legend>
            <div className="mt-1 flex gap-4">
              {(['remove', 'add'] as const).map((d) => (
                <label key={d} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-primary">
                  <input
                    type="radio"
                    name="adjust-direction"
                    value={d}
                    checked={direction === d}
                    onChange={() => setDirection(d)}
                  />
                  {d === 'remove' ? 'Remove stock' : 'Add stock'}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className="block text-xs font-semibold text-ink-secondary">
          Quantity to {effectiveDirection === 'remove' ? 'remove' : 'add'}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_CHANGE}
            step={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            aria-invalid={quantity !== '' && (!amountValid || tooMany)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm font-bold focus:border-brand-orange-strong focus:outline-none"
          />
          {quantity !== '' && !amountValid && (
            <span className="mt-1 block text-[11px] font-semibold text-status-danger">
              Enter a whole number from 1 to {MAX_CHANGE.toLocaleString('en-IN')}.
            </span>
          )}
          {tooMany && (
            <span className="mt-1 block text-[11px] font-semibold text-status-danger">
              Only {availableQty} unit(s) are free to remove; reserved units belong to orders.
            </span>
          )}
        </label>

        <label className="block text-xs font-semibold text-ink-secondary">
          Note (required)
          <textarea
            value={notes}
            maxLength={500}
            rows={2}
            placeholder="e.g. 3 packets torn during unloading"
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-orange-strong focus:outline-none"
          />
          {notes !== '' && !notesValid && (
            <span className="mt-1 block text-[11px] font-semibold text-status-danger">
              Say why in at least 3 characters.
            </span>
          )}
        </label>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <p className="text-[11px] text-ink-muted">
          {apiMode
            ? 'Recorded in the stock history with your name and note.'
            : 'Demo mode: changes this browser\'s copy only.'}
        </p>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="primary" isLoading={saving} disabled={!canSave}>
            {amountValid && !tooMany ? `Record ${change > 0 ? '+' : ''}${change}` : 'Record adjustment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
