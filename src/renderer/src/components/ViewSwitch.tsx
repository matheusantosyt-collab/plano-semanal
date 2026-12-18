import { useEffect } from 'react'

export type View = 'week' | 'today' | 'history'

interface Props {
  view: View
  onChange: (view: View) => void
}

export function ViewSwitch({ view, onChange }: Props) {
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
      <button className="nav-btn" aria-pressed={view === 'week'} onClick={() => onChange('week')}>
        Semana
      </button>
      <button className="nav-btn" aria-pressed={view === 'today'} onClick={() => onChange('today')}>
        Hoje
      </button>
      <button
        className="nav-btn"
        aria-pressed={view === 'history'}
        onClick={() => onChange('history')}
      >
        Histórico
      </button>
    </div>
  )
}
