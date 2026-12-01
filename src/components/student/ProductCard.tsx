import React from 'react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import { CatalogueEntry } from '@/services/pantryService';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { formatINR } from '@/utils/format';

interface ProductCardProps {
  entry: CatalogueEntry;
  cartQty: number;
  onAdd: () => void;
  onUpdateQty: (nextQty: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  entry,
  cartQty,
  onAdd,
  onUpdateQty,
}) => {
  const { product, inventory, isOutOfStock, isExpired, isLowStock, purchasable } = entry;
  const hasDiscount = product.mrp > product.sellingPrice;
  const discountPct = hasDiscount
    ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
    : 0;

  return (
    <Card
      padding="none"
      hover={purchasable}
      className={`flex flex-col overflow-hidden ${!purchasable ? 'opacity-75' : ''}`}
    >
      <div className="relative bg-surface-subtle p-3">
        <img
          src={product.imageUrl}
          alt={product.name}
          className={`h-36 w-full rounded-xl object-contain ${!purchasable ? 'grayscale-[50%]' : ''}`}
        />

        {hasDiscount && purchasable && (
          <Badge variant="orange" className="absolute left-4 top-4">
            {discountPct}% OFF
          </Badge>
        )}

        {isExpired && (
          <Badge variant="danger" className="absolute right-4 top-4">
            Expired
          </Badge>
        )}

        {!isExpired && isOutOfStock && (
          <Badge variant="danger" className="absolute right-4 top-4">
            Out of Stock
          </Badge>
        )}

        {!isExpired && !isOutOfStock && isLowStock && (
          <Badge variant="warning" className="absolute right-4 top-4">
            Only {inventory.availableQty} left
          </Badge>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            {product.category}
          </span>
          <span className="text-[11px] font-medium text-ink-muted">{product.unit}</span>
        </div>

        <h3 className="mt-1 line-clamp-2 text-sm font-bold text-ink-primary">{product.name}</h3>
        <p className="mt-1 line-clamp-2 flex-1 text-xs text-ink-secondary">
          {product.description}
        </p>

        {!isExpired && !isOutOfStock && (
          <p className="mt-2 text-[11px] font-medium text-status-success">
            ● {inventory.availableQty} in stock at pantry
          </p>
        )}
        {isExpired && (
          <p className="mt-2 text-[11px] font-semibold text-status-danger">
            Expired item — removed from purchase
          </p>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-surface-border pt-3">
          <div>
            <span className="text-base font-extrabold text-ink-primary">
              {formatINR(product.sellingPrice)}
            </span>
            {hasDiscount && (
              <span className="ml-1.5 text-xs text-ink-muted line-through">
                {formatINR(product.mrp)}
              </span>
            )}
          </div>

          {!purchasable ? (
            <Button size="sm" variant="outline" disabled>
              {isExpired ? 'Expired' : 'Sold Out'}
            </Button>
          ) : cartQty > 0 ? (
            <div className="inline-flex items-center rounded-xl border border-brand-orange bg-brand-orange-light">
              <button
                type="button"
                aria-label={`Decrease ${product.name}`}
                onClick={() => onUpdateQty(cartQty - 1)}
                className="flex h-8 w-8 items-center justify-center text-brand-orange-hover hover:bg-brand-orange-muted/50 rounded-l-xl"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-6 text-center text-xs font-extrabold text-brand-orange-hover">
                {cartQty}
              </span>
              <button
                type="button"
                aria-label={`Increase ${product.name}`}
                disabled={cartQty >= inventory.availableQty}
                onClick={() => onUpdateQty(cartQty + 1)}
                className="flex h-8 w-8 items-center justify-center text-brand-orange-hover hover:bg-brand-orange-muted/50 rounded-r-xl disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Button
              size="sm"
              onClick={onAdd}
              leftIcon={<ShoppingCart className="h-3.5 w-3.5" />}
            >
              Add
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};
