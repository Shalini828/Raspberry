import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hover?: boolean;
}

const PAD_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  hover = false,
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`rounded-card border border-surface-border bg-surface-card shadow-soft ${
        hover ? 'transition-shadow duration-150 hover:border-brand-orange-muted hover:shadow-card' : ''
      } ${PAD_CLASSES[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
