import { requireSupabase } from '../lib/supabase'

const supabase = () => requireSupabase()

function firstRow(data) {
  if (Array.isArray(data)) return data[0] ?? null
  return data ?? null
}

/**
 * Verify a student's identity against the approved candidate list for an exam.
 * RPC: verify_exam_candidate(p_exam_id, p_student_id, p_surname, p_other_names)
 * Returns: { data: { valid, student_id, surname, other_names, programme, message? } | null, error }
 */
export async function verifyExamCandidate({ examId, studentId, surname, otherNames }) {
  const { data, error } = await supabase().rpc('verify_exam_candidate', {
    p_exam_id: examId,
    p_student_id: studentId,
    p_surname: surname,
    p_other_names: otherNames,
  })
  if (error) return { data: null, error }
  return { data: firstRow(data), error: null }
}

/**
 * Record attendance. The RPC re-verifies identity server-side before inserting.
 * RPC: record_exam_attendance(p_exam_id, p_student_id, p_surname, p_other_names, p_status, p_booklet_serial)
 * Returns: { data: { student_id, status, attendance_id } | { error } | null, error }
 */
export async function recordExamAttendance({ examId, studentId, surname, otherNames, status, bookletSerial }) {
  const { data, error } = await supabase().rpc('record_exam_attendance', {
    p_exam_id: examId,
    p_student_id: studentId,
    p_surname: surname,
    p_other_names: otherNames,
    p_status: status,
    p_booklet_serial: bookletSerial ?? null,
  })
  if (error) return { data: null, error }
  return { data: firstRow(data), error: null }
}

/**
 * Recent attendance marked by the current invigilator, optionally for one exam.
 * RPC: get_invigilator_attendance(p_exam_id)
 * Returns: { data: [{ id, course_code, course_name, student_id, surname, other_names, programme, status, booklet_serial, marked_at }], error }
 */
export async function getInvigilatorAttendance(examId) {
  const { data, error } = await supabase().rpc('get_invigilator_attendance', {
    p_exam_id: examId || null,
  })
  if (error) return { data: null, error }

  const rows = Array.isArray(data) ? data : []

  // Normalize: if the RPC returns flat rows (expected), this is a no-op.
  // If it returns nested objects from PostgREST embeds, flatten them.
  const flattened = rows.map((row) => ({
    id: row.id,
    course_code: row.course_code ?? row.exam?.course_code ?? null,
    course_name: row.course_name ?? row.exam?.course_name ?? null,
    student_id: row.student_id ?? row.candidate?.student_id ?? null,
    surname:
      row.surname ??
      row.candidate?.student?.surname ??
      row.candidate?.student?.eligible_students?.surname ??
      null,
    other_names:
      row.other_names ??
      row.candidate?.student?.other_names ??
      row.candidate?.student?.eligible_students?.other_names ??
      null,
    programme:
      row.programme ??
      row.candidate?.student?.programme ??
      row.candidate?.student?.eligible_students?.programme ??
      null,
    status: row.status ?? null,
    booklet_serial: row.booklet_serial ?? null,
    marked_at: row.marked_at ?? null,
  }))

  return { data: flattened, error: null }
}