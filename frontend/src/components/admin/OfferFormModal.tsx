import React, { useState } from 'react';
import { Offer } from '@/types';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { Select } from '@/components/common/Select';

interface OfferFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (offer: Omit<Offer, 'id'>) => void;
}

export const OfferFormModal: React.FC<OfferFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState('MIDNIGHT25');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('25');
  const [minOrderAmount, setMinOrderAmount] = useState('100');
  const [maxDiscount, setMaxDiscount] = useState('40');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 30);

    onSave({
      code: code.trim().toUpperCase(),
      title: title.trim() || 'Student Exclusive Offer',
      description: description.trim() || 'Valid on verified student campus pantry orders.',
      discountType,
      discountValue: Math.max(1, Number(discountValue) || 15),
      minOrderAmount: Math.max(0, Number(minOrderAmount) || 50),
      maxDiscount: discountType === 'percent' ? Number(maxDiscount) || 40 : undefined,
      validUntil: validUntil.toISOString().slice(0, 10),
      isActive: true,
      studentExclusive: true,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Student Promotional Offer"
      subtitle="Students can apply this code directly in their Campus Pantry cart"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Promo Code"
            required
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
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
          />
          <Input
            label="Min Order (₹)"
            type="number"
            min="0"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
          />
          {discountType === 'percent' && (
            <Input
              label="Max Cap (₹)"
              type="number"
              min="1"
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
            />
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-surface-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Publish Offer</Button>
        </div>
      </form>
    </Modal>
  );
};
