import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthLoading, RequireAdmin, RequireRetailer } from './RouteGuards';

const renderGuard = ({ path, loginPath, Guard, hydrated, user, secret }) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path={path}
          element={
            <Guard hydrated={hydrated} user={user}>
              <div>{secret}</div>
            </Guard>
          }
        />
        <Route path={loginPath} element={<div>{loginPath} screen</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('AuthLoading', () => {
  it('shows a session verification message', () => {
    render(<AuthLoading />);

    expect(screen.getByText(/Verifying secure session/i)).toBeInTheDocument();
  });
});

describe('RequireAdmin', () => {
  it('renders a loading state until the session is hydrated', () => {
    renderGuard({
      path: '/admin',
      loginPath: '/admin/login',
      Guard: RequireAdmin,
      hydrated: false,
      user: null,
      secret: 'Admin Secret'
    });

    expect(screen.getByText(/Verifying secure session/i)).toBeInTheDocument();
    expect(screen.queryByText('Admin Secret')).not.toBeInTheDocument();
  });

  it('redirects a signed-out visitor to the admin login', () => {
    renderGuard({
      path: '/admin',
      loginPath: '/admin/login',
      Guard: RequireAdmin,
      hydrated: true,
      user: null,
      secret: 'Admin Secret'
    });

    expect(screen.getByText('/admin/login screen')).toBeInTheDocument();
    expect(screen.queryByText('Admin Secret')).not.toBeInTheDocument();
  });

  it('renders the dashboard for a verified admin', () => {
    renderGuard({
      path: '/admin',
      loginPath: '/admin/login',
      Guard: RequireAdmin,
      hydrated: true,
      user: { id: 'admin-1', role: 'admin' },
      secret: 'Admin Secret'
    });

    expect(screen.getByText('Admin Secret')).toBeInTheDocument();
    expect(screen.queryByText('/admin/login screen')).not.toBeInTheDocument();
  });
});

describe('RequireRetailer', () => {
  it('redirects a signed-out visitor to the retailer login', () => {
    renderGuard({
      path: '/retailer',
      loginPath: '/retailer/login',
      Guard: RequireRetailer,
      hydrated: true,
      user: null,
      secret: 'Retailer Secret'
    });

    expect(screen.getByText('/retailer/login screen')).toBeInTheDocument();
    expect(screen.queryByText('Retailer Secret')).not.toBeInTheDocument();
  });

  it('renders the terminal for a verified retailer', () => {
    renderGuard({
      path: '/retailer',
      loginPath: '/retailer/login',
      Guard: RequireRetailer,
      hydrated: true,
      user: { id: 'retailer-1', role: 'retailer' },
      secret: 'Retailer Secret'
    });

    expect(screen.getByText('Retailer Secret')).toBeInTheDocument();
  });

  it('keeps showing the loading state while the session is unknown', () => {
    renderGuard({
      path: '/retailer',
      loginPath: '/retailer/login',
      Guard: RequireRetailer,
      hydrated: false,
      user: null,
      secret: 'Retailer Secret'
    });

    expect(screen.getByText(/Verifying secure session/i)).toBeInTheDocument();
    expect(screen.queryByText('Retailer Secret')).not.toBeInTheDocument();
  });
});
