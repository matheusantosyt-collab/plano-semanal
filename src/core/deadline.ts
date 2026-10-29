import { dayKey, diffDays } from './dates'
import type { Task } from './types'

export type DeadlineLevel = 'none' | 'soon' | 'today' | 'overdue'

export interface DeadlineStatus {
  level: DeadlineLevel
  label: string
  daysLate: number
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

export function deadlineStatus(task: Task, now: Date): DeadlineStatus {
  if (task.state === 'done') return { level: 'none', label: '', daysLate: 0 }

  const due = new Date(task.due)
  const delta = diffDays(dayKey(now), dayKey(due))

  if (due.getTime() < now.getTime()) {
    const daysLate = Math.max(0, -delta)
    return {
      level: 'overdue',
      label: daysLate === 0 ? 'atrasada' : `atrasada há ${plural(daysLate, 'dia', 'dias')}`,
      daysLate
    }
  }
  if (delta === 0) return { level: 'today', label: 'vence hoje', daysLate: 0 }
  return {
    level: delta <= 2 ? 'soon' : 'none',
    label: `em ${plural(delta, 'dia', 'dias')}`,
    daysLate: 0
  }
}
