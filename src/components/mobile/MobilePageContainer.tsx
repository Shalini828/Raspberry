import React from 'react';

interface MobilePageContainerProps {
  children: React.ReactNode;
  className?: string;
  withBottomNavigation?: boolean;
}

/** Consistent page width and gutters for role pages across mobile and desktop. */
export const MobilePageContainer: React.FC<MobilePageContainerProps> = ({
  children,
  className = '',
  withBottomNavigation = false,
}) => (
  <main
    className={`mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-6 ${
      withBottomNavigation ? 'pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-6' : ''
    } ${className}`}
  >
    {children}
  </main>
);
