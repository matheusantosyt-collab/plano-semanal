import { useEffect, useRef, useState } from 'react'

interface Props {
  value: string
  label: string
  className?: string
  /** Called with the typed text on Enter or when the field loses focus. */
  onCommit: (text: string) => void
  onCancel: () => void
}

/** A one-line field that replaces a text while it is edited. Esc gives up, Enter or leaving saves. */
export function InlineEdit({ value, label, className, onCommit, onCancel }: Props) {
  const [text, setText] = useState(value)
  const ref = useRef<HTMLInputElement>(null)
  const finished = useRef(false)

  useEffect(() => ref.current?.select(), [])

  const finish = (save: boolean): void => {
    if (finished.current) return
    finished.current = true
    if (save) onCommit(text)
    else onCancel()
  }

  return (
    <input
      ref={ref}
      autoFocus
      className={`inline-edit${className ? ` ${className}` : ''}`}
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(true)
        else if (e.key === 'Escape') {
          e.stopPropagation()
          finish(false)
        }
      }}
      onBlur={() => finish(true)}
    />
  )
}
