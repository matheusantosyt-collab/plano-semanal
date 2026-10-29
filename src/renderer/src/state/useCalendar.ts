import { useCallback, useEffect, useRef, useState } from 'react'
import type { CalendarSource } from '../../../core/types'

export type CalendarStatus = 'loading' | 'ok' | 'cached' | 'error'

export interface CalendarState {
  /** Raw .ics text of each followed calendar, by source id. */
  texts: Record<string, string>
  status: Record<string, CalendarStatus>
  errors: Record<string, string>
  /** Fetch every calendar again now. */
  refresh: () => void
}

const REFRESH_MS = 15 * 60_000

/** Strips Electron's "Error invoking remote method ..." wrapper so the user sees the real reason. */
const cleanError = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error))
    .replace(/^Error invoking remote method '[^']+': /, '')
    .replace(/^Error: /, '')

const without = <T,>(map: Record<string, T>, keep: Set<string>): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([id]) => keep.has(id)))

/** Keeps the followed calendars loaded: once per new calendar, every 15 minutes, and on demand. */
export function useCalendar(sources: CalendarSource[]): CalendarState {
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<Record<string, CalendarStatus>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const current = useRef(sources)
  const fetched = useRef(new Set<string>())
  current.current = sources

  const load = useCallback((list: CalendarSource[]) => {
    if (list.length === 0) return
    setStatus((prev) => ({
      ...prev,
      ...Object.fromEntries(list.map((s) => [s.id, prev[s.id] ?? 'loading']))
    }))
    for (const s of list) {
      fetched.current.add(`${s.id}|${s.url}`)
      const stillFollowed = (): boolean =>
        current.current.some((c) => c.id === s.id && c.url === s.url)
      Promise.resolve(window.api.fetchCalendar(s.url)).then(
        (result) => {
          if (!stillFollowed()) return
          setTexts((t) => ({ ...t, [s.id]: result.text }))
          setStatus((st) => ({ ...st, [s.id]: result.fromCache ? 'cached' : 'ok' }))
          setErrors((e) => without(e, new Set(Object.keys(e).filter((id) => id !== s.id))))
        },
        (error) => {
          if (!stillFollowed()) return
          setStatus((st) => ({ ...st, [s.id]: 'error' }))
          setErrors((e) => ({ ...e, [s.id]: cleanError(error) }))
        }
      )
    }
  }, [])

  // New or changed calendars load once; removed ones are forgotten.
  const key = sources.map((s) => `${s.id}|${s.url}`).join(',')
  useEffect(() => {
    const keep = new Set(current.current.map((s) => s.id))
    setTexts((t) => without(t, keep))
    setStatus((st) => without(st, keep))
    setErrors((e) => without(e, keep))
    load(current.current.filter((s) => !fetched.current.has(`${s.id}|${s.url}`)))
  }, [key, load])

  const refresh = useCallback(() => load(current.current), [load])

  useEffect(() => {
    const id = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(id)
  }, [refresh])

  return { texts, status, errors, refresh }
}
