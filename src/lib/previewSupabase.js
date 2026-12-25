const now = Date.now()
const timestamp = (offsetMinutes = 0) => new Date(now + offsetMinutes * 60_000).toISOString()

const students = [
  { id: 'preview-student-1', surname: 'Mensah', other_names: 'Ama Serwaa', programme: 'Computer Science', created_at: timestamp(-120) },
  { id: 'preview-student-2', surname: 'Owusu', other_names: 'Kwame Kofi', programme: 'Information Technology', created_at: timestamp(-90) },
  { id: 'preview-student-3', surname: 'Boateng', other_names: 'Esi Abena', programme: 'Computer Science', created_at: timestamp(-60) },
]

const exams = [
  { id: 'preview-exam-1', course_name: 'Database Systems', course_code: 'CSC 304', level: '300', exam_date: timestamp(1440), lecturer_name: 'Dr. K. Asante', duration_minutes: 180, semester: 'First Semester 2026/27', status: 'scheduled' },
  { id: 'preview-exam-2', course_name: 'Web Application Development', course_code: 'IT 312', level: '300', exam_date: timestamp(2880), lecturer_name: 'Mrs. E. Addo', duration_minutes: 120, semester: 'First Semester 2026/27', status: 'in_progress' },
]

const candidates = [
  { id: 'preview-candidate-1', student_id: 'DEMO-CS-0001', eligible_student_id: students[0].id, approved_at: timestamp(-50), student: students[0] },
  { id: 'preview-candidate-2', student_id: 'DEMO-IT-0002', eligible_student_id: students[1].id, approved_at: timestamp(-40), student: students[1] },
]

const staff = [
  { id: 'preview-admin', surname: 'Demo', other_names: 'Alex Admin', email: 'system_admin@preview.local', role: 'system_admin', must_change_password: false, is_active: true, created_at: timestamp(-500) },
  { id: 'preview-officer', surname: 'Demo', other_names: 'Morgan Officer', email: 'exam_officer@preview.local', role: 'exam_officer', must_change_password: false, is_active: true, created_at: timestamp(-400) },
  { id: 'preview-accounts', surname: 'Demo', other_names: 'Riley Accounts', email: 'accounts_office@preview.local', role: 'accounts_office', must_change_password: true, is_active: true, created_at: timestamp(-300) },
  { id: 'preview-invigilator', surname: 'Demo', other_names: 'Jordan Invigilator', email: 'invigilator@preview.local', role: 'invigilator', must_change_password: false, is_active: false, created_at: timestamp(-200) },
]

const attendance = [
  {
    id: 'preview-attendance-1',
    exam_id: exams[0].id,
    candidate_id: candidates[0].id,
    status: 'present',
    booklet_serial: 'BK-DEMO-014',
    marked_at: timestamp(-15),
    exam: exams[0],
    candidate: candidates[0],
    marker: { surname: 'Demo', other_names: 'Jordan Invigilator' },
  },
]

const tables = {
  eligible_students: students,
  exam_candidates: candidates,
  exams,
  exam_attendance: attendance,
  users: staff,
  audit_logs: [
    { id: 'preview-audit-1', actor_name: 'Morgan Officer', actor_role: 'exam_officer', action: 'exam.created', entity_type: 'exam', entity_id: exams[0].id, details: {}, created_at: timestamp(-35) },
    { id: 'preview-audit-2', actor_name: 'Riley Accounts', actor_role: 'accounts_office', action: 'student.created', entity_type: 'eligible_student', entity_id: students[0].id, details: {}, created_at: timestamp(-20) },
  ],
}

class PreviewQuery {
  constructor(table) {
    this.table = table
    this.filters = []
    this.orders = []
    this.maximum = Infinity
    this.operation = ''
  }

  select() { return this }
  order(column, options = {}) { this.orders.push({ column, ascending: options.ascending !== false }); return this }
  eq(column, value) { this.filters.push((row) => row[column] === value); return this }
  in(column, values) { this.filters.push((row) => values.includes(row[column])); return this }
  limit(value) { this.maximum = value; return this }
  maybeSingle() { return Promise.resolve({ data: this.execute().data[0] || null, error: null }) }
  insert() { this.operation = 'insert'; return this }
  update() { this.operation = 'update'; return this }
  delete() { this.operation = 'delete'; return this }

  execute() {
    if (this.operation) return { data: null, error: { message: 'Preview mode: changes are disabled and were not saved.' } }
    let rows = [...(tables[this.table] || [])]
    this.filters.forEach((filter) => { rows = rows.filter(filter) })
    this.orders.forEach(({ column, ascending }) => {
      rows.sort((a, b) => {
        const left = a[column]
        const right = b[column]
        if (left === right) return 0
        if (left == null) return ascending ? -1 : 1
        if (right == null) return ascending ? 1 : -1
        return (left < right ? -1 : 1) * (ascending ? 1 : -1)
      })
    })
    return { data: JSON.parse(JSON.stringify(rows.slice(0, this.maximum))), error: null }
  }

  then(onFulfilled, onRejected) {
    return Promise.resolve(this.execute()).then(onFulfilled, onRejected)
  }
}

export const previewSupabase = {
  from(table) {
    return new PreviewQuery(table)
  },
  rpc(name, args = {}) {
    if (name === 'get_invigilator_attendance') {
      const rows = attendance.filter((row) => !args.p_exam_id || row.exam_id === args.p_exam_id)
      return Promise.resolve({ data: JSON.parse(JSON.stringify(rows)), error: null })
    }
    return Promise.resolve({ data: null, error: { message: 'Preview mode: verification and attendance changes are disabled.' } })
  },
  functions: {
    invoke: async () => ({ data: { error: 'Preview mode: staff changes are disabled and were not saved.' }, error: null }),
  },
  auth: {
    signOut: async () => ({ error: null }),
  },
}
