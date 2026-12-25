import { corsResponse, jsonResponse, requireCaller } from '../_shared/auth.ts'

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return corsResponse()
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  try {
    const caller = await requireCaller(request, ['system_admin', 'exam_officer', 'accounts_office', 'invigilator'], true)
    const { error } = await caller.admin.rpc('complete_password_change', { p_actor_id: caller.authUser.id })
    if (error) return jsonResponse({ error: error.message }, 400)
    return jsonResponse({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Password change could not be completed'
    const status = /not authorized|inactive|sign-in|temporary password/i.test(message) ? 403 : 400
    return jsonResponse({ error: message }, status)
  }
})
