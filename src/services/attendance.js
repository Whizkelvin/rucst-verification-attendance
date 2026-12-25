import { requireSupabase } from '../lib/supabase'

export function verifyExamCandidate({ examId, studentId, surname, otherNames }) {
  return requireSupabase().rpc('verify_exam_candidate', {
    p_exam_id: examId,
    p_student_id: studentId,
    p_surname: surname,
    p_other_names: otherNames,
  })
}

export function recordExamAttendance({ examId, studentId, surname, otherNames, status, bookletSerial }) {
  return requireSupabase().rpc('record_exam_attendance', {
    p_exam_id: examId,
    p_student_id: studentId,
    p_surname: surname,
    p_other_names: otherNames,
    p_status: status,
    p_booklet_serial: bookletSerial,
  })
}

export function getInvigilatorAttendance(examId) {
  return requireSupabase().rpc('get_invigilator_attendance', { p_exam_id: examId || null })
}
