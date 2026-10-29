import { describe, it, expect } from 'vitest'
import { alertLevel, alertSummary, shouldPlaySound } from './alerts'
import type { Task } from './types'

const now = new Date(2026, 9, 28, 10, 0)
const t = (due: string, state: Task['state'] = 'pending'): Task => ({
  id: due + state, title: 'x', day: due.slice(0, 10), due, steps: [], state
})
const overdue = t('2026-10-27T23:59:59')
const today = t('2026-10-28T23:59:59')
const soon = t('2026-10-29T23:59:59')

describe('alertLevel', () => {
  it('3 when anything is overdue', () => expect(alertLevel([overdue, today], now)).toBe(3))
  it('2 when something is due today', () => expect(alertLevel([today, soon], now)).toBe(2))
  it('1 when only soon', () => expect(alertLevel([soon], now)).toBe(1))
  it('0 when empty', () => expect(alertLevel([], now)).toBe(0))
  it('ignores done tasks', () =>
    expect(alertLevel([t('2026-10-20T23:59:59', 'done')], now)).toBe(0))
})

describe('alertSummary', () => {
  it('plural overdue', () => {
    const s = alertSummary([overdue, t('2026-10-26T23:59:59'), today], now)
    expect(s).toMatchObject({ overdue: 2, today: 1, text: '2 tarefas atrasadas' })
  })
  it('singular overdue', () =>
    expect(alertSummary([overdue], now).text).toBe('1 tarefa atrasada'))
  it('due today only', () =>
    expect(alertSummary([today, today, today], now).text).toBe('3 tarefas vencem hoje'))
  it('one due today only', () =>
    expect(alertSummary([today], now).text).toBe('1 tarefa vence hoje'))
  it('nothing', () => expect(alertSummary([], now).text).toBe(''))
})

describe('shouldPlaySound', () => {
  const min = 60_000
  it('never below level 3', () =>
    expect(shouldPlaySound({ lastAt: null, countToday: 0 }, 1000, 2)).toBe(false))
  it('first time at level 3', () =>
    expect(shouldPlaySound({ lastAt: null, countToday: 0 }, 1000, 3)).toBe(true))
  it('not again within 15 minutes', () =>
    expect(shouldPlaySound({ lastAt: 0, countToday: 1 }, 14 * min, 3)).toBe(false))
  it('again after 15 minutes', () =>
    expect(shouldPlaySound({ lastAt: 0, countToday: 1 }, 15 * min, 3)).toBe(true))
  it('stops after 8 plays in a day', () =>
    expect(shouldPlaySound({ lastAt: 0, countToday: 8 }, 60 * min, 3)).toBe(false))
})
