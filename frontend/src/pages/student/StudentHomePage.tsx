import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgePercent,
  Building2,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { UNIVERSITIES } from '@/data/mockData';
import { pantryService } from '@/services/pantryService';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { PantryCard } from '@/components/student/PantryCard';
import { ProductCard } from '@/components/student/ProductCard';

export const StudentHomePage: React.FC = () => {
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
  const addToCart = useAppStore((s) => s.addToCart);
  const updateCartQuantity = useAppStore((s) => s.updateCartQuantity);
  const setPromoCode = useAppStore((s) => s.setPromoCode);

  const student = students.find((s) => s.id === currentStudentId);
  const university = UNIVERSITIES.find((u) => u.id === student?.universityId);
  const hostel = university?.hostels.find((h) => h.id === student?.hostelId);

  const universityPantries = student
    ? pantryService.getPantriesForUniversity(pantries, student.universityId)
    : [];

  const activePantry =
    universityPantries.find((p) => p.id === selectedPantryId && p.status === 'open') ||
    universityPantries.find((p) => p.status === 'open') ||
    universityPantries[0];

  const catalogue = activePantry
    ? pantryService.buildPantryCatalogue(activePantry.id, products, inventory)
    : [];

  const recommendedBundles = catalogue.filter((c) => c.product.isBundle).slice(0, 4);
  const featuredProducts = catalogue
    .filter((c) => c.product.isFeatured && !c.product.isBundle)
    .slice(0, 4);

  const getCartQty = (productId: string) =>
    cart.find((c) => c.productId === productId)?.quantity ?? 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Personalized Welcome Banner */}
      <section className="rounded-3xl border border-surface-border bg-white p-4 shadow-soft sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Verified Student</Badge>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <Building2 className="h-3.5 w-3.5 text-brand-orange-hover" />
                {university?.name} • {hostel?.name}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-ink-primary sm:text-3xl">
              Hey {student?.name.split(' ')[0] || 'Student'}, craving a quick bite?
            </h1>
            <p className="max-w-2xl text-sm text-ink-secondary">
              Walk into any active {university?.shortName} pantry, scan the QR sticker, and collect instantly with{' '}
              <strong className="text-ink-primary">₹0 delivery fee</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:gap-3">
            <Button
              size="lg"
              onClick={() => navigate('/student/scan')}
              leftIcon={<QrCode className="h-5 w-5" />}
            >
              Scan Pantry QR
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/student/pantry')}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Explore Pantry
            </Button>
          </div>
        </div>
      </section>

      {/* Nearby Campus Pantries */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-ink-primary sm:text-xl">
              Nearby Campus Pantries ({university?.shortName})
            </h2>
            <p className="text-xs text-ink-muted">
              Only pantries inside your verified university are shown
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {universityPantries.map((pantry) => (
            <PantryCard
              key={pantry.id}
              pantry={pantry}
              isSelected={activePantry?.id === pantry.id}
              onSelect={(selected) => {
                selectPantry(selected.id);
                navigate('/student/pantry');
              }}
            />
          ))}
        </div>
      </section>

      {/* Student-Exclusive Offers */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BadgePercent className="h-5 w-5 text-brand-orange-hover" />
          <h2 className="text-lg font-extrabold text-ink-primary sm:text-xl">
            Student-Exclusive Offers
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {offers
            .filter((o) => o.isActive)
            .map((offer) => (
              <Card
                key={offer.id}
                className="flex flex-col justify-between border-brand-orange-muted bg-brand-orange-light/50 p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg border border-dashed border-brand-orange bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-brand-orange-hover">
                      {offer.code}
                    </span>
                    <Badge variant="orange">Student Only</Badge>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-ink-primary">{offer.title}</h3>
                  <p className="mt-1 text-xs text-ink-secondary">{offer.description}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-4 w-full"
                  onClick={() => {
                    setPromoCode(offer.code);
                    navigate('/student/pantry');
                  }}
                >
                  Apply Code & Shop
                </Button>
              </Card>
            ))}
        </div>
      </section>

      {/* Recommended Bundles */}
      {activePantry && recommendedBundles.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-brand-orange-hover" />
              <div>
                <h2 className="text-lg font-extrabold text-ink-primary sm:text-xl">
                  Recommended Student Bundles
                </h2>
                <p className="text-xs text-ink-muted">
                  Live stock at {activePantry.name}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/student/pantry')}>
              See all
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recommendedBundles.map((entry) => (
              <ProductCard
                key={entry.product.id}
                entry={entry}
                cartQty={getCartQty(entry.product.id)}
                onAdd={() => addToCart(entry.product.id, activePantry.id)}
                onUpdateQty={(q) => updateCartQuantity(entry.product.id, q)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Featured Products */}
      {activePantry && featuredProducts.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-ink-primary sm:text-xl">
                Featured Pantry Essentials
              </h2>
              <p className="text-xs text-ink-muted">Quick picks from {activePantry.name}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/student/pantry')}>
              Full Catalogue
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((entry) => (
              <ProductCard
                key={entry.product.id}
                entry={entry}
                cartQty={getCartQty(entry.product.id)}
                onAdd={() => addToCart(entry.product.id, activePantry.id)}
                onUpdateQty={(q) => updateCartQuantity(entry.product.id, q)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
