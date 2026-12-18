import { useEffect, useRef } from 'react'
import {
  alertLevel,
  alertSummary,
  dueReminders,
  reminderText,
  shouldPlaySound,
  type AlertLevel,
  type Reminder,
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

function notifySystem(text: string): void {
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
): { level: AlertLevel; summary: ReturnType<typeof alertSummary>; reminder: string } {
  const level = alertLevel(tasks, now)
  const summary = alertSummary(tasks, now)
  const sound = useRef<SoundState>({ lastAt: null, countToday: 0 })
  const lastDay = useRef(dayKey(now))
  const text = summary.text
  const reminders = dueReminders(tasks, now)
  const reminder = reminderText(reminders)
  // Each deadline is reminded once; a changed hour (new `due`) is a new deadline.
  const reminded = useRef(new Set<string>())
  const keyOf = (r: Reminder): string => `${r.task.id}@${r.task.due}`
  const remindersKey = reminders.map(keyOf).join('|')

  useEffect(() => {
    const fresh = reminders.filter((r) => !reminded.current.has(keyOf(r)))
    if (fresh.length === 0) return
    for (const r of fresh) reminded.current.add(keyOf(r))
    if (settings.sound) playAlertSound()
    notifySystem(reminderText(fresh))
    // `reminders` is rebuilt every render; its key says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remindersKey, settings.sound])

  useEffect(() => {
    const day = dayKey(now)
    if (day !== lastDay.current) {
      lastDay.current = day
      sound.current = { ...sound.current, countToday: 0 }
    }
    if (!shouldPlaySound(sound.current, now.getTime(), level)) return
    sound.current = { lastAt: now.getTime(), countToday: sound.current.countToday + 1 }
    if (settings.sound) playAlertSound()
    notifySystem(text)
  }, [now, level, text, settings.sound])

  return { level, summary, reminder }
}
