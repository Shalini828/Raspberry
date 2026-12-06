import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
} from 'lucide-react';
import { orderService } from '@/services/orderService';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { formatINR, isProductExpired } from '@/utils/format';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const cart = useAppStore((s) => s.cart);
  const products = useAppStore((s) => s.products);
  const pantries = useAppStore((s) => s.pantries);
  const inventory = useAppStore((s) => s.inventory);
  const offers = useAppStore((s) => s.offers);
  const appliedPromoCode = useAppStore((s) => s.appliedPromoCode);
  const updateCartQuantity = useAppStore((s) => s.updateCartQuantity);
  const removeFromCart = useAppStore((s) => s.removeFromCart);
  const clearCart = useAppStore((s) => s.clearCart);
  const setPromoCode = useAppStore((s) => s.setPromoCode);

  const [promoInput, setPromoInput] = useState(appliedPromoCode);
  const [stockAlert, setStockAlert] = useState<string | null>(null);

  const pantryId = cart[0]?.pantryId;
  const pantry = pantries.find((p) => p.id === pantryId);
  const unavailableItems = cart.filter((cartItem) => {
    const product = products.find((candidate) => candidate.id === cartItem.productId);
    const stock = inventory.find((row) => row.pantryId === cartItem.pantryId && row.productId === cartItem.productId);
    return !product?.isActive || !stock || stock.availableQty < cartItem.quantity || isProductExpired(stock.expiryDate);
  });

  const totals = useMemo(
    () => orderService.calculateCartTotals(cart, products, offers, appliedPromoCode),
    [cart, products, offers, appliedPromoCode]
  );

  if (cart.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingCart className="h-7 w-7" />}
        title="Your Campus Pantry Cart is Empty"
        description="Browse snacks, noodles, chilled drinks, and student bundles from your hostel pantry."
        actionLabel="Explore Pantry Catalogue"
        onAction={() => navigate('/student/pantry')}
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">Your Shopping Cart</h1>
          {pantry && (
            <p className="text-sm text-ink-secondary">
              Pickup counter: <strong className="text-ink-primary">{pantry.name}</strong> ({pantry.location})
            </p>
          )}
        </div>
        <Button variant="ghost" size="sm" onClick={clearCart}>
          Clear Cart
        </Button>
      </div>

      {stockAlert && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-status-warning-bg p-3 text-xs font-semibold text-ink-primary">
          <AlertCircle className="h-4 w-4 text-status-warning" />
          <span>{stockAlert}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Cart Line Items */}
        <div className="space-y-3 lg:col-span-7">
          {totals.items.map((item) => {
            const inv = inventory.find(
              (i) => i.pantryId === pantryId && i.productId === item.productId
            );
            const maxStock = inv?.availableQty ?? 0;

            return (
              <Card key={item.productId} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-3 p-3 sm:flex sm:items-center sm:gap-4 sm:p-4">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-xl bg-surface-subtle object-contain p-1 sm:h-20 sm:w-20"
                />
                <div className="min-w-0 sm:flex-1">
                  <h3 className="line-clamp-2 text-sm font-bold text-ink-primary">{item.name}</h3>
                  <p className="text-xs text-ink-secondary">
                    {item.unit} • {formatINR(item.unitPrice)} each
                  </p>
                  <p className="mt-1 text-xs font-medium text-ink-muted">
                    GST {item.taxRatePercent}% • {maxStock} available in pantry
                  </p>
                </div>

                <div className="col-span-2 flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center rounded-xl border border-surface-border bg-surface-subtle">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name}`}
                        onClick={() => {
                          setStockAlert(null);
                          updateCartQuantity(item.productId, item.quantity - 1);
                        }}
                        className="touch-target rounded-l-xl text-ink-primary hover:bg-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-7 text-center text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name}`}
                        onClick={() => {
                          const res = updateCartQuantity(item.productId, item.quantity + 1);
                          if (!res.ok && res.message) setStockAlert(res.message);
                          else setStockAlert(null);
                        }}
                        className="touch-target rounded-r-xl text-ink-primary hover:bg-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeFromCart(item.productId)}
                      className="touch-target rounded-lg text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-sm font-extrabold text-ink-primary">
                    {formatINR(item.lineTotal)}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Promo & Bill Breakdown */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-brand-orange-hover" />
              <h2 className="text-sm font-bold text-ink-primary">Student Promo Code</h2>
            </div>

            <div className="flex gap-2">
              <input
                id="promo-code"
                aria-label="Student promo code"
                type="text"
                placeholder="Enter promo e.g. HOSTEL15"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-surface-border px-3 py-2 font-mono text-xs font-bold uppercase focus:border-brand-orange-strong focus:outline-none"
              />
              <Button size="sm" variant="secondary" onClick={() => setPromoCode(promoInput)}>
                Apply
              </Button>
            </div>

            {totals.promoError && (
              <p role="alert" className="text-sm font-medium text-status-danger">{totals.promoError}</p>
            )}
            {totals.appliedOffer && (
              <div className="flex items-center justify-between rounded-xl bg-status-success-bg px-3 py-2 text-xs font-semibold text-status-success">
                <span>
                  {totals.appliedOffer.code} applied (-{formatINR(totals.promoDiscount)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPromoInput('');
                    setPromoCode('');
                  }}
                  className="underline"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {offers
                .filter((o) => o.isActive)
                .map((offer) => (
                  <button
                    key={offer.id}
                    type="button"
                    onClick={() => {
                      setPromoInput(offer.code);
                      setPromoCode(offer.code);
                    }}
                    className="rounded-lg border border-dashed border-brand-orange-muted bg-brand-orange-light/60 px-2.5 py-1 text-[11px] font-bold text-brand-orange-hover hover:bg-brand-orange-light"
                  >
                    {offer.code} (min ₹{offer.minOrderAmount})
                  </button>
                ))}
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-extrabold text-ink-primary">Bill Summary</h2>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-ink-secondary">
                <span>MRP Total</span>
                <span>{formatINR(totals.subtotalMrp)}</span>
              </div>
              {totals.itemDiscount > 0 && (
                <div className="flex justify-between text-status-success">
                  <span>Campus & Bundle Discount</span>
                  <span>- {formatINR(totals.itemDiscount)}</span>
                </div>
              )}
              {totals.promoDiscount > 0 && (
                <div className="flex justify-between text-status-success">
                  <span>Promo Discount ({totals.appliedOffer?.code})</span>
                  <span>- {formatINR(totals.promoDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-secondary">
                <span>Estimated GST</span>
                <span>{formatINR(totals.taxAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-status-success font-semibold">
                <span>Campus Pickup / Delivery Fee</span>
                <Badge variant="success">₹0 FREE</Badge>
              </div>
            </div>

            <div className="border-t border-surface-border pt-3 flex items-center justify-between">
              <span className="text-base font-extrabold text-ink-primary">Total Payable</span>
              <span className="text-xl font-extrabold text-ink-primary">
                {formatINR(totals.totalAmount)}
              </span>
            </div>

            {unavailableItems.length > 0 && <p role="alert" className="rounded-control bg-status-danger-bg p-3 text-sm text-status-danger">One or more items are no longer available in the requested quantity. Update or remove them before checkout.</p>}
            <Button
              size="lg"
              className="mt-2 w-full"
              disabled={unavailableItems.length > 0}
              onClick={() => navigate('/student/checkout')}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Proceed to Checkout
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};
