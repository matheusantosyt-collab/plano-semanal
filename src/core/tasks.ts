import { dayKey, endOfDay, weekDays, weekStartOfKey } from './dates'
import { deadlineStatus } from './deadline'
import type { Goal, Task } from './types'

/** `time` is an optional `HH:MM`; without it the deadline is the end of the day. */
export function newTask(title: string, day: string, time?: string): Task {
  const due = time ? `${day}T${time}:00` : endOfDay(day)
  return { id: crypto.randomUUID(), title, day, due, steps: [], state: 'pending' }
}

/** Sets the deadline hour on the task's day; an empty time restores the end-of-day default. */
export function setDueTime(task: Task, time: string): Task {
  return { ...task, due: time ? `${task.day}T${time}:00` : endOfDay(task.day) }
}

/** Pending <-> doing. A finished task is left alone. */
export function toggleDoing(task: Task): Task {
  if (task.state === 'done') return task
  return { ...task, state: task.state === 'doing' ? 'pending' : 'doing' }
}

export function reopenTask(task: Task): Task {
  const { doneAt: _doneAt, ...rest } = task
  return { ...rest, state: 'pending' }
}

/**
 * Moves a task to another day, keeping its hour. If that lands on a time already past today,
 * the deadline falls back to the end of the day, so a late task can be rescheduled by moving it.
 */
export function moveTask(task: Task, day: string, now: Date): Task {
  let due = `${day}${task.due.slice(10)}`
  if (new Date(due) < now && day >= dayKey(now)) due = endOfDay(day)
  return { ...task, day, due }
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
export function rolloverTasks(tasks: Task[], today: string, goals: Goal[] = []): Task[] {
  const thisWeek = weekStartOfKey(today)
  return tasks.map((t) => {
    if (t.state === 'done' || t.day >= today) return t
    // A goal from an earlier week must not be credited by a task that now belongs to this week.
    const goal = t.goalId ? goals.find((g) => g.id === t.goalId) : undefined
    const stale = goal !== undefined && goal.weekStart !== thisWeek
    return { ...t, day: today, goalId: stale ? undefined : t.goalId }
  })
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

/** A blank title keeps the old one: a task always has a name. */
export function renameTask(task: Task, title: string): Task {
  const t = title.trim()
  return t ? { ...task, title: t } : task
}

/** A blank text keeps the old one; removing a step is `removeStep`. */
export function renameStep(task: Task, stepId: string, text: string): Task {
  const t = text.trim()
  if (!t) return task
  return { ...task, steps: task.steps.map((s) => (s.id === stepId ? { ...s, text: t } : s)) }
}

export function removeStep(task: Task, stepId: string): Task {
  return { ...task, steps: task.steps.filter((s) => s.id !== stepId) }
}

/** Puts a removed task back at its old position (undo). A task already in the list is left alone. */
export function restoreTask(tasks: Task[], task: Task, index: number): Task[] {
  if (tasks.some((t) => t.id === task.id)) return tasks
  const i = Math.min(Math.max(index, 0), tasks.length)
  return [...tasks.slice(0, i), task, ...tasks.slice(i)]
}

/** Gives a "one day" item a day; it becomes a normal task. `time` is an optional `HH:MM`. */
export function scheduleInbox(item: { id: string; title: string }, day: string, time?: string): Task {
  return { ...newTask(item.title, day, time), id: item.id }
}
