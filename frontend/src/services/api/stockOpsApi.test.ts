import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { apiSession } from './session';
import { stockOpsApi } from './stockOpsApi';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function lastCall() {
  const calls = vi.mocked(fetch).mock.calls;
  const [url, init] = calls[calls.length - 1];
  return { url: String(url), init: init as RequestInit };
}

describe('stock operations API', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = 'api';
    apiSession.clear();
    apiSession.setToken('session-token');
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    apiSession.clear();
    API_CONFIG.mode = previousMode;
  });

  it('notifies staff of one pantry, or of every pantry without an id', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(jsonResponse({ notifications_created: 2 }))));

    expect(await stockOpsApi.notifyStaff('3')).toEqual({ notifications_created: 2 });
    expect(lastCall().url).toMatch(/\/admin\/alerts\/notify\?pantry_id=3$/);
    expect(lastCall().init.method).toBe('POST');

    await stockOpsApi.notifyStaff();
    expect(lastCall().url).toMatch(/\/admin\/alerts\/notify$/);
  });

  it('sends a manual adjustment in the backend shape', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ inventory_id: 12 })));

    await stockOpsApi.adjust('12', -3, 'damage', '  torn packets  ');

    expect(lastCall().url).toMatch(/\/admin\/inventory\/12\/adjust$/);
    expect(JSON.parse(String(lastCall().init.body))).toEqual({
      quantity_change: -3,
      reason: 'damage',
      notes: 'torn packets',
    });
  });

  it('surfaces the server reason when an adjustment is refused', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ detail: 'Only 2 units are free to remove (1 are reserved for orders)' }, 409)
    ));

    await expect(stockOpsApi.adjust('12', -5, 'damage', 'broken')).rejects.toMatchObject({
      message: expect.stringContaining('Only 2 units are free to remove'),
    });
  });

  it('downloads the pantry poster with the staff token and rotates the QR', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(new Blob(['png'], { type: 'image/png' }), { status: 200 }))
      .mockResolvedValueOnce(jsonResponse({ pantry_id: 3, code: 'NCP', qr_payload: 'SCP:PANTRY:NCP:new' })));

    const blob = await stockOpsApi.pantryQrPng('3');
    expect(blob.size).toBeGreaterThan(0);
    const download = vi.mocked(fetch).mock.calls[0];
    expect(String(download[0])).toMatch(/\/admin\/pantries\/3\/qr\.png$/);
    expect((download[1]?.headers as Headers).get('Authorization')).toBe('Bearer session-token');

    const rotated = await stockOpsApi.rotatePantryQr('3');
    expect(rotated.qr_payload).toBe('SCP:PANTRY:NCP:new');
    expect(lastCall().url).toMatch(/\/admin\/pantries\/3\/qr\/rotate$/);
    expect(lastCall().init.method).toBe('POST');
  });

  it('refuses ids that are not server ids instead of guessing', () => {
    expect(() => stockOpsApi.notifyStaff('demo-pantry')).toThrow(/not a server id/);
  });
});
