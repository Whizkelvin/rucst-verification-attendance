import { createClient } from '@supabase/supabase-js'
import { previewSupabase } from './previewSupabase'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function requireSupabase() {
  if (import.meta.env.DEV && typeof window !== 'undefined' && /^\/preview\/[^/]+\/?$/.test(window.location.pathname)) {
    return previewSupabase
  }
  if (!supabase) {
    throw new Error('Supabase is not configured. Set the frontend environment variables and restart the app.')
  }
  return supabase
}
