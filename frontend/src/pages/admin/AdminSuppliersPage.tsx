import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, PackagePlus, Pencil, RefreshCw, Truck } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ReceiveReplenishmentModal } from '@/components/admin/ReceiveReplenishmentModal';
import { ReplenishmentOrderModal } from '@/components/admin/ReplenishmentOrderModal';
import { SupplierFormModal } from '@/components/admin/SupplierFormModal';
import { formatDateTime } from '@/utils/format';
import { useAppStore } from '@/store/useAppStore';
import { normalizeApiError, isApiMode } from '@/services/apiClient';
import {
  ReplenishmentOrderDetailDto,
  ReplenishmentStatus,
  replenishmentApi,
} from '@/services/api/replenishmentApi';
import {
  SupplierCreateInput,
  SupplierDto,
  SupplierUpdateInput,
  suppliersApi,
} from '@/services/api/suppliersApi';

type SuppliersTab = 'suppliers' | 'restock';

function replenishmentBadge(status: ReplenishmentStatus): { label: string; variant: 'warning' | 'info' | 'orange' | 'success' | 'danger' } {
  const labels: Record<ReplenishmentStatus, { label: string; variant: 'warning' | 'info' | 'orange' | 'success' | 'danger' }> = {
    requested: { label: 'Requested', variant: 'warning' },
    approved: { label: 'Approved', variant: 'info' },
    ordered: { label: 'Ordered', variant: 'orange' },
    partially_received: { label: 'Partially received', variant: 'warning' },
    received: { label: 'Received', variant: 'success' },
    cancelled: { label: 'Cancelled', variant: 'danger' },
  };
  return labels[status];
}

