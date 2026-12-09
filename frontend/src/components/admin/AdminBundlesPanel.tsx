import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Package, Plus, Power } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { BundleFormModal } from '@/components/admin/BundleFormModal';
import { ProductFormModal } from '@/components/admin/ProductFormModal';
import {
  BundleCreateInput,
  ProductBundleDto,
  bundlesApi,
} from '@/services/api/bundlesApi';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import { Product } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { formatDateTime, formatINR } from '@/utils/format';

export const AdminBundlesPanel: React.FC = () => {
  const apiMode = isApiMode();
  const activeRole = useAppStore((state) => state.activeRole);
  const products = useAppStore((state) => state.products);
  const addProduct = useAppStore((state) => state.addProduct);
  const updateProduct = useAppStore((state) => state.updateProduct);
  const canEdit = activeRole === 'admin';
  const mockBundles = products.filter((product) => product.isBundle || product.category === 'Student bundles');
  const [bundles, setBundles] = useState<ProductBundleDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [editingBundle, setEditingBundle] = useState<ProductBundleDto | null>(null);
  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [pendingBundleId, setPendingBundleId] = useState<number | null>(null);
  const [mockBundleModalOpen, setMockBundleModalOpen] = useState(false);
  const [editingMockBundle, setEditingMockBundle] = useState<Product | null>(null);

  const loadBundles = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setBundles(await bundlesApi.list());
    } catch (error) {
      setLoadError(normalizeApiError(error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (apiMode) void loadBundles();
  }, [apiMode, loadBundles]);

  const saveBundle = async (input: BundleCreateInput) => {
    if (editingBundle) {
      await bundlesApi.update(editingBundle.bundle_id, input);
      setActionMessage(`${editingBundle.name} updated.`);
    } else {
      const created = await bundlesApi.create(input as BundleCreateInput);
      setActionMessage(`${created.name} created.`);
    }
    setActionError(null);
    setBundleModalOpen(false);
    setEditingBundle(null);
    await loadBundles();
  };

  const toggleBundle = async (bundle: ProductBundleDto) => {
    if (pendingBundleId !== null) return;
    setPendingBundleId(bundle.bundle_id);
    setActionError(null);
    setActionMessage(null);
    try {
      await bundlesApi.update(bundle.bundle_id, { is_active: !bundle.is_active });
      setActionMessage(`${bundle.name} ${bundle.is_active ? 'deactivated' : 'activated'}.`);
      await loadBundles();
    } catch (error) {
      setActionError(normalizeApiError(error).message);
    } finally {
      setPendingBundleId(null);
    }
  };

  const openNewBundle = () => {
    setEditingBundle(null);
    setBundleModalOpen(true);
  };

  const openMockBundle = (bundle: Product | null) => {
    setEditingMockBundle(bundle);
    setMockBundleModalOpen(true);
  };

  if (!apiMode) {
    return (
      <section className="space-y-4" aria-label="Product bundles">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-ink-primary">Student Product Bundles</h2>
            <p className="text-sm text-ink-secondary">Curated campus combo packs with bundle pricing.</p>
          </div>
          {canEdit && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openMockBundle(null)}>Add New Bundle</Button>}
        </div>
        {mockBundles.length === 0 ? (
          <EmptyState
            title="No student bundles yet"
            description="Add a product bundle to curate a campus combo."
            actionLabel={canEdit ? 'Add New Bundle' : undefined}
            onAction={canEdit ? () => openMockBundle(null) : undefined}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mockBundles.map((bundle) => (
              <Card key={bundle.id} className="flex flex-col justify-between p-4">
                <div>
                  <img src={bundle.imageUrl} alt="" className="h-32 w-full rounded-xl bg-surface-subtle object-contain p-1" />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-ink-primary">{bundle.name}</h3>
                    <Badge variant={bundle.isActive ? 'success' : 'neutral'}>{bundle.isActive ? 'Active' : 'Inactive'}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{bundle.description}</p>
                  {bundle.bundleItems && <p className="mt-2 text-xs text-ink-muted">{bundle.bundleItems.join(' · ')}</p>}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-surface-border pt-3">
                  <span className="text-base font-extrabold text-ink-primary">{formatINR(bundle.sellingPrice)}</span>
                  {canEdit && <Button size="sm" variant="outline" leftIcon={<Edit2 className="h-3.5 w-3.5" />} onClick={() => openMockBundle(bundle)}>Edit</Button>}
                </div>
              </Card>
            ))}
          </div>
        )}
        <ProductFormModal
          isOpen={mockBundleModalOpen}
          onClose={() => setMockBundleModalOpen(false)}
          editingProduct={editingMockBundle}
          onSave={(data, initialStock) => {
            if (editingMockBundle) {
              void updateProduct(editingMockBundle.id, { ...data, category: 'Student bundles', isBundle: true });
            } else {
              void addProduct({ ...data, category: 'Student bundles', isBundle: true }, initialStock);
            }
          }}
        />
      </section>
    );
  }

  return (
    <section className="space-y-4" aria-label="Product bundles">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-ink-primary">Product Bundles</h2>
          <p className="text-sm text-ink-secondary">Manage bundle products and their component quantities.</p>
        </div>
        {canEdit && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openNewBundle}>Add New Bundle</Button>}
      </div>
      {actionMessage && <p role="status" aria-live="polite" className="rounded-control bg-status-success-bg px-3 py-2 text-sm text-status-success">{actionMessage}</p>}
      {actionError && <p role="alert" className="rounded-control bg-status-danger-bg px-3 py-2 text-sm text-status-danger">{actionError}</p>}
      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
          <p role="alert">{loadError}</p>
          <Button size="sm" variant="outline" disabled={loading} onClick={() => void loadBundles()}>Retry</Button>
        </div>
      )}
      {loading && bundles.length === 0 ? <LoadingSpinner label="Loading product bundles..." /> : bundles.length === 0 ? (
        <EmptyState
          icon={<Package className="h-7 w-7" />}
          title={loadError ? 'Bundles could not be loaded' : 'No product bundles yet'}
          description={loadError ? 'Retry to load bundles from the Campus Pantry service.' : 'Create a bundle from active pantry products.'}
          actionLabel={!loadError && canEdit ? 'Add New Bundle' : undefined}
          onAction={!loadError && canEdit ? openNewBundle : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {bundles.map((bundle) => (
            <Card key={bundle.bundle_id} className="flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold text-ink-primary">{bundle.name}</h3>
                  <Badge variant={bundle.is_active ? 'success' : 'neutral'}>{bundle.is_active ? 'Active' : 'Inactive'}</Badge>
                </div>
                {bundle.description && <p className="mt-2 text-sm text-ink-secondary">{bundle.description}</p>}
                <ul className="mt-3 space-y-1 text-xs text-ink-secondary">
                  {bundle.items.map((item) => (
                    <li key={item.bundle_item_id}>{item.product_name} × {item.quantity}</li>
                  ))}
                </ul>
                {(bundle.start_at || bundle.end_at) && (
                  <p className="mt-3 text-xs text-ink-muted">
                    {bundle.start_at ? `Starts ${formatDateTime(bundle.start_at)}` : ''}
                    {bundle.start_at && bundle.end_at ? ' · ' : ''}
                    {bundle.end_at ? `Ends ${formatDateTime(bundle.end_at)}` : ''}
                  </p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border pt-3">
                <span className="text-base font-extrabold text-ink-primary">{formatINR(Number(bundle.bundle_price))}</span>
                {canEdit && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" leftIcon={<Edit2 className="h-3.5 w-3.5" />} onClick={() => {
                      setEditingBundle(bundle);
                      setBundleModalOpen(true);
                    }}>Edit</Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pendingBundleId !== null}
                      isLoading={pendingBundleId === bundle.bundle_id}
                      leftIcon={<Power className="h-3.5 w-3.5" />}
                      onClick={() => void toggleBundle(bundle)}
                    >
                      {bundle.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
      <BundleFormModal
        isOpen={bundleModalOpen}
        products={products}
        bundle={editingBundle}
        onClose={() => {
          setBundleModalOpen(false);
          setEditingBundle(null);
        }}
        onSave={saveBundle}
      />
    </section>
  );
};
