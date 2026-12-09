import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface QrCodeViewProps {
  value: string;
  size?: number;
  label?: string;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ value, size = 180, label }) => {
  return (
    <div
      role="img"
      aria-label={label ? `QR code for receipt ${label}` : 'QR code'}
      className="inline-flex flex-col items-center rounded-2xl border border-surface-border bg-white p-4 shadow-soft"
    >
      <QRCodeSVG
        value={value}
        size={size}
        level="M"
        bgColor="#FFFFFF"
        fgColor="#1C1C1E"
      />
      {label && (
        <span className="mt-2.5 rounded-lg bg-surface-subtle px-2.5 py-1 font-mono text-xs font-semibold text-ink-primary">
          {label}
        </span>
      )}
    </div>
  );
};
