import { useEffect, useRef } from 'react'
import type { View } from '../components/ViewSwitch'

interface Handlers {
  setView: (view: View) => void
  onPrevWeek: () => void
  onNextWeek: () => void
  onThisWeek: () => void
  onSearch: () => void
  onTriage: () => void
  onHelp: () => void
  /** Order of the views for Ctrl+1…4. */
  views: View[]
}

const inField = (e: KeyboardEvent): boolean =>
  !!(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')

/** App-wide keys. Ctrl+N, Ctrl+H and Ctrl+Z live with their own components. */
export function useShortcuts(handlers: Handlers): void {
  const h = useRef(handlers)
  useEffect(() => {
    h.current = handlers
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const k = h.current
      if (e.key === 'F1') {
        e.preventDefault()
        k.onHelp()
        return
      }
      if (!e.ctrlKey || e.altKey) return
      const n = Number(e.key)
      if (!e.shiftKey && n >= 1 && n <= k.views.length) {
        e.preventDefault()
        k.setView(k.views[n - 1])
      } else if (!e.shiftKey && e.key === '0') {
        e.preventDefault()
        k.setView('week')
        k.onThisWeek()
      } else if (!e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !inField(e)) {
        // In a text field Ctrl+arrows move the cursor by word.
        e.preventDefault()
        if (e.key === 'ArrowLeft') k.onPrevWeek()
        else k.onNextWeek()
      } else if (!e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        k.onSearch()
      } else if (e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        k.onTriage()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
