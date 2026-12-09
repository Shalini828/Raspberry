import React, { useEffect, useState } from 'react';
import { AlertCircle, Building2, UserMinus, UserPlus } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { normalizeApiError } from '@/services/apiClient';
import { adminOpsApi, UniversityAccessOverviewDto } from '@/services/api/adminOpsApi';
import { useAppStore } from '@/store/useAppStore';

/**
 * Admins, API mode: which admins look after each of your universities. You can share one of
 * your universities with another admin or take it away; the server keeps at least one admin
 * on every university and refuses universities you don't look after yourself.
 */
export const UniversityAccessCard: React.FC = () => {
  const currentEmail = useAppStore((s) => s.adminAccount?.email ?? null);
  const [overview, setOverview] = useState<UniversityAccessOverviewDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Record<number, string>>({});

  useEffect(() => {
    adminOpsApi
      .universityAccess()
      .then(setOverview)
      .catch((err) => setError(normalizeApiError(err).message));
  }, []);

  const run = async (work: () => Promise<UniversityAccessOverviewDto>, done: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setOverview(await work());
      setMessage(done);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-4 p-6">
      <div className="flex items-center gap-2.5">
        <Building2 className="h-5 w-5 text-brand-orange-hover" aria-hidden="true" />
        <h3 className="text-base font-bold text-ink-primary">University access</h3>
      </div>
      <p className="text-xs text-ink-secondary">
        Admins only see students, verifications, analytics and refunds of the universities they look after.
        Every university keeps at least one admin.
      </p>

      {message && (
        <p role="status" aria-live="polite" className="rounded-control border border-status-success/20 bg-status-success-bg px-3 py-2 text-sm font-medium text-status-success">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-sm text-status-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {!overview && !error && <p role="status" className="text-sm text-ink-secondary">Loading university access…</p>}

      {overview?.universities.length === 0 && (
        <p className="text-sm text-ink-muted">You no longer look after any university.</p>
      )}

      {overview?.universities.map((university) => {
        const assignedIds = new Set(university.admins.map((a) => a.user_id));
        const candidates = overview.available_admins.filter((a) => !assignedIds.has(a.user_id));
        const selected = picked[university.university_id] ?? '';
        return (
          <section key={university.university_id} aria-label={university.name} className="space-y-2 rounded-xl bg-surface-canvas p-4">
            <h4 className="text-sm font-bold text-ink-primary">{university.name}</h4>
            <ul className="space-y-1.5">
              {university.admins.map((admin) => (
                <li key={admin.user_id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-ink-primary">{admin.name}</span>
                    {admin.email === currentEmail && <span className="text-xs text-ink-muted"> (you)</span>}
                    <span className="block truncate text-xs text-ink-muted">{admin.email}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<UserMinus className="h-3.5 w-3.5" />}
                    disabled={busy || university.admins.length <= 1}
                    title={university.admins.length <= 1 ? 'A university must keep at least one admin.' : undefined}
                    aria-label={`Remove ${admin.name} from ${university.name}`}
                    onClick={() => {
                      if (admin.email === currentEmail &&
                          !window.confirm(`Remove your own access to ${university.name}? You will stop seeing its data.`)) return;
                      void run(
                        () => adminOpsApi.revokeUniversityAccess(university.university_id, admin.user_id),
                        `${admin.name} no longer looks after ${university.name}.`
                      );
                    }}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            {candidates.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select
                  aria-label={`Admin to add to ${university.name}`}
                  value={selected}
                  onChange={(e) => setPicked((p) => ({ ...p, [university.university_id]: e.target.value }))}
                  className="min-w-[200px] flex-1 rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-ink-primary focus:border-brand-orange-strong focus:outline-none"
                >
                  <option value="">Choose an admin…</option>
                  {candidates.map((a) => (
                    <option key={a.user_id} value={a.user_id}>{a.name} ({a.email})</option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                  disabled={busy || !selected}
                  onClick={() => {
                    const admin = candidates.find((a) => String(a.user_id) === selected);
                    if (!admin) return;
                    setPicked((p) => ({ ...p, [university.university_id]: '' }));
                    void run(
                      () => adminOpsApi.grantUniversityAccess(university.university_id, admin.user_id),
                      `${admin.name} now looks after ${university.name}.`
                    );
                  }}
                >
                  Give access
                </Button>
              </div>
            )}
          </section>
        );
      })}
    </Card>
  );
};
