import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, BellRing, History, PackagePlus, Plus, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import { CommitNumberInput } from '@/components/common/CommitNumberInput';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { ReplenishmentOrderModal } from '@/components/admin/ReplenishmentOrderModal';
import { StockHistoryDrawer } from '@/components/admin/StockHistoryDrawer';
import { StockAdjustModal } from '@/components/admin/StockAdjustModal';
import { stockOpsApi } from '@/services/api/stockOpsApi';
import {
  ReplenishmentOrderDetailDto,
  ReplenishmentRecommendationDto,
  replenishmentApi,
} from '@/services/api/replenishmentApi';
import {
  formatINR,
  getDaysUntilExpiry,
  getInventoryStatus,
} from '@/utils/format';

export const AdminInventoryPage: React.FC = () => {
  const activeRole = useAppStore((s) => s.activeRole);
  const pantries = useAppStore((s) => s.pantries);
  const products = useAppStore((s) => s.products);
  const inventory = useAppStore((s) => s.inventory);
  const updateInventoryItem = useAppStore((s) => s.updateInventoryItem);
  const restockInventory = useAppStore((s) => s.restockInventory);
  const replaceExpiredBatch = useAppStore((s) => s.replaceExpiredBatch);
  const apiMode = isApiMode();

  const [selectedPantryId, setSelectedPantryId] = useState<string>(pantries[0]?.id || 'all');
  const [filterMode, setFilterMode] = useState<'all' | 'alerts' | 'expired' | 'discrepancy'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [restockInventoryId, setRestockInventoryId] = useState<string | null>(null);
  const [restockSuggestedQuantity, setRestockSuggestedQuantity] = useState<number | undefined>();
  const [restockMessage, setRestockMessage] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<ReplenishmentRecommendationDto[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState<string | null>(null);
  const [recommendationsRetry, setRecommendationsRetry] = useState(0);
  const [historyInventory, setHistoryInventory] = useState<{
    id: string;
    productName: string;
    pantryName: string;
  } | null>(null);
  const canCreateReplenishment = activeRole === 'admin' || activeRole === 'pantry_manager';
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState<string | null>(null);
  const [notifyError, setNotifyError] = useState<string | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<{
    id: string;
    productName: string;
    pantryName: string;
    availableQty: number;
  } | null>(null);
  // The server sends every pantry's alerts only for admins; a manager picks one of their pantries.
  const notifyNeedsPantry = selectedPantryId === 'all' && activeRole !== 'admin';

  const notifyStaff = async () => {
    if (notifyBusy || notifyNeedsPantry) return;
    setNotifyBusy(true);
    setNotifyMessage(null);
    setNotifyError(null);
    try {
      const result = await stockOpsApi.notifyStaff(
        selectedPantryId === 'all' ? undefined : selectedPantryId
      );
      const where = selectedPantryId === 'all'
        ? 'all pantries'
        : pantries.find((p) => p.id === selectedPantryId)?.name ?? 'this pantry';
      setNotifyMessage(
        result.notifications_created > 0
          ? `Staff notified about ${where}: ${result.notifications_created} new alert notification(s).`
          : `Nothing new to send for ${where}: staff already have these alerts.`
      );
    } catch (error) {
      setNotifyError(normalizeApiError(error).message);
    } finally {
      setNotifyBusy(false);
    }
  };

  useEffect(() => {
    if (!apiMode || !canCreateReplenishment) {
      setRecommendations([]);
      setRecommendationsLoading(false);
      setRecommendationsError(null);
      return undefined;
    }

    let active = true;
    setRecommendations([]);
    setRecommendationsLoading(true);
    setRecommendationsError(null);
    void replenishmentApi.recommendations(
      selectedPantryId === 'all' ? undefined : Number(selectedPantryId)
    )
      .then((result) => {
        if (active) setRecommendations(result);
      })
      .catch((error: unknown) => {
        if (active) setRecommendationsError(normalizeApiError(error).message);
      })
      .finally(() => {
        if (active) setRecommendationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeRole, apiMode, canCreateReplenishment, recommendationsRetry, selectedPantryId]);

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

  const restockSuggestions = useMemo(() => {
    if (apiMode) {
      return recommendations.map((recommendation) => ({
        inventoryId: String(recommendation.inventory_id),
        pantryName: recommendation.pantry_name,
        productName: recommendation.product_name,
        currentStock: recommendation.sellable_quantity,
        threshold: recommendation.reorder_level,
        unitsSold: recommendation.units_sold,
        averageDailySales: recommendation.avg_daily_sales,
        onOrder: recommendation.on_order,
        suggestedQuantity: recommendation.suggested_quantity,
      }));
    }

    return inventory.flatMap((item) => {
      if (selectedPantryId !== 'all' && item.pantryId !== selectedPantryId) return [];
      const product = products.find((candidate) => candidate.id === item.productId);
      const pantry = pantries.find((candidate) => candidate.id === item.pantryId);
      const status = getInventoryStatus(item);
      if (!product || !pantry || (status !== 'low_stock' && status !== 'out_of_stock')) return [];
      return [{
        inventoryId: item.id,
        pantryName: pantry.name,
        productName: product.name,
        currentStock: item.availableQty,
        threshold: item.reorderThreshold,
        unitsSold: null,
        averageDailySales: null,
        onOrder: null,
        suggestedQuantity: Math.max(item.reorderThreshold * 2 - item.availableQty, 1),
      }];
    });
  }, [apiMode, inventory, pantries, products, recommendations, selectedPantryId]);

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
        {restockMessage && (
          <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">
            {restockMessage}
          </p>
        )}
      </div>

      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-ink-primary">Restock suggestions</h3>
            <p className="mt-1 text-xs text-ink-secondary">
              {apiMode
                ? 'Backend recommendations account for recent sales, the reorder threshold, and quantities already on order.'
                : 'Demo suggestions use twice the reorder threshold as a minimum target; sales history and open orders are unavailable in mock mode.'}
            </p>
          </div>
          {apiMode && canCreateReplenishment && (
            <div className="flex flex-col items-end gap-1">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<BellRing className="h-3.5 w-3.5" />}
                isLoading={notifyBusy}
                disabled={notifyBusy || notifyNeedsPantry}
                onClick={() => void notifyStaff()}
              >
                Notify staff
              </Button>
              <span className="text-[11px] text-ink-muted">
                {notifyNeedsPantry
                  ? 'Choose one of your pantries first.'
                  : 'Sends current stock alerts to admins and the pantry\'s managers.'}
              </span>
            </div>
          )}
        </div>
        {notifyMessage && (
          <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">
            {notifyMessage}
          </p>
        )}
        {notifyError && (
          <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Could not notify staff: {notifyError}
          </p>
        )}

        {recommendationsLoading && (
          <p role="status" className="text-sm text-ink-secondary">Loading replenishment recommendations…</p>
        )}
        {recommendationsError && (
          <div role="alert" className="flex items-start justify-between gap-3 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
            <span className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {recommendationsError}
            </span>
            <Button
              size="sm"
              variant="outline"
              isLoading={recommendationsLoading}
              onClick={() => setRecommendationsRetry((retry) => retry + 1)}
            >
              Retry
            </Button>
          </div>
        )}
        {!recommendationsLoading && !recommendationsError && restockSuggestions.length === 0 && (
          <p role="status" className="text-sm text-ink-muted">No low-stock items need replenishment.</p>
        )}
        {restockSuggestions.length > 0 && (
          <ul className="divide-y divide-surface-border">
            {restockSuggestions.map((suggestion) => (
              <li
                key={suggestion.inventoryId}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-bold text-ink-primary">{suggestion.productName}</p>
                  <p className="text-xs text-ink-secondary">
                    {suggestion.pantryName} · {suggestion.currentStock} in stock · threshold {suggestion.threshold}
                  </p>
                  {apiMode && (
                    <p className="text-xs text-ink-muted">
                      {suggestion.unitsSold} sold in 14 days · {suggestion.averageDailySales} average/day · {suggestion.onOrder} already on order
                    </p>
                  )}
                  <p className="mt-1 text-sm font-semibold text-ink-primary">
                    Suggested quantity: {suggestion.suggestedQuantity}
                  </p>
                </div>
                {apiMode && canCreateReplenishment && (
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<PackagePlus className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setRestockMessage(null);
                      setRestockInventoryId(suggestion.inventoryId);
                      setRestockSuggestedQuantity(suggestion.suggestedQuantity);
                    }}
                  >
                    Create restock order
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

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
      <p role="note" className="text-xs text-ink-muted">
        {apiMode
          ? 'Edits save when you leave a field. Changing "Available" records a shelf count (logged as a reconciliation); "Restock +20" receives a new batch expiring in 90 days. Expiry dates belong to batches, so they are set when stock is received.'
          : 'Quantity and threshold edits are applied when you leave the field. Quantities cannot be set below zero.'}
      </p>
      <p role="status" className="text-xs text-ink-secondary">Showing {rows.length} inventory records.</p>

      {/* Inventory Table */}
      {rows.length === 0 ? <EmptyState title="No matching inventory records" description="Try another pantry, search term, or inventory filter." actionLabel="Reset inventory filters" onAction={() => { setSearchQuery(''); setSelectedPantryId('all'); setFilterMode('all'); }} /> : <>
      <div className="space-y-3 xl:hidden">
        {rows.map(({ inv, product, pantry, status, daysToExpiry, nearingExpiry }) => (
          <Card key={`mobile-${inv.id}`} className="space-y-4 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-ink-primary">{product?.name}</p>
                <p className="text-xs text-ink-muted">{product?.category} · {formatINR(inv.sellingPrice ?? product?.sellingPrice ?? 0)}</p>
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
                <CommitNumberInput
                  min={0}
                  aria-label={`Available quantity for ${product?.name}`}
                  value={inv.availableQty}
                  onCommit={(qty) => void updateInventoryItem(inv.id, { availableQty: qty })}
                  className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm font-bold focus:border-brand-orange-strong focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-ink-secondary">
                Reorder at
                <CommitNumberInput
                  min={1}
                  aria-label={`Reorder threshold for ${product?.name}`}
                  value={inv.reorderThreshold}
                  onCommit={(level) => void updateInventoryItem(inv.id, { reorderThreshold: level })}
                  className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm font-semibold focus:border-brand-orange-strong focus:outline-none"
                />
              </label>
              <label className="col-span-2 text-xs font-semibold text-ink-secondary">
                Expiry date
                <input
                  type="date"
                  aria-label={`Expiry date for ${product?.name}`}
                  value={inv.expiryDate}
                  readOnly={apiMode}
                  title={apiMode ? 'Next batch to expire. Expiry is set per batch when stock is received.' : undefined}
                  onChange={(e) => void updateInventoryItem(inv.id, { expiryDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-orange-strong focus:outline-none"
                />
                {nearingExpiry && status !== 'expired' && <span className="mt-1 block text-[11px] font-bold text-status-warning">{daysToExpiry} days remaining</span>}
              </label>
            </div>

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              leftIcon={<History className="h-3.5 w-3.5" />}
              onClick={() => setHistoryInventory({
                id: inv.id,
                productName: product?.name ?? 'Inventory item',
                pantryName: pantry?.name ?? 'Pantry',
              })}
            >
              Stock history
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              onClick={() => setAdjustTarget({
                id: inv.id,
                productName: product?.name ?? 'Inventory item',
                pantryName: pantry?.name ?? 'Pantry',
                availableQty: inv.availableQty,
              })}
            >
              Adjust stock
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              leftIcon={<Plus className="h-3 w-3" />}
              onClick={() => void restockInventory(inv.id, 20)}
            >
              Restock +20
            </Button>
            {apiMode && (status === 'low_stock' || status === 'out_of_stock') && (
              <Button
                size="sm"
                variant="primary"
                className="w-full"
                leftIcon={<PackagePlus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setRestockMessage(null);
                  setRestockInventoryId(inv.id);
                  setRestockSuggestedQuantity(undefined);
                }}
              >
                Order Restock
              </Button>
            )}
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
                    {inv.expiredQty ? (
                      <p className="mt-0.5 text-[11px] font-semibold text-status-danger">
                        {inv.expiredQty} expired unit(s) still on the shelf
                      </p>
                    ) : null}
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
                    {formatINR(inv.sellingPrice ?? product?.sellingPrice ?? 0)}
                  </td>
                  <td className="px-4 py-3">
                    <CommitNumberInput
                      min={0}
                      aria-label={`Available quantity for ${product?.name}`}
                      value={inv.availableQty}
                      onCommit={(qty) => void updateInventoryItem(inv.id, { availableQty: qty })}
                      className="w-16 rounded-lg border border-surface-border px-2 py-1 text-xs font-bold focus:border-brand-orange-strong focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-ink-secondary">
                    {inv.reservedQty}
                  </td>
                  <td className="px-4 py-3">
                    <CommitNumberInput
                      min={1}
                      aria-label={`Reorder threshold for ${product?.name}`}
                      value={inv.reorderThreshold}
                      onCommit={(level) => void updateInventoryItem(inv.id, { reorderThreshold: level })}
                      className="w-16 rounded-lg border border-surface-border px-2 py-1 text-xs font-semibold focus:border-brand-orange-strong focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="date"
                      aria-label={`Expiry date for ${product?.name}`}
                      value={inv.expiryDate}
                      readOnly={apiMode}
                      title={apiMode ? 'Next batch to expire. Expiry is set per batch when stock is received.' : undefined}
                      onChange={(e) => void updateInventoryItem(inv.id, { expiryDate: e.target.value })}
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
                        leftIcon={<History className="h-3.5 w-3.5" />}
                        aria-label={`Stock history for ${product?.name}`}
                        onClick={() => setHistoryInventory({
                          id: inv.id,
                          productName: product?.name ?? 'Inventory item',
                          pantryName: pantry?.name ?? 'Pantry',
                        })}
                      >
                        History
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                        aria-label={`Adjust stock for ${product?.name}`}
                        onClick={() => setAdjustTarget({
                          id: inv.id,
                          productName: product?.name ?? 'Inventory item',
                          pantryName: pantry?.name ?? 'Pantry',
                          availableQty: inv.availableQty,
                        })}
                      >
                        Adjust
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Plus className="h-3 w-3" />}
                        onClick={() => void restockInventory(inv.id, 20)}
                      >
                        Restock +20
                      </Button>
                      {apiMode && (status === 'low_stock' || status === 'out_of_stock') && (
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<PackagePlus className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setRestockMessage(null);
                            setRestockInventoryId(inv.id);
                            setRestockSuggestedQuantity(undefined);
                          }}
                        >
                          Order Restock
                        </Button>
                      )}
                      {(status === 'expired' || Boolean(inv.expiredQty)) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Replace expired batch (+60 days)"
                          onClick={() => void replaceExpiredBatch(inv.id)}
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
      <ReplenishmentOrderModal
        isOpen={restockInventoryId !== null}
        initialInventoryId={restockInventoryId ?? undefined}
        initialRequestedQuantity={restockSuggestedQuantity}
        onClose={() => setRestockInventoryId(null)}
        onCreated={(order: ReplenishmentOrderDetailDto) => {
          setRestockMessage(`Restock order ${order.replenishment_id} created.`);
          setRestockInventoryId(null);
          setRestockSuggestedQuantity(undefined);
          setRecommendationsRetry((retry) => retry + 1);
        }}
      />
      <StockAdjustModal
        isOpen={adjustTarget !== null}
        inventoryId={adjustTarget?.id ?? null}
        productName={adjustTarget?.productName ?? ''}
        pantryName={adjustTarget?.pantryName ?? ''}
        availableQty={adjustTarget?.availableQty ?? 0}
        onClose={() => setAdjustTarget(null)}
        onAdjusted={(message) => {
          setAdjustTarget(null);
          setRestockMessage(message);
          setRecommendationsRetry((retry) => retry + 1);
        }}
      />
      <StockHistoryDrawer
        isOpen={historyInventory !== null}
        inventoryId={historyInventory?.id ?? null}
        productName={historyInventory?.productName ?? ''}
        pantryName={historyInventory?.pantryName ?? ''}
        onClose={() => setHistoryInventory(null)}
      />
    </div>
  );
};
