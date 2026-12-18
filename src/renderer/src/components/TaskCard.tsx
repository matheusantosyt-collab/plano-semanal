import { useRef, useState } from 'react'
import { deadlineStatus } from '../../../core/deadline'
import { stepProgress } from '../../../core/tasks'
import type { Goal, Task } from '../../../core/types'
import { useReveal } from '../effects/useReveal'
import { useSpotlight } from '../effects/useSpotlight'
import { Icon } from './Icon'
import { InlineEdit } from './InlineEdit'

export interface TaskActions {
  onToggleStep: (taskId: string, stepId: string) => void
  onComplete: (taskId: string) => void
  onAddStep: (taskId: string, text: string) => void
  onRemove: (taskId: string) => void
  onSetGoal: (taskId: string, goalId: string | undefined) => void
  onMove: (taskId: string, day: string) => void
  /** `time` is `HH:MM`, or an empty string to go back to the end of the day. */
  onSetDue: (taskId: string, time: string) => void
  onToggleDoing: (taskId: string) => void
  /** A blank title is ignored. */
  onRename: (taskId: string, title: string) => void
  onRenameStep: (taskId: string, stepId: string, text: string) => void
  onRemoveStep: (taskId: string, stepId: string) => void
}

interface Props extends TaskActions {
  task: Task
  goals: Goal[]
  now: Date
}

/** The hour shown in the time field: empty while the deadline is the default end of day. */
const dueTime = (due: string): string => (due.endsWith('T23:59:59') ? '' : due.slice(11, 16))

export function TaskCard({
  task,
  goals,
  now,
  onToggleStep,
  onComplete,
  onAddStep,
  onRemove,
  onSetGoal,
  onMove,
  onSetDue,
  onToggleDoing,
  onRename,
  onRenameStep,
  onRemoveStep
}: Props) {
  const [newStep, setNewStep] = useState('')
  const [editingTitle, setEditingTitle] = useState(false)
  const [editingStep, setEditingStep] = useState<string | null>(null)
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)
  useSpotlight(ref)

  const status = deadlineStatus(task, now)
  const pct = Math.round(stepProgress(task) * 100)
  const done = task.state === 'done'
  const doing = task.state === 'doing'

  return (
    <article
      ref={ref}
      className={`card card--${status.level}${done ? ' card--done' : ''}${doing ? ' card--doing' : ''}`}
      data-testid={`card-${task.id}`}
      data-state={task.state}
      // Text being edited must be selectable with the mouse, so the card stops dragging meanwhile.
      draggable={!editingTitle && editingStep === null}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
    >
      <header className="card-head">
        {!done && (
          <button
            className="done-btn"
            aria-label={`Concluir ${task.title}`}
            onClick={() => onComplete(task.id)}
          >
            <Icon name="check" size={14} />
          </button>
        )}
        {editingTitle ? (
          <InlineEdit
            className="card-title-edit"
            label={`Nome de ${task.title}`}
            value={task.title}
            onCommit={(title) => {
              onRename(task.id, title)
              setEditingTitle(false)
            }}
            onCancel={() => setEditingTitle(false)}
          />
        ) : (
          <h3
            className="card-title"
            title={done ? undefined : 'Clique duas vezes para renomear'}
            onDoubleClick={() => !done && setEditingTitle(true)}
          >
            {task.title}
          </h3>
        )}
        <div className="card-tools">
          {!done && !editingTitle && (
            <button
              className="icon-btn icon-btn--edit"
              aria-label={`Renomear ${task.title}`}
              onClick={() => setEditingTitle(true)}
            >
              <Icon name="pencil" size={14} />
            </button>
          )}
          {!done && (
            <button
              className="icon-btn"
              aria-label={`${doing ? 'Pausar' : 'Começar'} ${task.title}`}
              onClick={() => onToggleDoing(task.id)}
            >
              <Icon name={doing ? 'pause' : 'play'} size={14} />
            </button>
          )}
          <button
            className="icon-btn"
            aria-label={`Remover ${task.title}`}
            onClick={() => onRemove(task.id)}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      </header>

      {!done && (status.label || doing) && (
        <p className="card-deadline">
          {status.label}
          {doing && <span className="card-doing">em andamento</span>}
        </p>
      )}

      {task.steps.length > 0 && (
        <div
          className="bar"
          role="progressbar"
          aria-label={`Progresso de ${task.title}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <i style={{ width: `${pct}%` }} />
        </div>
      )}

      <div className="reveal-body">
        <div className="reveal-inner">
          {task.steps.length > 0 && (
            <ul className="steps">
              {task.steps.map((s) => (
                <li key={s.id}>
                  {editingStep === s.id ? (
                    <InlineEdit
                      className="step-edit"
                      label={`Texto do passo ${s.text}`}
                      value={s.text}
                      onCommit={(text) => {
                        onRenameStep(task.id, s.id, text)
                        setEditingStep(null)
                      }}
                      onCancel={() => setEditingStep(null)}
                    />
                  ) : (
                    <>
                      <label className={s.done ? 'step-done' : undefined}>
                        <input
                          type="checkbox"
                          checked={s.done}
                          onChange={() => onToggleStep(task.id, s.id)}
                        />
                        {s.text}
                      </label>
                      {!done && (
                        <span className="step-tools">
                          <button
                            className="icon-btn icon-btn--edit"
                            aria-label={`Editar passo ${s.text}`}
                            onClick={() => setEditingStep(s.id)}
                          >
                            <Icon name="pencil" size={12} />
                          </button>
                          <button
                            className="icon-btn"
                            aria-label={`Remover passo ${s.text}`}
                            onClick={() => onRemoveStep(task.id, s.id)}
                          >
                            <Icon name="close" size={12} />
                          </button>
                        </span>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!done && (
            <div className="card-when">
              <input
                type="date"
                aria-label={`Dia de ${task.title}`}
                value={task.day}
                onChange={(e) => e.target.value && onMove(task.id, e.target.value)}
              />
              <input
                type="time"
                aria-label={`Hora do prazo de ${task.title}`}
                value={dueTime(task.due)}
                onChange={(e) => onSetDue(task.id, e.target.value)}
              />
            </div>
          )}

          {!done && goals.length > 0 && (
            <select
              className="goal-select"
              aria-label={`Meta de ${task.title}`}
              value={task.goalId ?? ''}
              onChange={(e) => onSetGoal(task.id, e.target.value || undefined)}
            >
              <option value="">Sem meta</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          )}

          {!done && (
            <input
              className="step-input"
              placeholder="Novo passo"
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                const text = newStep.trim()
                if (!text) return
                onAddStep(task.id, text)
                setNewStep('')
              }}
            />
          )}
        </div>
      </div>
    </article>
  )
}
