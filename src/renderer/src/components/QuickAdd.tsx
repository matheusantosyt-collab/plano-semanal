import { useEffect, useRef, useState } from 'react'
import { parseQuickAdd } from '../../../core/parse'
import { weekdaysLabel } from '../../../core/routines'

interface Props {
  /** Day the date field starts on (and returns to when it changes). */
  day: string
  /** Defaults to the current time. */
  now?: Date
  /** `time` is an optional `HH:MM`. */
  onAdd: (title: string, day: string, time?: string) => void
  /** A text such as "academia toda seg e qua 7h" makes a repeating task. */
  onAddRoutine?: (title: string, weekdays: number[], time?: string) => void
}

const short = (key: string): string => `${key.slice(8)}/${key.slice(5, 7)}`

export function QuickAdd({ day, now = new Date(), onAdd, onAddRoutine }: Props) {
  const [text, setText] = useState('')
  const [date, setDate] = useState(day)
  const [time, setTime] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => setDate(day), [day])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // What the text says about the date, shown before Enter so there are no surprises.
  const parsed = parseQuickAdd(text, now)
  const read = parsed.repeat
    ? `repete ${weekdaysLabel(parsed.repeat)}${parsed.time ? ` · ${parsed.time}` : ''}`
    : parsed.day || parsed.time
      ? `${parsed.day ? short(parsed.day) : short(date)}${parsed.time ? ` · ${parsed.time}` : ''}`
      : ''

  return (
    <div className="quick-add-row">
      <div className="quick-add-wrap">
        <input
          ref={input}
          className="quick-add"
          placeholder="Nova tarefa — ex.: dentista amanhã 14h (Ctrl+N)"
          aria-label="Nova tarefa"
          aria-describedby={read ? 'quick-add-read' : undefined}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            const p = parseQuickAdd(text, now)
            if (!p.title.trim()) return
            if (p.repeat && onAddRoutine) onAddRoutine(p.title, p.repeat, p.time ?? (time || undefined))
            else {
              const target = p.day ?? date
              if (!target) return
              onAdd(p.title, target, p.time ?? (time || undefined))
            }
            setText('')
            setTime('')
          }}
        />
        {read && (
          <span id="quick-add-read" className="quick-add-read" aria-live="polite">
            {read}
          </span>
        )}
      </div>
      <input
        className="quick-date"
        type="date"
        aria-label="Dia da tarefa"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <input
        className="quick-date"
        type="time"
        aria-label="Hora (opcional)"
        value={time}
        onChange={(e) => setTime(e.target.value)}
      />
    </div>
  )
}