export const AdminSuppliersPage: React.FC = () => {
  const apiMode = isApiMode();
  const activeRole = useAppStore((state) => state.activeRole);
  const pantries = useAppStore((state) => state.pantries);
  const canEditSuppliers = activeRole === 'admin';
  const canManageOrders = activeRole === 'admin' || activeRole === 'pantry_manager';

  const [activeTab, setActiveTab] = useState<SuppliersTab>('suppliers');
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [suppliersError, setSuppliersError] = useState<string | null>(null);
  const [orders, setOrders] = useState<ReplenishmentOrderDetailDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierDto | null>(null);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [receiveCandidate, setReceiveCandidate] = useState<ReplenishmentOrderDetailDto | null>(null);
  const [actionOrderId, setActionOrderId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadSuppliers = useCallback(async () => {
    setSuppliersLoading(true);
    setSuppliersError(null);
    try {
      setSuppliers(await suppliersApi.list());
    } catch (error) {
      setSuppliersError(normalizeApiError(error).message);
    } finally {
      setSuppliersLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const summaries = await replenishmentApi.list();
      const details = await Promise.all(
        summaries.map((order) => replenishmentApi.detail(order.replenishment_id))
      );
      setOrders(details);
    } catch (error) {
      setOrdersError(normalizeApiError(error).message);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!apiMode) return;
    void loadSuppliers();
    void loadOrders();
  }, [apiMode, loadOrders, loadSuppliers]);

  const suppliersById = useMemo(
    () => new Map(suppliers.map((supplier) => [supplier.supplier_id, supplier])),
    [suppliers]
  );
  const pantriesById = useMemo(
    () => new Map(pantries.map((pantry) => [Number(pantry.id), pantry])),
    [pantries]
  );

  const saveSupplier = async (
    supplier: SupplierDto | null,
    input: SupplierCreateInput | SupplierUpdateInput
  ) => {
    const name = input.name ?? supplier?.name;
    if (!name) throw new Error('Supplier name is required.');
    if (supplier) {
      await suppliersApi.update(supplier.supplier_id, {
        name,
        contact_person: input.contact_person,
        email: input.email,
        phone: input.phone,
        address: input.address,
        is_active: 'is_active' in input ? input.is_active : supplier.is_active,
      });
      setActionMessage('Supplier details updated.');
    } else {
      await suppliersApi.create({
        name,
        contact_person: input.contact_person,
        email: input.email,
        phone: input.phone,
        address: input.address,
      });
      setActionMessage('Supplier added.');
    }
    setActionError(null);
    await loadSuppliers();
  };

  const updateOrderStatus = async (
    order: ReplenishmentOrderDetailDto,
    status: 'approved' | 'ordered'
  ) => {
    if (actionOrderId !== null) return;
    setActionOrderId(order.replenishment_id);
    setActionError(null);
    setActionMessage(null);
    try {
      await replenishmentApi.update(order.replenishment_id, { status });
      setActionMessage(`Replenishment order ${order.replenishment_id} updated to ${status}.`);
      await loadOrders();
    } catch (error) {
      setActionError(normalizeApiError(error).message);
    } finally {
      setActionOrderId(null);
    }
  };

  const handleOrderCreated = (order: ReplenishmentOrderDetailDto) => {
    setCreateOrderOpen(false);
    setActionMessage(`Replenishment order ${order.replenishment_id} created.`);
    setActionError(null);
    void loadOrders();
  };

  const handleOrderReceived = (order: ReplenishmentOrderDetailDto) => {
    setReceiveCandidate(null);
    setActionMessage(
      order.status === 'received'
        ? `Replenishment order ${order.replenishment_id} has been received.`
        : `Delivery quantities saved for order ${order.replenishment_id}.`
    );
    setActionError(null);
    void loadOrders();
  };

  if (!apiMode) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">Suppliers & Restocking</h1>
          <p className="text-sm text-ink-secondary">Manage supplier records and replenishment orders.</p>
        </div>
        <EmptyState
          icon={<Truck className="h-7 w-7" />}
          title="Supplier management requires API mode"
          description="Connect to the Campus Pantry service to load suppliers and replenishment orders."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-primary">Suppliers & Restocking</h1>
          <p className="text-sm text-ink-secondary">Manage supplier contacts and track pantry replenishment.</p>
        </div>
        {activeTab === 'suppliers' && canEditSuppliers ? (
          <Button
            leftIcon={<Building2 className="h-4 w-4" />}
            onClick={() => {
              setEditingSupplier(null);
              setSupplierFormOpen(true);
            }}
          >
            Add supplier
          </Button>
        ) : activeTab === 'restock' && canManageOrders ? (
          <Button
            leftIcon={<PackagePlus className="h-4 w-4" />}
            disabled={pantries.length === 0}
            onClick={() => setCreateOrderOpen(true)}
          >
            New restock order
          </Button>
        ) : null}
      </div>

      <div role="tablist" aria-label="Supplier and restock sections" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'suppliers'}
          onClick={() => setActiveTab('suppliers')}
          className={`min-h-11 rounded-control px-4 py-2 text-sm font-bold ${
            activeTab === 'suppliers' ? 'bg-brand-orange-strong text-white' : 'bg-white text-ink-secondary'
          }`}
        >
          Suppliers
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'restock'}
          onClick={() => setActiveTab('restock')}
          className={`min-h-11 rounded-control px-4 py-2 text-sm font-bold ${
            activeTab === 'restock' ? 'bg-brand-orange-strong text-white' : 'bg-white text-ink-secondary'
          }`}
        >
          Restock orders
        </button>
      </div>

      {actionMessage && (
        <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">
          {actionMessage}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
          {actionError}
        </p>
      )}

      {activeTab === 'suppliers' ? (
        <section role="tabpanel" aria-label="Suppliers" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-xs text-ink-secondary">
              {suppliersLoading ? 'Loading suppliers…' : `${suppliers.length} supplier${suppliers.length === 1 ? '' : 's'}`}
            </p>
            <Button
              variant="outline"
              size="sm"
              isLoading={suppliersLoading}
              disabled={suppliersLoading}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadSuppliers()}
            >
              Refresh
            </Button>
          </div>
          {suppliersError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
              <span>{suppliersError}</span>
              <Button size="sm" variant="outline" onClick={() => void loadSuppliers()}>Try again</Button>
            </div>
          )}
          {suppliersLoading && suppliers.length === 0 ? (
            <LoadingSpinner label="Loading suppliers..." />
          ) : suppliers.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-7 w-7" />}
              title={suppliersError ? 'Suppliers could not be loaded' : 'No suppliers yet'}
              description={suppliersError ? 'Retry the request to load the supplier directory.' : 'Add a supplier to start creating replenishment orders.'}
              actionLabel={!suppliersError && canEditSuppliers ? 'Add supplier' : undefined}
              onAction={!suppliersError && canEditSuppliers ? () => {
                setEditingSupplier(null);
                setSupplierFormOpen(true);
              } : undefined}
            />
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {suppliers.map((supplier) => (
                  <Card key={supplier.supplier_id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-bold text-ink-primary">{supplier.name}</h2>
                        {supplier.contact_person && <p className="text-xs text-ink-secondary">{supplier.contact_person}</p>}
                      </div>
                      <Badge variant={supplier.is_active ? 'success' : 'neutral'}>
                        {supplier.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <div className="space-y-1 break-words text-xs text-ink-secondary">
                      {supplier.email && <p>{supplier.email}</p>}
                      {supplier.phone && <p>{supplier.phone}</p>}
                      {supplier.address && <p>{supplier.address}</p>}
                      {!supplier.email && !supplier.phone && !supplier.address && <p>No contact details provided.</p>}
                    </div>
                    {canEditSuppliers && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Pencil className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setEditingSupplier(supplier);
                          setSupplierFormOpen(true);
                        }}
                      >
                        Edit supplier
                      </Button>
                    )}
                  </Card>
                ))}
              </div>
              <Card padding="none" className="hidden overflow-hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Supplier</th>
                        <th scope="col">Contact person</th>
                        <th scope="col">Email / phone</th>
                        <th scope="col">Address</th>
                        <th scope="col">Status</th>
                        <th scope="col">Created</th>
                        {canEditSuppliers && <th scope="col" className="text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {suppliers.map((supplier) => (
                        <tr key={supplier.supplier_id}>
                          <td className="px-4 py-3 font-semibold text-ink-primary">{supplier.name}</td>
                          <td className="px-4 py-3 text-sm text-ink-secondary">{supplier.contact_person || '—'}</td>
                          <td className="px-4 py-3 text-xs text-ink-secondary">
                            <span className="block">{supplier.email || '—'}</span>
                            <span className="block">{supplier.phone || ''}</span>
                          </td>
                          <td className="max-w-56 px-4 py-3 text-xs text-ink-secondary">{supplier.address || '—'}</td>
                          <td className="px-4 py-3"><Badge variant={supplier.is_active ? 'success' : 'neutral'}>{supplier.is_active ? 'Active' : 'Inactive'}</Badge></td>
                          <td className="px-4 py-3 text-xs text-ink-muted">{supplier.created_at ? formatDateTime(supplier.created_at) : '—'}</td>
                          {canEditSuppliers && (
                            <td className="px-4 py-3 text-right">
                              <Button size="sm" variant="outline" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => {
                                setEditingSupplier(supplier);
                                setSupplierFormOpen(true);
                              }}>
                                Edit
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </section>
      ) : (
        <section role="tabpanel" aria-label="Restock orders" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-xs text-ink-secondary">
              {ordersLoading ? 'Loading replenishment orders…' : `${orders.length} replenishment order${orders.length === 1 ? '' : 's'}`}
            </p>
            <Button
              variant="outline"
              size="sm"
              isLoading={ordersLoading}
              disabled={ordersLoading}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadOrders()}
            >
              Refresh
            </Button>
          </div>
          {ordersError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
              <span>{ordersError}</span>
              <Button size="sm" variant="outline" onClick={() => void loadOrders()}>Try again</Button>
            </div>
          )}
          {ordersLoading && orders.length === 0 ? (
            <LoadingSpinner label="Loading replenishment orders..." />
          ) : orders.length === 0 ? (
            <EmptyState
              icon={<Truck className="h-7 w-7" />}
              title={ordersError ? 'Replenishment orders could not be loaded' : 'No restock orders yet'}
              description={ordersError ? 'Retry the request to load replenishment orders.' : 'Create a restock order to track an upcoming supplier delivery.'}
              actionLabel={ordersError ? 'Try again' : canManageOrders ? 'New restock order' : undefined}
              onAction={ordersError ? () => void loadOrders() : canManageOrders ? () => setCreateOrderOpen(true) : undefined}
            />
          ) : (
            <>
              <div className="space-y-3 xl:hidden">
                {orders.map((order) => {
                  const supplier = suppliersById.get(order.supplier_id);
                  const pantry = pantriesById.get(order.pantry_id);
                  const badge = replenishmentBadge(order.status);
                  return (
                    <Card key={order.replenishment_id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="font-mono text-sm font-bold text-ink-primary">Restock #{order.replenishment_id}</h2>
                          <p className="mt-1 text-xs text-ink-secondary">{supplier?.name ?? `Supplier #${order.supplier_id}`}</p>
                        </div>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                      <p className="text-xs text-ink-secondary">{pantry?.name ?? `Pantry #${order.pantry_id}`}</p>
                      <ul className="space-y-1 text-xs text-ink-secondary">
                        {order.items.map((item) => (
                          <li key={item.item_id}>
                            {item.product_name}: {item.requested_quantity} requested · {item.received_quantity} received
                          </li>
                        ))}
                      </ul>
                      <p className="text-[11px] text-ink-muted">
                        Created {order.created_at ? formatDateTime(order.created_at) : '—'}
                        {order.expected_delivery_at ? ` · Expected ${formatDateTime(order.expected_delivery_at)}` : ''}
                      </p>
                      {canManageOrders && (
                        <OrderActions
                          order={order}
                          busy={actionOrderId === order.replenishment_id}
                          onUpdate={updateOrderStatus}
                          onReceive={() => setReceiveCandidate(order)}
                        />
                      )}
                    </Card>
                  );
                })}
              </div>
              <Card padding="none" className="hidden overflow-hidden xl:block">
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Order</th>
                        <th scope="col">Supplier</th>
                        <th scope="col">Pantry</th>
                        <th scope="col">Products / quantity</th>
                        <th scope="col">Status</th>
                        <th scope="col">Created</th>
                        <th scope="col">Expected delivery</th>
                        {canManageOrders && <th scope="col" className="text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => {
                        const supplier = suppliersById.get(order.supplier_id);
                        const pantry = pantriesById.get(order.pantry_id);
                        const badge = replenishmentBadge(order.status);
                        return (
                          <tr key={order.replenishment_id}>
                            <td className="px-4 py-3 font-mono text-xs font-bold">#{order.replenishment_id}</td>
                            <td className="px-4 py-3 text-sm text-ink-primary">{supplier?.name ?? `Supplier #${order.supplier_id}`}</td>
                            <td className="px-4 py-3 text-sm text-ink-secondary">{pantry?.name ?? `Pantry #${order.pantry_id}`}</td>
                            <td className="px-4 py-3 text-xs text-ink-secondary">
                              {order.items.map((item) => (
                                <span key={item.item_id} className="block">
                                  {item.product_name}: {item.requested_quantity} requested · {item.received_quantity} received
                                </span>
                              ))}
                            </td>
                            <td className="px-4 py-3"><Badge variant={badge.variant}>{badge.label}</Badge></td>
                            <td className="px-4 py-3 text-xs text-ink-muted">{order.created_at ? formatDateTime(order.created_at) : '—'}</td>
                            <td className="px-4 py-3 text-xs text-ink-muted">{order.expected_delivery_at ? formatDateTime(order.expected_delivery_at) : '—'}</td>
                            {canManageOrders && (
                              <td className="px-4 py-3 text-right">
                                <OrderActions
                                  order={order}
                                  busy={actionOrderId === order.replenishment_id}
                                  onUpdate={updateOrderStatus}
                                  onReceive={() => setReceiveCandidate(order)}
                                />
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </section>
      )}

      <SupplierFormModal
        supplier={editingSupplier}
        isOpen={supplierFormOpen}
        onClose={() => {
          setSupplierFormOpen(false);
          setEditingSupplier(null);
        }}
        onSave={saveSupplier}
      />
      <ReplenishmentOrderModal
        isOpen={createOrderOpen}
        supplierOptions={suppliers}
        onClose={() => setCreateOrderOpen(false)}
        onCreated={handleOrderCreated}
      />
      <ReceiveReplenishmentModal
        order={receiveCandidate}
        isOpen={Boolean(receiveCandidate)}
        onClose={() => setReceiveCandidate(null)}
        onReceived={handleOrderReceived}
      />
    </div>
  );
};

interface OrderActionsProps {
  order: ReplenishmentOrderDetailDto;
  busy: boolean;
  onUpdate: (order: ReplenishmentOrderDetailDto, status: 'approved' | 'ordered') => void;
  onReceive: () => void;
}

const OrderActions: React.FC<OrderActionsProps> = ({ order, busy, onUpdate, onReceive }) => {
  const canReceive = ['approved', 'ordered', 'partially_received'].includes(order.status) &&
    order.items.some((item) => item.received_quantity < item.requested_quantity);
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {order.status === 'requested' && (
        <Button size="sm" isLoading={busy} disabled={busy} onClick={() => onUpdate(order, 'approved')}>
          Approve
        </Button>
      )}
      {order.status === 'approved' && (
        <Button size="sm" isLoading={busy} disabled={busy} onClick={() => onUpdate(order, 'ordered')}>
          Mark ordered
        </Button>
      )}
      {canReceive && (
        <Button size="sm" variant="outline" disabled={busy} leftIcon={<PackagePlus className="h-3.5 w-3.5" />} onClick={onReceive}>
          Receive delivery
        </Button>
      )}
    </div>
  );
};
