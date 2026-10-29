import { endOfDay, weekDays } from './dates'
import { deadlineStatus } from './deadline'
import type { Goal, Task } from './types'

export function newTask(title: string, day: string): Task {
  return { id: crypto.randomUUID(), title, day, due: endOfDay(day), steps: [], state: 'pending' }
}

/** Share of completed steps, 0..1. A task without steps has 0 progress. */
export function stepProgress(task: Task): number {
  if (task.steps.length === 0) return 0
  return task.steps.filter((s) => s.done).length / task.steps.length
}

export function completeTask(task: Task, now: Date): Task {
  return { ...task, state: 'done', doneAt: now.toISOString() }
}

export function toggleStep(task: Task, stepId: string): Task {
  return {
    ...task,
    steps: task.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s))
  }
}

/** Unfinished tasks planned before `today` move to `today`; their deadline stays, so they show as overdue. */
export function rolloverTasks(tasks: Task[], today: string): Task[] {
  return tasks.map((t) => (t.state !== 'done' && t.day < today ? { ...t, day: today } : t))
}

/** Goal progress is the number of finished tasks linked to the goal. */
export function goalProgress(goal: Goal, tasks: Task[]): { done: number; target: number } {
  const done = tasks.filter((t) => t.goalId === goal.id && t.state === 'done').length
  return { done, target: goal.target }
}

export function weekStats(
  tasks: Task[],
  start: string,
  now: Date
): { done: number; overdue: number; pending: number } {
  const days = new Set(weekDays(start))
  const stats = { done: 0, overdue: 0, pending: 0 }
  for (const t of tasks) {
    if (!days.has(t.day)) continue
    if (t.state === 'done') stats.done++
    else if (deadlineStatus(t, now).level === 'overdue') stats.overdue++
    else stats.pending++
  }
  return stats
}
