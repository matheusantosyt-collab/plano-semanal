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
