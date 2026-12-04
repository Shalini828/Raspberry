import React, { useId } from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  const titleId = useId();

  return (
    <section className="flex flex-col items-center justify-center rounded-card border border-dashed border-surface-border bg-white px-6 py-12 text-center" aria-labelledby={titleId}>
      <div aria-hidden="true" className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange-light text-brand-orange-hover">
        {icon || <PackageOpen className="h-7 w-7" />}
      </div>
      <h2 id={titleId} className="text-base font-bold text-ink-primary">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-ink-muted">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </section>
  );
};
