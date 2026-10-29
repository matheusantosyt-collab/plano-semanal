import { dayKey, endOfDay, weekDays } from '../../../core/dates'
import { completeTask, toggleStep } from '../../../core/tasks'
import type { AppData } from '../../../core/types'
import { Column } from './Column'

const NAMES = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

interface Props {
  data: AppData
  now: Date
  weekStartKey: string
  onChange: (fn: (d: AppData) => AppData) => void
}

export function Board({ data, now, weekStartKey, onChange }: Props) {
  const today = dayKey(now)

  const mapTask = (id: string, fn: (t: AppData['tasks'][number]) => AppData['tasks'][number]) =>
    onChange((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? fn(t) : t)) }))

  return (
    <div className="board">
      {weekDays(weekStartKey).map((key, i) => (
        <Column
          key={key}
          dayKey={key}
          label={NAMES[i]}
          isToday={key === today}
          now={now}
          tasks={data.tasks
            .filter((t) => t.day === key)
            .sort((a, b) => a.due.localeCompare(b.due))}
          onMove={(id, day) =>
            mapTask(id, (t) => ({
              ...t,
              day,
              // A task that has not been given a custom time follows its day.
              due: t.due === endOfDay(t.day) ? endOfDay(day) : t.due
            }))
          }
          onToggleStep={(id, stepId) => mapTask(id, (t) => toggleStep(t, stepId))}
          onComplete={(id) => mapTask(id, (t) => completeTask(t, now))}
          onAddStep={(id, text) =>
            mapTask(id, (t) => ({
              ...t,
              steps: [...t.steps, { id: crypto.randomUUID(), text, done: false }]
            }))
          }
          onRemove={(id) => onChange((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }))}
        />
      ))}
    </div>
  )
}
