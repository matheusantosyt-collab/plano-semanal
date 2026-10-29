import { useEffect, useRef, useState } from 'react'

interface Props {
  day: string
  onAdd: (title: string, day: string) => void
}

export function QuickAdd({ day, onAdd }: Props) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)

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
    <input
      ref={input}
      className="quick-add"
      placeholder="Nova tarefa para hoje (Ctrl+N)"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return
        const title = text.trim()
        if (!title) return
        onAdd(title, day)
        setText('')
      }}
    />
  )
}
