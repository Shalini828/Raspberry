import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { useAppStore } from '@/store/useAppStore';

describe('protected routes', () => {
  it('redirects a student away from admin routes', () => {
    useAppStore.setState({ activeRole: 'student' });
    render(
      <MemoryRouter initialEntries={['/admin/overview']}>
        <Routes>
          <Route path="/auth" element={<p>Sign in</p>} />
          <Route path="/admin/overview" element={<ProtectedRoute allowedRole="admin"><p>Admin</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByText('Admin')).not.toBeInTheDocument();
  });

  it('redirects an unauthenticated visitor from attendant routes', () => {
    useAppStore.setState({ activeRole: null });
    render(
      <MemoryRouter initialEntries={['/attendant/overview']}>
        <Routes>
          <Route path="/auth" element={<p>Sign in</p>} />
          <Route path="/attendant/overview" element={<ProtectedRoute allowedRole="attendant"><p>Attendant</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
  });
});
