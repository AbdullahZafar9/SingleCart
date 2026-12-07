import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export const AuthLoading = () => (
  <div
    style={{
      minHeight: '60vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-muted)',
      fontSize: '0.9rem',
      letterSpacing: '0.01em'
    }}
  >
    Verifying secure session…
  </div>
);

export const RequireAdmin = ({ hydrated, user, children }) => {
  const location = useLocation();

  if (!hydrated) return <AuthLoading />;

  if (!user) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return children;
};

export const RequireRetailer = ({ hydrated, user, children }) => {
  const location = useLocation();

  if (!hydrated) return <AuthLoading />;

  if (!user) {
    return <Navigate to="/retailer/login" replace state={{ from: location.pathname }} />;
  }

  return children;
};
