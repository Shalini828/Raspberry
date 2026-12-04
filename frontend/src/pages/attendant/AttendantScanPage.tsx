import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  QrCode,
  ShieldAlert,
} from 'lucide-react';
import { orderService } from '@/services/orderService';
import { useAppStore } from '@/store/useAppStore';
import { Order } from '@/types';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { ReceiptVerificationCard } from '@/components/pantry/ReceiptVerificationCard';

export const AttendantScanPage: React.FC = () => {
  const location = useLocation();
  const prefillCode = (location.state as { prefillCode?: string } | null)?.prefillCode;

  const orders = useAppStore((s) => s.orders);
  const pantries = useAppStore((s) => s.pantries);
  const attendantAccount = useAppStore((s) => s.attendantAccount);
  const confirmOrderCollection = useAppStore((s) => s.confirmOrderCollection);

  const activePantryId = attendantAccount?.assignedPantryId || pantries[0]?.id;
  const activePantry = pantries.find((p) => p.id === activePantryId);

  const [manualCode, setManualCode] = useState(prefillCode || '');
  const [verifiedOrder, setVerifiedOrder] = useState<Order | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraHint, setCameraHint] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanInProgressRef = useRef(false);
  const regionId = 'attendant-receipt-qr-reader';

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

  const verifyCode = (rawInput: string): boolean => {
    setErrorMessage(null);
    setSuccessBanner(null);
    setVerifiedOrder(null);

    const res = orderService.verifyReceiptForAttendant(
      rawInput,
      orders,
      activePantryId
    );
    if (!res.success || !res.data) {
      setErrorMessage(res.message || 'Receipt verification failed.');
      return false;
    }
    setVerifiedOrder(res.data);
    return true;
  };

  useEffect(() => {
    if (prefillCode) {
      verifyCode(prefillCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillCode]);

  const startCamera = async () => {
    if (scannerRef.current) return;
    scanInProgressRef.current = false;
    setCameraHint('Starting camera...');
    try {
      const qr = new Html5Qrcode(regionId);
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decoded) => {
          if (scanInProgressRef.current) return;
          scanInProgressRef.current = true;
          if (verifyCode(decoded)) void stopCamera();
          else scanInProgressRef.current = false;
        },
        () => {}
      );
      setCameraActive(true);
      setCameraHint(null);
    } catch {
      await stopCamera(false);
      setCameraActive(false);
      setCameraHint(
        'Camera unavailable or permission denied. Enter the receipt code manually or pick a demo order below.'
      );
    }
  };

  const handleConfirmHandover = (orderId: string) => {
    const res = confirmOrderCollection(orderId);
    if (!res.success) {
      setErrorMessage(res.message);
      return;
    }
    setSuccessBanner(res.message);
    if (res.order) {
      setVerifiedOrder(res.order);
    }
  };

  const pantryOrders = orders.filter((o) => o.pantryId === activePantryId);

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-primary">
          Verify Customer Receipt QR
        </h1>
        <p className="text-sm text-ink-secondary">
          Counter: <strong>{activePantry?.name}</strong> • Single-use QR validation prevents duplicate claims.
        </p>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-status-danger-bg p-4 text-sm font-semibold text-status-danger">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successBanner && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-green-200 bg-status-success-bg p-4 text-sm font-bold text-status-success">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Scanner + Manual + Demo Triggers */}
        <div className="space-y-5 lg:col-span-5">
          <Card className="min-w-0 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-brand-orange-hover" />
                <h2 className="text-base font-bold text-ink-primary">QR Camera</h2>
              </div>
              {cameraActive ? (
                <Button size="sm" variant="outline" onClick={() => void stopCamera()} leftIcon={<CameraOff className="h-4 w-4" />}>
                  Stop
                </Button>
              ) : (
                <Button size="sm" onClick={startCamera} leftIcon={<Camera className="h-4 w-4" />}>
                  Start Camera
                </Button>
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-dashed border-surface-border bg-surface-subtle">
              <div id={regionId} className="min-h-[200px] w-full [&_video]:max-h-[55dvh] [&_video]:object-cover" />
              {!cameraActive && (
                <div className="flex flex-col items-center px-4 pb-6 text-center">
                  <QrCode className="h-8 w-8 text-ink-muted" />
                  <p className="mt-2 text-xs text-ink-secondary">
                    {cameraHint || 'Scan the QR code on the student’s digital receipt.'}
                  </p>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                verifyCode(manualCode);
              }}
              className="space-y-3 border-t border-surface-border pt-4"
            >
              <Input
                label="Manual Receipt / Order Code"
                placeholder="e.g. RCPT-8421 or ORD-2612-8421"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                leftIcon={<Keyboard className="h-4 w-4" />}
              />
              <Button type="submit" variant="secondary" className="w-full">
                Verify Receipt Code
              </Button>
            </form>
          </Card>

          <Card className="min-w-0 p-4 sm:p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-orange-hover">
              Demo Receipt Test Cases
            </p>
            <div className="space-y-2">
              {pantryOrders.slice(0, 4).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setManualCode(o.receiptCode);
                    verifyCode(o.qrPayload);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-surface-border bg-surface-canvas px-3.5 py-2.5 text-left transition hover:border-brand-orange"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-ink-primary">
                      {o.receiptCode} • {o.studentName}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {o.items.length} line item(s)
                    </p>
                  </div>
                  <Badge variant={o.collectionStatus === 'collected' ? 'neutral' : 'orange'}>
                    {o.collectionStatus === 'collected' ? 'Already Collected' : 'Ready'}
                  </Badge>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setManualCode('RCPT-FAKE-999');
                  verifyCode('RCPT-FAKE-999');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-red-200 bg-status-danger-bg/50 px-3.5 py-2.5 text-left text-xs font-semibold text-status-danger"
              >
                <span>Test Invalid / Forged Receipt (RCPT-FAKE-999)</span>
                <AlertCircle className="h-4 w-4" />
              </button>
            </div>
          </Card>
        </div>

        {/* Right: Verification Result */}
        <div className="min-w-0 lg:col-span-7">
          {verifiedOrder ? (
            <ReceiptVerificationCard
              order={verifiedOrder}
              onConfirmHandover={handleConfirmHandover}
            />
          ) : (
            <Card className="flex h-full min-h-[320px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange-light text-brand-orange-hover">
                <QrCode className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-ink-primary">
                Awaiting Receipt Scan
              </h3>
              <p className="mt-1 max-w-sm text-xs text-ink-muted">
                Scan a student’s digital receipt QR or pick one of the demo receipts on the left to inspect purchased items and confirm handover.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
