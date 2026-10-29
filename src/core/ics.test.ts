import { describe, it, expect } from 'vitest'
import { eventsInRange } from './ics'
import { normalizeCalendarUrl } from './calendarUrl'

/** Wraps VEVENT bodies (one property per line) into a calendar file, with CRLF line ends. */
const cal = (...vevents: string[]): string =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    ...vevents.flatMap((v) => ['BEGIN:VEVENT', ...v.split('\n'), 'END:VEVENT']),
    'END:VCALENDAR'
  ].join('\r\n')

/** The week of the tests: Monday 2026-10-26 to Sunday 2026-11-01. */
const week = (ics: string) => eventsInRange(ics, '2026-10-26', '2026-11-01')
const days = (ics: string) => week(ics).map((e) => e.day)

describe('test environment', () => {
  it('runs in São Paulo time (UTC-3)', () => {
    expect(new Date(2026, 9, 28, 12).getTimezoneOffset()).toBe(180)
  })
})

describe('eventsInRange: times and zones', () => {
  it('keeps floating times as written', () => {
    const [e] = week(cal('UID:1\nSUMMARY:Dentista\nDTSTART:20261028T090000\nDTEND:20261028T100000'))
    expect(e).toMatchObject({ title: 'Dentista', day: '2026-10-28', time: '09:00', allDay: false })
  })
  it('converts UTC times to local time', () => {
    const [e] = week(cal('UID:1\nSUMMARY:x\nDTSTART:20261028T120000Z'))
    expect(e).toMatchObject({ day: '2026-10-28', time: '09:00' })
  })
  it('a UTC time past local midnight lands on the previous local day', () => {
    const [e] = week(cal('UID:1\nSUMMARY:x\nDTSTART:20261029T020000Z'))
    expect(e).toMatchObject({ day: '2026-10-28', time: '23:00' })
  })
  it('converts a named time zone', () => {
    const [e] = week(cal('UID:1\nSUMMARY:x\nDTSTART;TZID=America/New_York:20261028T090000'))
    expect(e.time).toBe('10:00')
  })
  it('understands Windows time zone names', () => {
    const [e] = week(cal('UID:1\nSUMMARY:x\nDTSTART;TZID=E. South America Standard Time:20261028T090000'))
    expect(e.time).toBe('09:00')
  })
  it('falls back to local time for an unknown zone instead of failing', () => {
    const [e] = week(cal('UID:1\nSUMMARY:x\nDTSTART;TZID=Mars/Olympus:20261028T090000'))
    expect(e.time).toBe('09:00')
  })
})

describe('eventsInRange: all-day and multi-day', () => {
  it('an all-day event has no time', () => {
    const list = week(cal('UID:1\nSUMMARY:Feriado\nDTSTART;VALUE=DATE:20261028\nDTEND;VALUE=DATE:20261029'))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ day: '2026-10-28', allDay: true })
    expect(list[0].time).toBeUndefined()
  })
  it('a multi-day all-day event appears on each day, end date excluded', () => {
    expect(days(cal('UID:1\nSUMMARY:Viagem\nDTSTART;VALUE=DATE:20261028\nDTEND;VALUE=DATE:20261031'))).toEqual([
      '2026-10-28',
      '2026-10-29',
      '2026-10-30'
    ])
  })
  it('a timed event that crosses midnight shows on both days', () => {
    const list = week(cal('UID:1\nSUMMARY:Festa\nDTSTART:20261028T220000\nDTEND:20261029T020000'))
    expect(list.map((e) => e.day)).toEqual(['2026-10-28', '2026-10-29'])
    expect(list[0].time).toBe('22:00')
  })
})

describe('eventsInRange: text and filtering', () => {
  it('unfolds long lines and unescapes text', () => {
    const [e] = week(cal('UID:1\nSUMMARY:Reuni\\, ão de\n  planejamento\\; fim\nDTSTART:20261028T090000'))
    expect(e.title).toBe('Reunião de planejamento; fim'.replace('Reunião', 'Reuni, ão'))
  })
  it('skips cancelled events', () => {
    expect(week(cal('UID:1\nSUMMARY:x\nSTATUS:CANCELLED\nDTSTART:20261028T090000'))).toHaveLength(0)
  })
  it('ignores alarms nested inside an event', () => {
    const ics = cal('UID:1\nSUMMARY:Real\nDTSTART:20261028T090000\nBEGIN:VALARM\nSUMMARY:Alarme\nTRIGGER:-PT15M\nEND:VALARM')
    expect(week(ics).map((e) => e.title)).toEqual(['Real'])
  })
  it('leaves out events outside the range', () => {
    expect(week(cal('UID:1\nSUMMARY:x\nDTSTART:20261110T090000'))).toHaveLength(0)
  })
  it('sorts all-day first, then by time, then by title', () => {
    const ics = cal(
      'UID:1\nSUMMARY:B tarde\nDTSTART:20261028T150000',
      'UID:2\nSUMMARY:A manhã\nDTSTART:20261028T080000',
      'UID:3\nSUMMARY:Dia todo\nDTSTART;VALUE=DATE:20261028'
    )
    expect(week(ics).map((e) => e.title)).toEqual(['Dia todo', 'A manhã', 'B tarde'])
  })
  it('garbage input returns no events instead of throwing', () => {
    expect(week('isto não é um calendário')).toEqual([])
    expect(week('')).toEqual([])
  })
})

