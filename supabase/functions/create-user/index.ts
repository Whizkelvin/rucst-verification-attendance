import { adminClient, corsResponse, jsonResponse, requireCaller } from '../_shared/auth.ts'

const roles = ['exam_officer', 'accounts_office', 'invigilator'] as const
type StaffRole = typeof roles[number]

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return corsResponse()
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  let createdUserId: string | null = null
  try {
    const caller = await requireCaller(request, ['system_admin', 'exam_officer'])
    const body = await request.json()
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const surname = typeof body.surname === 'string' ? body.surname.trim() : ''
    const otherNames = typeof body.otherNames === 'string' ? body.otherNames.trim() : ''
    const role = body.role as StaffRole
    const temporaryPassword = typeof body.temporaryPassword === 'string' ? body.temporaryPassword : ''

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return jsonResponse({ error: 'Enter a valid university email address' }, 400)
    }
    if (!surname || surname.length > 100 || !otherNames || otherNames.length > 150) {
      return jsonResponse({ error: 'Surname and other names are required and must be within the allowed length' }, 400)
    }
    if (!roles.includes(role)) return jsonResponse({ error: 'The requested staff role is not permitted' }, 400)
    if (caller.profile.role === 'exam_officer' && role !== 'accounts_office' && role !== 'invigilator') {
      return jsonResponse({ error: 'Exam Officers may create only Accounts Officers and Invigilators' }, 403)
    }
    if (temporaryPassword.length < 12 || temporaryPassword.length > 256) {
      return jsonResponse({ error: 'Temporary passwords must contain at least 12 characters' }, 400)
    }

    const { data: created, error: createError } = await caller.admin.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
    })
    if (createError || !created.user) {
      return jsonResponse({ error: createError?.message || 'The Auth account could not be created' }, 400)
    }
    createdUserId = created.user.id

    const { error: profileError } = await caller.admin.rpc('create_staff_profile', {
      p_actor_id: caller.authUser.id,
      p_user_id: createdUserId,
      p_email: email,
      p_surname: surname,
      p_other_names: otherNames,
      p_role: role,
    })
    if (profileError) {
      const { error: rollbackError } = await caller.admin.auth.admin.deleteUser(createdUserId)
      const detail = rollbackError
        ? ` Profile/audit creation failed and the new Auth account could not be rolled back: ${rollbackError.message}`
        : ' The incomplete Auth account was removed.'
      return jsonResponse({ error: `${profileError.message}.${detail}` }, 500)
    }

    createdUserId = null
    return jsonResponse({ success: true, message: 'Staff account created. Deliver the temporary password through a separate secure channel.' })
  } catch (error) {
    if (createdUserId) {
      const { error: rollbackError } = await adminClient().auth.admin.deleteUser(createdUserId)
      if (rollbackError) {
        const message = error instanceof Error ? error.message : 'Staff creation failed'
        return jsonResponse({ error: `${message}. Auth rollback also failed: ${rollbackError.message}` }, 500)
      }
    }
    const message = error instanceof Error ? error.message : 'Staff account could not be created'
    const status = /not authorized|inactive|sign-in|temporary password/i.test(message) ? 403 : 400
    return jsonResponse({ error: message }, status)
  }
})
