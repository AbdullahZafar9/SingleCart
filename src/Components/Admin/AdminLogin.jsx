import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, ArrowLeft, ArrowRight, AlertTriangle } from 'lucide-react';
import {
  isAuthConfigured,
  signInWithPassword,
  signOutAuth,
  profileToAdmin
} from '../../Services/authService';
import PasswordInput from '../Shared/PasswordInput';
import '../../CSS/admin.css';

const AdminLogin = ({ onLoginSuccess }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!isAuthConfigured) {
      setErrorMessage('Authentication is not configured for this deployment.');
      return;
    }

    setSubmitting(true);

    try {
      // Password verification and JWT issuance happen server-side (Supabase Auth).
      const { profile, user } = await signInWithPassword({ email, password });

      if (profile?.role !== 'admin') {
        await signOutAuth();
        setErrorMessage('This account does not have administrator access.');
        setSubmitting(false);
        return;
      }

      if (onLoginSuccess) onLoginSuccess(profileToAdmin(profile, user));
      navigate('/admin', { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-wrapper" style={{ justifyContent: 'center', alignItems: 'center' }}>
      <div className="retailer-login-card" style={{ maxWidth: '440px' }}>
        <button
          onClick={() => navigate('/')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.84rem', marginBottom: '20px' }}
        >
          <ArrowLeft size={15} />
          <span>Back to Digital Mall</span>
        </button>

        <div className="retailer-login-header">
          <div className="admin-badge-icon" style={{ width: '56px', height: '56px', margin: '0 auto 16px' }}>
            <ShieldCheck size={32} />
          </div>
          <h2>Mall Executive Portal</h2>
          <p>Sign in with verified administrator credentials to provision stores and dispatch credentials</p>
        </div>

        {!isAuthConfigured && (
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            background: 'rgba(234, 88, 12, 0.12)',
            border: '1px solid rgba(234, 88, 12, 0.35)',
            color: '#fb923c',
            padding: '10px 14px',
            borderRadius: '8px',
            fontSize: '0.82rem',
            marginBottom: '16px',
            lineHeight: 1.45
          }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>Supabase authentication is not configured, so executive sign in is unavailable.</span>
          </div>
        )}

        {errorMessage && (
          <div style={{
            background: 'rgba(244, 63, 94, 0.15)',
            border: '1px solid rgba(244, 63, 94, 0.3)',
            color: '#fb7185',
            padding: '10px 14px',
            borderRadius: '8px',
            fontSize: '0.84rem',
            marginBottom: '16px'
          }}>
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="form-label">
              <Mail size={13} style={{ display: 'inline', marginRight: '6px' }} />
              Executive Email
            </label>
            <input
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@singlecart.com"
              autoComplete="username"
              required
              disabled={!isAuthConfigured || submitting}
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              <Lock size={13} style={{ display: 'inline', marginRight: '6px' }} />
              Admin Password
            </label>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your admin password"
              autoComplete="current-password"
              required
              autoFocus
              disabled={!isAuthConfigured || submitting}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-8px', marginBottom: '6px' }}>
            <button
              type="button"
              className="auth-link-btn"
              onClick={() => navigate('/reset-password')}
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            className="btn-create-shop"
            style={{ width: '100%', justifyContent: 'center', marginTop: '14px', padding: '12px' }}
            disabled={!isAuthConfigured || submitting}
          >
            <span>{submitting ? 'Verifying…' : 'Access Command Center'}</span>
            <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminLogin;
