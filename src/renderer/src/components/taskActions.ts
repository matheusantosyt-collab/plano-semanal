import { completeTask, moveTask, reopenTask, setDueTime, toggleDoing, toggleStep } from '../../../core/tasks'
import type { AppData, Task } from '../../../core/types'
import type { TaskActions } from './TaskCard'

export type OnChange = (fn: (d: AppData) => AppData) => void

/** Handlers shared by every view that renders task cards. */
export function taskActions(
  onChange: OnChange,
  now: Date
): TaskActions & { onReopen: (taskId: string) => void } {
  const mapTask = (id: string, fn: (t: Task) => Task): void =>
    onChange((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? fn(t) : t)) }))

  return {
    onMove: (id, day) => mapTask(id, (t) => moveTask(t, day, now)),
    onSetDue: (id, time) => mapTask(id, (t) => setDueTime(t, time)),
    onToggleDoing: (id) => mapTask(id, toggleDoing),
    onReopen: (id) => mapTask(id, reopenTask),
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
