/**
 * FORME DENIM — Credential & Environment Security Guard
 * File: src/lib/credentialGuard.js
 *
 * Pure, dependency-free security helpers used both at build/dev-server startup
 * (vite.config.js) and at runtime (src/lib/supabaseClient.js).
 *
 * Rejects:
 * - Modern Supabase secret keys (sb_secret_...)
 * - Legacy Supabase service_role JWTs (payload.role === 'service_role')
 * - Suspicious secret-bearing VITE_* environment variable names
 *
 * Never prints or logs actual credential values.
 */

const FORBIDDEN_VITE_NAME_PATTERNS = [
  'SERVICE_ROLE',
  'SERVICE_KEY',
  'MERCHANT_SECRET',
  'PRIVATE_KEY',
  'SB_SECRET',
  'SECRET',
];

/**
 * Decodes a base64url string into UTF-8 text in both Node.js and browser environments.
 */
function decodeBase64Url(segment) {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(padded, 'base64').toString('utf8');
  }
  if (typeof atob === 'function') {
    return atob(padded);
  }
  return '';
}

/**
 * Returns true if a credential value is a Supabase secret/service_role key
 * that must never be exposed in browser/client code.
 *
 * Accepts legitimate public keys:
 * - Modern publishable keys (sb_publishable_...)
 * - Legacy anon JWTs (payload.role === 'anon')
 */
export function isSecretSupabaseKey(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();

  // Modern Supabase secret key format
  if (lower.startsWith('sb_secret_')) {
    return true;
  }

  // Literal service_role marker
  if (lower.includes('service_role')) {
    return true;
  }

  // Legacy JWT check: inspect payload.role
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const payloadJson = decodeBase64Url(parts[1]);
      if (payloadJson) {
        const payload = JSON.parse(payloadJson);
        if (payload && typeof payload.role === 'string' && payload.role.toLowerCase() === 'service_role') {
          return true;
        }
      }
    } catch {
      // Non-JSON JWT segment; fall through
    }
  }

  return false;
}

/**
 * Validates all VITE_* environment variables in an env dictionary.
 * Throws a descriptive error (without printing any credential values) if a
 * secret variable name or secret key value is detected.
 */
export function validateViteEnvCredentials(env) {
  if (!env || typeof env !== 'object') return;

  for (const key of Object.keys(env)) {
    if (!key.startsWith('VITE_')) continue;

    const upperKey = key.toUpperCase();
    for (const pattern of FORBIDDEN_VITE_NAME_PATTERNS) {
      if (upperKey.includes(pattern)) {
        throw new Error(
          `\n\n=======================================================\n` +
          `[SECURITY FATAL] Forbidden secret key name exposed via browser variable: "${key}".\n` +
          `Backend secrets (service_role keys, sb_secret keys, merchant secrets) must NEVER be prefixed with VITE_!\n` +
          `=======================================================\n`
        );
      }
    }

    const value = env[key];
    if (isSecretSupabaseKey(value)) {
      throw new Error(
        `\n\n=======================================================\n` +
        `[SECURITY FATAL] A secret/service_role Supabase key was detected in browser variable "${key}"!\n` +
        `Only public publishable (sb_publishable_...) or anon keys are permitted in frontend code.\n` +
        `=======================================================\n`
      );
    }
  }
}
