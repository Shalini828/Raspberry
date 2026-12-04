import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { PRODUCT_CATEGORIES, Product, ProductCategory } from '@/types';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { Select } from '@/components/common/Select';
import { createProductArt } from '@/utils/productArt';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProduct: Product | null;
  onSave: (data: Omit<Product, 'id'>, initialStock?: number) => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  editingProduct,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Snacks and biscuits');
  const [description, setDescription] = useState('');
  const [mrp, setMrp] = useState('40');
  const [sellingPrice, setSellingPrice] = useState('35');
  const [taxRatePercent, setTaxRatePercent] = useState('5');
  const [unit, setUnit] = useState('1 pack');
  const [imageUrl, setImageUrl] = useState('');
  const [initialStock, setInitialStock] = useState('25');
  const [isBundle, setIsBundle] = useState(false);

  useEffect(() => {
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setBrand(editingProduct.brand);
      setCategory(editingProduct.category);
      setDescription(editingProduct.description);
      setMrp(String(editingProduct.mrp));
      setSellingPrice(String(editingProduct.sellingPrice));
      setTaxRatePercent(String(editingProduct.taxRatePercent));
      setUnit(editingProduct.unit);
      setImageUrl(editingProduct.imageUrl);
      setIsBundle(Boolean(editingProduct.isBundle));
    } else {
      setName('');
      setSku(`SKU-${Math.floor(100 + Math.random() * 900)}`);
      setBrand('');
      setCategory('Snacks and biscuits');
      setDescription('');
      setMrp('40');
      setSellingPrice('35');
      setTaxRatePercent('5');
      setUnit('1 pack');
      setImageUrl('');
      setInitialStock('25');
      setIsBundle(false);
    }
  }, [editingProduct, isOpen]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericSelling = Math.max(1, Number(sellingPrice) || 10);
    const numericMrp = Math.max(numericSelling, Number(mrp) || numericSelling);
    const finalImage =
      imageUrl.trim() ||
      createProductArt(name || 'Campus Item', `₹${numericSelling} • ${unit}`, category);

    onSave(
      {
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        brand: brand.trim() || 'Campus Choice',
        category,
        description: description.trim() || 'Fresh pantry essential for hostel students.',
        mrp: numericMrp,
        sellingPrice: numericSelling,
        taxRatePercent: Number(taxRatePercent) || 5,
        unit: unit.trim() || '1 unit',
        imageUrl: finalImage,
        isActive: editingProduct ? editingProduct.isActive : true,
        isBundle: isBundle || category === 'Student bundles',
      },
      editingProduct ? undefined : Math.max(0, Number(initialStock) || 20)
    );
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingProduct ? 'Edit Product' : 'Add New Pantry Product'}
      subtitle="Configure pricing, category, and product artwork"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Product Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Britannia Bourbon 120g"
          />
          <Input
            label="SKU Code"
            required
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ProductCategory)}
            options={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <Input
            label="Brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Britannia / Nestlé"
          />
          <Input
            label="Pack Unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="120 g pack"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Input
            label="MRP (₹)"
            type="number"
            min="1"
            value={mrp}
            onChange={(e) => setMrp(e.target.value)}
          />
          <Input
            label="Selling Price (₹)"
            type="number"
            min="1"
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
          />
          <Input
            label="GST (%)"
            type="number"
            min="0"
            max="28"
            value={taxRatePercent}
            onChange={(e) => setTaxRatePercent(e.target.value)}
          />
          {!editingProduct && (
            <Input
              label="Initial Stock / Pantry"
              type="number"
              min="0"
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
            />
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description shown on product card..."
            className="w-full rounded-xl border border-surface-border px-3.5 py-2 text-sm focus:border-brand-orange-strong focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <Input
            label="Image URL (Optional)"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Leave blank for auto-generated art"
          />
          <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface-subtle px-4 text-xs font-semibold text-ink-primary hover:bg-white">
            <Upload className="h-4 w-4 text-brand-orange-hover" />
            <span>Upload Image File</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink-secondary">
          <input
            type="checkbox"
            checked={isBundle}
            onChange={(e) => setIsBundle(e.target.checked)}
            className="rounded border-surface-border text-brand-orange-hover"
          />
          Mark as Student Bundle Combo
        </label>

        <div className="flex justify-end gap-2.5 border-t border-surface-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            {editingProduct ? 'Save Changes' : 'Create Product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
