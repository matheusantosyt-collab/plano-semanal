import type { Goal, Task } from '../../../core/types'
import { TaskCard, type TaskActions } from './TaskCard'

interface Props extends TaskActions {
  dayKey: string
  label: string
  isToday: boolean
  tasks: Task[]
  goals: Goal[]
  now: Date
  onMove: (taskId: string, day: string) => void
}

export function Column({ dayKey, label, isToday, tasks, goals, now, onMove, ...actions }: Props) {
  const dayNumber = dayKey.slice(8)
  return (
    <section
      className={`column${isToday ? ' column--today' : ''}`}
      data-testid={`column-${dayKey}`}
      data-today={isToday ? 'true' : 'false'}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const id = e.dataTransfer.getData('text/plain')
        if (id) onMove(id, dayKey)
      }}
    >
      <h2 className="column-title">
        {label}
        <small>{isToday ? `${dayNumber} · hoje` : dayNumber}</small>
      </h2>
      <div className="column-scroll" data-testid="column-scroll">
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t} now={now} goals={goals} {...actions} />
        ))}
      </div>
    </section>
  )
}
