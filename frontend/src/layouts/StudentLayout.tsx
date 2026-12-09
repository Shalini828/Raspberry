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
import { ApiStatusBanner } from '@/components/common/ApiStatusBanner';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { RoleSwitcher } from '@/components/common/RoleSwitcher';
import { useAppStore } from '@/store/useAppStore';
import { BottomNavigation } from '@/components/mobile/BottomNavigation';
import { MobilePageContainer } from '@/components/mobile/MobilePageContainer';
import { NotificationBell } from '@/components/common/NotificationBell';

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
    <div className="min-h-screen bg-surface-canvas">
      <DisclaimerBanner />
      <header className="safe-area-top sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandLogo to="/student/home" />
            <nav className="hidden items-center gap-1 lg:flex">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `relative inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 py-2 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-orange-light text-brand-orange-hover'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {to === '/student/cart' && cartCount > 0 && (
                    <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange-strong px-1.5 text-[11px] font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <div className="hidden xl:block">
              <RoleSwitcher />
            </div>
            {student && (
              <button
                type="button"
                onClick={() => navigate('/student/profile')}
              className="hidden items-center gap-2 rounded-xl border border-surface-border bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-white xl:inline-flex"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-orange-strong text-[11px] font-bold text-white">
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
              className="touch-target rounded-xl border border-surface-border text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="border-t border-surface-border/70 px-4 py-1.5 lg:hidden">
          <div className="flex justify-center">
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <MobilePageContainer withBottomNavigation>
        <ApiStatusBanner />
            <Outlet />
      </MobilePageContainer>

      <BottomNavigation
        label="Student navigation"
        items={[
          { to: '/student/home', label: 'Home', icon: Home },
          { to: '/student/pantry', label: 'Pantries', icon: ShoppingBag, activePaths: ['/student/scan'] },
          { to: '/student/cart', label: 'Cart', icon: ShoppingCart, badge: cartCount },
          { to: '/student/orders', label: 'Orders', icon: ReceiptText, activePaths: ['/student/orders/'] },
          { to: '/student/profile', label: 'Profile', icon: User },
        ]}
      />
    </div>
  );
};
