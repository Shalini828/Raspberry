import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, className = '', id, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || props.name || generatedId;
    const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-label font-semibold text-ink-secondary"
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
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={[ariaDescribedBy, messageId].filter(Boolean).join(' ') || undefined}
            className={`min-h-11 w-full rounded-control border bg-white py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-brand-orange-strong focus:outline-none ${
              leftIcon ? 'pl-10 pr-3.5' : 'px-3.5'
            } ${error ? 'border-status-danger' : 'border-surface-border'} ${className}`}
            {...props}
          />
        </div>
        {error && <p id={`${inputId}-error`} className="text-xs font-medium text-status-danger" role="alert">{error}</p>}
        {!error && hint && <p id={`${inputId}-hint`} className="text-xs text-ink-muted">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
