import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  MapPin,
  QrCode,
  Search,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { PRODUCT_CATEGORIES, ProductCategory } from '@/types';
import { pantryService } from '@/services/pantryService';
import { orderService } from '@/services/orderService';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { ProductCard } from '@/components/student/ProductCard';
import { formatINR } from '@/utils/format';

export const PantryCataloguePage: React.FC = () => {
  const navigate = useNavigate();
  const students = useAppStore((s) => s.students);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const pantries = useAppStore((s) => s.pantries);
  const products = useAppStore((s) => s.products);
  const inventory = useAppStore((s) => s.inventory);
  const offers = useAppStore((s) => s.offers);
  const selectedPantryId = useAppStore((s) => s.selectedPantryId);
  const selectPantry = useAppStore((s) => s.selectPantry);
  const cart = useAppStore((s) => s.cart);
  const appliedPromoCode = useAppStore((s) => s.appliedPromoCode);
  const addToCart = useAppStore((s) => s.addToCart);
  const updateCartQuantity = useAppStore((s) => s.updateCartQuantity);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [actionAlert, setActionAlert] = useState<string | null>(null);

  const student = students.find((s) => s.id === currentStudentId);
  const universityPantries = student
    ? pantryService
        .getPantriesForUniversity(pantries, student.universityId)
        .filter((p) => p.status === 'open')
    : [];

  const activePantry =
    universityPantries.find((p) => p.id === selectedPantryId) || universityPantries[0];

  const catalogue = useMemo(() => {
    if (!activePantry) return [];
    return pantryService.buildPantryCatalogue(activePantry.id, products, inventory);
  }, [activePantry, products, inventory]);

  const filteredCatalogue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogue.filter((entry) => {
      const { product } = entry;
      const matchesCat = selectedCategory === 'All' || product.category === selectedCategory;
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.brand.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);
      const matchesAvailability = !availableOnly || entry.purchasable;
      return matchesCat && matchesSearch && matchesAvailability;
    });
  }, [catalogue, searchQuery, selectedCategory, availableOnly, inventory, activePantry]);

  const cartTotals = useMemo(
    () => orderService.calculateCartTotals(cart, products, offers, appliedPromoCode),
    [cart, products, offers, appliedPromoCode]
  );

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (!activePantry) {
    return (
      <EmptyState
        title="No Active Campus Pantry Selected"
        description="Scan a pantry QR code inside your university hostel to browse live shelf products."
        actionLabel="Scan Pantry QR"
        onAction={() => navigate('/student/scan')}
      />
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Selected Pantry Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">● Pantry Open</Badge>
              <span className="font-mono text-xs font-semibold text-ink-muted">
                {activePantry.code}
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-ink-primary sm:text-2xl">
              {activePantry.name}
            </h1>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-brand-orange-hover" />
                {activePantry.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-brand-orange-hover" />
                {activePantry.operatingHours}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-surface-border bg-surface-subtle px-3 py-2">
              <Store className="h-4 w-4 text-brand-orange-hover" />
              <select
                aria-label="Switch active pantry"
                value={activePantry.id}
                onChange={(e) => selectPantry(e.target.value)}
                className="bg-transparent text-xs font-bold text-ink-primary focus:outline-none"
              >
                {universityPantries.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<QrCode className="h-4 w-4" />}
              onClick={() => navigate('/student/scan')}
            >
              Scan Another QR
            </Button>
          </div>
        </div>
      </Card>

      {actionAlert && (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-status-warning-bg px-4 py-2.5 text-xs font-semibold text-ink-primary">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-status-warning" />
            {actionAlert}
          </span>
          <button
            type="button"
            onClick={() => setActionAlert(null)}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search and Category Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            aria-label="Search pantry products"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Maggi, Red Bull, Dairy Milk, Exam Survival Kit..."
            className="w-full rounded-2xl border border-surface-border bg-white py-3 pl-11 pr-16 text-sm text-ink-primary shadow-soft placeholder:text-ink-muted focus:border-brand-orange-strong focus:outline-none focus:ring-2 focus:ring-brand-orange/20"
          />
          {(searchQuery || selectedCategory !== 'All' || availableOnly) && (
            <button type="button" onClick={() => { setSearchQuery(''); setSelectedCategory('All'); setAvailableOnly(false); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-control px-2 py-1 text-xs font-semibold text-brand-orange-hover hover:bg-surface-subtle">Clear</button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {(['All', ...PRODUCT_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-brand-orange-strong bg-brand-orange-strong text-white shadow-xs'
                    : 'border-surface-border bg-white text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-secondary">
          <span role="status" aria-live="polite">{filteredCatalogue.length} {filteredCatalogue.length === 1 ? 'product' : 'products'}</span>
          <button type="button" aria-pressed={availableOnly} onClick={() => setAvailableOnly((value) => !value)} className={`min-h-11 rounded-control border px-3 text-sm font-semibold ${availableOnly ? 'border-brand-orange-strong bg-brand-orange-light text-ink-primary' : 'border-surface-border bg-white hover:bg-surface-subtle'}`}>Available now</button>
        </div>
      </div>

      {/* Product Grid */}
      {filteredCatalogue.length === 0 ? (
        <EmptyState
          title="No matching snacks or essentials"
          description="Try clearing your search or choosing another category."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearchQuery('');
            setSelectedCategory('All');
            setAvailableOnly(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {filteredCatalogue.map((entry) => {
            const qty = cart.find((c) => c.productId === entry.product.id)?.quantity ?? 0;
            return (
              <ProductCard
                key={entry.product.id}
                entry={entry}
                cartQty={qty}
                onAdd={() => {
                  const res = addToCart(entry.product.id, activePantry.id);
                  if (!res.ok && res.message) setActionAlert(res.message);
                }}
                onUpdateQty={(next) => {
                  const res = updateCartQuantity(entry.product.id, next);
                  if (!res.ok && res.message) setActionAlert(res.message);
                }}
              />
            );
          })}
        </div>
      )}

      {/* Floating Cart Bar */}
      {totalCartItems > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-2xl px-4 md:bottom-5">
          <div className="flex items-center justify-between rounded-2xl bg-ink-primary px-5 py-3.5 text-white shadow-elevated">
            <div>
              <p className="text-xs font-semibold text-white/75">
                {totalCartItems} {totalCartItems === 1 ? 'item' : 'items'} • ₹0 Delivery Fee
              </p>
              <p className="text-base font-extrabold">
                {formatINR(cartTotals.totalAmount)}{' '}
                <span className="text-xs font-medium text-white/65">incl. taxes</span>
              </p>
            </div>
            <Button
              onClick={() => navigate('/student/cart')}
              leftIcon={<ShoppingCart className="h-4 w-4" />}
            >
              View Cart
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
