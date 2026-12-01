import React, { useState } from 'react';
import { Package, Plus, Power, Tag, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { OfferFormModal } from '@/components/admin/OfferFormModal';
import { ProductFormModal } from '@/components/admin/ProductFormModal';
import { Product } from '@/types';
import { formatINR } from '@/utils/format';

export const AdminOffersPage: React.FC = () => {
  const offers = useAppStore((s) => s.offers);
  const products = useAppStore((s) => s.products);
  const addOffer = useAppStore((s) => s.addOffer);
  const updateOffer = useAppStore((s) => s.updateOffer);
  const deleteOffer = useAppStore((s) => s.deleteOffer);
  const addProduct = useAppStore((s) => s.addProduct);
  const updateProduct = useAppStore((s) => s.updateProduct);

  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [editingBundle, setEditingBundle] = useState<Product | null>(null);

  const bundles = products.filter((p) => p.isBundle || p.category === 'Student bundles');

  return (
    <div className="space-y-8">
      {/* Promotional Offers */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-ink-primary">
              Student Offers & Promo Codes
            </h2>
            <p className="text-sm text-ink-secondary">
              Create student-exclusive promo codes applied at Campus Pantry checkout
            </p>
          </div>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOfferModalOpen(true)}>
            Create Promo Offer
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {offers.map((offer) => (
            <Card key={offer.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-brand-orange bg-brand-orange-light px-2.5 py-1 font-mono text-xs font-extrabold text-brand-orange-hover">
                    <Tag className="h-3.5 w-3.5" />
                    {offer.code}
                  </span>
                  <Badge variant={offer.isActive ? 'success' : 'neutral'}>
                    {offer.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>
                <h3 className="mt-3 text-base font-bold text-ink-primary">{offer.title}</h3>
                <p className="mt-1 text-xs text-ink-secondary">{offer.description}</p>
                <p className="mt-2 text-[11px] font-medium text-ink-muted">
                  Min Order: ₹{offer.minOrderAmount} • Valid until {offer.validUntil}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Power className="h-3.5 w-3.5" />}
                  onClick={() => updateOffer(offer.id, { isActive: !offer.isActive })}
                >
                  {offer.isActive ? 'Pause' : 'Activate'}
                </Button>
                <button
                  type="button"
                  aria-label={`Delete ${offer.code}`}
                  onClick={() => deleteOffer(offer.id)}
                  className="rounded-lg p-1.5 text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Product Bundles Management */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-ink-primary">Student Product Bundles</h3>
            <p className="text-sm text-ink-secondary">
              Curated campus combo packs with discounted bundle pricing
            </p>
          </div>
          <Button
            variant="secondary"
            leftIcon={<Package className="h-4 w-4" />}
            onClick={() => {
              setEditingBundle(null);
              setBundleModalOpen(true);
            }}
          >
            Add New Bundle
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {bundles.map((bundle) => (
            <Card key={bundle.id} className="flex flex-col justify-between p-4">
              <div>
                <img
                  src={bundle.imageUrl}
                  alt={bundle.name}
                  className="h-32 w-full rounded-xl bg-surface-subtle object-contain p-1"
                />
                <h4 className="mt-3 text-sm font-bold text-ink-primary">{bundle.name}</h4>
                <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                  {bundle.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-3">
                <div>
                  <span className="text-base font-extrabold text-ink-primary">
                    {formatINR(bundle.sellingPrice)}
                  </span>
                  <span className="ml-1.5 text-xs text-ink-muted line-through">
                    {formatINR(bundle.mrp)}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditingBundle(bundle);
                    setBundleModalOpen(true);
                  }}
                >
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <OfferFormModal
        isOpen={offerModalOpen}
        onClose={() => setOfferModalOpen(false)}
        onSave={addOffer}
      />

      <ProductFormModal
        isOpen={bundleModalOpen}
        onClose={() => setBundleModalOpen(false)}
        editingProduct={editingBundle}
        onSave={(data, initialStock) => {
          if (editingBundle) {
            updateProduct(editingBundle.id, data);
          } else {
            addProduct({ ...data, category: 'Student bundles', isBundle: true }, initialStock);
          }
        }}
      />
    </div>
  );
};
