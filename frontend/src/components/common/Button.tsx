import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-orange-strong text-white hover:bg-brand-orange-hover active:bg-brand-orange-hover shadow-sm disabled:bg-brand-orange-strong/50',
  secondary:
    'bg-ink-primary text-white hover:bg-ink-secondary active:bg-ink-primary shadow-sm disabled:bg-ink-muted',
  outline:
    'border border-surface-border bg-white text-ink-primary hover:border-ink-muted hover:bg-surface-subtle active:bg-surface-subtle disabled:opacity-60',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary active:bg-surface-subtle disabled:opacity-60',
  danger:
    'bg-status-danger text-white hover:bg-red-800 active:bg-red-900 shadow-sm disabled:opacity-60',
  success:
    'bg-status-success text-white hover:bg-green-800 active:bg-green-900 shadow-sm disabled:opacity-60',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-3 py-2 text-xs rounded-control gap-1.5',
  md: 'min-h-11 px-4 py-2.5 text-sm rounded-control gap-2',
  lg: 'min-h-12 px-6 py-3 text-base rounded-control gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...props
}) => {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:shadow-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
};
