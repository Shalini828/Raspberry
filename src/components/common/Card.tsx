import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hover?: boolean;
}

const PAD_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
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
      className={`rounded-2xl border border-surface-border bg-surface-card shadow-soft ${
        hover ? 'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card' : ''
      } ${PAD_CLASSES[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
