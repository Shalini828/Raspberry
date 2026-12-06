import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, RefreshCw, Search } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import {
  formatINR,
  getDaysUntilExpiry,
  getInventoryStatus,
} from '@/utils/format';

export const AdminInventoryPage: React.FC = () => {
  const pantries = useAppStore((s) => s.pantries);
  const products = useAppStore((s) => s.products);
  const inventory = useAppStore((s) => s.inventory);
  const updateInventoryItem = useAppStore((s) => s.updateInventoryItem);

  const [selectedPantryId, setSelectedPantryId] = useState<string>(pantries[0]?.id || 'all');
  const [filterMode, setFilterMode] = useState<'all' | 'alerts' | 'expired' | 'discrepancy'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inventory
      .filter((inv) => selectedPantryId === 'all' || inv.pantryId === selectedPantryId)
      .map((inv) => {
        const product = products.find((p) => p.id === inv.productId);
        const pantry = pantries.find((p) => p.id === inv.pantryId);
        const status = getInventoryStatus(inv);
        const daysToExpiry = getDaysUntilExpiry(inv.expiryDate);
        const nearingExpiry = daysToExpiry >= 0 && daysToExpiry <= 14;
        return { inv, product, pantry, status, daysToExpiry, nearingExpiry };
      })
      .filter((row) => {
        if (!row.product) return false;
        const matchesSearch =
          !q ||
          row.product.name.toLowerCase().includes(q) ||
          row.product.category.toLowerCase().includes(q) ||
          row.product.sku.toLowerCase().includes(q);
        if (!matchesSearch) return false;

        if (filterMode === 'alerts') {
          return row.status === 'low_stock' || row.status === 'out_of_stock' || row.nearingExpiry;
        }
        if (filterMode === 'expired') {
          return row.status === 'expired' || row.nearingExpiry;
        }
        if (filterMode === 'discrepancy') {
          return Boolean(row.inv.discrepancyCount && row.inv.discrepancyCount > 0);
        }
        return true;
      });
  }, [inventory, pantries, products, selectedPantryId, filterMode, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary">
            Pantry Inventory & Expiry Control
          </h2>
          <p className="text-sm text-ink-secondary">
            Edit available quantities, reorder thresholds, expiry dates, and review replenishment alerts
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              placeholder="Search SKU or product..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-surface-border py-2 pl-9 pr-3 text-sm focus:border-brand-orange-strong focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by pantry"
            value={selectedPantryId}
            onChange={(e) => setSelectedPantryId(e.target.value)}
            className="rounded-xl border border-surface-border bg-white px-3 py-2 text-sm font-semibold text-ink-primary focus:border-brand-orange-strong focus:outline-none"
          >
            <option value="all">All Pantries</option>
            {pantries.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'All Stock' },
                { id: 'alerts', label: 'Low & Out Alerts' },
                { id: 'expired', label: 'Expiry Watch' },
                { id: 'discrepancy', label: 'Discrepancies' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filterMode === f.id}
                onClick={() => setFilterMode(f.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  filterMode === f.id
                    ? 'bg-brand-orange-strong text-white'
                    : 'bg-surface-subtle text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </Card>
      <p role="note" className="text-xs text-ink-muted">Quantity and threshold edits are applied immediately to the local demo inventory. Quantities cannot be set below zero.</p>
      <p role="status" className="text-xs text-ink-secondary">Showing {rows.length} inventory records.</p>

      {/* Inventory Table */}
      {rows.length === 0 ? <EmptyState title="No matching inventory records" description="Try another pantry, search term, or inventory filter." actionLabel="Reset inventory filters" onAction={() => { setSearchQuery(''); setSelectedPantryId('all'); setFilterMode('all'); }} /> : <>
      <div className="space-y-3 xl:hidden">
        {rows.map(({ inv, product, pantry, status, daysToExpiry, nearingExpiry }) => (
          <Card key={`mobile-${inv.id}`} className="space-y-4 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-ink-primary">{product?.name}</p>
                <p className="text-xs text-ink-muted">{product?.category} · {formatINR(product?.sellingPrice ?? 0)}</p>
                <p className="mt-1 text-xs text-ink-secondary">{pantry?.name} · {inv.reservedQty} reserved</p>
                {inv.discrepancyCount ? (
                  <p className="mt-1 flex items-start gap-1 text-xs font-semibold text-status-danger">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    {inv.discrepancyCount} discrepancy: {inv.discrepancyNote}
                  </p>
                ) : null}
              </div>
              <Badge variant={status === 'in_stock' ? 'success' : status === 'low_stock' ? 'warning' : 'danger'}>
                {status.replace('_', ' ')}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-ink-secondary">
                Available
                <input
                  type="number"
                  min={0}
                  step={1}
                  aria-label={`Available quantity for ${product?.name}`}
                  value={inv.availableQty}
                  onChange={(e) => updateInventoryItem(inv.id, { availableQty: Math.max(0, Number(e.target.value) || 0) })}
                  className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm font-bold focus:border-brand-orange-strong focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-ink-secondary">
                Reorder at
                <input
                  type="number"
                  min={1}
                  step={1}
                  aria-label={`Reorder threshold for ${product?.name}`}
                  value={inv.reorderThreshold}
                  onChange={(e) => updateInventoryItem(inv.id, { reorderThreshold: Math.max(1, Number(e.target.value) || 1) })}
                  className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm font-semibold focus:border-brand-orange-strong focus:outline-none"
                />
              </label>
              <label className="col-span-2 text-xs font-semibold text-ink-secondary">
                Expiry date
                <input
                  type="date"
                  aria-label={`Expiry date for ${product?.name}`}
                  value={inv.expiryDate}
                  onChange={(e) => updateInventoryItem(inv.id, { expiryDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-orange-strong focus:outline-none"
                />
                {nearingExpiry && status !== 'expired' && <span className="mt-1 block text-[11px] font-bold text-status-warning">{daysToExpiry} days remaining</span>}
              </label>
            </div>

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              leftIcon={<Plus className="h-3 w-3" />}
              onClick={() => updateInventoryItem(inv.id, { availableQty: inv.availableQty + 20, discrepancyCount: 0, discrepancyNote: undefined })}
            >
              Restock +20
            </Button>
          </Card>
        ))}
      </div>

      <Card padding="none" className="hidden overflow-hidden xl:block">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Product & Category</th>
                <th scope="col">Pantry</th>
                <th scope="col">Price</th>
                <th scope="col">Available</th>
                <th scope="col">Reserved</th>
                <th scope="col">Threshold</th>
                <th scope="col">Expiry Date</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ inv, product, pantry, status, daysToExpiry, nearingExpiry }) => (
                <tr key={inv.id} className="hover:bg-surface-canvas/70">
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink-primary">{product?.name}</p>
                    <p className="text-xs text-ink-muted">{product?.category}</p>
                    {inv.discrepancyCount ? (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-status-danger">
                        <AlertTriangle className="h-3 w-3" />
                        {inv.discrepancyCount} discrepancy: {inv.discrepancyNote}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-ink-secondary">
                    {pantry?.name}
                  </td>
                  <td className="px-4 py-3 font-bold text-ink-primary">
                    {formatINR(product?.sellingPrice ?? 0)}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      aria-label={`Available quantity for ${product?.name}`}
                      value={inv.availableQty}
                      onChange={(e) =>
                        updateInventoryItem(inv.id, {
                          availableQty: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-16 rounded-lg border border-surface-border px-2 py-1 text-xs font-bold focus:border-brand-orange-strong focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-ink-secondary">
                    {inv.reservedQty}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={1}
                      step={1}
                      aria-label={`Reorder threshold for ${product?.name}`}
                      value={inv.reorderThreshold}
                      onChange={(e) =>
                        updateInventoryItem(inv.id, {
                          reorderThreshold: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-16 rounded-lg border border-surface-border px-2 py-1 text-xs font-semibold focus:border-brand-orange-strong focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      aria-label={`Expiry date for ${product?.name}`}
                      value={inv.expiryDate}
                      onChange={(e) =>
                        updateInventoryItem(inv.id, { expiryDate: e.target.value })
                      }
                      className="rounded-lg border border-surface-border px-2 py-1 text-xs focus:border-brand-orange-strong focus:outline-none"
                    />
                    {nearingExpiry && status !== 'expired' && (
                      <p className="mt-0.5 text-[10px] font-bold text-status-warning">
                        {daysToExpiry}d remaining
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        status === 'in_stock'
                          ? 'success'
                          : status === 'low_stock'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {status.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Plus className="h-3 w-3" />}
                        onClick={() =>
                          updateInventoryItem(inv.id, {
                            availableQty: inv.availableQty + 20,
                            discrepancyCount: 0,
                            discrepancyNote: undefined,
                          })
                        }
                      >
                        Restock +20
                      </Button>
                      {status === 'expired' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Replace expired batch (+60 days)"
                          onClick={() => {
                            const d = new Date();
                            d.setDate(d.getDate() + 60);
                            updateInventoryItem(inv.id, {
                              expiryDate: d.toISOString().slice(0, 10),
                              availableQty: 20,
                              discrepancyCount: 0,
                              discrepancyNote: undefined,
                            });
                          }}
                          leftIcon={<RefreshCw className="h-3 w-3" />}
                        >
                          Fresh Batch
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      </>}
    </div>
  );
};
