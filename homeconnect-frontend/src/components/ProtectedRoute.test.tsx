import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AuthContext } from '@/context/auth-context';
import type { Role, User } from '@/schemas/auth';

function makeUser(role: Role): User {
  return {
    id: '1',
    email: 'a@b.com',
    fullName: 'Test User',
    phone: '08031234567',
    role,
    emailVerified: true,
    createdAt: new Date().toISOString(),
  };
}

function renderRoute(user: User | null) {
  return render(
    <AuthContext.Provider
      value={{
        user,
        isLoading: false,
        login: vi.fn(),
        signup: vi.fn(),
        logout: vi.fn(),
        reloadUser: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/secret" element={<p>Secret page</p>} />
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/customer" element={<p>Customer home</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('ProtectedRoute', () => {
  it('sends anonymous visitors to login', () => {
    renderRoute(null);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
  it('sends the wrong role to their own home', () => {
    renderRoute(makeUser('customer'));
    expect(screen.getByText('Customer home')).toBeInTheDocument();
  });
  it('lets the right role in', () => {
    renderRoute(makeUser('admin'));
    expect(screen.getByText('Secret page')).toBeInTheDocument();
  });
});