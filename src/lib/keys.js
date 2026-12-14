/** True for Supabase keys that must never reach the browser. */
export function isSecretKey(key = '') {
  if (key.startsWith('sb_secret_')) return true
  const [, payload] = key.split('.')
  if (!payload) return false
  try {
    // Legacy keys are JWTs that carry their role.
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'
  } catch {
    return false
  }
}
