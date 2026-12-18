import { dayKey } from '../../../core/dates'
import type { CalEvent } from '../../../core/ics'
import type { AppData, Goal } from '../../../core/types'
import { EventChip } from './EventChip'
import { TaskCard } from './TaskCard'
import { taskActions, type OnChange, type OnRemoved } from './taskActions'

interface Props {
  data: AppData
  now: Date
  goals?: Goal[]
  events?: CalEvent[]
  onChange: OnChange
  onRemoved?: OnRemoved
}

export function TodayView({ data, now, goals = [], events = [], onChange, onRemoved }: Props) {
  const today = dayKey(now)
  const { onReopen: _onReopen, ...actions } = taskActions(onChange, now, onRemoved, data.tasks)
  const todayEvents = events.filter((e) => e.day === today)
  const tasks = data.tasks.filter((t) => t.day === today).sort((a, b) => a.due.localeCompare(b.due))

  return (
    <section className="today">
      <h2 className="today-title">Hoje</h2>
      {todayEvents.length > 0 && (
        <section className="today-agenda" aria-label="Agenda de hoje">
          <b>Agenda de hoje</b>
          <div className="events">
            {todayEvents.map((e) => (
              <EventChip key={e.id} event={e} />
            ))}
          </div>
        </section>
      )}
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
