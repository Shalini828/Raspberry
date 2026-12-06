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
    <Card padding="none" hover={purchasable} className="flex h-full flex-col overflow-hidden">
      <div className="relative bg-surface-subtle p-3">
        <img
          src={product.imageUrl}
          alt={product.name}
          className="h-28 w-full rounded-xl object-contain sm:h-36"
        />
        {hasDiscount && purchasable && (
          <Badge variant="orange" className="absolute left-4 top-4">
            {discountPct}% OFF
          </Badge>
        )}
        {isExpired && <Badge variant="danger" className="absolute right-4 top-4">Expired</Badge>}
        {!isExpired && isOutOfStock && <Badge variant="danger" className="absolute right-4 top-4">Out of Stock</Badge>}
        {!isExpired && !isOutOfStock && isLowStock && (
          <Badge variant="warning" className="absolute right-4 top-4">
            Only {inventory.availableQty} left
          </Badge>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="flex min-h-5 items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-ink-muted">{product.category}</span>
          <span className="shrink-0 text-xs font-medium text-ink-muted">{product.unit}</span>
        </div>
        <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-bold leading-5 text-ink-primary">
          {product.name}
        </h3>
        <p className="mt-1 line-clamp-2 min-h-8 text-xs leading-4 text-ink-secondary">
          {product.description}
        </p>

        <p className={`mt-auto pt-3 text-xs font-medium ${purchasable ? isLowStock ? 'text-status-warning' : 'text-status-success' : 'text-status-danger'}`}>
          {isExpired ? 'Expired · unavailable' : isOutOfStock ? 'Out of stock' : `${inventory.availableQty} in stock`}
        </p>

        <div className="mt-3 border-t border-surface-border pt-3">
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-base font-extrabold text-ink-primary">{formatINR(product.sellingPrice)}</span>
            {hasDiscount && (
              <span className="text-xs text-ink-muted line-through">{formatINR(product.mrp)}</span>
            )}
          </div>

          <div className="mt-2 flex justify-end">
            {!purchasable ? (
              <Button size="sm" variant="outline" disabled className="w-full">
                {isExpired ? 'Expired' : 'Sold Out'}
              </Button>
            ) : cartQty > 0 ? (
              <div className="inline-flex w-full items-center justify-between rounded-control border border-brand-orange-muted bg-brand-orange-light sm:w-auto">
                <button
                  type="button"
                  aria-label={`Decrease ${product.name}`}
                  onClick={() => onUpdateQty(cartQty - 1)}
                  className="touch-target rounded-l-xl text-brand-orange-hover hover:bg-brand-orange-muted/50"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-8 text-center text-sm font-bold text-brand-orange-hover">{cartQty}</span>
                <button
                  type="button"
                  aria-label={`Increase ${product.name}`}
                  disabled={cartQty >= inventory.availableQty}
                  onClick={() => onUpdateQty(cartQty + 1)}
                  className="touch-target rounded-r-xl text-brand-orange-hover hover:bg-brand-orange-muted/50 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Button size="md" className="w-full sm:w-auto" onClick={onAdd} leftIcon={<ShoppingCart className="h-4 w-4" />}>
                Add
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};
