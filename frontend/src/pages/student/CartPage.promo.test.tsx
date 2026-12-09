import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartPage } from './CartPage';
import { CheckoutPage } from './CheckoutPage';
import { useAppStore } from '@/store/useAppStore';
import { INITIAL_STUDENTS } from '@/data/mockData';

const { validatePromoMock } = vi.hoisted(() => ({
  validatePromoMock: vi.fn(),
}));

vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  return { ...actual, isApiMode: () => true };
});

vi.mock('@/services/api/offersApi', () => ({
  offersApi: { validatePromo: validatePromoMock },
}));

const validPreview = {
  valid: true,
  reason: null,
  offer: {
    offer_id: 21,
    name: 'Student savings',
    description: null,
    code: 'SAVE20',
    discount_type: 'percentage',
    discount_value: '50.00',
    min_order_amount: '0.00',
    max_discount_amount: '40.00',
    product_id: null,
    pantry_id: null,
    university_id: null,
    student_exclusive: true,
    start_at: '2026-01-01T00:00:00Z',
    end_at: '2027-01-01T00:00:00Z',
    is_active: true,
  },
  subtotal: '200.00',
  discount_amount: '40.00',
  total_after_discount: '160.00',
};

function seedCart() {
  useAppStore.setState({
    activeRole: 'student',
    currentStudentId: INITIAL_STUDENTS[0].id,
    students: INITIAL_STUDENTS,
    pantries: [{
      id: '7',
      code: 'TEST',
      name: 'Test Pantry',
      universityId: 'gbu',
      location: 'Hostel',
      operatingHours: 'Open 24 hours',
      status: 'open',
      attendantName: 'Attendant',
      distanceLabel: '',
      qrValue: '',
    }],
    products: [{
      id: '101',
      sku: '101',
      name: 'Test snack',
      brand: '',
      category: 'Snacks and biscuits',
      description: '',
      mrp: 100,
      sellingPrice: 100,
      taxRatePercent: 0,
      unit: 'pack',
      imageUrl: '',
      isActive: true,
    }],
    inventory: [{
      id: '11',
      pantryId: '7',
      productId: '101',
      availableQty: 5,
      reservedQty: 0,
      reorderThreshold: 1,
      expiryDate: '2099-12-31',
      sellingPrice: 100,
    }],
    cart: [{ productId: '101', pantryId: '7', quantity: 2 }],
    selectedPantryId: '7',
    offers: [{
      id: 'demo-save20',
      code: 'SAVE20',
      title: 'Local demo offer',
      description: '',
      discountType: 'percent',
      discountValue: 50,
      minOrderAmount: 0,
      maxDiscount: 40,
      validUntil: '2099-12-31',
      isActive: true,
      studentExclusive: true,
    }],
    appliedPromoCode: '',
    promoValidation: null,
  });
}

describe('cart promo validation in API mode', () => {
  beforeEach(() => {
    validatePromoMock.mockReset();
    seedCart();
  });

  it('applies the server-calculated maximum discount and sends the exact cart', async () => {
    validatePromoMock.mockResolvedValue(validPreview);
    render(<MemoryRouter><CartPage /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'save20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(await screen.findByText(/SAVE20 applied/)).toHaveTextContent('₹40');
    expect(validatePromoMock).toHaveBeenCalledWith('SAVE20', '7', [
      { productId: '101', pantryId: '7', quantity: 2 },
    ]);
  });

  it.each([
    ['expired offer', 'This offer has expired'],
    ['inactive offer', 'This promo code does not exist or is no longer active'],
    ['minimum cart value', 'Add ₹20 more to use this code'],
    ['pantry restriction', 'This code is not valid at this pantry'],
    ['university restriction', 'This code is not valid on this campus'],
    ['product restriction', 'Add eligible products to your cart'],
    ['offer not started', 'This offer has not started yet'],
    ['unverified student', 'This code is only for verified students'],
  ])('does not apply an invalid promo: %s', async (_label, reason) => {
    validatePromoMock.mockResolvedValue({
      ...validPreview,
      valid: false,
      reason,
      offer: null,
      discount_amount: '0.00',
      total_after_discount: '200.00',
    });
    render(<MemoryRouter><CartPage /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'save20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(reason);
    expect(useAppStore.getState().appliedPromoCode).toBe('');
    expect(useAppStore.getState().promoValidation).toBeNull();
  });

  it('prevents duplicate validation requests while one is pending', async () => {
    let resolveValidation!: (value: typeof validPreview) => void;
    validatePromoMock.mockReturnValue(new Promise((resolve) => {
      resolveValidation = resolve;
    }));
    render(<MemoryRouter><CartPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'SAVE20' },
    });
    const applyButton = screen.getByRole('button', { name: 'Apply' });
    fireEvent.click(applyButton);
    fireEvent.click(applyButton);

    expect(validatePromoMock).toHaveBeenCalledTimes(1);
    resolveValidation(validPreview);
    expect(await screen.findByText(/SAVE20 applied/)).toBeInTheDocument();
  });

  it('shows network errors and leaves the promo unapplied', async () => {
    validatePromoMock.mockRejectedValue(new Error('Cannot reach the server'));
    render(<MemoryRouter><CartPage /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'save20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
    expect(useAppStore.getState().appliedPromoCode).toBe('');
  });

  it('removes an applied promo', async () => {
    validatePromoMock.mockResolvedValue(validPreview);
    render(<MemoryRouter><CartPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'SAVE20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));

    expect(useAppStore.getState().appliedPromoCode).toBe('');
    expect(useAppStore.getState().promoValidation).toBeNull();
  });

  it('invalidates an applied promo when cart quantity changes', async () => {
    validatePromoMock.mockResolvedValue(validPreview);
    render(<MemoryRouter><CartPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'SAVE20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await screen.findByText(/SAVE20 applied/);

    useAppStore.getState().updateCartQuantity('101', 3);

    expect(useAppStore.getState().appliedPromoCode).toBe('');
    expect(useAppStore.getState().promoValidation).toBeNull();
  });

  it('invalidates an applied promo when the student switches pantry', async () => {
    validatePromoMock.mockResolvedValue(validPreview);
    render(<MemoryRouter><CartPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'SAVE20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await screen.findByText(/SAVE20 applied/);

    useAppStore.getState().selectPantry('8');

    expect(useAppStore.getState().appliedPromoCode).toBe('');
    expect(useAppStore.getState().promoValidation).toBeNull();
  });

  it('uses the validated server total in checkout', async () => {
    validatePromoMock.mockResolvedValue(validPreview);
    const { unmount } = render(<MemoryRouter><CartPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Student promo code'), {
      target: { value: 'SAVE20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await screen.findByText(/SAVE20 applied/);
    unmount();

    render(<MemoryRouter><CheckoutPage /></MemoryRouter>);

    expect(screen.getByText('Payable Now').parentElement).toHaveTextContent('₹160');
    expect(screen.getByRole('button', { name: /Confirm & Pay ₹160/ })).toBeEnabled();
  });

  it('blocks checkout if a preset promo has not been validated', () => {
    useAppStore.getState().setPromoCode('SAVE20');
    render(<MemoryRouter><CheckoutPage /></MemoryRouter>);

    expect(screen.getByRole('alert')).toHaveTextContent('has not been validated');
    expect(screen.getByRole('button', { name: /Confirm & Pay/ })).toBeDisabled();
    expect(screen.getByText('Payable Now').parentElement).toHaveTextContent('₹200');
  });
});
