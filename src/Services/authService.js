import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const isAuthConfigured = Boolean(isSupabaseConfigured && supabase);

const AUTH_NOT_CONFIGURED =
  'Authentication is not configured. Add your Supabase URL and anon key to the environment.';

/**
 * Turn raw Supabase/GoTrue errors into messages that are safe and useful in the UI.
 */
export const getFriendlyAuthError = (error) => {
  const message = String(error?.message || '').toLowerCase();

  if (message.includes('invalid login credentials')) {
    return 'Incorrect email or password.';
  }
  if (message.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (message.includes('too many requests') || message.includes('rate limit')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (message.includes('for security purposes')) {
    return 'Please wait a moment before requesting another reset email.';
  }
  if (message.includes('email link is invalid or has expired') || message.includes('otp_expired')) {
    return 'This reset link is invalid or has expired. Request a new one below.';
  }
  if (
    message.includes('password should be at least') ||
    message.includes('password is too short') ||
    message.includes('weak password')
  ) {
    return 'Choose a password with at least 8 characters.';
  }
  if (message.includes('should be different')) {
    return 'Choose a password different from your current one.';
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'Cannot reach the authentication server. Check your connection and try again.';
  }
  return error?.message || 'Sign in failed. Please try again.';
};

export const fetchProfile = async (userId) => {
  if (!isAuthConfigured) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data || null;
};

/**
 * Guarantee that an authenticated user has a profile row.
 * The database trigger normally creates it, but legacy accounts may predate the trigger.
 * RLS only permits a user to insert their own row with the retailer role.
 */
export const ensureProfile = async (user) => {
  const existing = await fetchProfile(user.id);
  if (existing) return existing;

  const metadata = user.user_metadata || {};
  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      shop_name: metadata.shop_name || 'My Store',
      role: 'retailer',
      email: user.email || null,
      phone: metadata.phone || null
    })
    .select()
    .maybeSingle();

  if (error) {
    // A concurrent request (or the trigger) may have created the row first.
    const retry = await fetchProfile(user.id);
    if (retry) return retry;
    throw error;
  }

  return data;
};

/**
 * Resolve a login identifier that may be an email or a mobile number into an email.
 * Phone matching is done client-side against public store profiles because the
 * identifier formats differ between stores (spaces, dashes, country codes).
 */
export const resolveLoginEmail = async (identifier) => {
  const value = String(identifier || '').trim();
  if (!value) return null;
  if (value.includes('@')) return value.toLowerCase();
  if (!isAuthConfigured) return null;

  const digits = value.replace(/\D/g, '');
  if (digits.length < 7) return null;

  const { data, error } = await supabase.from('profiles').select('email, phone');
  if (error) throw error;

  const lastTen = (phone) => phone.slice(-10);

  const match = (data || []).find((profile) => {
    const stored = String(profile.phone || '').replace(/\D/g, '');
    if (!stored) return false;
    return (
      stored === digits ||
      stored.endsWith(digits) ||
      digits.endsWith(stored) ||
      // Local formats drop the country code (0321…) while the stored value
      // keeps it (92321…); compare the subscriber number instead.
      (stored.length >= 10 && digits.length >= 10 && lastTen(stored) === lastTen(digits))
    );
  });

  return match?.email ? match.email.toLowerCase() : null;
};

/**
 * Sign in through Supabase Auth (GoTrue). The password is verified server-side,
 * and the returned session JWT is what every subsequent query is authorized with.
 */
export const signInWithPassword = async ({ email, password }) => {
  if (!isAuthConfigured) throw new Error(AUTH_NOT_CONFIGURED);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password
  });

  if (error) throw new Error(getFriendlyAuthError(error));

  const profile = await ensureProfile(data.user);
  return { user: data.user, profile };
};

export const signOutAuth = async () => {
  if (!isAuthConfigured) return;
  await supabase.auth.signOut();
};

/**
 * Send the Supabase password-recovery email. The link returns to our own
 * /reset-password screen, where the recovery session lets the user pick a
 * new password. This never reveals whether the address exists.
 */
export const requestPasswordReset = async (email) => {
  if (!isAuthConfigured) throw new Error(AUTH_NOT_CONFIGURED);

  const redirectTo =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/reset-password`
      : undefined;

  const { error } = await supabase.auth.resetPasswordForEmail(
    String(email || '').trim().toLowerCase(),
    redirectTo ? { redirectTo } : undefined
  );

  if (error) throw new Error(getFriendlyAuthError(error));
  return true;
};

/**
 * Set a new password for the user in the current (recovery or signed-in)
 * session. Supabase requires a valid session, so this cannot be called with
 * the anon key alone.
 */
export const updatePassword = async (newPassword) => {
  if (!isAuthConfigured) throw new Error(AUTH_NOT_CONFIGURED);

  const { data, error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(getFriendlyAuthError(error));

  return data?.user || null;
};

/**
 * Change the signed-in user's password from inside the dashboard.
 * The existing password is verified with a real Supabase credential check
 * before the new one is accepted, so a borrowed session cannot silently
 * take over the account.
 */
export const changePassword = async ({ currentPassword, newPassword }) => {
  if (!isAuthConfigured) throw new Error(AUTH_NOT_CONFIGURED);

  if (!currentPassword || !newPassword) {
    throw new Error('Enter your current password and a new password.');
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const user = userData?.user;

  if (userError || !user?.email) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword
  });

  if (verifyError) {
    const friendly = getFriendlyAuthError(verifyError);
    throw new Error(
      friendly === 'Incorrect email or password.'
        ? 'Your current password is incorrect.'
        : friendly
    );
  }

  const { data: updated, error: updateError } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (updateError) throw new Error(getFriendlyAuthError(updateError));

  return updated?.user || user;
};

/**
 * Re-verify the signed-in administrator's own password before a destructive
 * action. This performs a real credential check against Supabase Auth.
 */
export const reauthenticateAdmin = async (password) => {
  if (!isAuthConfigured) {
    throw new Error('Authentication is not configured.');
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const user = userData?.user;

  if (userError || !user?.email) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: user.email,
    password
  });

  if (error) throw new Error(getFriendlyAuthError(error));

  const profile = await fetchProfile(user.id);
  if (profile?.role !== 'admin') {
    throw new Error('Administrator access is required.');
  }

  return true;
};

export const getSession = async () => {
  if (!isAuthConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session || null;
};

/**
 * Subscribe to session changes. The callback intentionally receives the raw
 * session; callers should defer any further Supabase requests (see App.js).
 */
export const subscribeToAuth = (callback) => {
  if (!isAuthConfigured) return () => {};

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });

  return () => data?.subscription?.unsubscribe();
};

export const isAdminProfile = (profile) => profile?.role === 'admin';
export const isRetailerProfile = (profile) => profile?.role !== 'admin';

export const profileToRetailer = (profile, user) => ({
  id: profile?.id || user?.id,
  shop_name: profile?.shop_name || user?.user_metadata?.shop_name || 'My Store',
  department: profile?.category || 'Online Storefront',
  category: profile?.category,
  description: profile?.description,
  banner_url: profile?.banner_url,
  email: profile?.email || user?.email || '',
  phone: profile?.phone || '',
  role: profile?.role || 'retailer'
});

export const profileToAdmin = (profile, user) => ({
  id: profile?.id || user?.id,
  role: 'admin',
  email: profile?.email || user?.email || '',
  name: profile?.shop_name || 'Mall Administration'
});
