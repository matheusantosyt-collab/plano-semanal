import { useState } from 'react'
import { goalProgress } from '../../../core/tasks'
import type { Goal, Task } from '../../../core/types'
import { Icon } from './Icon'

export const MAX_GOALS = 5

interface Props {
  goals: Goal[]
  tasks: Task[]
  onAdd: (title: string, target: number) => void
  onRemove: (id: string) => void
}

export function GoalsBar({ goals, tasks, onAdd, onRemove }: Props) {
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState('1')
  const full = goals.length >= MAX_GOALS

  const submit = (): void => {
    const text = title.trim()
    const n = Math.max(1, Math.floor(Number(target) || 1))
    if (!text || full) return
    onAdd(text, n)
    setTitle('')
    setTarget('1')
  }

  return (
    <section className="goals" aria-label="Metas da semana">
      <b className="goals-label">Metas da semana</b>
      <ul className="goals-list">
        {goals.map((g) => {
          const { done, target: total } = goalProgress(g, tasks)
          const pct = Math.min(100, Math.round((done / total) * 100))
          return (
            <li key={g.id} className={done >= total ? 'goal goal--met' : 'goal'}>
              <span>{`${g.title} (${done}/${total})`}</span>
              <div className="bar">
                <i style={{ width: `${pct}%` }} />
              </div>
              <button
                className="icon-btn"
                aria-label={`Remover meta ${g.title}`}
                onClick={() => onRemove(g.id)}
              >
                <Icon name="close" size={12} />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="goals-add">
        <input
          placeholder="Nova meta"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <input
          type="number"
          min={1}
          aria-label="Quantidade"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        />
        <button className="nav-btn" disabled={full} onClick={submit}>
          Adicionar meta
        </button>
      </div>
    </section>
  )
}
