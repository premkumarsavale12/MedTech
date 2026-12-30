import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ProtectedRoute from '../components/layout/ProtectedRoute';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '../context/AuthContext';

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to login', () => {
    useAuth.mockReturnValue({ user: null, loading: false });

    render(
      <MemoryRouter initialEntries={['/inventory/products']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/inventory/products" element={<div>Products page</div>} />
          </Route>
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('renders protected content for an authenticated user', () => {
    useAuth.mockReturnValue({ user: { role: 'admin', activeBusinessId: 'business-1' }, loading: false });

    render(
      <MemoryRouter initialEntries={['/inventory/products']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/inventory/products" element={<div>Products page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Products page')).toBeInTheDocument();
  });
});
