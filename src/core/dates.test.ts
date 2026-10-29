import { describe, it, expect } from 'vitest'
import { dayKey, addDays, weekStart, weekDays, endOfDay } from './dates'

describe('dates', () => {
  it('weekStart of a Wednesday is that Monday', () => {
    expect(weekStart(new Date(2026, 9, 28))).toBe('2026-10-26')
  })
  it('weekStart of a Sunday belongs to the week that started on Monday', () => {
    expect(weekStart(new Date(2026, 10, 1))).toBe('2026-10-26')
  })
  it('weekDays returns 7 keys from Monday to Sunday', () => {
    const days = weekDays('2026-10-26')
    expect(days).toHaveLength(7)
    expect(days[0]).toBe('2026-10-26')
    expect(days[6]).toBe('2026-11-01')
  })
  it('addDays crosses month boundaries', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
  })
  it('dayKey formats local date', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  it('endOfDay is local 23:59:59', () => {
    expect(endOfDay('2026-10-28')).toBe('2026-10-28T23:59:59')
  })
})

describe('diffDays', () => {
  it('counts calendar days between keys, signed', async () => {
    const { diffDays } = await import('./dates')
    expect(diffDays('2026-10-28', '2026-10-29')).toBe(1)
    expect(diffDays('2026-10-28', '2026-10-25')).toBe(-3)
    expect(diffDays('2026-10-31', '2026-11-01')).toBe(1)
    expect(diffDays('2026-10-28', '2026-10-28')).toBe(0)
  })
})
