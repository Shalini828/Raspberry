import React from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, ShieldCheck, Store } from 'lucide-react';
import { isApiMode } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { UserRole } from '@/types';

const ROLE_OPTIONS: { role: UserRole; label: string; route: string; icon: React.ReactNode }[] = [
  {
    role: 'student',
    label: 'Student',
    route: '/student/home',
    icon: <GraduationCap className="h-3.5 w-3.5" />,
  },
  {
    role: 'attendant',
    label: 'Attendant',
    route: '/attendant/overview',
    icon: <Store className="h-3.5 w-3.5" />,
  },
  {
    role: 'admin',
    label: 'Admin',
    route: '/admin/overview',
    icon: <ShieldCheck className="h-3.5 w-3.5" />,
  },
];

export const RoleSwitcher: React.FC = () => {
  const navigate = useNavigate();
  const activeRole = useAppStore((s) => s.activeRole);
  const switchDemoRole = useAppStore((s) => s.switchDemoRole);

  const handleSwitch = (role: UserRole, route: string) => {
    switchDemoRole(role);
    navigate(route);
  };

  // Demo shortcut only: with the real backend, the role comes from signing in.
  if (isApiMode()) return null;

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-surface-border bg-surface-subtle p-1">
      <span className="hidden px-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted lg:inline">
        Demo Role:
      </span>
      {ROLE_OPTIONS.map((opt) => {
        const isActive = activeRole === opt.role;
        return (
          <button
            key={opt.role}
            type="button"
            aria-pressed={isActive}
            onClick={() => handleSwitch(opt.role, opt.route)}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-brand-orange-strong text-white shadow-xs'
                : 'text-ink-secondary hover:bg-white hover:text-ink-primary'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
