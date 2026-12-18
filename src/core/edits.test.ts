import { describe, it, expect } from 'vitest'
import { renameTask, renameStep, removeStep, restoreTask } from './tasks'
import { dueReminders, reminderText } from './alerts'
import type { Task } from './types'

const base = (over: Partial<Task> = {}): Task => ({
  id: 't', title: 'Relatório', day: '2026-10-28', due: '2026-10-28T23:59:59',
  steps: [
    { id: 'a', text: 'Coletar', done: false },
    { id: 'b', text: 'Escrever', done: true }
  ],
  state: 'pending', ...over
})

describe('renameTask', () => {
  it('trims and sets the new title', () => expect(renameTask(base(), '  Relatório final ').title).toBe('Relatório final'))
  it('an empty title keeps the old one', () => expect(renameTask(base(), '   ').title).toBe('Relatório'))
})

describe('renameStep', () => {
  it('changes only that step and keeps its check', () => {
    const t = renameStep(base(), 'b', ' Revisar ')
    expect(t.steps).toEqual([
      { id: 'a', text: 'Coletar', done: false },
      { id: 'b', text: 'Revisar', done: true }
    ])
  })
  it('an empty text keeps the old one', () => expect(renameStep(base(), 'a', '').steps[0].text).toBe('Coletar'))
})

describe('removeStep', () => {
  it('drops the step', () => expect(removeStep(base(), 'a').steps.map((s) => s.id)).toEqual(['b']))
})

describe('restoreTask', () => {
  const others = [base({ id: 'x' }), base({ id: 'y' })]
  it('puts the task back where it was', () =>
    expect(restoreTask(others, base(), 1).map((t) => t.id)).toEqual(['x', 't', 'y']))
  it('an index past the end appends', () =>
    expect(restoreTask(others, base(), 9).map((t) => t.id)).toEqual(['x', 'y', 't']))
  it('does not duplicate a task that is already there', () =>
    expect(restoreTask([base()], base(), 0)).toHaveLength(1))
})

describe('dueReminders', () => {
  const now = new Date(2026, 9, 28, 13, 40)
  const at = (due: string, over: Partial<Task> = {}): Task => base({ id: due, due, ...over })

  it('lists tasks with an hour due within 30 minutes, with minutes left', () => {
    const r = dueReminders([at('2026-10-28T14:00:00'), at('2026-10-28T14:30:00')], now)
    expect(r.map((x) => [x.task.id, x.minutes])).toEqual([['2026-10-28T14:00:00', 20]])
  })
  it('ignores end-of-day deadlines, past ones and finished tasks', () => {
    const r = dueReminders(
      [
        at('2026-10-28T23:59:59'),
        at('2026-10-28T13:30:00'),
        at('2026-10-28T13:50:00', { state: 'done' })
      ],
      now
    )
    expect(r).toEqual([])
  })
  it('a deadline right now is not a reminder any more', () =>
    expect(dueReminders([at('2026-10-28T13:40:00')], now)).toEqual([]))
})

describe('reminderText', () => {
  const t = base({ title: 'Ligar pro banco' })
  it('one task', () => expect(reminderText([{ task: t, minutes: 20 }])).toBe('Ligar pro banco vence em 20 min'))
  it('one minute', () => expect(reminderText([{ task: t, minutes: 1 }])).toBe('Ligar pro banco vence em 1 min'))
  it('several tasks', () =>
    expect(reminderText([{ task: t, minutes: 20 }, { task: t, minutes: 5 }])).toBe(
      '2 tarefas vencem nos próximos 30 min'
    ))
  it('nothing', () => expect(reminderText([])).toBe(''))
})
