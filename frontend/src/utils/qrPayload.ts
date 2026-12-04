export function encodePantryQr(pantryCode: string): string {
  return `SCP:PANTRY:${pantryCode.trim().toUpperCase()}`;
}

export function decodePantryQr(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toUpperCase().startsWith('SCP:PANTRY:')) {
    return trimmed.slice('SCP:PANTRY:'.length).trim().toUpperCase();
  }
  // Also allow scanning raw pantry code directly or JSON payload
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { pantryCode?: string; code?: string };
      const code = parsed.pantryCode || parsed.code;
      return code ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  }
  return trimmed.toUpperCase();
}

export function encodeReceiptQr(orderId: string, receiptCode: string): string {
  return `SCP:RECEIPT:${receiptCode.trim().toUpperCase()}:${orderId.trim()}`;
}

export function decodeReceiptQr(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toUpperCase().startsWith('SCP:RECEIPT:')) {
    const parts = trimmed.split(':');
    return parts[2]?.trim().toUpperCase() ?? null;
  }
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { receiptCode?: string; orderId?: string };
      return (parsed.receiptCode || parsed.orderId || '').trim().toUpperCase() || null;
    } catch {
      return null;
    }
  }
  return trimmed.toUpperCase();
}
