import { dayKey, weekDays } from '../../../core/dates'
import type { AppData, Goal } from '../../../core/types'
import { Column } from './Column'
import { taskActions, type OnChange } from './taskActions'

const NAMES = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

interface Props {
  data: AppData
  now: Date
  weekStartKey: string
  goals?: Goal[]
  onChange: OnChange
}

export function Board({ data, now, weekStartKey, goals = [], onChange }: Props) {
  const today = dayKey(now)
  const actions = taskActions(onChange, now)

  return (
    <div className="board">
      {weekDays(weekStartKey).map((key, i) => (
        <Column
          key={key}
          dayKey={key}
          label={NAMES[i]}
          isToday={key === today}
          now={now}
          goals={goals}
          tasks={data.tasks
            .filter((t) => t.day === key)
            .sort((a, b) => a.due.localeCompare(b.due))}
          {...actions}
        />
      ))}
    </div>
  )
}
