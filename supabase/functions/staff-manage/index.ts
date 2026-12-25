import { corsResponse, jsonResponse, requireCaller } from '../_shared/auth.ts'

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return corsResponse()
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  try {
    const caller = await requireCaller(request, ['system_admin'])
    const body = await request.json()
    const userId = typeof body.userId === 'string' ? body.userId : ''
    const surname = typeof body.surname === 'string' ? body.surname.trim() : ''
    const otherNames = typeof body.otherNames === 'string' ? body.otherNames.trim() : ''
    const role = typeof body.role === 'string' ? body.role : ''
    const isActive = body.isActive

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      return jsonResponse({ error: 'A valid staff account is required' }, 400)
    }
    if (!surname || surname.length > 100 || !otherNames || otherNames.length > 150) {
      return jsonResponse({ error: 'Surname and other names are required and must be within the allowed length' }, 400)
    }
    if (!['exam_officer', 'accounts_office', 'invigilator'].includes(role)) {
      return jsonResponse({ error: 'System Admin roles cannot be assigned or managed here' }, 400)
    }
    if (typeof isActive !== 'boolean') return jsonResponse({ error: 'Account status must be true or false' }, 400)

    const { data, error } = await caller.admin.rpc('manage_staff_profile', {
      p_actor_id: caller.authUser.id,
      p_target_id: userId,
      p_surname: surname,
      p_other_names: otherNames,
      p_role: role,
      p_is_active: isActive,
    })
    if (error) return jsonResponse({ error: error.message }, /not authorized|required|cannot manage/i.test(error.message) ? 403 : 400)
    return jsonResponse({ success: true, message: data?.action === 'staff.suspended' ? 'Staff account suspended.' : data?.action === 'staff.reactivated' ? 'Staff account reactivated.' : 'Staff account updated.' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Staff account could not be updated'
    const status = /not authorized|inactive|sign-in|administrator/i.test(message) ? 403 : 400
    return jsonResponse({ error: message }, status)
  }
})
