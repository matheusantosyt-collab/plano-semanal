import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { addDays, dayKey } from '../../../core/dates'
import { historyGroups, weeklyDone } from '../../../core/history'
import { reopenTask } from '../../../core/tasks'
import type { Task } from '../../../core/types'
import { Icon } from './Icon'
import type { OnChange } from './taskActions'

interface Props {
  tasks: Task[]
  now: Date
  onChange: OnChange
  /** Filled with a function that focuses the search field (Ctrl+F). */
  focusSearch?: MutableRefObject<() => void>
}

const WEEKS = 8

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short'
})
const shortDate = (key: string): string => `${key.slice(8)}/${key.slice(5, 7)}`

function dayLabel(key: string, today: string): string {
  if (key === today) return 'Hoje'
  if (key === addDays(today, -1)) return 'Ontem'
  const [y, m, d] = key.split('-').map(Number)
  const text = dayFormat.format(new Date(y, m - 1, d)).replace(/\./g, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function HistoryView({ tasks, now, onChange, focusSearch }: Props) {
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focusSearch) focusSearch.current = () => search.current?.focus()
  }, [focusSearch])
  const today = dayKey(now)
  const groups = useMemo(() => historyGroups(tasks, query), [tasks, query])
  const weeks = useMemo(() => weeklyDone(tasks, now, WEEKS), [tasks, now])
  const all = useMemo(() => historyGroups(tasks).flatMap((g) => g.items), [tasks])
  const onTime = all.filter((i) => i.onTime).length
  const max = Math.max(1, ...weeks.map((w) => w.count))
  const reopen = (id: string): void =>
    onChange((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? reopenTask(t) : t)) }))

  return (
    <section className="history" aria-label="Histórico">
      <header className="history-head">
        <h2 className="today-title">Histórico</h2>
        <input
          ref={search}
          className="history-search"
          type="search"
          placeholder="Buscar tarefa concluída"
          aria-label="Buscar tarefa concluída"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </header>

      <div className="history-summary">
        <p className="history-stats">
          <b>{all.length}</b> {all.length === 1 ? 'concluída' : 'concluídas'}
          {all.length > 0 && (
            <>
              {' · '}
              <b>{Math.round((onTime / all.length) * 100)}%</b> no prazo
            </>
          )}
        </p>
        <ol
          className="history-weeks"
          aria-label={`Concluídas por semana, últimas ${WEEKS} semanas`}
        >
          {weeks.map((w, i) => {
            const current = i === weeks.length - 1
            const label = `Semana de ${shortDate(w.weekStart)}: ${w.count} ${w.count === 1 ? 'concluída' : 'concluídas'}`
            return (
              <li key={w.weekStart} className={current ? 'is-current' : undefined} title={label}>
                <span className="sr-only">{label}</span>
                <span className="history-bar-value" aria-hidden="true">
                  {current ? w.count : ''}
                </span>
                <span className="history-bar-track" aria-hidden="true">
                  <i style={{ height: `${(w.count / max) * 100}%` }} />
                </span>
                <span className="history-bar-label" aria-hidden="true">
                  {current ? 'esta' : shortDate(w.weekStart)}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      {groups.length === 0 ? (
        <p className="today-empty">
          {query.trim()
            ? 'Nenhuma tarefa concluída com esse nome'
            : 'Nenhuma tarefa concluída ainda'}
        </p>
      ) : (
        <div className="history-days">
          {groups.map((g) => (
            <section key={g.day} className="history-day" aria-label={dayLabel(g.day, today)}>
              <h3 className="history-day-title">
                {dayLabel(g.day, today)}
                <small>{g.items.length}</small>
              </h3>
              <ul className="history-list">
                {g.items.map(({ task, time, onTime }) => (
                  <li key={task.id} className="history-item">
                    <span className="history-check" aria-hidden="true">
                      <Icon name="check" size={12} />
                    </span>
                    <span className="history-title">{task.title}</span>
                    {time && <span className="history-time">{time}</span>}
                    <span className={`history-tag${onTime ? '' : ' history-tag--late'}`}>
                      {onTime ? 'no prazo' : 'com atraso'}
                    </span>
                    <button
                      className="icon-btn icon-btn--edit"
                      aria-label={`Reabrir ${task.title}`}
                      onClick={() => reopen(task.id)}
                    >
                      <Icon name="undo" size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}
