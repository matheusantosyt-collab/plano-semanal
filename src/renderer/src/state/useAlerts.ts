import { useEffect, useRef } from 'react'
import {
  alertLevel,
  alertSummary,
  shouldPlaySound,
  type AlertLevel,
  type SoundState
} from '../../../core/alerts'
import { dayKey } from '../../../core/dates'
import type { Settings, Task } from '../../../core/types'
import alertUrl from '../assets/alert.wav'

function playAlertSound(): void {
  try {
    void new Audio(alertUrl).play().catch(() => {})
  } catch {
    // Autoplay can be blocked; the visual alerts still work.
  }
}

function notifyOverdue(text: string): void {
  try {
    void Promise.resolve(window.api.notify('Plano Semanal', text)).catch(() => {})
  } catch {
    // System notifications may be unavailable or denied.
  }
}

export function useAlerts(
  tasks: Task[],
  now: Date,
  settings: Settings
): { level: AlertLevel; summary: ReturnType<typeof alertSummary> } {
  const level = alertLevel(tasks, now)
  const summary = alertSummary(tasks, now)
  const sound = useRef<SoundState>({ lastAt: null, countToday: 0 })
  const lastDay = useRef(dayKey(now))
  const text = summary.text

  useEffect(() => {
    const day = dayKey(now)
    if (day !== lastDay.current) {
      lastDay.current = day
      sound.current = { ...sound.current, countToday: 0 }
    }
    if (!shouldPlaySound(sound.current, now.getTime(), level)) return
    sound.current = { lastAt: now.getTime(), countToday: sound.current.countToday + 1 }
    if (settings.sound) playAlertSound()
    notifyOverdue(text)
  }, [now, level, text, settings.sound])

  return { level, summary }
}
