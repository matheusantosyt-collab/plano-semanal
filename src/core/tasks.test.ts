import { describe, it, expect } from 'vitest'
import {
  stepProgress, completeTask, toggleStep, rolloverTasks, goalProgress, weekStats, newTask
} from './tasks'
import type { Goal, Task } from './types'

const now = new Date(2026, 9, 28, 10, 0)
const base = (over: Partial<Task> = {}): Task => ({
  id: 't', title: 'x', day: '2026-10-28', due: '2026-10-28T23:59:59',
  steps: [], state: 'pending', ...over
})
const steps = (done: boolean[]) => done.map((d, i) => ({ id: `s${i}`, text: `p${i}`, done: d }))

describe('stepProgress', () => {
  it('2 of 5 steps is 0.4', () =>
    expect(stepProgress(base({ steps: steps([true, true, false, false, false]) }))).toBe(0.4))
  it('task with no steps is 0, not NaN', () => expect(stepProgress(base())).toBe(0))
})

describe('completeTask', () => {
  it('completes a task that has no steps', () => {
    const done = completeTask(base(), now)
    expect(done.state).toBe('done')
    expect(done.doneAt).toBe(now.toISOString())
  })
  it('does not mutate the input', () => {
    const t = base()
    completeTask(t, now)
    expect(t.state).toBe('pending')
  })
})

describe('toggleStep', () => {
  it('flips only the requested step', () => {
    const t = toggleStep(base({ steps: steps([false, false]) }), 's1')
    expect(t.steps.map((s) => s.done)).toEqual([false, true])
  })
})

describe('rolloverTasks', () => {
  const today = '2026-10-28'
  it('moves old undone tasks to today and keeps their due date', () => {
    const [t] = rolloverTasks([base({ day: '2026-10-26', due: '2026-10-26T23:59:59' })], today)
    expect(t.day).toBe(today)
    expect(t.due).toBe('2026-10-26T23:59:59')
  })
  it('leaves done tasks alone', () => {
    const t = base({ day: '2026-10-26', state: 'done' })
    expect(rolloverTasks([t], today)[0].day).toBe('2026-10-26')
  })
  it('leaves future tasks alone', () => {
    const t = base({ day: '2026-10-30' })
    expect(rolloverTasks([t], today)[0].day).toBe('2026-10-30')
  })
})

describe('goalProgress', () => {
  const goal: Goal = { id: 'g', title: 'Treinar', target: 3, weekStart: '2026-10-26' }
  it('counts done tasks linked to the goal', () => {
    const tasks = [
      base({ id: 'a', goalId: 'g', state: 'done' }),
      base({ id: 'b', goalId: 'g' }),
      base({ id: 'c', goalId: 'other', state: 'done' })
    ]
    expect(goalProgress(goal, tasks)).toEqual({ done: 1, target: 3 })
  })
  it('is zero with no tasks', () => expect(goalProgress(goal, [])).toEqual({ done: 0, target: 3 }))
})

describe('weekStats', () => {
  it('counts only tasks inside the week', () => {
    const tasks = [
      base({ id: 'a', state: 'done' }),
      base({ id: 'b', day: '2026-10-27', due: '2026-10-27T23:59:59' }),
      base({ id: 'c' }),
      base({ id: 'd', day: '2026-11-03', due: '2026-11-03T23:59:59' })
    ]
    expect(weekStats(tasks, '2026-10-26', now)).toEqual({ done: 1, overdue: 1, pending: 1 })
  })
})

describe('newTask', () => {
  it('defaults due to end of the day, no steps, pending', () => {
    const t = newTask('Pagar conta', '2026-10-28')
    expect(t).toMatchObject({
      title: 'Pagar conta', day: '2026-10-28', due: '2026-10-28T23:59:59', steps: [], state: 'pending'
    })
    expect(t.id).toBeTruthy()
    expect(newTask('a', '2026-10-28').id).not.toBe(t.id)
  })
})

import { setDueTime, toggleDoing, reopenTask, moveTask } from './tasks'

describe('newTask with a time', () => {
  it('uses the given hour as the deadline', () => {
    expect(newTask('x', '2026-11-02', '09:30').due).toBe('2026-11-02T09:30:00')
  })
})

describe('setDueTime', () => {
  it('sets the hour on the task day', () => {
    expect(setDueTime(base({ day: '2026-10-29' }), '14:00').due).toBe('2026-10-29T14:00:00')
  })
  it('an empty time goes back to end of day', () => {
    expect(setDueTime(base({ due: '2026-10-28T09:00:00' }), '').due).toBe('2026-10-28T23:59:59')
  })
})

describe('toggleDoing', () => {
  it('flips pending and doing, and leaves done alone', () => {
    expect(toggleDoing(base()).state).toBe('doing')
    expect(toggleDoing(base({ state: 'doing' })).state).toBe('pending')
    expect(toggleDoing(base({ state: 'done' })).state).toBe('done')
  })
})

describe('reopenTask', () => {
  it('brings a done task back to pending and forgets when it was done', () => {
    const t = reopenTask(base({ state: 'done', doneAt: '2026-10-28T10:00:00.000Z' }))
    expect(t.state).toBe('pending')
    expect(t.doneAt).toBeUndefined()
  })
})

describe('moveTask', () => {
  it('a default end-of-day deadline follows the new day', () => {
    expect(moveTask(base(), '2026-10-30', now).due).toBe('2026-10-30T23:59:59')
  })
  it('keeps a custom hour on the new day', () => {
    const t = base({ day: '2026-10-29', due: '2026-10-29T09:00:00' })
    expect(moveTask(t, '2026-10-31', now)).toMatchObject({ day: '2026-10-31', due: '2026-10-31T09:00:00' })
  })
  it('an overdue task moved forward is no longer overdue', () => {
    const t = base({ due: '2026-10-26T23:59:59' })
    expect(moveTask(t, '2026-10-30', now).due).toBe('2026-10-30T23:59:59')
  })
  it('moving to today after the hour has passed falls back to end of day', () => {
    const t = base({ day: '2026-10-29', due: '2026-10-29T09:00:00' })
    expect(moveTask(t, '2026-10-28', now).due).toBe('2026-10-28T23:59:59')
  })
  it('moving into the past keeps the task late', () => {
    expect(moveTask(base(), '2026-10-20', now).due).toBe('2026-10-20T23:59:59')
  })
})

describe('rolloverTasks and goals from another week', () => {
  const oldGoal: Goal = { id: 'old', title: 'a', target: 1, weekStart: '2026-10-19' }
  const sameGoal: Goal = { id: 'same', title: 'b', target: 1, weekStart: '2026-10-26' }
  it('drops the link to a goal of an earlier week when the task rolls into this week', () => {
    const t = base({ day: '2026-10-21', goalId: 'old' })
    expect(rolloverTasks([t], '2026-10-28', [oldGoal])[0].goalId).toBeUndefined()
  })
  it('keeps the link when the goal belongs to the current week', () => {
    const t = base({ day: '2026-10-26', goalId: 'same' })
    expect(rolloverTasks([t], '2026-10-28', [sameGoal])[0].goalId).toBe('same')
  })
})
