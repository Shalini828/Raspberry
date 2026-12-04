import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SafeArea } from './SafeArea';

interface MobileHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  onBack?: () => void;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  safeArea?: boolean;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  title,
  subtitle,
  backTo,
  onBack,
  leading,
  actions,
  className = '',
  safeArea = true,
}) => {
  const navigate = useNavigate();
  const handleBack = onBack ?? (() => (backTo ? navigate(backTo) : navigate(-1)));

  return (
    <SafeArea edges={safeArea ? ['top'] : []} as="header" className={`bg-white ${className}`}>
      <div className="flex min-h-14 items-center gap-3 px-4 py-2 sm:px-6">
        {leading ?? (backTo || onBack ? (
          <button type="button" onClick={handleBack} aria-label="Go back" className="touch-target -ml-2 rounded-xl text-ink-secondary hover:bg-surface-subtle">
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : null)}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-ink-primary sm:text-base">{title}</h1>
          {subtitle && <p className="truncate text-xs text-ink-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </SafeArea>
  );
};
