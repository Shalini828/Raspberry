import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  QrCode,
} from 'lucide-react';
import { pantryService } from '@/services/pantryService';
import { isApiMode, normalizeApiError } from '@/services/apiClient';
import { backend2Api } from '@/services/api/backend2Api';
import { Pantry } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { QrCodeView } from '@/components/common/QrCodeView';

export const QrScannerPage: React.FC = () => {
  const navigate = useNavigate();
  const pantries = useAppStore((s) => s.pantries);
  const students = useAppStore((s) => s.students);
  const currentStudentId = useAppStore((s) => s.currentStudentId);
  const selectPantry = useAppStore((s) => s.selectPantry);

  const student = students.find((s) => s.id === currentStudentId) || null;

  const [manualCode, setManualCode] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccess, setScanSuccess] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanInProgressRef = useRef(false);
  const regionId = 'pantry-qr-reader';

  const stopCamera = async (updateUi = true) => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try { await scanner.stop(); } catch { /* Scanner may not have started. */ }
      try { scanner.clear(); } catch { /* The reader can already be detached. */ }
    }
    if (updateUi) setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera(false);
    };
  }, []);

  /** Resolves the pantry for scanned/typed text: the server checks it in API mode, the demo data otherwise. */
  const resolvePantry = async (rawValue: string): Promise<Pantry | null> => {
    if (!isApiMode()) {
      const res = pantryService.validatePantryQr(rawValue, pantries, student);
      if (!res.success || !res.data) {
        setScanError(res.message || 'Unable to validate pantry QR.');
        return null;
      }
      return res.data;
    }
    if (!rawValue.trim()) {
      setScanError('Enter the pantry code printed below the QR poster.');
      return null;
    }
    try {
      // The server checks the code, the student's campus and verification, and that the pantry is active.
      const pantry = await backend2Api.scanPantry(rawValue);
      if (!useAppStore.getState().pantries.some((p) => p.id === pantry.id)) {
        useAppStore.setState((state) => ({ pantries: [...state.pantries, pantry] }));
      }
      if (pantry.status !== 'open') {
        setScanError(`"${pantry.name}" is closed right now (${pantry.operatingHours}). Please choose another nearby pantry.`);
        return null;
      }
      return pantry;
    } catch (err) {
      setScanError(normalizeApiError(err).message);
      return null;
    }
  };

  const handleValidateAndNavigate = async (rawValue: string): Promise<boolean> => {
    setScanError(null);
    setScanSuccess(null);
    const pantry = await resolvePantry(rawValue);
    if (!pantry) return false;
    setScanSuccess(`Verified: ${pantry.name} (${pantry.code}). Opening catalogue...`);
    selectPantry(pantry.id);
    void stopCamera();
    setTimeout(() => {
      navigate('/student/pantry');
    }, 550);
    return true;
  };

  const startCamera = async () => {
    if (scannerRef.current) return;
    scanInProgressRef.current = false;
    setScanError(null);
    setCameraStatus('Requesting camera permission...');
    try {
      const html5Qr = new Html5Qrcode(regionId);
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          if (scanInProgressRef.current) return;
          scanInProgressRef.current = true;
          void handleValidateAndNavigate(decodedText).then((ok) => {
            if (!ok) scanInProgressRef.current = false;
          });
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setCameraActive(true);
      setCameraStatus(null);
    } catch {
      await stopCamera(false);
      setCameraActive(false);
      setCameraStatus(
        'Camera unavailable or permission denied. Use manual pantry code entry or the demo QR buttons below.'
      );
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleValidateAndNavigate(manualCode);
  };

  return (
      <div className="mx-auto max-w-5xl space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">Scan Campus Pantry QR</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Scan the QR code posted at your hostel or library pantry counter, enter the code manually, or test with the demo QR cards.
        </p>
      </div>

      {scanError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-status-danger-bg p-4 text-sm font-medium text-status-danger">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      {scanSuccess && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-green-200 bg-status-success-bg p-4 text-sm font-semibold text-status-success">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{scanSuccess}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Camera Scanner + Manual Input */}
        <Card className="min-w-0 space-y-5 p-4 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-brand-orange-hover" />
              <h2 className="text-base font-bold text-ink-primary">Live Camera Scanner</h2>
            </div>
            {cameraActive ? (
              <Button size="sm" variant="outline" onClick={() => void stopCamera()} leftIcon={<CameraOff className="h-4 w-4" />}>
                Stop Camera
              </Button>
            ) : (
              <Button size="sm" onClick={startCamera} leftIcon={<Camera className="h-4 w-4" />}>
                Start Camera
              </Button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-dashed border-surface-border bg-surface-subtle">
            <div id={regionId} className="min-h-[200px] w-full sm:min-h-[220px] [&_video]:max-h-[55dvh] [&_video]:object-cover" />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center px-4 pb-8 text-center">
                <QrCode className="h-10 w-10 text-ink-muted" />
                <p className="mt-2 text-xs font-medium text-ink-secondary">
                  {cameraStatus || 'Click "Start Camera" to scan a physical pantry QR poster.'}
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-surface-border pt-4">
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <Input
                label="Manual Pantry Code Entry"
                placeholder="e.g. GBU-VIV-01"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                leftIcon={<Keyboard className="h-4 w-4" />}
              />
              <Button type="submit" variant="secondary" className="w-full">
                Validate & Enter Pantry
              </Button>
            </form>
          </div>
        </Card>

        {/* Demo Pantry QRs */}
        <Card className="min-w-0 space-y-4 p-4 sm:p-6 lg:col-span-6">
          <div>
            <Badge variant="orange">Demo Pantry QR Simulator</Badge>
            <h2 className="mt-2 text-base font-bold text-ink-primary">
              Instant Demo QR Validation
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Tap any demo pantry QR below to simulate scanning — including inactive/cross-university error cases.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {pantries.map((p) => {
              const isSameUni = !student || p.universityId === student.universityId;
              const isOpen = p.status === 'open';
              return (
                <div
                  key={p.id}
                  className="flex flex-col items-center rounded-2xl border border-surface-border bg-surface-canvas p-3.5 text-center"
                >
                  <QrCodeView value={p.qrValue} size={96} label={p.code} />
                  <p className="mt-2 text-xs font-bold text-ink-primary">{p.name}</p>
                  <div className="mt-1 flex flex-wrap justify-center gap-1">
                    <Badge variant={isOpen ? 'success' : 'warning'}>
                      {isOpen ? 'Open' : 'Maintenance'}
                    </Badge>
                    {!isSameUni && <Badge variant="danger">Other Univ</Badge>}
                  </div>
                  <Button
                    size="sm"
                    variant={isOpen && isSameUni ? 'primary' : 'outline'}
                    className="mt-3 w-full"
                    onClick={() => void handleValidateAndNavigate(p.qrValue)}
                  >
                    Simulate Scan
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
