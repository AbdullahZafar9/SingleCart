import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck
} from 'lucide-react';
import { supabase, getInitialAuthHash } from '../../supabaseClient';
import {
  isAuthConfigured,
  requestPasswordReset,
  updatePassword,
  resolveLoginEmail,
  signOutAuth,
  getFriendlyAuthError
} from '../../Services/authService';
import PasswordInput from './PasswordInput';
import '../../CSS/retailer.css';

const MODE = {
  CHECKING: 'checking',
  REQUEST: 'request',
  RESET: 'reset',
  DONE: 'done'
};

const describeLinkError = (value) => {
  if (!value) return '';
  const mapped = getFriendlyAuthError({ message: value });
  return mapped && mapped !== value
    ? mapped
    : 'This reset link is invalid or has expired. Request a new one below.';
};

const readHashLinkError = () => {
  const hash = getInitialAuthHash();
  if (!hash) return '';

  try {
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    return params.get('error_description') || params.get('error') || '';
  } catch (e) {
    return '';
  }
};

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkError = searchParams.get('error') || readHashLinkError();

  const [mode, setMode] = useState(MODE.CHECKING);
  const [identifier, setIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState(() => describeLinkError(linkError));
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // A password-recovery link signs the browser into a short-lived session.
  // If that session exists we can set a new password; otherwise we ask for the
  // account email and send a fresh link.
  useEffect(() => {
    if (linkError) {
      setMode(MODE.REQUEST);
      setErrorMessage(describeLinkError(linkError));
      return undefined;
    }

    if (!isAuthConfigured || !supabase) {
      setMode(MODE.REQUEST);
      return undefined;
    }

    let active = true;
    let fallbackTimer = null;

    const enterReset = (session) => {
      if (!active) return;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      setRecoveryEmail(session?.user?.email || '');
      setMode(MODE.RESET);
    };

    const showRequestForm = () => {
      if (!active) return;
      setMode((current) => (current === MODE.CHECKING ? MODE.REQUEST : current));
    };

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        session &&
        (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')
      ) {
        enterReset(session);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        if (data?.session) {
          enterReset(data.session);
        } else {
          // detectSessionInUrl resolves asynchronously; give it a moment.
          fallbackTimer = setTimeout(showRequestForm, 1200);
        }
      })
      .catch(showRequestForm);

    return () => {
      active = false;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      subscription?.subscription?.unsubscribe();
    };
  }, [linkError]);

  const handleRequest = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const value = identifier.trim();
    if (!value) {
      setErrorMessage('Enter the email or mobile number registered with your account.');
      return;
    }

    setSubmitting(true);

    try {
      // Retailer credentials may be entered as a phone number; resolve it to
      // the address Supabase can actually send to.
      const email = await resolveLoginEmail(value);

      if (!email) {
        setErrorMessage('No registered account was found for that email or mobile number.');
        return;
      }

      await requestPasswordReset(email);
      setInfoMessage(
        `If an account exists for ${email}, a reset link has been sent. Check the inbox and spam folder.`
      );
    } catch (error) {
      setErrorMessage(error.message || 'Could not send the reset email. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (newPassword.length < 8) {
      setErrorMessage('Choose a password with at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('The two passwords do not match.');
      return;
    }

    setSubmitting(true);

    try {
      await updatePassword(newPassword);
      // Force a fresh sign-in with the new credential.
      await signOutAuth();
      setNewPassword('');
      setConfirmPassword('');
      setMode(MODE.DONE);
    } catch (error) {
      setErrorMessage(error.message || 'Could not update the password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === MODE.RESET
      ? 'Choose a new password'
      : mode === MODE.DONE
        ? 'Password updated'
        : 'Reset your password';

  const subheading =
    mode === MODE.RESET
      ? 'Your reset link is verified. Set a new password for your account.'
      : mode === MODE.DONE
        ? 'Sign in again with your new password.'
        : 'Enter the email or mobile number on your account and we will send a secure reset link.';

  return (
    <div className="retailer-wrapper">
      <div className="retailer-login-page">
        <div className="retailer-login-card" style={{ maxWidth: '480px' }}>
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
              {mode === MODE.DONE ? <ShieldCheck size={28} /> : <KeyRound size={28} />}
            </div>
            <h2>{heading}</h2>
            <p>{subheading}</p>
          </div>

          {errorMessage && (
            <div
              style={{
                background: 'rgba(244, 63, 94, 0.15)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                color: '#fb7185',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                marginBottom: '16px',
                lineHeight: 1.45
              }}
            >
              {errorMessage}
            </div>
          )}

          {infoMessage && (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                color: '#10b981',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                marginBottom: '16px',
                lineHeight: 1.45
              }}
            >
              {infoMessage}
            </div>
          )}

          {mode === MODE.CHECKING && (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Verifying your reset link…
            </p>
          )}

          {mode === MODE.REQUEST && (
            <form onSubmit={handleRequest}>
              <div className="form-group">
                <label className="form-label">
                  <Mail size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  Account Email or Mobile Number
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="manager@store.com or +1 (555) 302-8819"
                  autoComplete="username"
                  required
                  autoFocus
                  disabled={!isAuthConfigured || submitting}
                />
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                    marginTop: '4px',
                    display: 'block'
                  }}
                >
                  Use the same email or mobile number you sign in with.
                </span>
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }}
                disabled={!isAuthConfigured || submitting}
              >
                <span>{submitting ? 'Sending…' : 'Send Reset Link'}</span>
                <ArrowRight size={16} />
              </button>

              {!isAuthConfigured && (
                <p
                  style={{
                    marginTop: '12px',
                    fontSize: '0.78rem',
                    color: '#fb923c',
                    textAlign: 'center'
                  }}
                >
                  Authentication is not configured for this deployment.
                </p>
              )}
            </form>
          )}

          {mode === MODE.RESET && (
            <form onSubmit={handleUpdate}>
              {recoveryEmail && (
                <p
                  style={{
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)',
                    marginBottom: '14px',
                    textAlign: 'center'
                  }}
                >
                  Account: <strong style={{ color: 'var(--text-secondary)' }}>{recoveryEmail}</strong>
                </p>
              )}

              <div className="form-group">
                <label className="form-label">
                  <KeyRound size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  New Password
                </label>
                <PasswordInput
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  required
                  autoFocus
                  disabled={submitting}
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  <KeyRound size={13} style={{ display: 'inline', marginRight: '6px' }} />
                  Confirm New Password
                </label>
                <PasswordInput
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter the new password"
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }}
                disabled={submitting}
              >
                <span>{submitting ? 'Updating…' : 'Update Password'}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          {mode === MODE.DONE && (
            <div style={{ textAlign: 'center' }}>
              <CheckCircle2 size={44} color="#10b981" style={{ margin: '0 auto 12px' }} />
              <p
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.6,
                  marginBottom: '18px'
                }}
              >
                Your password has been changed. Use it the next time you sign in.
              </p>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1, minWidth: '160px', justifyContent: 'center' }}
                  onClick={() => navigate('/retailer/login')}
                >
                  Retailer Sign In
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flex: 1, minWidth: '160px', justifyContent: 'center' }}
                  onClick={() => navigate('/admin/login')}
                >
                  Admin Sign In
                </button>
              </div>
            </div>
          )}

          {(mode === MODE.REQUEST || mode === MODE.RESET) && (
            <div
              style={{
                marginTop: '20px',
                paddingTop: '16px',
                borderTop: '1px solid var(--border-subtle)',
                textAlign: 'center',
                fontSize: '0.8rem',
                color: 'var(--text-muted)'
              }}
            >
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => navigate('/retailer/login')}
              >
                Retailer sign in
              </button>
              <span style={{ margin: '0 8px', opacity: 0.5 }}>·</span>
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => navigate('/admin/login')}
              >
                Admin sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
