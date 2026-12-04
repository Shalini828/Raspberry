import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { PantryCataloguePage } from './PantryCataloguePage';
import { useAppStore } from '@/store/useAppStore';

describe('student pantry catalogue', () => {
  beforeEach(() => {
    useAppStore.getState().resetDemoState();
    useAppStore.getState().loginStudent('arjun.sharma@gbu.ac.in', 'password123');
  });

  it('searches the catalogue and adds the matching product to the shared cart', () => {
    render(
      <MemoryRouter>
        <PantryCataloguePage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Search Maggi/), {
      target: { value: 'Maggi 2-Minute Masala Noodles' },
    });
    expect(screen.getByText('Maggi 2-Minute Masala Noodles')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(useAppStore.getState().cart).toEqual([
      { productId: 'prod-maggi-masala', pantryId: 'pantry-gbu-viv', quantity: 1 },
    ]);
  });
});
