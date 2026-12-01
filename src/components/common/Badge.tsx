import React from 'react';

export type BadgeVariant = 'neutral' | 'orange' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const BADGE_STYLES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-subtle text-ink-secondary border-surface-border',
  orange: 'bg-brand-orange-light text-brand-orange-hover border-brand-orange-muted',
  success: 'bg-status-success-bg text-status-success border-green-200',
  warning: 'bg-status-warning-bg text-status-warning border-amber-200',
  danger: 'bg-status-danger-bg text-status-danger border-red-200',
  info: 'bg-status-info-bg text-status-info border-blue-200',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  children,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${BADGE_STYLES[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
