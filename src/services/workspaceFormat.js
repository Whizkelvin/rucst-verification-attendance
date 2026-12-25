import { errorMessage } from '../lib/roles'

export const localTimestamp = (value) => value ? new Date(value).toLocaleString() : '\u2014'
export const fullName = (student) => [student?.other_names, student?.surname].filter(Boolean).join(' ')

export async function edgeErrorMessage(error) {
  const response = error?.context
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json()
      if (typeof body.error === 'string') return body.error
    } catch {
      return errorMessage(error)
    }
  }
  return errorMessage(error)
}
