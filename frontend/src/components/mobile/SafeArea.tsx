import React from 'react';

type SafeAreaEdge = 'top' | 'right' | 'bottom' | 'left';

interface SafeAreaProps extends React.HTMLAttributes<HTMLElement> {
  children?: React.ReactNode;
  className?: string;
  edges?: SafeAreaEdge[];
  as?: 'div' | 'header' | 'nav' | 'footer';
}

/** Applies only the requested device inset edges, leaving desktop spacing in control of the caller. */
export const SafeArea: React.FC<SafeAreaProps> = ({
  children,
  className = '',
  edges = ['top', 'right', 'bottom', 'left'],
  as = 'div',
  ...props
}) => {
  const Tag = as;
  const insetClass = edges.map((edge) => `safe-area-${edge}`).join(' ');
  return <Tag {...props} className={`${insetClass} ${className}`}>{children}</Tag>;
};
