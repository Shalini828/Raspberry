import React, { FormEvent, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { SupplierCreateInput, SupplierDto, SupplierUpdateInput } from '@/services/api/suppliersApi';
import { normalizeApiError } from '@/services/apiClient';

interface SupplierFormModalProps {
  supplier: SupplierDto | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    supplier: SupplierDto | null,
    input: SupplierCreateInput | SupplierUpdateInput
  ) => Promise<void>;
}

export const SupplierFormModal: React.FC<SupplierFormModalProps> = ({
  supplier,
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(supplier?.name ?? '');
    setContactPerson(supplier?.contact_person ?? '');
    setEmail(supplier?.email ?? '');
    setPhone(supplier?.phone ?? '');
    setAddress(supplier?.address ?? '');
    setIsActive(supplier?.is_active ?? true);
    setError(null);
  }, [isOpen, supplier]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Supplier name must contain at least 2 characters.');
      return;
    }

    const contactFields = {
      contact_person: contactPerson.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
    };
    const input: SupplierCreateInput | SupplierUpdateInput = supplier
      ? { name: trimmedName, ...contactFields, is_active: isActive }
      : { name: trimmedName, ...contactFields };

    setSubmitting(true);
    setError(null);
    try {
      await onSave(supplier, input);
      onClose();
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
      title={supplier ? 'Edit supplier' : 'Add supplier'}
      subtitle="Supplier records are shared across campus pantries."
      maxWidth="md"
    >
      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
        <Input
          label="Supplier name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          minLength={2}
          maxLength={200}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Contact person (optional)"
            name="contact_person"
            value={contactPerson}
            onChange={(event) => setContactPerson(event.target.value)}
            maxLength={150}
          />
          <Input
            label="Email (optional)"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            label="Phone (optional)"
            name="phone"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={20}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="supplier-address" className="block text-label font-semibold text-ink-secondary">
            Address (optional)
          </label>
          <textarea
            id="supplier-address"
            name="address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            rows={3}
            className="w-full rounded-control border border-surface-border bg-white px-3.5 py-2.5 text-sm text-ink-primary focus:border-brand-orange-strong focus:outline-none"
          />
        </div>
        {supplier && (
          <label className="flex items-center gap-2 text-sm font-medium text-ink-secondary">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-4 w-4 rounded border-surface-border text-brand-orange-strong focus:ring-brand-orange-strong"
            />
            Active supplier
          </label>
        )}
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 border-t border-surface-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={submitting} onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={submitting} disabled={submitting}>
            {supplier ? 'Save changes' : 'Add supplier'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
