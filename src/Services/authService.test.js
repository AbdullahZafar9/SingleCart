jest.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      getUser: jest.fn(),
      getSession: jest.fn(),
      signOut: jest.fn(),
      onAuthStateChange: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      updateUser: jest.fn()
    },
    from: jest.fn()
  }
}));

import { supabase } from '../supabaseClient';
import {
  getFriendlyAuthError,
  resolveLoginEmail,
  signInWithPassword,
  reauthenticateAdmin,
  ensureProfile,
  requestPasswordReset,
  updatePassword,
  changePassword
} from './authService';

const buildProfileQuery = (result) => {
  const query = {};
  ['select', 'eq', 'insert'].forEach((method) => {
    query[method] = jest.fn(() => query);
  });
  query.maybeSingle = jest.fn(() => Promise.resolve(result));
  query.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject);
  query.catch = (reject) => Promise.resolve(result).catch(reject);
  return query;
};

const mockProfileQuery = (result) => {
  supabase.from.mockImplementation(() => buildProfileQuery(result));
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('getFriendlyAuthError', () => {
  it.each([
    ['Invalid login credentials', 'Incorrect email or password.'],
    ['Email not confirmed', 'Please confirm your email address before signing in.'],
    ['Too many requests', 'Too many attempts. Please wait a moment and try again.'],
    [
      'Email link is invalid or has expired',
      'This reset link is invalid or has expired. Request a new one below.'
    ],
    [
      'Password should be at least 6 characters',
      'Choose a password with at least 8 characters.'
    ],
    [
      'New password should be different from the old password',
      'Choose a password different from your current one.'
    ],
    [
      'Failed to fetch',
      'Cannot reach the authentication server. Check your connection and try again.'
    ]
  ])('maps "%s" to a readable message', (raw, expected) => {
    expect(getFriendlyAuthError({ message: raw })).toBe(expected);
  });

  it('passes through an unknown Supabase error', () => {
    expect(getFriendlyAuthError({ message: 'Unexpected server error' })).toBe(
      'Unexpected server error'
    );
  });

  it('has a safe fallback for an empty error', () => {
    expect(getFriendlyAuthError(undefined)).toBe('Sign in failed. Please try again.');
  });
});

describe('resolveLoginEmail', () => {
  it('normalizes an email identifier without querying profiles', async () => {
    const email = await resolveLoginEmail('  Owner@Shop.COM  ');

    expect(email).toBe('owner@shop.com');
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('resolves a formatted phone number to the matching account email', async () => {
    mockProfileQuery({
      data: [
        { email: 'Other@Shop.com', phone: '+92 300 0000000' },
        { email: 'Owner@Shop.com', phone: '+92 (321) 555-0199' }
      ],
      error: null
    });

    const email = await resolveLoginEmail('0321-555-0199');

    expect(email).toBe('owner@shop.com');
  });

  it('rejects identifiers that are too short to be a phone number', async () => {
    const email = await resolveLoginEmail('12345');

    expect(email).toBeNull();
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('returns null when no profile matches the phone number', async () => {
    mockProfileQuery({ data: [{ email: 'owner@shop.com', phone: '+92 300 1111111' }], error: null });

    await expect(resolveLoginEmail('03219999999')).resolves.toBeNull();
  });
});

describe('signInWithPassword', () => {
  it('lowercases the email and returns the hydrated profile', async () => {
    const user = { id: 'user-1', email: 'owner@shop.com' };
    supabase.auth.signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    mockProfileQuery({
      data: { id: 'user-1', role: 'retailer', shop_name: 'Owner Shop' },
      error: null
    });

    const result = await signInWithPassword({
      email: '  Owner@Shop.com ',
      password: 'secret'
    });

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'owner@shop.com',
      password: 'secret'
    });
    expect(result.profile.shop_name).toBe('Owner Shop');
  });

  it('throws a friendly error when credentials are rejected', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' }
    });

    await expect(
      signInWithPassword({ email: 'owner@shop.com', password: 'wrong' })
    ).rejects.toThrow('Incorrect email or password.');
  });
});

