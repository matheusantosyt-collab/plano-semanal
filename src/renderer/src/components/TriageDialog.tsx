import { addDays, dayKey } from '../../../core/dates'
import { deadlineStatus } from '../../../core/deadline'
import { overdueTasks, taskToInbox } from '../../../core/review'
import { moveTask } from '../../../core/tasks'
import type { Task } from '../../../core/types'
import { Dialog } from './Dialog'
import type { OnChange, OnRemoved } from './taskActions'

interface Props {
  tasks: Task[]
  now: Date
  onChange: OnChange
  onRemoved: OnRemoved
  onClose: () => void
}

/** One overdue task at a time gets a decision, instead of all of them piling up on today. */
export function TriageDialog({ tasks, now, onChange, onRemoved, onClose }: Props) {
  const today = dayKey(now)
  const late = overdueTasks(tasks, now)
  const move = (id: string, day: string): void =>
    onChange((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? moveTask(t, day, now) : t)) }))

  return (
    <Dialog
      title="Tarefas atrasadas"
      onClose={onClose}
      wide
      footer={
        <button className="btn-primary" onClick={onClose}>
          {late.length === 0 ? 'Pronto' : 'Decidir depois'}
        </button>
      }
    >
      {late.length === 0 ? (
        <p className="triage-done">Tudo organizado. Nenhuma tarefa atrasada.</p>
      ) : (
        <>
          <p className="dialog-lead">
            Para cada uma, escolha quando fazer. Assim o dia de hoje não vira uma pilha.
          </p>
          <ul className="triage-list">
            {late.map((t) => (
              <li key={t.id} className="triage-item">
                <div className="triage-text">
                  <b>{t.title}</b>
                  <small>{deadlineStatus(t, now).label}</small>
                </div>
                <div className="triage-actions">
                  <button className="chip-btn" onClick={() => move(t.id, today)}>
                    Hoje
                  </button>
                  <button className="chip-btn" onClick={() => move(t.id, addDays(today, 1))}>
                    Amanhã
                  </button>
                  <input
                    type="date"
                    className="chip-date"
                    aria-label={`Outro dia para ${t.title}`}
                    min={today}
                    onChange={(e) => e.target.value && move(t.id, e.target.value)}
                  />
                  <button
                    className="chip-btn"
                    onClick={() =>
                      onChange((d) => ({
                        ...d,
                        tasks: d.tasks.filter((x) => x.id !== t.id),
                        inbox: [...d.inbox, taskToInbox(t, now)]
                      }))
                    }
                  >
                    Um dia
                  </button>
                  <button
                    className="chip-btn chip-btn--danger"
                    onClick={() => {
                      onRemoved(t, tasks.indexOf(t))
                      onChange((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== t.id) }))
                    }}
                  >
                    Descartar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  )
}
