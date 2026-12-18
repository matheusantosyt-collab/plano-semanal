import { useCallback, useEffect, useRef, useState } from 'react'
import { dayKey } from '../../../core/dates'
import { generateRoutineTasks } from '../../../core/routines'
import { rolloverTasks } from '../../../core/tasks'
import { emptyData, type AppData } from '../../../core/types'
import { useNow } from './useNow'

const SAVE_DEBOUNCE_MS = 400
const SAVE_RETRY_MS = 5000

export interface AppState {
  data: AppData
  update: (fn: (d: AppData) => AppData) => void
  loaded: boolean
  now: Date
  /** True while the last save failed (e.g. disk full); it keeps retrying. */
  saveError: boolean
}

export function useAppData(): AppState {
  const now = useNow()
  const [data, setData] = useState<AppData>(emptyData)
  const [loaded, setLoaded] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null)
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
    const tasks = rolloverTasks(current.tasks, today, current.goals)
    if (tasks.some((t, i) => t !== current.tasks[i])) update((d) => ({ ...d, tasks }))
    // Routines put their next week of tasks on the board.
    const routines = generateRoutineTasks(current.routines, today)
    if (routines.routines.some((r, i) => r !== current.routines[i])) {
      update((d) => {
        const fresh = generateRoutineTasks(d.routines, today)
        return { ...d, routines: fresh.routines, tasks: [...d.tasks, ...fresh.tasks] }
      })
    }
  }, [loaded, today, update])

  // Writes the latest data. A failed save keeps the edit dirty and retries, so nothing is silently dropped.
  const persist = useCallback(function persist(): Promise<void> {
    dirty.current = false
    return Promise.resolve(window.api.save(latest.current)).then(
      () => setSaveError(false),
      () => {
        dirty.current = true
        setSaveError(true)
        if (retry.current) clearTimeout(retry.current)
        retry.current = setTimeout(persist, SAVE_RETRY_MS)
      }
    )
  }, [])

  // Debounced save after every change.
  useEffect(() => {
    if (!dirty.current) return
    const id = setTimeout(() => void persist(), SAVE_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [data, persist])

  // Do not lose the last edit when the window goes away.
  useEffect(() => {
    const flush = (): void => {
      if (dirty.current) void persist()
    }
    window.addEventListener('pagehide', flush)
    // The main process asks for a last save before the app quits from the tray.
    const stopFlush = window.api.onFlushRequest?.(async () => {
      if (dirty.current) await persist()
    })
    return () => {
      window.removeEventListener('pagehide', flush)
      stopFlush?.()
      if (retry.current) clearTimeout(retry.current)
    }
  }, [persist])

  return { data, update, loaded, now, saveError }
}
