import { describe, it, expect } from 'vitest'
import { deadlineStatus } from './deadline'
import type { Task } from './types'

const now = new Date(2026, 9, 28, 10, 0)
const task = (due: string, state: Task['state'] = 'pending'): Task => ({
  id: 't', title: 'x', day: due.slice(0, 10), due, steps: [], state
})

describe('deadlineStatus', () => {
  it('done task has no level', () => {
    expect(deadlineStatus(task('2026-10-20T23:59:59', 'done'), now).level).toBe('none')
  })
  it('due later today is "today"', () => {
    const s = deadlineStatus(task('2026-10-28T23:59:59'), now)
    expect(s.level).toBe('today')
    expect(s.label).toBe('vence hoje')
  })
  it('due tomorrow is soon', () => {
    const s = deadlineStatus(task('2026-10-29T23:59:59'), now)
    expect(s.level).toBe('soon')
    expect(s.label).toBe('em 1 dia')
  })
  it('due in 2 days is soon', () => {
    const s = deadlineStatus(task('2026-10-30T23:59:59'), now)
    expect(s.level).toBe('soon')
    expect(s.label).toBe('em 2 dias')
  })
  it('due in 5 days is none but still labelled', () => {
    const s = deadlineStatus(task('2026-11-02T23:59:59'), now)
    expect(s.level).toBe('none')
    expect(s.label).toBe('em 5 dias')
  })
  it('due yesterday is overdue by 1 day', () => {
    const s = deadlineStatus(task('2026-10-27T23:59:59'), now)
    expect(s).toEqual({ level: 'overdue', label: 'atrasada há 1 dia', daysLate: 1 })
  })
  it('due 3 days ago is overdue by 3 days', () => {
    expect(deadlineStatus(task('2026-10-25T23:59:59'), now).label).toBe('atrasada há 3 dias')
  })
  it('due earlier today (hour passed) is overdue with 0 days', () => {
    const s = deadlineStatus(task('2026-10-28T09:00:00'), now)
    expect(s).toEqual({ level: 'overdue', label: 'atrasada', daysLate: 0 })
  })
})
