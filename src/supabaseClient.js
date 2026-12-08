import { createClient } from '@supabase/supabase-js';

// Capture the auth redirect hash before supabase-js processes and clears it.
// This lets the UI explain expired recovery links instead of silently showing
// the request form.
const initialAuthHash =
  typeof window !== 'undefined' && typeof window.location?.hash === 'string'
    ? window.location.hash
    : '';

export const getInitialAuthHash = () => initialAuthHash;

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('your-project-id')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    })
  : null;
