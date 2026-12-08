import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Store, ArrowLeft, ArrowRight, Lock, Smartphone, KeyRound, AlertTriangle } from 'lucide-react';
import { getShops } from '../../Data/mallStore';
import {
  isAuthConfigured,
  resolveLoginEmail,
  signInWithPassword,
  signOutAuth,
  profileToRetailer
} from '../../Services/authService';
import PasswordInput from '../Shared/PasswordInput';
import RetailerApplicationModal from './RetailerApplicationModal';
import '../../CSS/retailer.css';

// The seeded showcase storefronts use human-readable ids (retailer-1 … 5).
// Real Supabase storefronts use UUIDs, so this cannot match a live tenant.
const DEMO_SHOP_PATTERN = /^retailer-\d+$/;

const RetailerLogin = ({ onLoginSuccess }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const passwordInputRef = useRef(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [availableShops, setAvailableShops] = useState([]);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(
    () => searchParams.get('apply') === '1'
  );

  const closeApplyModal = () => {
    setIsApplyModalOpen(false);
    if (searchParams.get('apply') === '1') {
      const next = new URLSearchParams(searchParams);
      next.delete('apply');
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    const fetchShops = async () => {
      const shops = await getShops();
      // Keep the showcase selector limited to the five seeded demo stores.
      setAvailableShops(shops.filter((shop) => DEMO_SHOP_PATTERN.test(String(shop.id))));
    };
    fetchShops();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!isAuthConfigured) {
      setErrorMessage('Authentication is not configured for this deployment.');
      return;
    }

    const cleanId = identifier.trim();
    const cleanPass = password.trim();

    if (!cleanId) {
      setErrorMessage('Please enter your registered email or mobile number.');
      return;
    }

    if (!cleanPass) {
      setErrorMessage('Please enter your store password to sign in.');
      passwordInputRef.current?.focus();
      return;
    }

    setLoading(true);

    try {
      // Phone numbers are resolved to the store's registered email, then the
      // password is verified server-side by Supabase Auth.
      const email = await resolveLoginEmail(cleanId);

      if (!email) {
        setErrorMessage('No registered store was found for that email or mobile number.');
        return;
      }

      const { profile, user } = await signInWithPassword({ email, password: cleanPass });

      if (profile?.role === 'admin') {
        await signOutAuth();
        setErrorMessage('Administrator accounts must sign in through the executive portal.');
        return;
      }

      if (onLoginSuccess) onLoginSuccess(profileToRetailer(profile, user));
      navigate('/retailer', { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = (shop) => {
    // Showcase stores live entirely in this browser. Enter them in demo mode
    // without pretending they are real Supabase accounts; every write stays
    // local because their ids are not UUIDs.
    setErrorMessage('');
    setInfoMessage('');

    if (onLoginSuccess) {
      onLoginSuccess({
        ...shop,
        role: 'retailer',
        isDemo: true
      });
    }

    navigate('/retailer', { replace: true });
  };

  return (
    <div className="retailer-wrapper">
      <div className="retailer-login-page">
        <div className="retailer-login-card">
          <button
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: 'var(--text-muted)',
              fontSize: '0.84rem',
              marginBottom: '20px',
              background: 'none',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            <ArrowLeft size={15} />
            <span>Back to Digital Mall</span>
          </button>

          <div className="retailer-login-header">
            <div className="retailer-login-logo">
              <Store size={28} />
            </div>
            <h2>Retailer Vendor Portal</h2>
            <p>Access your live store terminal to manage products, orders, and storefront settings</p>
          </div>

          {!isAuthConfigured && (
            <div
              style={{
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
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>Supabase authentication is not configured, so retailer sign in is unavailable.</span>
            </div>
          )}

          {infoMessage && (
            <div
              style={{
                background: 'rgba(59, 130, 246, 0.12)',
                border: '1px solid rgba(59, 130, 246, 0.35)',
                color: '#60a5fa',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <KeyRound size={16} style={{ flexShrink: 0 }} />
              <span>{infoMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              style={{
                background: 'rgba(244, 63, 94, 0.15)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                color: '#fb7185',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                marginBottom: '16px'
              }}
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>
                  <Smartphone size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  Retailer Email or Mobile Number
                </span>
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g., manager@store.com or +1 (555) 302-8819"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
                autoFocus
                disabled={!isAuthConfigured || loading}
              />
              <span
                style={{
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                  marginTop: '4px',
                  display: 'block'
                }}
              >
                Enter either your registered manager email or store mobile phone.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">
                <Lock size={13} style={{ display: 'inline', marginRight: '6px' }} />
                Password
              </label>
              <PasswordInput
                ref={passwordInputRef}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
                disabled={!isAuthConfigured || loading}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-10px', marginBottom: '4px' }}>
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
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }}
              disabled={!isAuthConfigured || loading}
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Store Terminal'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          {/* Apply to open a store banner */}
          <div
            style={{
              marginTop: '20px',
              padding: '14px 16px',
              background: 'rgba(234, 88, 12, 0.08)',
              border: '1px dashed rgba(234, 88, 12, 0.35)',
              borderRadius: '12px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <span style={{ fontSize: '0.86rem', fontWeight: '700', color: 'var(--text-primary)' }}>
              New to SingleCart? Apply to open a boutique.
            </span>
            <button
              type="button"
              onClick={() => setIsApplyModalOpen(true)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                fontWeight: '700',
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px'
              }}
            >
              <span>Apply to Register Your Store</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Demo storefront selector */}
          <div className="demo-selector-section">
            <h4 style={{ margin: 0 }}>Demo Storefronts</h4>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '4px 0 10px 0' }}>
              Open any of the five seeded stores in demo mode. No password is needed and the
              sample data stays in this browser.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {availableShops.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  className="demo-shop-btn"
                  onClick={() => handleDemoAccess(shop)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div style={{ textAlign: 'left' }}>
                    <strong style={{ display: 'block', fontSize: '0.86rem' }}>{shop.shop_name}</strong>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {shop.department || shop.category || 'Demo Storefront'}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)' }}>Open Demo →</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* RETAILER APPLICATION MODAL */}
      <RetailerApplicationModal
        isOpen={isApplyModalOpen}
        onClose={closeApplyModal}
      />
    </div>
  );
};

export default RetailerLogin;
