/**
 * FORME DENIM — Browser Supabase Client
 * File: src/lib/supabaseClient.js
 *
 * Reusable Supabase client for client-side queries.
 * Uses ONLY public Vite environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).
 * Never exposes service_role credentials or server-side secrets to the browser.
 */

import { createClient } from '@supabase/supabase-js';
import { isSecretSupabaseKey, validateViteEnvCredentials } from './credentialGuard';

// Runtime defense-in-depth: validate all VITE_* credentials before client instantiation
validateViteEnvCredentials(import.meta.env);

// Retrieve client-side environment variables exposed by Vite
const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const rawSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Explicit development mock catalog mode flag.
 * Mock data is ONLY rendered when this is explicitly set to 'true'.
 * When false, the application strictly displays live database data, empty catalog, or error states.
 */
export const isMockModeEnabled = import.meta.env.VITE_ENABLE_MOCK_DATA === 'true';

/**
 * Validates environment parameters before client instantiation
 */
function validateCredentials(url, key) {
  if (!url || !key) {
    return {
      valid: false,
      reason: 'Environment variables VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be defined in .env.local',
    };
  }
  if (typeof url !== 'string' || typeof key !== 'string') {
    return {
      valid: false,
      reason: 'Supabase credentials must be strings',
    };
  }
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();

  if (!trimmedUrl || !trimmedKey) {
    return {
      valid: false,
      reason: 'Supabase credentials cannot be empty',
    };
  }
  if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
    return {
      valid: false,
      reason: 'VITE_SUPABASE_URL must begin with http:// or https://',
    };
  }
  if (trimmedUrl.includes('your-project-id') || trimmedKey.includes('...')) {
    return {
      valid: false,
      reason: 'Supabase credentials contain template placeholder values from .env.example',
    };
  }
  if (isSecretSupabaseKey(trimmedKey)) {
    throw new Error(
      '[SECURITY FATAL] A secret/service_role key was supplied to the browser client via VITE_SUPABASE_ANON_KEY. Only public publishable or anon keys are permitted in frontend code.'
    );
  }
  return { valid: true, url: trimmedUrl, key: trimmedKey };
}

// Perform initialization
let clientInstance = null;
let initializationError = null;

const validation = validateCredentials(rawSupabaseUrl, rawSupabaseAnonKey);

if (validation.valid) {
  try {
    clientInstance = createClient(validation.url, validation.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (err) {
    console.error('[FORME DENIM] Failed to initialize Supabase client:', err);
    initializationError = err.message || 'Supabase client initialization failed';
    clientInstance = null;
  }
} else {
  initializationError = validation.reason;
  clientInstance = null;
}

/**
 * isSupabaseConfigured accurately reflects SUCCESSFUL client initialization.
 * True ONLY when credentials are valid AND createClient initialized without error.
 */
export const isSupabaseConfigured = Boolean(clientInstance !== null && !initializationError);

/**
 * Returns the initialization error message, if any
 */
export const getInitializationError = () => initializationError;

/**
 * Validated Supabase project URL (or null if unconfigured/invalid), used for
 * project-scoped cart persistence without exposing raw credentials.
 */
export const supabaseProjectUrl = validation.valid ? validation.url : null;

/**
 * Exported client: either a verified SupabaseClient instance or null.
 * No proxy fallback is used. Callers must check `isSupabaseConfigured` or `supabase !== null`.
 */
export const supabase = clientInstance;
