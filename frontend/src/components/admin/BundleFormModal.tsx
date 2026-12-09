import React, { FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Product } from '@/types';
import { BundleCreateInput, BundleItemInput, ProductBundleDto } from '@/services/api/bundlesApi';
import { normalizeApiError } from '@/services/apiClient';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { Select } from '@/components/common/Select';

interface BundleFormModalProps {
  isOpen: boolean;
  products: Product[];
  bundle: ProductBundleDto | null;
  onClose: () => void;
  onSave: (input: BundleCreateInput) => Promise<void>;
}

interface BundleFormItem {
  key: number;
  productId: string;
  quantity: string;
}

function toLocalDateTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const BundleFormModal: React.FC<BundleFormModalProps> = ({
  isOpen,
  products,
  bundle,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bundlePrice, setBundlePrice] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [items, setItems] = useState<BundleFormItem[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (bundle) {
      setName(bundle.name);
      setDescription(bundle.description ?? '');
      setBundlePrice(bundle.bundle_price);
      setStartAt(toLocalDateTime(bundle.start_at));
      setEndAt(toLocalDateTime(bundle.end_at));
      setItems(bundle.items.map((item, index) => ({
        key: index + 1,
        productId: String(item.product_id),
        quantity: String(item.quantity),
      })));
      setNextKey(bundle.items.length + 1);
    } else {
      setName('');
      setDescription('');
      setBundlePrice('');
      setStartAt('');
      setEndAt('');
      setItems([{ key: 1, productId: '', quantity: '1' }]);
      setNextKey(2);
    }
  }, [bundle, isOpen]);

  const addItem = () => {
    setItems((current) => [...current, { key: nextKey, productId: '', quantity: '1' }]);
    setNextKey((current) => current + 1);
  };

  const updateItem = (key: number, patch: Partial<BundleFormItem>) => {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const price = Number(bundlePrice);
    const parsedItems: BundleItemInput[] = items.map((item) => ({
      product_id: Number(item.productId),
      quantity: Number(item.quantity),
    }));
    if (name.trim().length < 2) {
      setFormError('Bundle name must contain at least 2 characters.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError('Enter a bundle price greater than zero.');
      return;
    }
    if (parsedItems.length < 1 || parsedItems.length > 50 ||
      parsedItems.some((item) => !Number.isInteger(item.product_id) || item.product_id <= 0 ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) ||
      new Set(parsedItems.map((item) => item.product_id)).size !== parsedItems.length) {
      setFormError('Choose 1–50 different products and set each quantity from 1 to 100.');
      return;
    }
    if (startAt && endAt && new Date(endAt).getTime() <= new Date(startAt).getTime()) {
      setFormError('End date must be after the start date.');
      return;
    }

    const values: BundleCreateInput = {
      name: name.trim(),
      description: description.trim() || null,
      bundle_price: price,
      start_at: startAt ? new Date(startAt).toISOString() : null,
      end_at: endAt ? new Date(endAt).toISOString() : null,
      items: parsedItems,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      await onSave(values);
    } catch (error) {
      setFormError(normalizeApiError(error).message);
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
      title={bundle ? 'Edit product bundle' : 'Create product bundle'}
      subtitle="Set bundle pricing and choose the active products it contains."
      maxWidth="lg"
    >
      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
        <Input
          label="Bundle name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          minLength={2}
          maxLength={150}
          required
        />
        <label className="block space-y-1.5">
          <span className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary">Description (optional)</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className="w-full rounded-xl border border-surface-border px-3.5 py-2 text-sm focus:border-brand-orange-strong focus:outline-none"
          />
        </label>
        <Input
          label="Bundle price"
          type="number"
          min="0.01"
          step="0.01"
          value={bundlePrice}
          onChange={(event) => setBundlePrice(event.target.value)}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Starts at (optional)" type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} />
          <Input label="Ends at (optional)" type="datetime-local" value={endAt} onChange={(event) => setEndAt(event.target.value)} />
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-bold text-ink-primary">Products in this bundle</legend>
          {items.map((item) => (
            <div key={item.key} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
              <Select
                label="Product"
                value={item.productId}
                onChange={(event) => updateItem(item.key, { productId: event.target.value })}
                options={[
                  { value: '', label: 'Choose a product' },
                  ...products.map((product) => ({
                    value: product.id,
                    label: `${product.name}${product.isActive ? '' : ' (inactive)'}`,
                  })),
                ]}
                required
              />
              <Input
                label="Quantity"
                type="number"
                min={1}
                max={100}
                step={1}
                value={item.quantity}
                onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                required
              />
              <Button
                type="button"
                variant="ghost"
                className="self-end"
                aria-label="Remove product"
                disabled={items.length === 1}
                onClick={() => setItems((current) => current.filter((entry) => entry.key !== item.key))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" leftIcon={<Plus className="h-4 w-4" />} disabled={items.length >= 50} onClick={addItem}>
            Add product
          </Button>
        </fieldset>

        {formError && <p role="alert" className="rounded-control bg-status-danger-bg px-3 py-2 text-sm font-semibold text-status-danger">{formError}</p>}
        <div className="flex justify-end gap-2 border-t border-surface-border pt-4">
          <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={submitting} isLoading={submitting}>{bundle ? 'Save changes' : 'Create bundle'}</Button>
        </div>
      </form>
    </Modal>
  );
};
