import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  LogOut,
  QrCode,
  ReceiptText,
  ShoppingBag,
  ShoppingCart,
  User,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { RoleSwitcher } from '@/components/common/RoleSwitcher';
import { useAppStore } from '@/store/useAppStore';

const NAV_ITEMS = [
  { to: '/student/home', label: 'Home', icon: Home },
  { to: '/student/scan', label: 'Scan QR', icon: QrCode },
  { to: '/student/pantry', label: 'Explore Pantry', icon: ShoppingBag },
  { to: '/student/orders', label: 'Orders', icon: ReceiptText },
  { to: '/student/cart', label: 'Cart', icon: ShoppingCart },
  { to: '/student/profile', label: 'Profile', icon: User },
];

export const StudentLayout: React.FC = () => {
  const navigate = useNavigate();
  const cart = useAppStore((s) => s.cart);
  const logout = useAppStore((s) => s.logout);
  const students = useAppStore((s) => s.students);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const student = students.find((s) => s.id === currentStudentId);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-surface-canvas pb-20 md:pb-0">
      <DisclaimerBanner />
      <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandLogo to="/student/home" />
            <nav className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-brand-orange-light text-brand-orange-hover'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {to === '/student/cart' && cartCount > 0 && (
                    <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange px-1.5 text-[11px] font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block">
              <RoleSwitcher />
            </div>
            {student && (
              <button
                type="button"
                onClick={() => navigate('/student/profile')}
                className="hidden items-center gap-2 rounded-xl border border-surface-border bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-white lg:inline-flex"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-orange text-[11px] font-bold text-white">
                  {student.name.charAt(0)}
                </span>
                <span className="max-w-[110px] truncate">{student.name}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              title="Sign out"
              className="rounded-xl border border-surface-border p-2 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="border-t border-surface-border/70 px-4 py-1.5 sm:hidden">
          <div className="flex justify-center">
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 backdrop-blur-md md:hidden">
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                  isActive ? 'text-brand-orange' : 'text-ink-muted hover:text-ink-primary'
                }`
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {to === '/student/cart' && cartCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="truncate">{label.replace('Explore ', '')}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
