import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { isApiMode } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';

/**
 * API mode only: loads this area's data from the server when it opens, and shows
 * server errors / confirmations from admin actions. Renders nothing in mock mode.
 */
export const ApiStatusBanner: React.FC = () => {
  const apiStatus = useAppStore((s) => s.apiStatus);
  const clearApiStatus = useAppStore((s) => s.clearApiStatus);
  const refreshFromApi = useAppStore((s) => s.refreshFromApi);
  const activeRole = useAppStore((s) => s.activeRole);

  useEffect(() => {
    if (isApiMode()) void refreshFromApi();
  }, [activeRole, refreshFromApi]);

  if (!isApiMode()) return null;

  if (apiStatus.loading) {
    return (
      <div role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-surface-subtle px-4 py-2 text-xs font-semibold text-ink-secondary">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving to server…
      </div>
    );
  }

  const message = apiStatus.error ?? apiStatus.notice;
  if (!message) return null;
  const isError = Boolean(apiStatus.error);

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`mb-4 flex items-start justify-between gap-3 rounded-xl px-4 py-2.5 text-xs font-semibold ${
        isError ? 'bg-status-danger-bg text-status-danger' : 'bg-status-success-bg text-status-success'
      }`}
    >
      <span className="flex items-start gap-2">
        {isError ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
        {message}
      </span>
      <button type="button" aria-label="Dismiss message" onClick={clearApiStatus} className="shrink-0 opacity-70 hover:opacity-100">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
