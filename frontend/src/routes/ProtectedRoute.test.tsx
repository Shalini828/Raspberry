import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { useAppStore } from '@/store/useAppStore';
import { API_CONFIG } from '@/services/apiClient';

describe('protected routes', () => {
  it('redirects a student away from the admin verification queue', () => {
    useAppStore.setState({ activeRole: 'student' });
    render(
      <MemoryRouter initialEntries={['/admin/verifications']}>
        <Routes>
          <Route path="/auth" element={<p>Sign in</p>} />
          <Route path="/admin/verifications" element={<ProtectedRoute allowedRole="admin"><p>Verification queue</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByText('Verification queue')).not.toBeInTheDocument();
  });

  it('keeps the suppliers route behind the existing admin role protection', () => {
    useAppStore.setState({ activeRole: 'student' });
    render(
      <MemoryRouter initialEntries={['/admin/suppliers']}>
        <Routes>
          <Route path="/auth" element={<p>Sign in</p>} />
          <Route
            path="/admin/suppliers"
            element={<ProtectedRoute allowedRole="admin"><p>Suppliers</p></ProtectedRoute>}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByText('Suppliers')).not.toBeInTheDocument();
  });

  it.each([
    ['/admin/products', 'Product management'],
    ['/admin/inventory', 'Inventory management'],
    ['/admin/analytics', 'Analytics dashboard'],
  ])('keeps %s behind admin role protection', (path, label) => {
    useAppStore.setState({ activeRole: 'student' });
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/auth" element={<p>Sign in</p>} />
          <Route path={path} element={<ProtectedRoute allowedRole="admin"><p>{label}</p></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByText(label)).not.toBeInTheDocument();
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

  it('allows pantry managers into the shared operations console but not admin-only routes', () => {
    useAppStore.setState({ activeRole: 'pantry_manager' });
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <Routes>
          <Route path="/auth" element={<p>Sign in</p>} />
          <Route path="/admin" element={<ProtectedRoute allowedRole={['admin', 'pantry_manager']}><Outlet /></ProtectedRoute>}>
            <Route
              path="analytics"
              element={<ProtectedRoute allowedRole="admin"><p>Analytics dashboard</p></ProtectedRoute>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.queryByText('Analytics dashboard')).not.toBeInTheDocument();
  });

  it('keeps API-mode email-only students out of shopping routes', () => {
    const previousMode = API_CONFIG.mode;
    API_CONFIG.mode = 'api';
    useAppStore.setState({
      activeRole: 'student',
      currentStudentId: 'student-1',
      students: [{
        id: 'student-1',
        name: 'Student',
        email: 'student@example.test',
        universityId: 'university-1',
        hostelId: '',
        studentRollNo: 'ROLL-1',
        verificationStatus: 'verified',
        verificationMethod: 'institutional_email',
        institutionalEmailVerified: true,
        createdAt: new Date().toISOString(),
      }],
    });
    render(
      <MemoryRouter initialEntries={['/student/home']}>
        <Routes>
          <Route path="/student/verification" element={<p>Verify student ID</p>} />
          <Route
            path="/student/home"
            element={<ProtectedRoute allowedRole="student" requireVerifiedStudent><p>Shopping</p></ProtectedRoute>}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Verify student ID')).toBeInTheDocument();
    expect(screen.queryByText('Shopping')).not.toBeInTheDocument();
    API_CONFIG.mode = previousMode;
  });
});
