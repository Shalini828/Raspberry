import React, { useEffect, useState } from 'react';
import { AlertCircle, Download, RotateCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { normalizeApiError } from '@/services/apiClient';
import { toPantry } from '@/services/api/backend2Api';
import { saveBlob, stockOpsApi } from '@/services/api/stockOpsApi';
import { useAppStore } from '@/store/useAppStore';
import { Pantry } from '@/types';

interface PantryQrActionsProps {
  pantry: Pantry;
  /** The server lets only admins rotate a pantry QR. */
  canRotate: boolean;
  onRotated: (pantry: Pantry) => void;
}

/**
 * API mode only: download the server-rendered pantry poster PNG, and (admins) rotate the
 * pantry QR so old printed posters stop working. These are pantry QR codes, not order receipts.
 */
export const PantryQrActions: React.FC<PantryQrActionsProps> = ({ pantry, canRotate, onRotated }) => {
  const [downloading, setDownloading] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmRotate(false);
    setError(null);
  }, [pantry.id]);

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    setError(null);
    try {
      const blob = await stockOpsApi.pantryQrPng(pantry.id);
      saveBlob(blob, `pantry-${pantry.code}.png`);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setDownloading(false);
    }
  };

  const rotate = async () => {
    if (rotating) return;
    setRotating(true);
    setError(null);
    try {
      const dto = await stockOpsApi.rotatePantryQr(pantry.id);
      await useAppStore.getState().refreshFromApi();
      const fresh = useAppStore.getState().pantries.find((p) => p.id === pantry.id);
      onRotated(fresh ?? { ...pantry, qrValue: toPantry(dto, 'admin').qrValue });
      setConfirmRotate(false);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          variant="outline"
          leftIcon={<Download className="h-4 w-4" />}
          isLoading={downloading}
          onClick={() => void download()}
        >
          Download PNG
        </Button>
        {canRotate && !confirmRotate && (
          <Button
            variant="ghost"
            leftIcon={<RotateCw className="h-4 w-4" />}
            onClick={() => setConfirmRotate(true)}
          >
            Rotate QR
          </Button>
        )}
      </div>

      {canRotate && confirmRotate && (
        <div role="alertdialog" aria-label="Confirm QR rotation" className="space-y-2 rounded-control border border-status-warning/30 bg-status-warning-bg p-3 text-left text-sm text-ink-primary">
          <p>
            <strong>Rotate the QR for {pantry.name}?</strong> Posters already printed stop working
            straight away. Students can still type the pantry code <span className="font-mono">{pantry.code}</span>.
          </p>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" disabled={rotating} onClick={() => setConfirmRotate(false)}>
              Keep current QR
            </Button>
            <Button size="sm" variant="danger" isLoading={rotating} onClick={() => void rotate()}>
              Rotate now
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-control border border-status-danger/20 bg-status-danger-bg px-3 py-2 text-left text-sm text-status-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
};
