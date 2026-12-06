import React, { useEffect, useState } from 'react';
import { Offer } from '@/types';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { Select } from '@/components/common/Select';

interface OfferFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingOffer?: Offer | null;
  onSave: (offer: Omit<Offer, 'id'>) => void;
}

export const OfferFormModal: React.FC<OfferFormModalProps> = ({
  isOpen,
  onClose,
  editingOffer = null,
  onSave,
}) => {
  const [code, setCode] = useState('MIDNIGHT25');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('25');
  const [minOrderAmount, setMinOrderAmount] = useState('100');
  const [maxDiscount, setMaxDiscount] = useState('40');
  const [validUntil, setValidUntil] = useState(() => {
    const date = new Date(); date.setDate(date.getDate() + 30); return date.toISOString().slice(0, 10);
  });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingOffer) {
      setCode(editingOffer.code);
      setTitle(editingOffer.title);
      setDescription(editingOffer.description);
      setDiscountType(editingOffer.discountType);
      setDiscountValue(String(editingOffer.discountValue));
      setMinOrderAmount(String(editingOffer.minOrderAmount));
      setMaxDiscount(String(editingOffer.maxDiscount ?? 40));
      setValidUntil(editingOffer.validUntil);
    } else {
      setCode('MIDNIGHT25'); setTitle(''); setDescription(''); setDiscountType('flat');
      setDiscountValue('25'); setMinOrderAmount('100'); setMaxDiscount('40');
      const date = new Date(); date.setDate(date.getDate() + 30); setValidUntil(date.toISOString().slice(0, 10));
    }
    setFormError(null);
  }, [editingOffer, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(discountValue);
    const minimum = Number(minOrderAmount);
    const cap = Number(maxDiscount);
    if (!code.trim() || !title.trim()) { setFormError('Enter a promo code and offer headline.'); return; }
    if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(minimum) || minimum < 0) { setFormError('Enter a valid discount and minimum order amount.'); return; }
    if (discountType === 'percent' && (!Number.isFinite(cap) || cap <= 0)) { setFormError('Enter a positive maximum discount cap.'); return; }
    if (!validUntil || new Date(validUntil + 'T23:59:59').getTime() < Date.now()) { setFormError('Choose a validity end date that is today or later.'); return; }
    setFormError(null);

    onSave({
      code: code.trim().toUpperCase(),
      title: title.trim() || 'Student Exclusive Offer',
      description: description.trim() || 'Valid on verified student campus pantry orders.',
      discountType,
      discountValue: value,
      minOrderAmount: minimum,
      maxDiscount: discountType === 'percent' ? cap : undefined,
      validUntil,
      isActive: editingOffer?.isActive ?? true,
      studentExclusive: editingOffer?.studentExclusive ?? true,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingOffer ? 'Edit Student Promotional Offer' : 'Create Student Promotional Offer'}
      subtitle="Set the discount, minimum order and offer validity"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Promo Code"
            required
            maxLength={32}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <Select
            label="Discount Type"
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'flat' | 'percent')}
            options={[
              { value: 'flat', label: 'Flat INR Discount (₹)' },
              { value: 'percent', label: 'Percentage Off (%)' },
            ]}
          />
        </div>

        <Input
          label="Offer Headline"
          required
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. ₹25 Off Exam Week Combos"
        />

        <Input
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short terms for students"
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label={discountType === 'flat' ? 'Discount (₹)' : 'Discount (%)'}
            type="number"
            min="1"
            step="0.01"
            required
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
          />
          <Input
            label="Min Order (₹)"
            type="number"
            min="0"
            step="0.01"
            required
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
          />
          {discountType === 'percent' && (
            <Input
              label="Max Cap (₹)"
              type="number"
              min="1"
              step="0.01"
              required
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
            />
          )}
        </div>

        <Input label="Valid Until" type="date" required value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        {formError && <p role="alert" className="text-sm font-semibold text-status-danger">{formError}</p>}

        <div className="flex justify-end gap-2.5 border-t border-surface-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editingOffer ? 'Save Offer Changes' : 'Publish Offer'}</Button>
        </div>
      </form>
    </Modal>
  );
};
