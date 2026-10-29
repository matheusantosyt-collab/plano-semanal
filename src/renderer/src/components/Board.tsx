import { dayKey, weekDays } from '../../../core/dates'
import type { AppData, Goal } from '../../../core/types'
import { Column } from './Column'
import { DoneStrip } from './DoneStrip'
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
  const { onReopen, ...actions } = taskActions(onChange, now)
  const days = weekDays(weekStartKey)
  const inWeek = data.tasks.filter((t) => days.includes(t.day))

  return (
    <>
      <div className="board">
        {days.map((key, i) => (
          <Column
            key={key}
            dayKey={key}
            label={NAMES[i]}
            isToday={key === today}
            now={now}
            goals={goals}
            tasks={inWeek
              .filter((t) => t.day === key && t.state !== 'done')
              .sort((a, b) => a.due.localeCompare(b.due))}
            {...actions}
          />
        ))}
      </div>
      <DoneStrip tasks={inWeek.filter((t) => t.state === 'done')} onReopen={onReopen} />
    </>
  )
}
