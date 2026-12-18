import { useCallback, useState } from 'react'
import { dayKey, weekDays } from '../../../core/dates'
import { newTask } from '../../../core/tasks'
import type { CalEvent } from '../../../core/ics'
import type { AppData, Goal } from '../../../core/types'
import { Column } from './Column'
import { DayMenu } from './DayMenu'
import { DoneStrip } from './DoneStrip'
import { taskActions, type OnChange, type OnRemoved } from './taskActions'

const NAMES = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

interface Props {
  data: AppData
  now: Date
  weekStartKey: string
  goals?: Goal[]
  /** Calendar entries for the visible week (read-only). */
  events?: CalEvent[]
  onChange: OnChange
  onRemoved?: OnRemoved
}

interface MenuState {
  day: string
  label: string
  x: number
  y: number
}

export function Board({ data, now, weekStartKey, goals = [], events = [], onChange, onRemoved }: Props) {
  const today = dayKey(now)
  const { onReopen, ...actions } = taskActions(onChange, now, onRemoved, data.tasks)
  const days = weekDays(weekStartKey)
  const inWeek = data.tasks.filter((t) => days.includes(t.day))
  const [menu, setMenu] = useState<MenuState | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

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
            events={events.filter((e) => e.day === key)}
            tasks={inWeek
              .filter((t) => t.day === key && t.state !== 'done')
              .sort((a, b) => a.due.localeCompare(b.due))}
            onOpenMenu={(day, label, x, y) => setMenu({ day, label, x, y })}
            {...actions}
          />
        ))}
      </div>
      <DoneStrip tasks={inWeek.filter((t) => t.state === 'done')} onReopen={onReopen} />
      {menu && (
        <DayMenu
          key={`${menu.day}:${menu.x}:${menu.y}`}
          {...menu}
          onAdd={(title, day, time) =>
            onChange((d) => ({ ...d, tasks: [...d.tasks, newTask(title, day, time)] }))
          }
          onClose={closeMenu}
        />
      )}
    </>
  )
}
