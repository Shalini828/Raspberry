import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ label = 'Loading...' }) => {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-12 text-ink-secondary">
      <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-brand-orange-hover" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
};
