import { dayKey, endOfDay } from '../../../core/dates'
import { completeTask, toggleStep } from '../../../core/tasks'
import type { AppData, Task } from '../../../core/types'
import type { TaskActions } from './TaskCard'

export type OnChange = (fn: (d: AppData) => AppData) => void

/** Handlers shared by every view that renders task cards. */
export function taskActions(
  onChange: OnChange,
  now: Date
): TaskActions & { onMove: (taskId: string, day: string) => void } {
  const mapTask = (id: string, fn: (t: Task) => Task): void =>
    onChange((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? fn(t) : t)) }))

  return {
    onMove: (id, day) =>
      mapTask(id, (t) => {
        // A task without a custom time follows its day. An overdue task moved to today or later
        // gets a fresh deadline; otherwise it would stay late no matter where it is dragged.
        const reschedule =
          t.due === endOfDay(t.day) || (new Date(t.due) < now && day >= dayKey(now))
        return { ...t, day, due: reschedule ? endOfDay(day) : t.due }
      }),
    onToggleStep: (id, stepId) => mapTask(id, (t) => toggleStep(t, stepId)),
    onComplete: (id) => mapTask(id, (t) => completeTask(t, now)),
    onAddStep: (id, text) =>
      mapTask(id, (t) => ({
        ...t,
        steps: [...t.steps, { id: crypto.randomUUID(), text, done: false }]
      })),
    onRemove: (id) => onChange((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) })),
    onSetGoal: (id, goalId) => mapTask(id, (t) => ({ ...t, goalId }))
  }
}
