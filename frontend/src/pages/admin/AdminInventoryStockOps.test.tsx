import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_PANTRIES, INITIAL_PRODUCTS } from '@/data/mockData';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminInventoryPage } from './AdminInventoryPage';

const { notifyStaffMock, adjustMock } = vi.hoisted(() => ({
  notifyStaffMock: vi.fn(),
  adjustMock: vi.fn(),
}));

vi.mock('@/services/api/stockOpsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/stockOpsApi')>();
  return { ...actual, stockOpsApi: { ...actual.stockOpsApi, notifyStaff: notifyStaffMock, adjust: adjustMock } };
});

vi.mock('@/services/api/replenishmentApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api/replenishmentApi')>();
  return { ...actual, replenishmentApi: { ...actual.replenishmentApi, recommendations: vi.fn().mockResolvedValue([]) } };
});

const refreshFromApi = vi.fn().mockResolvedValue(undefined);

function seed(role: 'admin' | 'pantry_manager' | 'attendant' = 'admin', availableQty = 6) {
  useAppStore.setState({
    activeRole: role,
    refreshFromApi,
    pantries: [
      { ...INITIAL_PANTRIES[0], id: '3', name: 'North Campus Pantry' },
      { ...INITIAL_PANTRIES[1], id: '4', name: 'Library Pantry' },
    ],
    products: [{ ...INITIAL_PRODUCTS[0], id: '4', name: 'Campus Noodles' }],
    inventory: [{
      id: '12',
      pantryId: '3',
      productId: '4',
      availableQty,
      reservedQty: 1,
      reorderThreshold: 5,
      expiryDate: '2027-01-30',
    }],
  });
}

describe('Notify staff', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    notifyStaffMock.mockReset();
    seed();
  });

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  it('notifies the staff of the selected pantry and reports how many alerts went out', async () => {
    notifyStaffMock.mockResolvedValue({ notifications_created: 3 });
    render(<AdminInventoryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Notify staff' }));

    expect(await screen.findByText(/Staff notified about North Campus Pantry: 3 new/)).toBeInTheDocument();
    expect(notifyStaffMock).toHaveBeenCalledWith('3');
  });

  it('says so when staff already have every alert', async () => {
    notifyStaffMock.mockResolvedValue({ notifications_created: 0 });
    render(<AdminInventoryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Notify staff' }));

    expect(await screen.findByText(/staff already have these alerts/)).toBeInTheDocument();
  });

  it('lets an admin notify every pantry at once', async () => {
    notifyStaffMock.mockResolvedValue({ notifications_created: 1 });
    render(<AdminInventoryPage />);
    fireEvent.change(screen.getByLabelText('Filter by pantry'), { target: { value: 'all' } });

    fireEvent.click(screen.getByRole('button', { name: 'Notify staff' }));

    expect(await screen.findByText(/Staff notified about all pantries/)).toBeInTheDocument();
    expect(notifyStaffMock).toHaveBeenCalledWith(undefined);
  });

  it('makes a manager choose one of their pantries first', () => {
    seed('pantry_manager');
    render(<AdminInventoryPage />);
    fireEvent.change(screen.getByLabelText('Filter by pantry'), { target: { value: 'all' } });

    expect(screen.getByRole('button', { name: 'Notify staff' })).toBeDisabled();
    expect(screen.getByText('Choose one of your pantries first.')).toBeInTheDocument();
    expect(notifyStaffMock).not.toHaveBeenCalled();
  });

  it('shows the server error and does not pretend it worked', async () => {
    notifyStaffMock.mockRejectedValue(new Error('You are not assigned to this pantry'));
    render(<AdminInventoryPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Notify staff' }));

    expect(await screen.findByText(/Could not notify staff: You are not assigned to this pantry/)).toBeInTheDocument();
    expect(screen.queryByText(/Staff notified/)).not.toBeInTheDocument();
  });

  it('is not offered to attendants or in mock mode', () => {
    seed('attendant');
    const { unmount } = render(<AdminInventoryPage />);
    expect(screen.queryByRole('button', { name: 'Notify staff' })).not.toBeInTheDocument();
    unmount();

    API_CONFIG.mode = 'mock';
    seed('admin');
    render(<AdminInventoryPage />);
    expect(screen.queryByRole('button', { name: 'Notify staff' })).not.toBeInTheDocument();
  });
});

describe('manual stock adjustment', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    adjustMock.mockReset();
    refreshFromApi.mockClear();
    seed();
  });

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  function openAdjust() {
    render(<AdminInventoryPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Adjust stock for Campus Noodles' }));
    return screen.getByRole('dialog');
  }

  it('records damage as a negative change with the note, then reloads stock', async () => {
    adjustMock.mockResolvedValue({});
    const dialog = openAdjust();

    fireEvent.change(within(dialog).getByLabelText(/Quantity to remove/), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'Torn packets' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record -2' }));

    expect(await screen.findByText('Campus Noodles: -2 (damaged) recorded.')).toBeInTheDocument();
    expect(adjustMock).toHaveBeenCalledWith('12', -2, 'damage', 'Torn packets');
    expect(refreshFromApi).toHaveBeenCalled();
  });

  it('records a return as a positive change', async () => {
    adjustMock.mockResolvedValue({});
    const dialog = openAdjust();

    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'return' } });
    fireEvent.change(within(dialog).getByLabelText(/Quantity to add/), { target: { value: '4' } });
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'Unopened, returned' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record +4' }));

    await screen.findByText('Campus Noodles: +4 (returned to shelf) recorded.');
    expect(adjustMock).toHaveBeenCalledWith('12', 4, 'return', 'Unopened, returned');
  });

  it('lets a general correction go either way', async () => {
    adjustMock.mockResolvedValue({});
    const dialog = openAdjust();

    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'adjustment' } });
    fireEvent.click(within(dialog).getByLabelText('Add stock'));
    fireEvent.change(within(dialog).getByLabelText(/Quantity to add/), { target: { value: '1' } });
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'Miscounted yesterday' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record +1' }));

    await screen.findByText(/\+1 \(other correction\) recorded/);
    expect(adjustMock).toHaveBeenCalledWith('12', 1, 'adjustment', 'Miscounted yesterday');
  });

  it('will not remove more than is free, and needs a note', () => {
    const dialog = openAdjust();

    fireEvent.change(within(dialog).getByLabelText(/Quantity to remove/), { target: { value: '7' } });
    expect(within(dialog).getByText(/Only 6 unit\(s\) are free to remove/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Quantity to remove/), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'ab' } });

    expect(within(dialog).getByText(/at least 3 characters/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Record -2' })).toBeDisabled();
    expect(adjustMock).not.toHaveBeenCalled();
  });

  it('keeps the dialog open with the server reason when the adjustment is refused', async () => {
    adjustMock.mockRejectedValue(new Error('Only 1 units are free to remove (5 are reserved for orders)'));
    const dialog = openAdjust();

    fireEvent.change(within(dialog).getByLabelText(/Quantity to remove/), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'Expired on shelf' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record -2' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Only 1 units are free to remove');
    expect(screen.queryByText(/recorded\./)).not.toBeInTheDocument();
  });

  it('changes only the local copy in mock mode', async () => {
    API_CONFIG.mode = 'mock';
    const dialog = openAdjust();

    fireEvent.change(within(dialog).getByLabelText(/Quantity to remove/), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: 'Dropped' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record -2' }));

    await screen.findByText('Campus Noodles: -2 (damaged) recorded.');
    expect(useAppStore.getState().inventory[0].availableQty).toBe(4);
    expect(adjustMock).not.toHaveBeenCalled();
  });
});
