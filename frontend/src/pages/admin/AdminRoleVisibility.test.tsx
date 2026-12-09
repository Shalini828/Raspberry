import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminOffersPage } from './AdminOffersPage';

describe('admin-only actions for pantry managers', () => {
  const previousMode = API_CONFIG.mode;

  afterEach(() => {
    API_CONFIG.mode = previousMode;
  });

  it('keeps promotional offers read-only when the form cannot target a manager pantry', () => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'pantry_manager',
      offers: [{
        id: 'offer-1',
        code: 'CAMPUS10',
        title: 'Campus discount',
        description: 'Sample offer',
        discountType: 'percent',
        discountValue: 10,
        minOrderAmount: 100,
        validUntil: '2099-12-31',
        isActive: true,
        studentExclusive: true,
      }],
    });

    render(<AdminOffersPage />);

    expect(screen.getByText('Campus discount')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Promo Offer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete CAMPUS10' })).not.toBeInTheDocument();
  });
});
