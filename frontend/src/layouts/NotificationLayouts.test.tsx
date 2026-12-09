import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { API_CONFIG } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { StudentLayout } from './StudentLayout';
import { AttendantLayout } from './AttendantLayout';
import { AdminLayout } from './AdminLayout';

const pendingRequest = vi.hoisted(() => vi.fn());

vi.mock('@/services/api/verificationAdminApi', () => ({
  verificationAdminApi: { pending: pendingRequest },
}));

function emptyNotifications(): Response {
  return new Response(JSON.stringify({
    items: [],
    total: 0,
    page: 1,
    page_size: 100,
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('notification bell in authenticated layouts', () => {
  const previousMode = API_CONFIG.mode;

  beforeEach(() => {
    API_CONFIG.mode = 'api';
    pendingRequest.mockReset().mockResolvedValue([]);
    useAppStore.getState().clearNotifications();
    useAppStore.setState({
      activeRole: 'student',
      currentStudentId: 'student-1',
      attendantAccount: {
        id: 'attendant-1',
        name: 'Counter Staff',
        email: 'staff@example.test',
        assignedPantryId: '',
        shift: 'Morning',
      },
      adminAccount: {
        id: 'admin-1',
        name: 'Campus Admin',
        email: 'admin@example.test',
        title: 'Operations',
      },
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(emptyNotifications()));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    API_CONFIG.mode = previousMode;
  });

  it('renders and loads notifications in the student layout', async () => {
    render(
      <MemoryRouter initialEntries={['/student/home']}>
        <Routes>
          <Route path="/student" element={<StudentLayout />}>
            <Route path="home" element={<p>Student home</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('renders and loads notifications in the attendant layout', async () => {
    useAppStore.setState({ activeRole: 'attendant' });

    render(
      <MemoryRouter initialEntries={['/attendant/overview']}>
        <Routes>
          <Route path="/attendant" element={<AttendantLayout />}>
            <Route path="overview" element={<p>Attendant overview</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('renders notifications in both admin breakpoints but fetches only once', async () => {
    useAppStore.setState({ activeRole: 'admin' });

    render(
      <MemoryRouter initialEntries={['/admin/overview']}>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="overview" element={<p>Admin overview</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findAllByRole('button', { name: 'Notifications' })).toHaveLength(2);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(pendingRequest).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getAllByRole('button', { name: 'Notifications' })[0]);
    expect(await screen.findAllByRole('heading', { name: 'Notifications' })).toHaveLength(1);
  });
});
