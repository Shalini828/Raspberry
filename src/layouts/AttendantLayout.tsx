import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { History, LayoutDashboard, LogOut, QrCode, Store } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { RoleSwitcher } from '@/components/common/RoleSwitcher';
import { useAppStore } from '@/store/useAppStore';

const ATTENDANT_NAV = [
  { to: '/attendant/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/attendant/scan', label: 'Scan Receipt', icon: QrCode },
  { to: '/attendant/history', label: 'Collection History', icon: History },
];

export const AttendantLayout: React.FC = () => {
  const navigate = useNavigate();
  const pantries = useAppStore((s) => s.pantries);
  const attendantAccount = useAppStore((s) => s.attendantAccount);
  const setAttendantPantry = useAppStore((s) => s.setAttendantPantry);
  const logout = useAppStore((s) => s.logout);

  const openPantries = pantries.filter((p) => p.status !== 'maintenance');
  const activePantryId = attendantAccount?.assignedPantryId || openPantries[0]?.id || '';

  return (
    <div className="min-h-screen bg-surface-canvas pb-20 lg:pb-0">
      <DisclaimerBanner />
      <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandLogo to="/attendant/overview" subtitle="Pantry Attendant Console" />
            <nav className="hidden items-center gap-1 lg:flex">
              {ATTENDANT_NAV.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-brand-orange-light text-brand-orange-hover'
                        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface-subtle px-2.5 py-1.5">
              <Store className="h-4 w-4 text-brand-orange" />
              <select
                aria-label="Assigned Pantry Counter"
                value={activePantryId}
                onChange={(e) => setAttendantPantry(e.target.value)}
                className="bg-transparent text-xs font-semibold text-ink-primary focus:outline-none"
              >
                {openPantries.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="hidden xl:block">
              <RoleSwitcher />
            </div>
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
        <div className="border-t border-surface-border/70 px-4 py-1.5 xl:hidden">
          <div className="flex justify-center">
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-3">
          {ATTENDANT_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-semibold ${
                  isActive ? 'text-brand-orange' : 'text-ink-muted'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
