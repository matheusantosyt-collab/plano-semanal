import { useEffect, useRef, useState } from 'react'

const MENU_WIDTH = 260
const MENU_HEIGHT = 168
const EDGE = 8

/** Keeps the menu fully on screen when the click lands near the right or bottom edge. */
export function clampMenuPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportW: number,
  viewportH: number
): { left: number; top: number } {
  return {
    left: Math.max(EDGE, Math.min(x, viewportW - width - EDGE)),
    top: Math.max(EDGE, Math.min(y, viewportH - height - EDGE))
  }
}

interface Props {
  day: string
  /** Shown in the heading, e.g. "Sex 30". */
  label: string
  x: number
  y: number
  /** `time` is an optional `HH:MM`. */
  onAdd: (title: string, day: string, time?: string) => void
  onClose: () => void
}

/** The small form that opens where you right-click a day. */
export function DayMenu({ day, label, x, y, onAdd, onClose }: Props) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    const onOutside = (e: MouseEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) onClose()
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onOutside)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onOutside)
    }
  }, [onClose])

  const submit = (): void => {
    const text = title.trim()
    if (!text) return
    onAdd(text, day, time || undefined)
    onClose()
  }

  const { left, top } = clampMenuPosition(
    x,
    y,
    MENU_WIDTH,
    MENU_HEIGHT,
    window.innerWidth,
    window.innerHeight
  )

  return (
    <div
      ref={root}
      className="day-menu"
      role="dialog"
      aria-label={`Nova tarefa em ${label}`}
      style={{ left, top }}
    >
      <p className="day-menu-title">Nova tarefa · {label}</p>
      <input
        autoFocus
        className="day-menu-input"
        placeholder="Título da tarefa"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
      />
      <div className="day-menu-row">
        <input
          type="time"
          className="day-menu-input"
          aria-label="Hora do prazo (opcional)"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <button className="day-menu-add" onClick={submit}>
          Adicionar
        </button>
      </div>
    </div>
  )
}