describe('reauthenticateAdmin', () => {
  it('rejects when there is no active session', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(reauthenticateAdmin('password')).rejects.toThrow(
      'Your session has expired. Please sign in again.'
    );
  });

  it('rejects an incorrect password with the friendly message', async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'admin-1', email: 'admin@shop.com' } },
      error: null
    });
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' }
    });

    await expect(reauthenticateAdmin('wrong')).rejects.toThrow(
      'Incorrect email or password.'
    );
  });

  it('refuses a valid password when the account is not an administrator', async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'retailer@shop.com' } },
      error: null
    });
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null
    });
    mockProfileQuery({ data: { id: 'user-1', role: 'retailer' }, error: null });

    await expect(reauthenticateAdmin('password')).rejects.toThrow(
      'Administrator access is required.'
    );
  });

  it('accepts a fresh password for a verified administrator', async () => {
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'admin-1', email: 'admin@shop.com' } },
      error: null
    });
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'admin-1' } },
      error: null
    });
    mockProfileQuery({ data: { id: 'admin-1', role: 'admin' }, error: null });

    await expect(reauthenticateAdmin('correct-password')).resolves.toBe(true);
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'admin@shop.com',
      password: 'correct-password'
    });
  });
});

describe('requestPasswordReset', () => {
  it('sends the reset email back to our own reset screen', async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ error: null });

    await expect(requestPasswordReset('  Owner@Shop.com ')).resolves.toBe(true);

    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('owner@shop.com', {
      redirectTo: expect.stringContaining('/reset-password')
    });
  });

  it('maps a Supabase rate-limit response to a readable message', async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({
      error: { message: 'For security purposes, you can only request this after 60 seconds' }
    });

    await expect(requestPasswordReset('owner@shop.com')).rejects.toThrow(
      'Please wait a moment before requesting another reset email.'
    );
  });
});

describe('updatePassword', () => {
  it('updates the password and returns the user for a recovery session', async () => {
    const user = { id: 'user-1', email: 'owner@shop.com' };
    supabase.auth.updateUser.mockResolvedValue({ data: { user }, error: null });

    const result = await updatePassword('NewPass123!');

    expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'NewPass123!' });
    expect(result).toEqual(user);
  });

  it('rejects an expired recovery link with a friendly message', async () => {
    supabase.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Email link is invalid or has expired' }
    });

    await expect(updatePassword('NewPass123!')).rejects.toThrow(
      'This reset link is invalid or has expired. Request a new one below.'
    );
  });
});

describe('changePassword', () => {
  const user = { id: 'user-1', email: 'owner@shop.com' };

  it('verifies the current password before setting a new one', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user }, error: null });
    supabase.auth.signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    supabase.auth.updateUser.mockResolvedValue({ data: { user }, error: null });

    await expect(
      changePassword({ currentPassword: 'OldPass123!', newPassword: 'NewPass123!' })
    ).resolves.toEqual(user);

    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'owner@shop.com',
      password: 'OldPass123!'
    });
    expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'NewPass123!' });
  });

  it('refuses to update when the current password is wrong', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user }, error: null });
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' }
    });

    await expect(
      changePassword({ currentPassword: 'wrong', newPassword: 'NewPass123!' })
    ).rejects.toThrow('Your current password is incorrect.');

    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
  });

  it('rejects when there is no signed-in session', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(
      changePassword({ currentPassword: 'OldPass123!', newPassword: 'NewPass123!' })
    ).rejects.toThrow('Your session has expired. Please sign in again.');
  });

  it('maps a weak new password to a readable message', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user }, error: null });
    supabase.auth.signInWithPassword.mockResolvedValue({ data: { user }, error: null });
    supabase.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Password should be at least 6 characters' }
    });

    await expect(
      changePassword({ currentPassword: 'OldPass123!', newPassword: 'short' })
    ).rejects.toThrow('Choose a password with at least 8 characters.');
  });
});

describe('ensureProfile', () => {
  it('returns an existing profile without inserting a duplicate', async () => {
    mockProfileQuery({ data: { id: 'user-1', role: 'retailer' }, error: null });

    const profile = await ensureProfile({ id: 'user-1', user_metadata: {} });

    expect(profile.id).toBe('user-1');
    expect(supabase.from).toHaveBeenCalledTimes(1);
  });

  it('creates a retailer profile for a legacy auth user', async () => {
    const created = { id: 'user-2', role: 'retailer', shop_name: 'Legacy Store' };
    let call = 0;
    supabase.from.mockImplementation(() => {
      call += 1;
      // First fetch finds nothing; the insert returns the new row.
      return buildProfileQuery(
        call === 1 ? { data: null, error: null } : { data: created, error: null }
      );
    });

    const profile = await ensureProfile({
      id: 'user-2',
      email: 'legacy@shop.com',
      user_metadata: { shop_name: 'Legacy Store' }
    });

    expect(profile).toEqual(created);
    expect(supabase.from).toHaveBeenCalledTimes(2);
  });
});
