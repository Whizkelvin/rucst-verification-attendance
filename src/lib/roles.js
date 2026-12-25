export const ROLE_LABELS = {
  system_admin: 'System Admin',
  exam_officer: 'Exam Officer',
  accounts_office: 'Accounts Officer',
  invigilator: 'Invigilator',
}

export const rolePath = (role) => ({
  system_admin: '/admin',
  exam_officer: '/exam-officer',
  accounts_office: '/accounts',
  invigilator: '/invigilator',
})[role] ?? null

export const displayName = (profile) =>
  [profile?.other_names, profile?.surname].filter(Boolean).join(' ') || 'Staff member'

export const errorMessage = (error) => error?.message || 'Something went wrong. Please try again.'
