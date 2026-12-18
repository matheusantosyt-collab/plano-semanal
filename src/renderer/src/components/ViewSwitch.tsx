import { useEffect } from 'react'

export type View = 'week' | 'month' | 'agenda' | 'today' | 'inbox' | 'history'

interface Props {
  view: View
  onChange: (view: View) => void
  /** Items waiting in "one day", shown as a count on its tab. */
  inboxCount?: number
}

const VIEWS: Array<{ id: View; label: string }> = [
  { id: 'week', label: 'Semana' },
  { id: 'month', label: 'Mês' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'today', label: 'Hoje' },
  { id: 'inbox', label: 'Um dia' },
  { id: 'history', label: 'Histórico' }
]

export function ViewSwitch({ view, onChange, inboxCount = 0 }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.key.toLowerCase() === 'h') {
        e.preventDefault()
        onChange(view === 'week' ? 'today' : 'week')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, onChange])

  return (
    <div className="view-switch" role="group" aria-label="Visão">
      {VIEWS.map(({ id, label }) => (
        <button key={id} className="nav-btn" aria-pressed={view === id} onClick={() => onChange(id)}>
          {label}
          {id === 'inbox' && inboxCount > 0 && <span className="view-count">{inboxCount}</span>}
        </button>
      ))}
    </div>
  )
}
