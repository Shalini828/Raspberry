import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_PANTRIES } from '@/data/mockData';
import { useAppStore } from '@/store/useAppStore';
import { PantryQrActions } from './PantryQrActions';

const { pngMock, rotateMock, saveBlobMock } = vi.hoisted(() => ({
  pngMock: vi.fn(),
  rotateMock: vi.fn(),
  saveBlobMock: vi.fn(),
}));

vi.mock('@/services/api/stockOpsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/stockOpsApi')>();
  return {
    ...actual,
    saveBlob: saveBlobMock,
    stockOpsApi: { ...actual.stockOpsApi, pantryQrPng: pngMock, rotatePantryQr: rotateMock },
  };
});

const pantry = { ...INITIAL_PANTRIES[0], id: '3', code: 'NCP', name: 'North Campus Pantry', qrValue: 'SCP:PANTRY:NCP:old' };

describe('pantry QR download and rotation', () => {
  beforeEach(() => {
    pngMock.mockReset();
    rotateMock.mockReset();
    saveBlobMock.mockReset();
    useAppStore.setState({
      pantries: [pantry],
      refreshFromApi: vi.fn().mockImplementation(async () => {
        useAppStore.setState({ pantries: [{ ...pantry, qrValue: 'SCP:PANTRY:NCP:new' }] });
      }),
    });
  });

  it('downloads the server poster as pantry-<code>.png', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });
    pngMock.mockResolvedValue(blob);
    render(<PantryQrActions pantry={pantry} canRotate={false} onRotated={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Download PNG' }));

    await vi.waitFor(() => expect(saveBlobMock).toHaveBeenCalledWith(blob, 'pantry-NCP.png'));
    expect(pngMock).toHaveBeenCalledWith('3');
  });

  it('shows a download error', async () => {
    pngMock.mockRejectedValue(new Error('You are not assigned to this pantry'));
    render(<PantryQrActions pantry={pantry} canRotate={false} onRotated={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Download PNG' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('You are not assigned to this pantry');
    expect(saveBlobMock).not.toHaveBeenCalled();
  });

  it('does not offer rotation to managers', () => {
    render(<PantryQrActions pantry={pantry} canRotate={false} onRotated={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Rotate QR' })).not.toBeInTheDocument();
  });

  it('asks before rotating, then hands back the pantry with its new QR', async () => {
    rotateMock.mockResolvedValue({ pantry_id: 3, code: 'NCP', qr_payload: 'SCP:PANTRY:NCP:new' });
    const onRotated = vi.fn();
    render(<PantryQrActions pantry={pantry} canRotate onRotated={onRotated} />);

    fireEvent.click(screen.getByRole('button', { name: 'Rotate QR' }));
    expect(rotateMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Posters already printed stop working');

    fireEvent.click(screen.getByRole('button', { name: 'Rotate now' }));

    await vi.waitFor(() => expect(onRotated).toHaveBeenCalledWith(
      expect.objectContaining({ id: '3', qrValue: 'SCP:PANTRY:NCP:new' })
    ));
    expect(rotateMock).toHaveBeenCalledWith('3');
  });

  it('can be cancelled, and reports a refused rotation', async () => {
    rotateMock.mockRejectedValue(new Error('Not enough permissions'));
    const onRotated = vi.fn();
    render(<PantryQrActions pantry={pantry} canRotate onRotated={onRotated} />);

    fireEvent.click(screen.getByRole('button', { name: 'Rotate QR' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep current QR' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rotate QR' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rotate now' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough permissions');
    expect(onRotated).not.toHaveBeenCalled();
  });
});
