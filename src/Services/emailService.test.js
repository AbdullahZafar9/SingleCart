jest.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: { rpc: jest.fn() }
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn()
}));

jest.mock('@emailjs/browser', () => ({
  send: jest.fn()
}));

import { supabase } from '../supabaseClient';
import { createClient } from '@supabase/supabase-js';
import { sendRetailerCredentialsEmail } from './emailService';

let signUp;

const payload = {
  storeName: 'Test Boutique',
  department: 'Fashion',
  email: ' Owner@Shop.com ',
  phone: '+92 300 0000000',
  password: 'TempPass123!'
};

beforeEach(() => {
  jest.clearAllMocks();
  signUp = jest.fn();
  createClient.mockReturnValue({ auth: { signUp } });
  supabase.rpc.mockResolvedValue({ data: true, error: null });
});

describe('sendRetailerCredentialsEmail', () => {
  it('clears a leftover login before creating the retailer account', async () => {
    signUp.mockResolvedValue({
      data: { user: { id: 'user-1', identities: [{ id: 'identity-1' }] } },
      error: null
    });

    const result = await sendRetailerCredentialsEmail(payload);

    expect(supabase.rpc).toHaveBeenCalledWith('admin_cleanup_orphan_auth_user', {
      target_email: 'owner@shop.com'
    });
    expect(createClient).toHaveBeenCalled();
    expect(signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'owner@shop.com',
        password: 'TempPass123!'
      })
    );
    expect(result.supabaseSent).toBe(true);
    expect(result.supabaseUserId).toBe('user-1');
  });

  it('explains how to resolve an email that still has an account', async () => {
    signUp.mockResolvedValue({
      data: { user: { id: 'user-2', identities: [] } },
      error: null
    });

    const result = await sendRetailerCredentialsEmail(payload);

    expect(result.supabaseSent).toBe(false);
    expect(result.supabaseError).toMatch(/already has a login account/i);
  });

  it('still provisions when the cleanup helper is unavailable', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    supabase.rpc.mockRejectedValue(new Error('function not found'));
    signUp.mockResolvedValue({
      data: { user: { id: 'user-3', identities: [{ id: 'identity-3' }] } },
      error: null
    });

    const result = await sendRetailerCredentialsEmail(payload);

    expect(result.supabaseSent).toBe(true);
    expect(result.supabaseUserId).toBe('user-3');
    warn.mockRestore();
  });
});
