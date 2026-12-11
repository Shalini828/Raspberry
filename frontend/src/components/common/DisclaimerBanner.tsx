import React from 'react';
import { Info } from 'lucide-react';
import { isApiMode } from '@/services/apiClient';

export const DisclaimerBanner: React.FC = () => {
  return (
    <div className="safe-area-top border-b border-brand-orange-muted bg-brand-orange-light/70 px-4 py-1.5 text-center text-xs font-medium text-ink-secondary">
      <span className="inline-flex items-center gap-1.5">
        <Info className="h-3.5 w-3.5 shrink-0 text-brand-orange-hover" />
        <span>
          {isApiMode()
                        ? 'Independent Prototype — connected to the Campus Pantry server. Accounts, pantries, stock and orders are live; payments are simulated. Not an official Swiggy app.'
            : 'Independent Prototype — Proposed Swiggy Campus Pantry integration. Uses simulated verification, payments, and mock data; not an official Swiggy app.'}
        </span>
      </span>
    </div>
  );
};
