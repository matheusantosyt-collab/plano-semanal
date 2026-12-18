import { useCallback, useState } from 'react'
import { monthGrid } from '../../../core/calendarViews'
import { dayKey } from '../../../core/dates'
import { deadlineStatus } from '../../../core/deadline'
import type { CalEvent } from '../../../core/ics'
import { moveTask, newTask } from '../../../core/tasks'
import type { AppData, Task } from '../../../core/types'
import { DayMenu } from './DayMenu'
import { Icon } from './Icon'
import type { OnChange } from './taskActions'

interface Props {
  data: AppData
  now: Date
  /** Any day of the month to show. */
  monthKey: string
  events?: CalEvent[]
  onChange: OnChange
  /** Opens the week that contains this day. */
  onOpenWeek: (day: string) => void
}

const NAMES = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
/** Items shown per day before "+N". */
const PER_DAY = 3
const short = (key: string): string => `${key.slice(8)}/${key.slice(5, 7)}`
const timeOf = (t: Task): string => (t.due.endsWith('T23:59:59') ? '' : t.due.slice(11, 16))

interface MenuState {
  day: string
  label: string
  x: number
  y: number
}

/** The whole month at a glance: a few items per day, drag to move, + to add, the day opens its week. */
export function MonthView({ data, now, monthKey, events = [], onChange, onOpenWeek }: Props) {
  const today = dayKey(now)
  const month = monthKey.slice(0, 7)
  const weeks = monthGrid(monthKey)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const byDay = new Map<string, Task[]>()
  for (const t of data.tasks) {
    const list = byDay.get(t.day)
    if (list) list.push(t)
    else byDay.set(t.day, [t])
  }
  // Unfinished first, by deadline; finished at the end.
  for (const list of byDay.values()) {
    list.sort((a, b) => Number(a.state === 'done') - Number(b.state === 'done') || a.due.localeCompare(b.due))
  }

  const move = (id: string, day: string): void =>
    onChange((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? moveTask(t, day, now) : t)) }))

  return (
    <>
      <div className="month" aria-label="Mês">
        <div className="month-head">
          {NAMES.map((n) => (
            <span key={n}>
              {n}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} className="month-week">
            {week.map((key) => {
              const tasks = byDay.get(key) ?? []
              const dayEvents = events.filter((e) => e.day === key)
              const items = [
                ...tasks.map((t) => ({ kind: 'task' as const, t })),
                ...dayEvents.map((e) => ({ kind: 'event' as const, e }))
              ]
              const extra = items.length - PER_DAY
              const pending = tasks.filter((t) => t.state !== 'done').length
              return (
                <section
                  key={key}
                 
                  aria-label={`${short(key)}: ${pending} ${pending === 1 ? 'tarefa' : 'tarefas'}`}
                  data-testid={`month-${key}`}
                  className={`month-cell${key.slice(0, 7) !== month ? ' is-out' : ''}${key === today ? ' is-today' : ''}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    const id = e.dataTransfer.getData('text/plain')
                    if (id) move(id, key)
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setMenu({ day: key, label: short(key), x: e.clientX, y: e.clientY })
                  }}
                >
                  <header className="month-cell-head">
                    <button
                      className="month-day"
                      aria-label={`Abrir a semana de ${short(key)}`}
                      onClick={() => onOpenWeek(key)}
                    >
                      {Number(key.slice(8))}
                    </button>
                    <button
                      className="icon-btn month-add"
                      aria-label={`Nova tarefa em ${short(key)}`}
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect()
                        setMenu({ day: key, label: short(key), x: r.left, y: r.bottom + 4 })
                      }}
                    >
                      <Icon name="plus" size={13} />
                    </button>
                  </header>
                  <ul className="month-items">
                    {items.slice(0, PER_DAY).map((item) =>
                      item.kind === 'task' ? (
                        <li
                          key={item.t.id}
                          className={`month-task month-task--${deadlineStatus(item.t, now).level}${
                            item.t.state === 'done' ? ' is-done' : ''
                          }`}
                          draggable={item.t.state !== 'done'}
                          title={item.t.title}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', item.t.id)
                            e.dataTransfer.effectAllowed = 'move'
                          }}
                        >
                          {timeOf(item.t) && <b>{timeOf(item.t)}</b>}
                          <span>{item.t.title}</span>
                        </li>
                      ) : (
                        <li key={item.e.id} className="month-event" title={item.e.title}>
                          {item.e.time && <b>{item.e.time}</b>}
                          <span>{item.e.title}</span>
                        </li>
                      )
                    )}
                  </ul>
                  {extra > 0 && (
                    <button className="month-more" onClick={() => onOpenWeek(key)}>
                      +{extra} {extra === 1 ? 'item' : 'itens'}
                    </button>
                  )}
                </section>
              )
            })}
          </div>
        ))}
      </div>
      {menu && (
        <DayMenu
          key={`${menu.day}:${menu.x}:${menu.y}`}
          {...menu}
          onAdd={(title, day, time) => onChange((d) => ({ ...d, tasks: [...d.tasks, newTask(title, day, time)] }))}
          onClose={closeMenu}
        />
      )}
    </>
  )
}