describe('eventsInRange: recurrence', () => {
  it('weekly on chosen weekdays', () => {
    const ics = cal('UID:1\nSUMMARY:Aula\nDTSTART:20261005T090000\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE')
    expect(days(ics)).toEqual(['2026-10-26', '2026-10-28'])
  })
  it('weekly without BYDAY repeats on the start weekday', () => {
    expect(days(cal('UID:1\nSUMMARY:x\nDTSTART:20261012T090000\nRRULE:FREQ=WEEKLY'))).toEqual(['2026-10-26'])
  })
  it('COUNT counts from the first occurrence, not from the range', () => {
    const one = cal('UID:1\nSUMMARY:x\nDTSTART:20261019T090000\nRRULE:FREQ=WEEKLY;COUNT=1')
    const two = cal('UID:1\nSUMMARY:x\nDTSTART:20261019T090000\nRRULE:FREQ=WEEKLY;COUNT=2')
    expect(days(one)).toEqual([])
    expect(days(two)).toEqual(['2026-10-26'])
  })
  it('UNTIL ends the series', () => {
    const ics = cal('UID:1\nSUMMARY:x\nDTSTART:20261005T090000\nRRULE:FREQ=WEEKLY;UNTIL=20261020T000000Z')
    expect(days(ics)).toEqual([])
  })
  it('EXDATE removes one occurrence', () => {
    const ics = cal('UID:1\nSUMMARY:x\nDTSTART:20261005T090000\nRRULE:FREQ=WEEKLY\nEXDATE:20261026T090000')
    expect(days(ics)).toEqual([])
  })
  it('daily with an interval', () => {
    const ics = cal('UID:1\nSUMMARY:x\nDTSTART:20261026T090000\nRRULE:FREQ=DAILY;INTERVAL=2')
    expect(days(ics)).toEqual(['2026-10-26', '2026-10-28', '2026-10-30', '2026-11-01'])
  })
  it('monthly keeps the day of the month', () => {
    expect(days(cal('UID:1\nSUMMARY:x\nDTSTART:20260928T090000\nRRULE:FREQ=MONTHLY'))).toEqual(['2026-10-28'])
  })
  it('yearly all-day (birthdays)', () => {
    const ics = cal('UID:1\nSUMMARY:Aniversário\nDTSTART;VALUE=DATE:20251028\nRRULE:FREQ=YEARLY')
    expect(week(ics)).toMatchObject([{ day: '2026-10-28', allDay: true }])
  })
  it('a moved occurrence (RECURRENCE-ID) replaces the original', () => {
    const ics = cal(
      'UID:a\nSUMMARY:Reunião\nDTSTART:20261005T090000\nRRULE:FREQ=WEEKLY',
      'UID:a\nSUMMARY:Reunião movida\nRECURRENCE-ID:20261026T090000\nDTSTART:20261026T140000'
    )
    expect(week(ics)).toMatchObject([{ title: 'Reunião movida', time: '14:00' }])
  })
  it('a cancelled single occurrence disappears', () => {
    const ics = cal(
      'UID:a\nSUMMARY:Reunião\nDTSTART:20261005T090000\nRRULE:FREQ=WEEKLY',
      'UID:a\nSUMMARY:Reunião\nSTATUS:CANCELLED\nRECURRENCE-ID:20261026T090000\nDTSTART:20261026T090000'
    )
    expect(week(ics)).toEqual([])
  })
  it('keeps the wall-clock hour across a daylight-saving change in the event zone', () => {
    // New York leaves DST on 2026-11-01; a 09:00 New York meeting stays at 09:00 there.
    const ics = cal('UID:1\nSUMMARY:x\nDTSTART;TZID=America/New_York:20261026T090000\nRRULE:FREQ=DAILY')
    const list = week(ics)
    expect(list.find((e) => e.day === '2026-10-30')?.time).toBe('10:00') // EDT: 13:00Z = 10:00 in UTC-3
    expect(list.find((e) => e.day === '2026-11-01')?.time).toBe('11:00') // EST: 14:00Z = 11:00 in UTC-3
  })
})

describe('normalizeCalendarUrl', () => {
  it('accepts https and turns webcal into https', () => {
    expect(normalizeCalendarUrl('https://calendar.google.com/x/basic.ics')).toBe('https://calendar.google.com/x/basic.ics')
    expect(normalizeCalendarUrl('webcal://example.com/a.ics')).toBe('https://example.com/a.ics')
    expect(normalizeCalendarUrl('  https://example.com/a.ics  ')).toBe('https://example.com/a.ics')
  })
  it('rejects plain http, other schemes, junk and empty input', () => {
    for (const bad of ['http://example.com/a.ics', 'file:///c:/a.ics', 'javascript:alert(1)', 'abc', '']) {
      expect(normalizeCalendarUrl(bad)).toBeNull()
    }
  })
  it('rejects local and private network addresses', () => {
    for (const bad of [
      'https://localhost/a.ics',
      'https://127.0.0.1/a.ics',
      'https://192.168.0.5/a.ics',
      'https://10.0.0.1/a.ics',
      'https://172.20.1.1/a.ics',
      'https://intranet/a.ics'
    ]) {
      expect(normalizeCalendarUrl(bad)).toBeNull()
    }
  })
})
