import { addDays, weekStartOfKey } from './dates'
import type { CalEvent } from './ics'
import type { Task } from './types'

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
]
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const pad = (n: number): string => String(n).padStart(2, '0')

/** First day (`YYYY-MM-01`) of the month `n` months away from the month of `key`. */
export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`
}

/** "Dezembro de 2026". */
export function monthTitle(key: string): string {
  const [y, m] = key.split('-').map(Number)
  const name = MONTHS[m - 1]
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${y}`
}

/** The weeks (Monday first) that cover the month of `key`: 4 to 6 rows of 7 day keys. */
export function monthGrid(key: string): string[][] {
  const first = addMonths(key, 0)
  const next = addMonths(key, 1)
  const weeks: string[][] = []
  for (let start = weekStartOfKey(first); start < next; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)))
  }
  return weeks
}

/** "Hoje", "Amanhã", "Ontem", or "Sex, 19 de dez". */
export function dayLabel(key: string, today: string): string {
  if (key === today) return 'Hoje'
  if (key === addDays(today, 1)) return 'Amanhã'
  if (key === addDays(today, -1)) return 'Ontem'
  const [y, m, d] = key.split('-').map(Number)
  const wd = WEEKDAYS[new Date(y, m - 1, d).getDay()]
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${d} de ${MONTHS[m - 1].slice(0, 3)}`
}

export interface AgendaDay {
  day: string
  tasks: Task[]
  events: CalEvent[]
}

/** Days from `from` for `count` days that have unfinished tasks or calendar events, in order. */
export function agendaDays(tasks: Task[], events: CalEvent[], from: string, count: number): AgendaDay[] {
  const to = addDays(from, count - 1)
  const byDay = new Map<string, AgendaDay>()
  const get = (day: string): AgendaDay => {
    let entry = byDay.get(day)
    if (!entry) byDay.set(day, (entry = { day, tasks: [], events: [] }))
    return entry
  }
  for (const t of tasks) if (t.state !== 'done' && t.day >= from && t.day <= to) get(t.day).tasks.push(t)
  for (const e of events) if (e.day >= from && e.day <= to) get(e.day).events.push(e)
  return [...byDay.values()]
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .map((d) => ({ ...d, tasks: d.tasks.sort((a, b) => a.due.localeCompare(b.due)) }))
}
