import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ label = 'Loading...' }) => {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-ink-secondary">
      <Loader2 className="h-8 w-8 animate-spin text-brand-orange" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
};
