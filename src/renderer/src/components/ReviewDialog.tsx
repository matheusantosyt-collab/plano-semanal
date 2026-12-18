import { addDays, weekStart } from '../../../core/dates'
import { carryOver, weekSummary } from '../../../core/review'
import type { AppData } from '../../../core/types'
import { Dialog } from './Dialog'
import type { OnChange } from './taskActions'

interface Props {
  data: AppData
  /** Monday of the week being reviewed. */
  week: string
  now: Date
  onChange: OnChange
  onClose: () => void
}

const short = (key: string): string => `${key.slice(8)}/${key.slice(5, 7)}`

/** End-of-week look back: what was done, what slipped, how the goals went. */
export function ReviewDialog({ data, week, now, onChange, onClose }: Props) {
  const s = weekSummary(data, week)
  const isThisWeek = week === weekStart(now)
  const close = (): void => {
    onChange((d) => ({ ...d, reviewedWeek: d.reviewedWeek && d.reviewedWeek > week ? d.reviewedWeek : week }))
    onClose()
  }

  return (
    <Dialog
      title={`Resumo da semana ${short(week)} a ${short(addDays(week, 6))}`}
      onClose={close}
      footer={
        <>
          {isThisWeek && s.pending.length > 0 && (
            <button
              className="btn-primary"
              onClick={() => {
                onChange((d) => ({ ...d, tasks: carryOver(d.tasks, week, now) }))
                close()
              }}
            >
              Levar {s.pending.length} {s.pending.length === 1 ? 'pendência' : 'pendências'} para segunda
            </button>
          )}
          <button className="btn-secondary" onClick={close}>
            Fechar
          </button>
        </>
      }
    >
      <div className="review-stats">
        <p>
          <b>{s.done}</b>
          {s.done === 1 ? 'concluída' : 'concluídas'}
        </p>
        <p>
          <b>{s.done - s.doneLate}</b>
          no prazo
        </p>
        <p>
          <b>{s.pending.length}</b>
          {s.pending.length === 1 ? 'ficou pendente' : 'ficaram pendentes'}
        </p>
      </div>
      {s.done > 0 && s.pending.length === 0 && <p className="dialog-lead">Semana fechada sem pendências. Muito bem!</p>}
      {s.goals.length > 0 && (
        <section className="review-section">
          <h3>Metas</h3>
          <ul className="review-goals">
            {s.goals.map(({ goal, done, target }) => (
              <li key={goal.id}>
                <span>{goal.title}</span>
                <b className={done >= target ? 'review-ok' : undefined}>
                  {done}/{target}
                </b>
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.pending.length > 0 && (
        <section className="review-section">
          <h3>Pendentes</h3>
          <ul className="review-pending">
            {s.pending.map((t) => (
              <li key={t.id}>{t.title}</li>
            ))}
          </ul>
        </section>
      )}
    </Dialog>
  )
}
