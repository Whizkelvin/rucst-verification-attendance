import { requireSupabase } from '../lib/supabase'

const supabase = () => requireSupabase()

function firstRow(data) {
  if (Array.isArray(data)) return data[0] ?? null
  return data ?? null
}

/**
 * Verify a student's identity by official student ID only.
 * RPC: verify_exam_candidate(p_student_id)
 */
export async function verifyExamCandidate({ studentId }) {
  const { data, error } = await supabase().rpc('verify_exam_candidate', {
    p_student_id: studentId,
  })
  if (error) return { data: null, error }
  return { data: firstRow(data), error: null }
}

/**
 * Record attendance for a verified student in a specific exam session.
 * RPC: record_exam_attendance(p_exam_id, p_student_id, p_status, p_booklet_serial)
 */
export async function recordExamAttendance({ examId, studentId, status, bookletSerial }) {
  const { data, error } = await supabase().rpc('record_exam_attendance', {
    p_exam_id: examId,
    p_student_id: studentId,
    p_status: status,
    p_booklet_serial: bookletSerial ?? null,
  })
  if (error) return { data: null, error }
  return { data: firstRow(data), error: null }
}

/**
 * Recent attendance marked by the current invigilator, optionally for one exam.
 * RPC: get_invigilator_attendance(p_exam_id)
 */
export async function getInvigilatorAttendance(examId) {
  const { data, error } = await supabase().rpc('get_invigilator_attendance', {
    p_exam_id: examId || null,
  })
  if (error) return { data: null, error }
  return { data: Array.isArray(data) ? data : [], error: null }
}

/**
 * Approved student IDs (global, not tied to an exam), optionally filtered by programme.
 */
export async function getApprovedCandidates({ programme } = {}) {
  const { data, error } = await supabase()
    .from('exam_candidates')
    .select(`
      id,
      student_id,
      eligible_student_id,
      student:eligible_students!exam_candidates_eligible_student_id_fkey(
        id, surname, other_names, programme
      )
    `)
    .order('student_id')
  if (error) return { data: null, error }

  const rows = (data || []).map((row) => ({
    id: row.id,
    student_id: row.student_id,
    surname: row.student?.surname ?? null,
    other_names: row.student?.other_names ?? null,
    programme: row.student?.programme ?? null,
  }))

  const filtered = programme ? rows.filter((row) => row.programme === programme) : rows
  return { data: filtered, error: null }
}