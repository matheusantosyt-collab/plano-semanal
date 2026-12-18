import { useEffect } from 'react'
import { Icon } from './Icon'

export const UNDO_MS = 6000

interface Props {
  title: string
  onUndo: () => void
  onDismiss: () => void
}

/** "Tarefa removida — Desfazer", for a few seconds. Ctrl+Z also undoes, outside text fields. */
export function UndoToast({ title, onUndo, onDismiss }: Props) {
  useEffect(() => {
    const id = setTimeout(onDismiss, UNDO_MS)
    const onKey = (e: KeyboardEvent): void => {
      if (!e.ctrlKey || e.key.toLowerCase() !== 'z') return
      // Inside a text field Ctrl+Z keeps undoing the typing.
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return
      e.preventDefault()
      onUndo()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(id)
      window.removeEventListener('keydown', onKey)
    }
  }, [onUndo, onDismiss])

  return (
    <div className="undo-toast" role="status">
      <span>
        Tarefa removida: <b>{title}</b>
      </span>
      <button className="undo-btn" onClick={onUndo}>
        <Icon name="undo" size={14} />
        Desfazer
      </button>
    </div>
  )
}
