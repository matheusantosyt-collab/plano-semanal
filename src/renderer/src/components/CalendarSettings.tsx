import { useEffect, useRef, useState } from 'react'
import { normalizeCalendarUrl } from '../../../core/calendarUrl'
import type { CalendarSource } from '../../../core/types'
import type { CalendarStatus } from '../state/useCalendar'
import { Icon } from './Icon'

interface Props {
  sources: CalendarSource[]
  status: Record<string, CalendarStatus>
  errors: Record<string, string>
  onAdd: (name: string, url: string) => void
  onRemove: (id: string) => void
  onRefresh: () => void
}

const STATUS_TEXT: Record<CalendarStatus, string> = {
  loading: 'Carregando…',
  ok: 'Atualizado',
  cached: 'Sem conexão: usando a última cópia',
  error: 'Não foi possível carregar'
}

export function CalendarSettings({ sources, status, errors, onAdd, onRemove, onRefresh }: Props) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onOutside = (e: MouseEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onOutside)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onOutside)
    }
  }, [open])

  const add = (): void => {
    const clean = normalizeCalendarUrl(url)
    if (!clean) {
      setError('Endereço inválido. Use o link público do calendário, começando com https:// ou webcal://.')
      return
    }
    onAdd(name.trim() || 'Calendário', clean)
    setName('')
    setUrl('')
    setError('')
  }

  return (
    <div className="settings" ref={root}>
      <button
        className="icon-action"
        aria-label="Calendários"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="calendar" />
      </button>
      {open && (
        <div className="settings-panel calendar-panel" role="dialog" aria-label="Calendários">
          <p className="calendar-help">
            Veja seus compromissos ao lado das tarefas. No Google Agenda: Configurações, escolha o
            calendário, Integrar agenda, e copie o Endereço secreto no formato iCal. Os eventos só
            são lidos; nada é alterado no seu calendário.
          </p>

          {sources.length > 0 && (
            <ul className="calendar-list">
              {sources.map((s) => (
                <li key={s.id} className="calendar-item">
                  <div>
                    <b>{s.name}</b>
                    <small className={status[s.id] === 'error' ? 'calendar-error' : undefined}>
                      {STATUS_TEXT[status[s.id] ?? 'loading']}
                      {status[s.id] === 'error' && errors[s.id] ? `: ${errors[s.id]}` : ''}
                    </small>
                  </div>
                  <button
                    className="icon-btn"
                    aria-label={`Remover calendário ${s.name}`}
                    onClick={() => onRemove(s.id)}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="calendar-form">
            <input
              aria-label="Nome do calendário"
              placeholder="Nome (ex.: Trabalho)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              aria-label="Endereço iCal (.ics)"
              placeholder="https://… ou webcal://…"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setError('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && add()}
            />
            {error && (
              <p className="calendar-error" role="alert">
                {error}
              </p>
            )}
            <div className="calendar-actions">
              <button className="day-menu-add" onClick={add}>
                Adicionar calendário
              </button>
              {sources.length > 0 && (
                <button className="nav-btn" onClick={onRefresh}>
                  Atualizar agora
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
