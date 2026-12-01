import React from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';

interface BrandLogoProps {
  to?: string;
  subtitle?: string;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  to = '/',
  subtitle = 'Scan. Shop. Collect.',
  compact = false,
}) => {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-orange text-white shadow-sm transition-transform group-hover:scale-105">
        <Store className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span className="text-base font-extrabold tracking-tight text-ink-primary">
            Swiggy <span className="text-brand-orange">Campus Pantry</span>
          </span>
        </div>
        {!compact && (
          <p className="text-[11px] font-semibold tracking-wide text-ink-muted">{subtitle}</p>
        )}
      </div>
    </Link>
  );
};
