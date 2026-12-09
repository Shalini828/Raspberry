import React, { useState } from 'react';
import { Edit2, Plus, Power, Tag, Trash2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { isApiMode } from '@/services/apiClient';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { OfferFormModal } from '@/components/admin/OfferFormModal';
import { formatINR } from '@/utils/format';

export const AdminOffersPage: React.FC = () => {
  const offers = useAppStore((s) => s.offers);
  const addOffer = useAppStore((s) => s.addOffer);
  const updateOffer = useAppStore((s) => s.updateOffer);
  const deleteOffer = useAppStore((s) => s.deleteOffer);
  const activeRole = useAppStore((s) => s.activeRole);
  const canManageOffers = !isApiMode() || activeRole === 'admin';

  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<(typeof offers)[number] | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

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
              {canManageOffers
                ? 'Create student-exclusive promo codes applied at Campus Pantry checkout'
                : 'View currently available student promotional offers'}
            </p>
          </div>
          {canManageOffers && (
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => { setEditingOffer(null); setOfferModalOpen(true); }}>
              Create Promo Offer
            </Button>
          )}
        </div>

        {actionMessage && <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">{actionMessage}</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {offers.length === 0 ? <EmptyState title="No promotional offers yet" description={canManageOffers ? 'Create a student offer to make it available in the campus pantry experience.' : 'No offers are currently available to view.'} actionLabel={canManageOffers ? 'Create promo offer' : undefined} onAction={canManageOffers ? () => { setEditingOffer(null); setOfferModalOpen(true); } : undefined} /> : offers.map((offer) => {
            const expired = new Date(offer.validUntil + 'T23:59:59').getTime() < Date.now();
            const discountLabel = offer.discountType === 'flat'
              ? formatINR(offer.discountValue) + ' off'
              : String(offer.discountValue) + '% off' + (offer.maxDiscount ? ' up to ' + formatINR(offer.maxDiscount) : '');
            return (
            <Card key={offer.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-brand-orange bg-brand-orange-light px-2.5 py-1 font-mono text-xs font-extrabold text-brand-orange-hover">
                    <Tag className="h-3.5 w-3.5" />
                    {offer.code}
                  </span>
                  <Badge variant={expired ? 'danger' : offer.isActive ? 'success' : 'neutral'}>
                    {expired ? 'Expired' : offer.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>
                <h3 className="mt-3 text-base font-bold text-ink-primary">{offer.title}</h3>
                <p className="mt-1 text-xs text-ink-secondary">{offer.description}</p>
                <p className="mt-2 text-sm font-bold text-ink-primary">{discountLabel}</p>
                <p className="mt-2 text-[11px] font-medium text-ink-muted">
                  Min Order: ₹{offer.minOrderAmount} • Valid until {offer.validUntil}
                </p>
              </div>

              {canManageOffers && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                <Button size="sm" variant="outline" leftIcon={<Edit2 className="h-3.5 w-3.5" />} onClick={() => { setEditingOffer(offer); setOfferModalOpen(true); }}>Edit</Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Power className="h-3.5 w-3.5" />}
                  onClick={() => { void updateOffer(offer.id, { isActive: !offer.isActive }).then((ok) => { if (ok) setActionMessage(offer.code + (offer.isActive ? ' paused.' : ' activated.')); }); }}
                >
                  {offer.isActive ? 'Pause' : 'Activate'}
                </Button>
                <button
                  type="button"
                  aria-label={`Delete ${offer.code}`}
                  onClick={() => { if (window.confirm(isApiMode() ? 'Deactivate promo code ' + offer.code + '? Students can no longer use it.' : 'Delete promo code ' + offer.code + '? This cannot be undone.')) { void deleteOffer(offer.id).then((ok) => { if (ok) setActionMessage(offer.code + (isApiMode() ? ' deactivated.' : ' deleted.')); }); } }}
                  className="rounded-lg p-1.5 text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>}
            </Card>
            );
          })}
        </div>
      </section>

      {canManageOffers && <OfferFormModal
        isOpen={offerModalOpen}
        onClose={() => setOfferModalOpen(false)}
        editingOffer={editingOffer}
        onSave={(data) => {
          if (editingOffer) { void updateOffer(editingOffer.id, data).then((ok) => { if (ok) setActionMessage(data.code + ' updated.'); }); }
          else { void addOffer(data).then((ok) => { if (ok) setActionMessage(data.code + ' created.'); }); }
        }}
      />}

    </div>
  );
};
