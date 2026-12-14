import { createClient } from '@supabase/supabase-js'
import { isSecretKey } from '../lib/keys.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (key && isSecretKey(key)) {
  throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY contains a secret key. Use the publishable key.')
}

/** null when no server is configured: the app then offers the demo only. */
export const supabase = url && key ? createClient(url, key) : null
