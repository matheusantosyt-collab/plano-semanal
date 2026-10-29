import { useRef, useState } from 'react'
import { deadlineStatus } from '../../../core/deadline'
import { stepProgress } from '../../../core/tasks'
import type { Goal, Task } from '../../../core/types'
import { useReveal } from '../effects/useReveal'
import { useSpotlight } from '../effects/useSpotlight'
import { Icon } from './Icon'

export interface TaskActions {
  onToggleStep: (taskId: string, stepId: string) => void
  onComplete: (taskId: string) => void
  onAddStep: (taskId: string, text: string) => void
  onRemove: (taskId: string) => void
  onSetGoal: (taskId: string, goalId: string | undefined) => void
}

interface Props extends TaskActions {
  task: Task
  goals: Goal[]
  now: Date
}

export function TaskCard({
  task,
  goals,
  now,
  onToggleStep,
  onComplete,
  onAddStep,
  onRemove,
  onSetGoal
}: Props) {
  const [newStep, setNewStep] = useState('')
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)
  useSpotlight(ref)

  const status = deadlineStatus(task, now)
  const pct = Math.round(stepProgress(task) * 100)
  const done = task.state === 'done'

  return (
    <article
      ref={ref}
      className={`card card--${status.level}${done ? ' card--done' : ''}`}
      data-testid={`card-${task.id}`}
      data-state={task.state}
      draggable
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
        <h3 className="card-title">{task.title}</h3>
        <button
          className="icon-btn"
          aria-label={`Remover ${task.title}`}
          onClick={() => onRemove(task.id)}
        >
          <Icon name="close" size={14} />
        </button>
      </header>

      {!done && status.label && <p className="card-deadline">{status.label}</p>}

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
                  <label className={s.done ? 'step-done' : undefined}>
                    <input
                      type="checkbox"
                      checked={s.done}
                      onChange={() => onToggleStep(task.id, s.id)}
                    />
                    {s.text}
                  </label>
                </li>
              ))}
            </ul>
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
