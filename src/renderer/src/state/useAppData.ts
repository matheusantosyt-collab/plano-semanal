import { useCallback, useEffect, useRef, useState } from 'react'
import { dayKey } from '../../../core/dates'
import { rolloverTasks } from '../../../core/tasks'
import { emptyData, type AppData } from '../../../core/types'
import { useNow } from './useNow'

const SAVE_DEBOUNCE_MS = 400

export interface AppState {
  data: AppData
  update: (fn: (d: AppData) => AppData) => void
  loaded: boolean
  now: Date
}

export function useAppData(): AppState {
  const now = useNow()
  const [data, setData] = useState<AppData>(emptyData)
  const [loaded, setLoaded] = useState(false)
  const latest = useRef(data)
  const dirty = useRef(false)
  latest.current = data

  useEffect(() => {
    let cancelled = false
    window.api.load().then((d) => {
      if (cancelled) return
      latest.current = d
      setData(d)
      setLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const update = useCallback((fn: (d: AppData) => AppData) => {
    dirty.current = true
    setData((d) => {
      const next = fn(d)
      latest.current = next
      return next
    })
  }, [])

  // Unfinished tasks from earlier days move to today; runs at startup and when the day changes.
  const today = dayKey(now)
  useEffect(() => {
    if (!loaded) return
    const current = latest.current
    const tasks = rolloverTasks(current.tasks, today)
    if (tasks.some((t, i) => t !== current.tasks[i])) update((d) => ({ ...d, tasks }))
  }, [loaded, today, update])

  // Debounced save after every change.
  useEffect(() => {
    if (!dirty.current) return
    const id = setTimeout(() => {
      dirty.current = false
      void window.api.save(latest.current)
    }, SAVE_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [data])

  // Do not lose the last edit when the window goes away.
  useEffect(() => {
    const flush = (): void => {
      if (!dirty.current) return
      dirty.current = false
      void window.api.save(latest.current)
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  return { data, update, loaded, now }
}
