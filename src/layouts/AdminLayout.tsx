import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Store,
  Tag,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { RoleSwitcher } from '@/components/common/RoleSwitcher';
import { useAppStore } from '@/store/useAppStore';

const ADMIN_NAV = [
  { to: '/admin/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/pantries', label: 'Pantries', icon: Store },
  { to: '/admin/offers', label: 'Offers', icon: Tag },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const adminAccount = useAppStore((s) => s.adminAccount);
  const logout = useAppStore((s) => s.logout);

  const renderLinks = (onClick?: () => void) => (
    <nav className="space-y-1">
      {ADMIN_NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onClick}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
              isActive
                ? 'bg-brand-orange text-white shadow-xs'
                : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
            }`
          }
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <DisclaimerBanner />
      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-surface-border bg-white lg:flex lg:flex-col">
          <div className="border-b border-surface-border px-5 py-4">
            <BrandLogo to="/admin/overview" subtitle="Operations & SaaS Admin" />
          </div>
          <div className="flex-1 overflow-y-auto px-3.5 py-5">{renderLinks()}</div>
          <div className="border-t border-surface-border p-4">
            <div className="rounded-xl bg-surface-subtle p-3">
              <p className="text-xs font-bold text-ink-primary">
                {adminAccount?.name || 'Kavya Nair'}
              </p>
              <p className="text-[11px] text-ink-muted">
                {adminAccount?.title || 'Campus Retail Ops Lead'}
              </p>
            </div>
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-ink-primary/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <aside
              className="flex h-full w-64 flex-col bg-white shadow-elevated"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-surface-border px-4 py-4">
                <BrandLogo to="/admin/overview" compact />
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-subtle"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-4">
                {renderLinks(() => setSidebarOpen(false))}
              </div>
            </aside>
          </div>
        )}

        {/* Main Panel */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-surface-border bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl border border-surface-border p-2 text-ink-secondary hover:bg-surface-subtle lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-sm font-bold text-ink-primary sm:text-base">
                  Campus Pantry Control Center
                </h1>
                <p className="hidden text-xs text-ink-muted sm:block">
                  Gautam Buddha University & Partner Campuses
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <RoleSwitcher />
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
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
