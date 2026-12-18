import { deadlineStatus } from './deadline'
import type { Task } from './types'

export type AlertLevel = 0 | 1 | 2 | 3

export const SOUND_INTERVAL_MS = 15 * 60_000
export const SOUND_MAX_PER_DAY = 8

export interface SoundState {
  lastAt: number | null
  countToday: number
}

export function alertLevel(tasks: Task[], now: Date): AlertLevel {
  let level: AlertLevel = 0
  for (const task of tasks) {
    const l = deadlineStatus(task, now).level
    if (l === 'overdue') return 3
    if (l === 'today') level = 2
    else if (l === 'soon' && level < 1) level = 1
  }
  return level
}

export function alertSummary(
  tasks: Task[],
  now: Date
): { overdue: number; today: number; text: string } {
  let overdue = 0
  let today = 0
  for (const task of tasks) {
    const l = deadlineStatus(task, now).level
    if (l === 'overdue') overdue++
    else if (l === 'today') today++
  }
  let text = ''
  if (overdue > 0) text = `${overdue} ${overdue === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'}`
  else if (today > 0) text = `${today} ${today === 1 ? 'tarefa vence hoje' : 'tarefas vencem hoje'}`
  return { overdue, today, text }
}

export function shouldPlaySound(state: SoundState, nowMs: number, level: AlertLevel): boolean {
  if (level < 3) return false
  if (state.countToday >= SOUND_MAX_PER_DAY) return false
  return state.lastAt === null || nowMs - state.lastAt >= SOUND_INTERVAL_MS
}

/** How long before a deadline with a set hour the reminder comes. */
export const REMINDER_LEAD_MS = 30 * 60_000

export interface Reminder {
  task: Task
  /** Whole minutes left, at least 1. */
  minutes: number
}

/** Unfinished tasks with a chosen hour whose deadline is within the lead time and not yet past. */
export function dueReminders(tasks: Task[], now: Date, leadMs = REMINDER_LEAD_MS): Reminder[] {
  const out: Reminder[] = []
  for (const task of tasks) {
    // A deadline at the end of the day has no hour to warn before.
    if (task.state === 'done' || task.due.endsWith('T23:59:59')) continue
    const left = new Date(task.due).getTime() - now.getTime()
    if (left > 0 && left <= leadMs) out.push({ task, minutes: Math.ceil(left / 60_000) })
  }
  return out.sort((a, b) => a.minutes - b.minutes)
}

export function reminderText(reminders: Reminder[]): string {
  if (reminders.length === 0) return ''
  if (reminders.length === 1) return `${reminders[0].task.title} vence em ${reminders[0].minutes} min`
  return `${reminders.length} tarefas vencem nos próximos ${REMINDER_LEAD_MS / 60_000} min`
}
