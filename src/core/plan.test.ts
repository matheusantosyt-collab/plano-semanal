import { describe, it, expect } from 'vitest'
import { generateRoutineTasks, newRoutine, weekdaysLabel } from './routines'
import { carryOver, overdueTasks, reviewDue, taskToInbox, weekSummary } from './review'
import { scheduleInbox } from './tasks'
import { emptyData, type AppData, type Routine, type Task } from './types'

const task = (over: Partial<Task>): Task => ({
  id: 't', title: 'x', day: '2026-12-17', due: '2026-12-17T23:59:59', steps: [], state: 'pending', ...over
})

describe('routines', () => {
  const today = '2026-12-17' // Thursday (weekday 3)
  const gym: Routine = { ...newRoutine('Academia', [0, 2, 4], today, '07:00'), id: 'r' }

  it('a new routine creates its tasks for the next 7 days', () => {
    const { tasks, routines } = generateRoutineTasks([gym], today)
    expect(tasks.map((t) => [t.day, t.due, t.routineId])).toEqual([
      ['2026-12-18', '2026-12-18T07:00:00', 'r'],
      ['2026-12-21', '2026-12-21T07:00:00', 'r'],
      ['2026-12-23', '2026-12-23T07:00:00', 'r']
    ])
    expect(routines[0].generatedUntil).toBe('2026-12-23')
  })
  it('running again the same day creates nothing (a removed task stays removed)', () => {
    const first = generateRoutineTasks([gym], today)
    expect(generateRoutineTasks(first.routines, today).tasks).toEqual([])
  })
  it('the next day only adds the new day at the end', () => {
    const first = generateRoutineTasks([gym], today)
    const next = generateRoutineTasks(first.routines, '2026-12-18')
    expect(next.tasks).toEqual([]) // 24/12 is a Thursday, not a gym day
    const later = generateRoutineTasks(first.routines, '2026-12-19')
    expect(later.tasks.map((t) => t.day)).toEqual(['2026-12-25'])
  })
  it('days missed while the app was closed are skipped', () => {
    const old = { ...gym, generatedUntil: '2026-11-01' }
    const { tasks } = generateRoutineTasks([old], today)
    expect(tasks.every((t) => t.day >= today)).toBe(true)
  })
  it('labels', () => {
    expect(weekdaysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('todo dia')
    expect(weekdaysLabel([4, 0, 1, 2, 3])).toBe('dias úteis')
    expect(weekdaysLabel([2])).toBe('toda qua')
    expect(weekdaysLabel([0, 2, 4])).toBe('seg, qua e sex')
  })
})

describe('overdue and one day', () => {
  const now = new Date(2026, 11, 17, 10)
  it('lists overdue tasks, oldest first', () => {
    const tasks = [
      task({ id: 'a', due: '2026-12-16T23:59:59' }),
      task({ id: 'b', due: '2026-12-15T23:59:59' }),
      task({ id: 'c' }),
      task({ id: 'd', due: '2026-12-10T23:59:59', state: 'done' })
    ]
    expect(overdueTasks(tasks, now).map((t) => t.id)).toEqual(['b', 'a'])
  })
  it('a task goes to one day and back with the same id', () => {
    const item = taskToInbox(task({ id: 'k', title: 'Violão' }), now)
    expect(item).toEqual({ id: 'k', title: 'Violão', createdAt: now.toISOString() })
    expect(scheduleInbox(item, '2026-12-20', '09:00')).toMatchObject({
      id: 'k', title: 'Violão', day: '2026-12-20', due: '2026-12-20T09:00:00', state: 'pending'
    })
  })
})

describe('week summary', () => {
  const start = '2026-12-14'
  const data: AppData = {
    ...emptyData,
    tasks: [
      task({ id: 'a', day: '2026-12-15', due: '2026-12-15T12:00:00', state: 'done', doneAt: new Date(2026, 11, 15, 15).toISOString() }),
      task({ id: 'b', day: '2026-12-16', state: 'done', doneAt: new Date(2026, 11, 16, 9).toISOString(), goalId: 'g' }),
      task({ id: 'c', day: '2026-12-18' }),
      task({ id: 'd', day: '2026-12-22' })
    ],
    goals: [{ id: 'g', title: 'Exercício', target: 3, weekStart: start }]
  }

  it('counts done, done late, pending and goals', () => {
    const s = weekSummary(data, start)
    expect(s).toMatchObject({ done: 2, doneLate: 1 })
    expect(s.pending.map((t) => t.id)).toEqual(['c'])
    expect(s.goals).toEqual([{ goal: data.goals[0], done: 1, target: 3 }])
  })
  it('due on Sunday evening for this week, otherwise for last week', () => {
    expect(reviewDue(data, new Date(2026, 11, 20, 19))).toBe('2026-12-14')
    expect(reviewDue(data, new Date(2026, 11, 20, 12))).toBeNull() // last week was empty
    expect(reviewDue(data, new Date(2026, 11, 22, 9))).toBe('2026-12-14')
  })
  it('not again once seen', () =>
    expect(reviewDue({ ...data, reviewedWeek: '2026-12-14' }, new Date(2026, 11, 21, 9))).toBeNull())
  it('carry over moves unfinished tasks to next Monday', () => {
    const moved = carryOver(data.tasks, start, new Date(2026, 11, 20, 19))
    expect(moved.find((t) => t.id === 'c')).toMatchObject({ day: '2026-12-21', due: '2026-12-21T23:59:59' })
    expect(moved.find((t) => t.id === 'a')!.day).toBe('2026-12-15')
  })
})
