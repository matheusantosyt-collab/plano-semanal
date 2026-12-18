import { addDays, dayKey, weekDays, weekStart } from './dates'
import { deadlineStatus } from './deadline'
import { goalProgress, moveTask } from './tasks'
import type { AppData, Goal, InboxItem, Task } from './types'

/** Unfinished tasks whose deadline has passed, oldest deadline first. */
export function overdueTasks(tasks: Task[], now: Date): Task[] {
  return tasks
    .filter((t) => deadlineStatus(t, now).level === 'overdue')
    .sort((a, b) => a.due.localeCompare(b.due))
}

/** A task sent to "one day": it leaves the week and keeps only its name. */
export function taskToInbox(task: Task, now: Date): InboxItem {
  return { id: task.id, title: task.title, createdAt: now.toISOString() }
}

export interface WeekSummary {
  weekStart: string
  done: number
  doneLate: number
  /** Unfinished tasks planned in that week (or rolled over to today from it). */
  pending: Task[]
  goals: Array<{ goal: Goal; done: number; target: number }>
}

export function weekSummary(data: AppData, start: string): WeekSummary {
  const days = new Set(weekDays(start))
  const inWeek = data.tasks.filter((t) => days.has(t.day))
  const finishedInWeek = data.tasks.filter(
    (t) => t.state === 'done' && t.doneAt && days.has(dayKey(new Date(t.doneAt)))
  )
  return {
    weekStart: start,
    done: finishedInWeek.length,
    doneLate: finishedInWeek.filter((t) => new Date(t.doneAt!).getTime() > new Date(t.due).getTime()).length,
    pending: inWeek.filter((t) => t.state !== 'done').sort((a, b) => a.due.localeCompare(b.due)),
    goals: data.goals
      .filter((g) => g.weekStart === start)
      .map((goal) => ({ goal, ...goalProgress(goal, data.tasks) }))
  }
}

/** Sunday from 18h on, the week that is ending is reviewed. */
export const REVIEW_SUNDAY_HOUR = 18

/**
 * Which week's summary is due: this week on Sunday evening, otherwise last week.
 * Null when it was already seen, or when that week had nothing in it.
 */
export function reviewDue(data: AppData, now: Date): string | null {
  const sundayEvening = now.getDay() === 0 && now.getHours() >= REVIEW_SUNDAY_HOUR
  const target = sundayEvening ? weekStart(now) : addDays(weekStart(now), -7)
  if (data.reviewedWeek && data.reviewedWeek >= target) return null
  const days = new Set(weekDays(target))
  const touched = data.tasks.some(
    (t) => days.has(t.day) || (t.doneAt !== undefined && days.has(dayKey(new Date(t.doneAt))))
  )
  return touched ? target : null
}

/** Moves the week's unfinished tasks to the next Monday, keeping their hour. */
export function carryOver(tasks: Task[], start: string, now: Date): Task[] {
  const days = new Set(weekDays(start))
  const monday = addDays(start, 7)
  return tasks.map((t) => (t.state !== 'done' && days.has(t.day) ? moveTask(t, monday, now) : t))
}
