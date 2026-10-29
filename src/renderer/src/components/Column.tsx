import type { CalEvent } from '../../../core/ics'
import type { Goal, Task } from '../../../core/types'
import { EventChip } from './EventChip'
import { TaskCard, type TaskActions } from './TaskCard'

interface Props extends TaskActions {
  dayKey: string
  label: string
  isToday: boolean
  tasks: Task[]
  events: CalEvent[]
  goals: Goal[]
  now: Date
  /** Right-click on the day: where the small "new task" form should open. */
  onOpenMenu: (dayKey: string, label: string, x: number, y: number) => void
}

export function Column({
  dayKey,
  label,
  isToday,
  tasks,
  events,
  goals,
  now,
  onOpenMenu,
  ...actions
}: Props) {
  const dayNumber = dayKey.slice(8)
  return (
    <section
      className={`column${isToday ? ' column--today' : ''}`}
      data-testid={`column-${dayKey}`}
      data-today={isToday ? 'true' : 'false'}
      onContextMenu={(e) => {
        // Text fields keep the native menu (copy, paste).
        if ((e.target as HTMLElement).closest('input, select, textarea')) return
        e.preventDefault()
        onOpenMenu(dayKey, `${label} ${dayNumber}`, e.clientX, e.clientY)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const id = e.dataTransfer.getData('text/plain')
        if (id) actions.onMove(id, dayKey)
      }}
    >
      <h2 className="column-title">
        {label}
        <small>{isToday ? `${dayNumber} · hoje` : dayNumber}</small>
      </h2>
      <div className="column-scroll" data-testid="column-scroll">
        {events.length > 0 && (
          <div className="events">
            {events.map((e) => (
              <EventChip key={e.id} event={e} />
            ))}
          </div>
        )}
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t} now={now} goals={goals} {...actions} />
        ))}
      </div>
    </section>
  )
}
