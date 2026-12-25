import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { rolePath } from '../lib/roles'

const EXAM_OFFICER_SECTIONS = [
  ['students', 'Student IDs'],
  ['sessions', 'Exam sessions'],
  ['staff', 'Staff accounts'],
  ['exports', 'CSV exports'],
]

export function Sidebar() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const basePath = rolePath(profile?.role) || '/unauthorized'
  const onExamOfficerPage = location.pathname === basePath && profile?.role === 'exam_officer'

  const scrollToSection = (id) => {
    if (onExamOfficerPage) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      // Navigate to the Exam Officer page, then scroll after it mounts
      navigate(basePath)
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 150)
    }
  }

  return (
    <aside className="...">
      <button
        type="button"
        onClick={() => navigate(basePath)}
        className="..."
      >
        Overview
      </button>

      {profile?.role === 'exam_officer' &&
        EXAM_OFFICER_SECTIONS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => scrollToSection(id)}
            className="..."
          >
            {label}
          </button>
        ))}
    </aside>
  )
}