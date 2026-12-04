import React from 'react';
import { Card } from '@/components/common/Card';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'orange' | 'green' | 'amber' | 'blue';
}

const ACCENT_BG = {
  orange: 'bg-brand-orange-light text-brand-orange-hover',
  green: 'bg-status-success-bg text-status-success',
  amber: 'bg-status-warning-bg text-status-warning',
  blue: 'bg-status-info-bg text-status-info',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent = 'orange',
}) => {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
          <p className="mt-2 text-2xl font-extrabold text-ink-primary">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-ink-secondary">{subtitle}</p>}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_BG[accent]}`}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
};
