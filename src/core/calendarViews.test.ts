import { describe, it, expect } from 'vitest'
import { addMonths, agendaDays, dayLabel, monthGrid, monthTitle } from './calendarViews'
import type { Task } from './types'

describe('month', () => {
  it('addMonths goes to the first day, across years', () => {
    expect(addMonths('2026-12-17', 0)).toBe('2026-12-01')
    expect(addMonths('2026-12-17', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01')
  })
  it('title', () => expect(monthTitle('2026-12-01')).toBe('Dezembro de 2026'))
  it('December 2026 starts on Monday 30/11 and has 5 weeks', () => {
    const g = monthGrid('2026-12-17')
    expect(g).toHaveLength(5)
    expect(g[0][0]).toBe('2026-11-30')
    expect(g[4][6]).toBe('2027-01-03')
    expect(g.every((w) => w.length === 7)).toBe(true)
  })
  it('a month that needs 6 rows', () => expect(monthGrid('2026-08-01')).toHaveLength(6))
  it('February 2027 starting on Monday fits in 4 rows', () => expect(monthGrid('2027-02-01')).toHaveLength(4))
})

describe('dayLabel', () => {
  const today = '2026-12-17'
  it('near days by name', () => {
    expect(dayLabel(today, today)).toBe('Hoje')
    expect(dayLabel('2026-12-18', today)).toBe('Amanhã')
    expect(dayLabel('2026-12-16', today)).toBe('Ontem')
  })
  it('others with weekday and date', () => expect(dayLabel('2026-12-19', today)).toBe('Sáb, 19 de dez'))
})

describe('agendaDays', () => {
  const t = (id: string, day: string, over: Partial<Task> = {}): Task => ({
    id, title: id, day, due: `${day}T23:59:59`, steps: [], state: 'pending', ...over
  })
  it('only days with something, unfinished tasks by deadline, events included', () => {
    const days = agendaDays(
      [
        t('b', '2026-12-18'),
        t('a', '2026-12-18', { due: '2026-12-18T09:00:00' }),
        t('feita', '2026-12-19', { state: 'done' }),
        t('longe', '2027-02-01'),
        t('antes', '2026-12-10')
      ],
      [{ id: 'e', title: 'Natal', day: '2026-12-25', allDay: true }],
      '2026-12-17',
      30
    )
    expect(days.map((d) => [d.day, d.tasks.map((x) => x.id), d.events.length])).toEqual([
      ['2026-12-18', ['a', 'b'], 0],
      ['2026-12-25', [], 1]
    ])
  })
})
