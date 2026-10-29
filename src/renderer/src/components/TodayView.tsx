import { dayKey } from '../../../core/dates'
import type { AppData, Goal } from '../../../core/types'
import { TaskCard } from './TaskCard'
import { taskActions, type OnChange } from './taskActions'

interface Props {
  data: AppData
  now: Date
  goals?: Goal[]
  onChange: OnChange
}

export function TodayView({ data, now, goals = [], onChange }: Props) {
  const today = dayKey(now)
  const { onReopen: _onReopen, ...actions } = taskActions(onChange, now)
  const tasks = data.tasks.filter((t) => t.day === today).sort((a, b) => a.due.localeCompare(b.due))

  return (
    <section className="today">
      <h2 className="today-title">Hoje</h2>
      {tasks.length === 0 ? (
        <p className="today-empty">Nada para hoje</p>
      ) : (
        <div className="today-list">
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} now={now} goals={goals} {...actions} />
          ))}
        </div>
      )}
    </section>
  )
}
