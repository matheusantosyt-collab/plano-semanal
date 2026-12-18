import { useState } from 'react'
import { agendaDays, dayLabel } from '../../../core/calendarViews'
import { dayKey } from '../../../core/dates'
import { deadlineStatus } from '../../../core/deadline'
import type { CalEvent } from '../../../core/ics'
import { completeTask } from '../../../core/tasks'
import type { Task } from '../../../core/types'
import { Icon } from './Icon'
import type { OnChange } from './taskActions'

interface Props {
  tasks: Task[]
  now: Date
  /** How many days ahead are shown. */
  days: number
  events?: CalEvent[]
  onChange: OnChange
  /** Shows 30 more days. */
  onMore: () => void
}

const timeOf = (t: Task): string => (t.due.endsWith('T23:59:59') ? '' : t.due.slice(11, 16))

/** Everything coming up, day after day, as one list. */
export function AgendaView({ tasks, now, days, events = [], onChange, onMore }: Props) {
  const today = dayKey(now)
  const list = agendaDays(tasks, events, today, days)
  const [justDone, setJustDone] = useState<string[]>([])

  return (
    <section className="agenda" aria-label="Agenda">
      <h2 className="today-title">Agenda</h2>
      <p className="inbox-lead">Os próximos {days} dias, só o que ainda falta fazer.</p>
      {list.length === 0 ? (
        <p className="today-empty">Nada marcado para os próximos {days} dias.</p>
      ) : (
        <div className="history-days">
          {list.map((d) => (
            <section key={d.day} className="history-day" aria-label={dayLabel(d.day, today)}>
              <h3 className="history-day-title">
                {dayLabel(d.day, today)}
                <small>{d.tasks.length > 0 ? d.tasks.length : ''}</small>
              </h3>
              <ul className="history-list">
                {d.events.map((e) => (
                  <li key={e.id} className="agenda-event">
                    <span className="history-time">{e.time ?? 'dia todo'}</span>
                    <span className="history-title">{e.title}</span>
                  </li>
                ))}
                {d.tasks.map((t) => {
                  const status = deadlineStatus(t, now)
                  return (
                    <li key={t.id} className={`history-item agenda-item agenda-item--${status.level}`}>
                      <button
                        className="done-btn"
                        aria-label={`Concluir ${t.title}`}
                        onClick={() => {
                          setJustDone((ids) => [...ids, t.id])
                          onChange((data) => ({
                            ...data,
                            tasks: data.tasks.map((x) => (x.id === t.id ? completeTask(x, now) : x))
                          }))
                        }}
                      >
                        <Icon name="check" size={12} />
                      </button>
                      <span className="history-title">{t.title}</span>
                      {t.routineId && <span className="agenda-repeat">rotina</span>}
                      {timeOf(t) && <span className="history-time">{timeOf(t)}</span>}
                      {(status.level === 'overdue' || status.level === 'today') && (
                        <span className={`history-tag${status.level === 'overdue' ? ' history-tag--late' : ' agenda-tag--today'}`}>
                          {status.label}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      <button className="chip-btn agenda-more" onClick={onMore}>
        Ver mais 30 dias
      </button>
      {justDone.length > 0 && <span className="sr-only" aria-live="polite">Tarefa concluída</span>}
    </section>
  )
}
