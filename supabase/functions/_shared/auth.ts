import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2'

export type StaffProfile = {
  id: string
  surname: string
  other_names: string
  email: string
  role: 'system_admin' | 'exam_officer' | 'accounts_office' | 'invigilator'
  must_change_password: boolean
  is_active: boolean
}

export type VerifiedCaller = { authUser: User; profile: StaffProfile; admin: SupabaseClient }

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}

export function corsResponse() {
  return new Response('ok', { headers: corsHeaders })
}

export function adminClient() {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) throw new Error('Supabase function secrets are not configured')
  return createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
}

export async function requireCaller(
  request: Request,
  allowedRoles: StaffProfile['role'][],
  allowPasswordChangePending = false,
): Promise<VerifiedCaller> {
  const authorization = request.headers.get('Authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) throw new Error('A valid staff sign-in is required')

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  if (!url || !anonKey) throw new Error('Supabase function secrets are not configured')

  const verifier = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data: { user }, error: authError } = await verifier.auth.getUser(token)
  if (authError || !user) throw new Error('The staff sign-in could not be verified')

  const admin = adminClient()
  const { data: profile, error: profileError } = await admin
    .from('users')
    .select('id,surname,other_names,email,role,must_change_password,is_active')
    .eq('id', user.id)
    .maybeSingle()
  if (profileError) throw new Error(`Could not verify the staff profile: ${profileError.message}`)
  if (!profile || !profile.is_active) throw new Error('This staff account is inactive or unauthorized')
  if (profile.must_change_password && !allowPasswordChangePending) {
    throw new Error('Change the temporary password before using staff management')
  }
  if (!allowedRoles.includes(profile.role)) throw new Error('You are not authorized to perform this action')
  return { authUser: user, profile: profile as StaffProfile, admin }
}

export function requestError(error: unknown) {
  const message = error instanceof Error ? error.message : 'The request could not be completed'
  const status = /sign-in|unauthorized|authorized|temporary password|inactive/i.test(message) ? 403 : 400
  return jsonResponse({ error: message }, status)
}
