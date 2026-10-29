import type { Task } from '../../../core/types'
import { Icon } from './Icon'

interface Props {
  tasks: Task[]
  onReopen: (taskId: string) => void
}

/** Everything finished this week, so "what I already did" never disappears. */
export function DoneStrip({ tasks, onReopen }: Props) {
  return (
    <section className="done-strip" data-testid="done-strip" aria-label="Concluídos da semana">
      <b className="done-strip-title">Concluídos da semana</b>
      {tasks.length === 0 ? (
        <span className="done-strip-empty">Nada concluído ainda</span>
      ) : (
        <ul className="done-strip-list">
          {tasks.map((t) => (
            <li key={t.id} className="done-chip">
              <span>{t.title}</span>
              <button
                className="icon-btn"
                aria-label={`Reabrir ${t.title}`}
                onClick={() => onReopen(t.id)}
              >
                <Icon name="undo" size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
