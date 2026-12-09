import React, { useState } from 'react';
import { Edit2, Plus, Power, Search, Trash2 } from 'lucide-react';
import { Product } from '@/types';
import { PRODUCT_CATEGORIES, ProductCategory } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { isApiMode } from '@/services/apiClient';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { AdminBundlesPanel } from '@/components/admin/AdminBundlesPanel';
import { ProductFormModal } from '@/components/admin/ProductFormModal';
import { formatINR } from '@/utils/format';

export const AdminProductsPage: React.FC = () => {
  const products = useAppStore((s) => s.products);
  const inventory = useAppStore((s) => s.inventory);
  const addProduct = useAppStore((s) => s.addProduct);
  const updateProduct = useAppStore((s) => s.updateProduct);
  const deleteProduct = useAppStore((s) => s.deleteProduct);
  const activeRole = useAppStore((s) => s.activeRole);
  const canManageProducts = !isApiMode() || activeRole === 'admin';

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [activeTab, setActiveTab] = useState<'products' | 'bundles'>('products');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'active' | 'inactive' | 'out_of_stock'>('all');

  const getAvailableQty = (productId: string) => inventory
    .filter((row) => row.productId === productId)
    .reduce((sum, row) => sum + row.availableQty, 0);

  const handleDelete = (product: Product) => {
    const question = isApiMode()
      ? `Deactivate ${product.name}? It disappears from every pantry; past orders keep referring to it.`
      : `Delete ${product.name} and its inventory records? This cannot be undone.`;
    if (window.confirm(question)) {
      void deleteProduct(product.id);
    }
  };

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  ).filter((p) => (categoryFilter === 'all' || p.category === categoryFilter) && (
    availabilityFilter === 'all' ||
    (availabilityFilter === 'active' && p.isActive) ||
    (availabilityFilter === 'inactive' && !p.isActive) ||
    (availabilityFilter === 'out_of_stock' && p.isActive && getAvailableQty(p.id) === 0)
  ));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-primary">
            {activeTab === 'products' ? 'Product Catalogue' : 'Product Bundles'}
          </h2>
          <p className="text-sm text-ink-secondary">
            {activeTab === 'products'
              ? canManageProducts
                ? 'Add, edit, price, activate/deactivate, or upload images for Campus Pantry SKUs'
                : 'View the product catalogue and current availability'
              : canManageProducts
                ? 'Manage curated product combinations and bundle pricing'
                : 'View curated product combinations and bundle pricing'}
          </p>
        </div>
        {activeTab === 'products' && canManageProducts && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            Add Product
          </Button>
        )}
      </div>

      <div role="tablist" aria-label="Product management sections" className="flex gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'products'}
          onClick={() => setActiveTab('products')}
          className={`min-h-11 rounded-control px-4 py-2 text-sm font-bold ${activeTab === 'products' ? 'bg-brand-orange-strong text-white' : 'bg-white text-ink-secondary'}`}
        >
          Products
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bundles'}
          onClick={() => setActiveTab('bundles')}
          className={`min-h-11 rounded-control px-4 py-2 text-sm font-bold ${activeTab === 'bundles' ? 'bg-brand-orange-strong text-white' : 'bg-white text-ink-secondary'}`}
        >
          Bundles
        </button>
      </div>

      {activeTab === 'products' ? (
      <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="relative sm:col-span-2">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          aria-label="Search products by name, category, or SKU"
          type="text"
          placeholder="Search products by name, category, or SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-surface-border bg-white py-2.5 pl-10 pr-4 text-sm focus:border-brand-orange-strong focus:outline-none"
        />
      </div>
      <select aria-label="Filter products by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as 'all' | ProductCategory)} className="min-h-11 rounded-control border border-surface-border bg-white px-3 text-sm text-ink-primary focus:border-brand-orange-strong focus:outline-none focus:ring-2 focus:ring-brand-orange/20">
        <option value="all">All categories</option>
        {PRODUCT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
      </select>
      <select aria-label="Filter products by availability" value={availabilityFilter} onChange={(e) => setAvailabilityFilter(e.target.value as typeof availabilityFilter)} className="min-h-11 rounded-control border border-surface-border bg-white px-3 text-sm text-ink-primary focus:border-brand-orange-strong focus:outline-none focus:ring-2 focus:ring-brand-orange/20">
        <option value="all">All availability</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="out_of_stock">Out of stock</option>
      </select>
      </div>
      <p role="status" className="text-xs text-ink-secondary">Showing {filtered.length} of {products.length} products.</p>

      {filtered.length === 0 ? <EmptyState title="No matching products" description="Try another search term or reset the catalogue filters." actionLabel="Reset filters" onAction={() => { setSearch(''); setCategoryFilter('all'); setAvailabilityFilter('all'); }} /> : <>
      <div className="space-y-3 xl:hidden">
        {filtered.map((product) => (
          <Card key={`mobile-${product.id}`} className="flex items-start gap-3 p-4">
            <img src={product.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-surface-subtle object-contain p-1" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-bold text-ink-primary">{product.name}</p>
                  <p className="text-xs text-ink-muted">{product.brand} · {product.unit}</p>
                </div>
                <div className="flex flex-col items-end gap-1"><Badge variant={!product.isActive ? 'neutral' : getAvailableQty(product.id) === 0 ? 'danger' : 'success'}>{!product.isActive ? 'Inactive' : getAvailableQty(product.id) === 0 ? 'Out of stock' : 'Active'}</Badge>{product.isActive && <span className="text-[11px] text-ink-muted">{getAvailableQty(product.id)} across pantries</span>}</div>
              </div>
              <p className="mt-1 break-all font-mono text-xs text-ink-secondary">{product.sku} · {product.category}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <div><span className="font-extrabold text-ink-primary">{formatINR(product.sellingPrice)}</span><span className="ml-2 text-xs text-ink-muted">MRP {formatINR(product.mrp)}</span></div>
                {canManageProducts && <div className="flex shrink-0 items-center gap-1">
                  <Button size="sm" variant="outline" aria-label={`Edit ${product.name}`} onClick={() => { setEditing(product); setModalOpen(true); }}><Edit2 className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" aria-label={product.isActive ? `Hide ${product.name}` : `Show ${product.name}`} onClick={() => updateProduct(product.id, { isActive: !product.isActive })}><Power className="h-4 w-4" /></Button>
                  <button type="button" aria-label={`Delete ${product.name}`} onClick={() => handleDelete(product)} className="touch-target rounded-lg text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"><Trash2 className="h-4 w-4" /></button>
                </div>}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card padding="none" className="hidden overflow-hidden xl:block">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">SKU</th>
                <th scope="col">Category</th>
                <th scope="col">MRP</th>
                <th scope="col">Selling Price</th>
                <th scope="col">Status</th>
                {canManageProducts && <th scope="col" className="text-right">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => (
                <tr key={product.id} className="hover:bg-surface-canvas/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-11 w-11 rounded-xl bg-surface-subtle object-contain p-1"
                      />
                      <div>
                        <p className="font-bold text-ink-primary">{product.name}</p>
                        <p className="text-xs text-ink-muted">
                          {product.brand} • {product.unit}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                    {product.sku}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-ink-secondary">
                    {product.category}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {formatINR(product.mrp)}
                  </td>
                  <td className="px-4 py-3 font-extrabold text-ink-primary">
                    {formatINR(product.sellingPrice)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={!product.isActive ? 'neutral' : getAvailableQty(product.id) === 0 ? 'danger' : 'success'}>
                      {!product.isActive ? 'Inactive' : getAvailableQty(product.id) === 0 ? 'Out of stock' : `Active · ${getAvailableQty(product.id)} available`}
                    </Badge>
                  </td>
                  {canManageProducts && <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(product);
                          setModalOpen(true);
                        }}
                        leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={product.isActive ? 'Deactivate' : 'Activate'}
                        onClick={() =>
                          updateProduct(product.id, { isActive: !product.isActive })
                        }
                        leftIcon={<Power className="h-3.5 w-3.5" />}
                      >
                        {product.isActive ? 'Hide' : 'Show'}
                      </Button>
                      <button
                        type="button"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => handleDelete(product)}
                        className="rounded-lg p-1.5 text-ink-muted hover:bg-status-danger-bg hover:text-status-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      </>}

      {canManageProducts && (
        <ProductFormModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          editingProduct={editing}
          onSave={(data, initialStock) => {
            if (editing) {
              void updateProduct(editing.id, data);
            } else {
              void addProduct(data, initialStock);
            }
          }}
        />
      )}
      </>
      ) : <AdminBundlesPanel />}
    </div>
  );
};
