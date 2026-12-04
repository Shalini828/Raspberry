import React from 'react';
import { SafeArea } from './SafeArea';

interface MobileActionBarProps {
  children: React.ReactNode;
  className?: string;
}

/** Sticky mobile checkout/action area that stays above the home indicator. */
export const MobileActionBar: React.FC<MobileActionBarProps> = ({ children, className = '' }) => (
  <SafeArea edges={['bottom', 'left', 'right']} className={`sticky bottom-0 z-20 -mx-4 mt-4 border-t border-surface-border bg-white/95 px-4 pt-3 shadow-[0_-6px_18px_rgba(28,28,30,0.06)] backdrop-blur-md sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none ${className}`}>
    {children}
  </SafeArea>
);
