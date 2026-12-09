import React, { useState } from 'react';
import { RefreshCw, Server, ShieldAlert } from 'lucide-react';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { isApiMode } from '@/services/apiClient';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { UniversityAccessCard } from '@/components/admin/UniversityAccessCard';

export const AdminSettingsPage: React.FC = () => {
  const resetDemoState = useAppStore((s) => s.resetDemoState);
  const [resetDone, setResetDone] = useState(false);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-ink-primary">Platform & Demo Settings</h2>
        <p className="text-sm text-ink-secondary">
          Backend integration readiness configuration and local prototype state management
        </p>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-brand-orange-hover" />
            <h3 className="text-base font-bold text-ink-primary">
              FastAPI Backend Configuration
            </h3>
          </div>
          <Badge variant="orange">Mode: {API_CONFIG.mode.toUpperCase()}</Badge>
        </div>

        <div className="space-y-2 rounded-xl bg-surface-canvas p-4 text-xs">
          <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <span className="break-words font-semibold text-ink-muted">API Base URL (VITE_API_BASE_URL)</span>
            <code className="break-all font-mono font-bold text-ink-primary sm:text-right">{API_CONFIG.baseUrl}</code>
          </div>
          <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:justify-between sm:gap-4">
            <span className="font-semibold text-ink-muted">Target Stack</span>
            <span className="break-words font-semibold text-ink-primary sm:text-right">
              Python FastAPI + PostgreSQL + SQLAlchemy + JWT
            </span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-ink-secondary">
          All business logic lives cleanly inside <code className="rounded bg-surface-subtle px-1">src/services/</code> and <code className="rounded bg-surface-subtle px-1">src/store/</code>, allowing seamless replacement of local mock handlers with live REST calls once the FastAPI backend is deployed.
        </p>
      </Card>

      {isApiMode() && <UniversityAccessCard />}

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-5 w-5 text-status-warning" />
          <h3 className="text-base font-bold text-ink-primary">Reset Prototype Demo Data</h3>
        </div>
        <p className="text-xs text-ink-secondary">
          Clears <code className="rounded bg-surface-subtle px-1">localStorage</code> and restores the initial Gautam Buddha University pantries, 26 products & bundles, inventory alerts, and sample orders.
        </p>
        <div className="flex items-center gap-3">
          <Button
            variant="danger"
            disabled={isApiMode()}
            title={isApiMode() ? 'Connected to the server: demo data is not stored in this browser.' : undefined}
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => {
              if (!window.confirm('Reset all local prototype data to its initial demo state?')) return;
              resetDemoState();
              setResetDone(true);
            }}
          >
            Reset Local Demo Data
          </Button>
          {resetDone && (
            <span className="text-xs font-bold text-status-success">
              Demo state restored!
            </span>
          )}
        </div>
      </Card>
    </div>
  );
};
