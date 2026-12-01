import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, className = '', id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-muted">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`w-full rounded-xl border bg-white py-2.5 text-sm text-ink-primary placeholder:text-ink-muted/70 transition focus:border-brand-orange focus:outline-none focus:ring-2 focus:ring-brand-orange/20 ${
              leftIcon ? 'pl-10 pr-3.5' : 'px-3.5'
            } ${error ? 'border-status-danger' : 'border-surface-border'} ${className}`}
            {...props}
          />
        </div>
        {error && <p className="text-xs font-medium text-status-danger">{error}</p>}
        {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
