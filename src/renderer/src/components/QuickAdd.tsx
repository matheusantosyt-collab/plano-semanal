import { useEffect, useRef, useState } from 'react'

interface Props {
  /** Day the date field starts on (and returns to when it changes). */
  day: string
  /** `time` is an optional `HH:MM`. */
  onAdd: (title: string, day: string, time?: string) => void
}

export function QuickAdd({ day, onAdd }: Props) {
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

  return (
    <div className="quick-add-row">
      <input
        ref={input}
        className="quick-add"
        placeholder="Nova tarefa (Ctrl+N)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          const title = text.trim()
          if (!title || !date) return
          onAdd(title, date, time || undefined)
          setText('')
          setTime('')
        }}
      />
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
