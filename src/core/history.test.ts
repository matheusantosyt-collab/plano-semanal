import { describe, it, expect } from 'vitest'
import { historyGroups, weeklyDone } from './history'
import type { Task } from './types'

/** `doneAt` as the app stores it: an ISO string from a local time. */
const doneAt = (y: number, m: number, d: number, h: number, min = 0): string =>
  new Date(y, m - 1, d, h, min).toISOString()

const done = (id: string, title: string, finished: string | undefined, due: string): Task => ({
  id,
  title,
  day: due.slice(0, 10),
  due,
  steps: [],
  state: 'done',
  doneAt: finished
})

const tasks: Task[] = [
  done('a', 'Relatório', doneAt(2026, 12, 15, 9, 30), '2026-12-15T23:59:59'),
  done('b', 'Ligar pro banco', doneAt(2026, 12, 16, 15, 0), '2026-12-16T14:00:00'),
  done('c', 'Academia', doneAt(2026, 12, 15, 18, 5), '2026-12-15T23:59:59'),
  { ...done('d', 'Pendente', undefined, '2026-12-16T23:59:59'), state: 'pending' }
]

describe('historyGroups', () => {
  it('groups finished tasks by day, newest day and newest time first', () => {
    const g = historyGroups(tasks)
    expect(g.map((d) => d.day)).toEqual(['2026-12-16', '2026-12-15'])
    expect(g[1].items.map((i) => [i.task.id, i.time])).toEqual([
      ['c', '18:05'],
      ['a', '09:30']
    ])
  })
  it('marks a task finished after its deadline as late', () => {
    const g = historyGroups(tasks)
    expect(g[0].items[0]).toMatchObject({ onTime: false })
    expect(g[1].items[0]).toMatchObject({ onTime: true })
  })
  it('leaves out unfinished tasks', () =>
    expect(historyGroups(tasks).flatMap((d) => d.items.map((i) => i.task.id))).not.toContain('d'))
  it('search ignores case and accents', () => {
    const g = historyGroups(tasks, 'RELATORIO')
    expect(g.flatMap((d) => d.items.map((i) => i.task.id))).toEqual(['a'])
  })
  it('a task without a finish time uses its planned day and shows no time', () => {
    const g = historyGroups([done('x', 'Antiga', undefined, '2026-11-02T23:59:59')])
    expect(g).toEqual([{ day: '2026-11-02', items: [{ task: expect.anything(), time: '', onTime: true }] }])
  })
  it('nothing finished: no groups', () => expect(historyGroups([])).toEqual([]))
})

describe('weeklyDone', () => {
  const now = new Date(2026, 11, 17, 10) // Thursday
  it('counts per week, this week last', () => {
    const w = weeklyDone(
      [...tasks, done('e', 'Antes', doneAt(2026, 12, 9, 10), '2026-12-09T23:59:59')],
      now,
      3
    )
    expect(w).toEqual([
      { weekStart: '2026-11-30', count: 0 },
      { weekStart: '2026-12-07', count: 1 },
      { weekStart: '2026-12-14', count: 3 }
    ])
  })
  it('ignores tasks older than the window', () =>
    expect(weeklyDone([done('z', 'Velha', doneAt(2026, 1, 5, 10), '2026-01-05T23:59:59')], now, 4).every((w) => w.count === 0)).toBe(true))
})
