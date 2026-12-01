import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LucideIcon } from 'lucide-react';
import { SafeArea } from './SafeArea';

export interface BottomNavigationItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  activePaths?: string[];
  prominent?: boolean;
}

interface BottomNavigationProps {
  items: BottomNavigationItem[];
  className?: string;
  label?: string;
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  items,
  className = '',
  label = 'Main navigation',
}) => {
  const { pathname } = useLocation();
  return (
    <SafeArea
      as="nav"
      edges={['bottom', 'left', 'right']}
      aria-label={label}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-surface-border bg-white/95 shadow-[0_-4px_18px_rgba(28,28,30,0.05)] backdrop-blur-md lg:hidden ${className}`}
    >
      <div className="mx-auto grid max-w-xl" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ to, label: itemLabel, icon: Icon, badge, activePaths = [], prominent }) => {
          const active = pathname === to || pathname.startsWith(`${to}/`) || activePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
          return (
            <NavLink
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-orange sm:text-[11px] ${active ? 'text-brand-orange' : 'text-ink-muted hover:text-ink-primary'}`}
            >
              <span className={`relative grid h-7 w-10 place-items-center rounded-xl ${prominent ? 'bg-brand-orange text-white shadow-sm' : ''} ${!prominent && active ? 'bg-brand-orange-light' : ''}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
                {!!badge && badge > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[9px] font-bold text-white ring-2 ring-white">{badge > 99 ? '99+' : badge}</span>}
              </span>
              <span className="max-w-full truncate leading-4">{itemLabel}</span>
            </NavLink>
          );
        })}
      </div>
    </SafeArea>
  );
};
