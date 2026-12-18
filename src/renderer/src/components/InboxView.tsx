import { useState } from 'react'
import { dayKey } from '../../../core/dates'
import { scheduleInbox } from '../../../core/tasks'
import type { InboxItem } from '../../../core/types'
import { Icon } from './Icon'
import type { OnChange } from './taskActions'

interface Props {
  inbox: InboxItem[]
  now: Date
  onChange: OnChange
}

/** Ideas and "one day" things, out of the week until they get a day. */
export function InboxView({ inbox, now, onChange }: Props) {
  const [text, setText] = useState('')
  const today = dayKey(now)
  const schedule = (item: InboxItem, day: string): void =>
    onChange((d) => ({
      ...d,
      inbox: d.inbox.filter((i) => i.id !== item.id),
      tasks: [...d.tasks, scheduleInbox(item, day)]
    }))

  return (
    <section className="inbox" aria-label="Um dia">
      <h2 className="today-title">Um dia</h2>
      <p className="inbox-lead">Coisas sem data. Elas não aparecem na semana até você escolher um dia.</p>
      <input
        className="inbox-add"
        placeholder="Anotar algo para um dia"
        aria-label="Anotar algo para um dia"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          const title = text.trim()
          if (!title) return
          onChange((d) => ({
            ...d,
            inbox: [...d.inbox, { id: crypto.randomUUID(), title, createdAt: now.toISOString() }]
          }))
          setText('')
        }}
      />
      {inbox.length === 0 ? (
        <p className="today-empty">Nada guardado para um dia.</p>
      ) : (
        <ul className="inbox-list">
          {inbox.map((item) => (
            <li key={item.id} className="inbox-item">
              <span className="inbox-title">{item.title}</span>
              <button className="chip-btn" onClick={() => schedule(item, today)}>
                Hoje
              </button>
              <input
                type="date"
                className="chip-date"
                aria-label={`Agendar ${item.title}`}
                min={today}
                onChange={(e) => e.target.value && schedule(item, e.target.value)}
              />
              <button
                className="icon-btn"
                aria-label={`Apagar ${item.title}`}
                onClick={() => onChange((d) => ({ ...d, inbox: d.inbox.filter((i) => i.id !== item.id) }))}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
