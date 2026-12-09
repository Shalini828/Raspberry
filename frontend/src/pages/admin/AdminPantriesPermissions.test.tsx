import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_PANTRIES } from '@/data/mockData';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { AdminPantriesPage } from './AdminPantriesPage';

describe('AdminPantriesPage pantry-manager permissions', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'pantry_manager',
      pantries: [INITIAL_PANTRIES[0]],
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    ));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('allows assigned-pantry editing but hides admin-only creation and deactivation', () => {
    render(<AdminPantriesPage />);

    expect(screen.queryByRole('button', { name: 'Add Campus Pantry' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Delete ${INITIAL_PANTRIES[0].name}` })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('dialog', { name: 'Edit Campus Pantry' })).toBeInTheDocument();
  });
});
