import { dayKey } from './dates'

/** One calendar entry on one day. A multi-day event produces one entry per day. */
export interface CalEvent {
  id: string
  title: string
  /** Local day, `YYYY-MM-DD`. */
  day: string
  /** Local `HH:MM` of the start; absent for all-day events and continuation days. */
  time?: string
  allDay: boolean
}

interface Prop {
  name: string
  params: Record<string, string>
  value: string
}

interface Wall {
  y: number
  mo: number
  d: number
  h: number
  mi: number
  s: number
}

/** A point in time as written in the file: wall-clock fields plus how to read them. */
interface When {
  wall: Wall
  /** `local` (floating), `utc`, or an IANA zone name. */
  zone: string
  dateOnly: boolean
}

interface RawEvent {
  uid: string
  title: string
  start: When
  end?: When
  rrule?: Record<string, string>
  exdates: When[]
  recurrenceId?: When
  cancelled: boolean
}

const DAY_MS = 86_400_000
const MAX_ITERATIONS = 5000

// Windows time zone names, as exported by Outlook.
const WINDOWS_ZONES: Record<string, string> = {
  'E. South America Standard Time': 'America/Sao_Paulo',
  'Eastern Standard Time': 'America/New_York',
  'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver',
  'Pacific Standard Time': 'America/Los_Angeles',
  'GMT Standard Time': 'Europe/London',
  'W. Europe Standard Time': 'Europe/Berlin',
  'Romance Standard Time': 'Europe/Paris',
  'UTC': 'UTC'
}

// ---------- parsing ----------

function unfold(text: string): string[] {
  const lines: string[] = []
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1)
    } else if (line.length > 0) {
      lines.push(line)
    }
  }
  return lines
}

function parseProp(line: string): Prop | null {
  let inQuotes = false
  let colon = -1
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') inQuotes = !inQuotes
    else if (line[i] === ':' && !inQuotes) {
      colon = i
      break
    }
  }
  if (colon < 1) return null
  const [name, ...rawParams] = line.slice(0, colon).split(';')
  const params: Record<string, string> = {}
  for (const p of rawParams) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '')
  }
  return { name: name.toUpperCase(), params, value: line.slice(colon + 1) }
}

const unescapeText = (v: string): string =>
  v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()

function resolveZone(tzid: string | undefined): string {
  if (!tzid) return 'local'
  const zone = WINDOWS_ZONES[tzid] ?? tzid
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return zone
  } catch {
    return 'local'
  }
}

function parseWhen(p: Prop, value = p.value): When | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim())
  if (!m) return null
  const dateOnly = m[4] === undefined || p.params.VALUE === 'DATE'
  const wall: Wall = {
    y: +m[1],
    mo: +m[2],
    d: +m[3],
    h: dateOnly ? 0 : +m[4],
    mi: dateOnly ? 0 : +m[5],
    s: dateOnly ? 0 : +(m[6] ?? 0)
  }
  const zone = dateOnly ? 'local' : m[7] ? 'utc' : resolveZone(p.params.TZID)
  return { wall, zone, dateOnly }
}

function parseRule(value: string): Record<string, string> {
  const rule: Record<string, string> = {}
  for (const part of value.split(';')) {
    const eq = part.indexOf('=')
    if (eq > 0) rule[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1)
  }
  return rule
}

function parseEvents(text: string): RawEvent[] {
  const events: RawEvent[] = []
  let current: Partial<RawEvent> | null = null
  let nested = 0
  for (const line of unfold(text)) {
    const upper = line.toUpperCase()
    if (upper === 'BEGIN:VEVENT') {
      current = { exdates: [], cancelled: false, uid: '', title: '' }
      nested = 0
      continue
    }
    if (!current) continue
    if (upper === 'END:VEVENT') {
      if (current.start) events.push(current as RawEvent)
      current = null
      continue
    }
    if (upper.startsWith('BEGIN:')) {
      nested++
      continue
    }
    if (upper.startsWith('END:')) {
      nested = Math.max(0, nested - 1)
      continue
    }
    if (nested > 0) continue
    const prop = parseProp(line)
    if (!prop) continue
    switch (prop.name) {
      case 'UID':
        current.uid = prop.value
        break
      case 'SUMMARY':
        current.title = unescapeText(prop.value)
        break
      case 'STATUS':
        current.cancelled = prop.value.trim().toUpperCase() === 'CANCELLED'
        break
      case 'DTSTART':
        current.start = parseWhen(prop) ?? undefined
        break
      case 'DTEND':
        current.end = parseWhen(prop) ?? undefined
        break
      case 'RRULE':
        current.rrule = parseRule(prop.value)
        break
      case 'RECURRENCE-ID':
        current.recurrenceId = parseWhen(prop) ?? undefined
        break
      case 'EXDATE':
        for (const v of prop.value.split(',')) {
          const w = parseWhen(prop, v)
          if (w) current.exdates!.push(w)
        }
        break
    }
  }
  return events
}

// ---------- time math ----------

function zoneOffsetMs(zone: string, utcMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
  }).formatToParts(new Date(utcMs))
  const get = (type: string): number => +parts.find((p) => p.type === type)!.value
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return asUtc - Math.floor(utcMs / 1000) * 1000
}

function instant(wall: Wall, zone: string): number {
  if (zone === 'local') return new Date(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi, wall.s).getTime()
  const naive = Date.UTC(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi, wall.s)
  if (zone === 'utc') return naive
  let utc = naive - zoneOffsetMs(zone, naive)
  const again = zoneOffsetMs(zone, utc)
  if (naive - again !== utc) utc = naive - again
  return utc
}

const whenInstant = (w: When): number => instant(w.wall, w.zone)

function addDaysWall(w: Wall, n: number): Wall {
  const t = new Date(Date.UTC(w.y, w.mo - 1, w.d + n, w.h, w.mi, w.s))
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: w.h, mi: w.mi, s: w.s }
}

/** Same day-of-month `n` months later, or null when that month has no such day (e.g. the 31st). */
function addMonthsWall(w: Wall, n: number): Wall | null {
  const t = new Date(Date.UTC(w.y, w.mo - 1 + n, 1))
  const y = t.getUTCFullYear()
  const mo = t.getUTCMonth() + 1
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  return w.d > last ? null : { ...w, y, mo }
}

const weekdayOf = (w: Wall): number => new Date(Date.UTC(w.y, w.mo - 1, w.d)).getUTCDay() // 0 = Sunday
const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

// ---------- recurrence ----------

/** Wall-clock starts of every occurrence up to `limitMs`, honouring COUNT and UNTIL. */
function occurrences(event: RawEvent, limitMs: number): Wall[] {
  const { start, rrule } = event
  if (!rrule) return [start.wall]

  const freq = rrule.FREQ
  const interval = Math.max(1, parseInt(rrule.INTERVAL ?? '1', 10) || 1)
  const count = rrule.COUNT ? parseInt(rrule.COUNT, 10) : Infinity
  let untilMs = Infinity
  if (rrule.UNTIL) {
    const u = parseWhen({ name: 'UNTIL', params: {}, value: rrule.UNTIL })
    if (u) untilMs = u.dateOnly ? whenInstant(u) + DAY_MS - 1 : whenInstant(u)
  }
  const startMs = whenInstant(start)
  const out: Wall[] = []
  const accept = (w: Wall): boolean => {
    const ms = instant(w, start.zone)
    if (ms < startMs) return true // before the series began: skip, keep going
    if (ms > untilMs || ms > limitMs || out.length >= count) return false
    out.push(w)
    return true
  }

  if (freq === 'DAILY') {
    for (let k = 0; k < MAX_ITERATIONS; k++) if (!accept(addDaysWall(start.wall, k * interval))) break
  } else if (freq === 'WEEKLY') {
    const byDay = (rrule.BYDAY ?? DAY_CODES[weekdayOf(start.wall)])
      .split(',')
      .map((c) => DAY_CODES.indexOf(c.slice(-2).toUpperCase()))
      .filter((n) => n >= 0)
      .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // Monday first
    const monday = addDaysWall(start.wall, -((weekdayOf(start.wall) + 6) % 7))
    outer: for (let k = 0; k < MAX_ITERATIONS; k++) {
      for (const dow of byDay) {
        if (!accept(addDaysWall(monday, k * interval * 7 + ((dow + 6) % 7)))) break outer
      }
    }
  } else if (freq === 'MONTHLY' || freq === 'YEARLY') {
    const step = freq === 'YEARLY' ? 12 : 1
    for (let k = 0; k < MAX_ITERATIONS; k++) {
      const w = addMonthsWall(start.wall, k * interval * step)
      if (w && !accept(w)) break
      if (!w && instant(addDaysWall(start.wall, k * 28 * interval * step), start.zone) > limitMs) break
    }
  } else {
    out.push(start.wall)
  }
  return out
}

// ---------- public API ----------

const pad = (n: number): string => String(n).padStart(2, '0')

/** Every calendar entry that falls on a day between `fromKey` and `toKey` (inclusive, local days). */
export function compareEvents(a: CalEvent, b: CalEvent): number {
  return (
    a.day.localeCompare(b.day) ||
    Number(b.allDay) - Number(a.allDay) ||
    (a.time ?? '').localeCompare(b.time ?? '') ||
    a.title.localeCompare(b.title)
  )
}

export function eventsInRange(text: string, fromKey: string, toKey: string): CalEvent[] {
  let raw: RawEvent[]
  try {
    raw = parseEvents(text)
  } catch {
    return []
  }
  const [fy, fm, fd] = fromKey.split('-').map(Number)
  const [ty, tm, td] = toKey.split('-').map(Number)
  const rangeStart = new Date(fy, fm - 1, fd).getTime()
  const rangeEnd = new Date(ty, tm - 1, td + 1).getTime() // exclusive

  // Occurrences replaced or cancelled by a RECURRENCE-ID entry.
  const replaced = new Set<string>()
  for (const e of raw) if (e.recurrenceId) replaced.add(`${e.uid}|${whenInstant(e.recurrenceId)}`)

  const out: CalEvent[] = []
  const emit = (e: RawEvent, startWall: Wall): void => {
    const startMs = instant(startWall, e.start.zone)
    let endMs: number
    if (e.start.dateOnly) {
      const spanDays = e.end ? Math.max(1, Math.round((whenInstant(e.end) - whenInstant(e.start)) / DAY_MS)) : 1
      endMs = new Date(startWall.y, startWall.mo - 1, startWall.d + spanDays).getTime()
    } else {
      endMs = e.end ? startMs + Math.max(0, whenInstant(e.end) - whenInstant(e.start)) : startMs
    }
    const firstDay = e.start.dateOnly
      ? new Date(startWall.y, startWall.mo - 1, startWall.d)
      : new Date(startMs)
    if (endMs <= rangeStart && startMs < rangeStart) return
    if (startMs >= rangeEnd) return

    const lastMs = endMs > startMs ? endMs - 1 : startMs
    let cursor = new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate())
    for (let i = 0; i < 400 && cursor.getTime() <= lastMs; i++) {
      const t = cursor.getTime()
      if (t >= rangeStart && t < rangeEnd) {
        const first = i === 0
        const timed = !e.start.dateOnly && first
        const time = timed ? `${pad(firstDay.getHours())}:${pad(firstDay.getMinutes())}` : undefined
        const day = dayKey(cursor)
        out.push({
          id: `${e.uid}:${day}:${time ?? 'all'}`,
          title: e.title || '(sem título)',
          day,
          time,
          allDay: !timed
        })
      }
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1)
    }
  }

  for (const e of raw) {
    if (e.cancelled) continue
    try {
      if (e.recurrenceId || !e.rrule) {
        emit(e, e.start.wall)
        continue
      }
      const exdates = new Set(e.exdates.map(whenInstant))
      for (const wall of occurrences(e, rangeEnd)) {
        const ms = instant(wall, e.start.zone)
        if (exdates.has(ms) || replaced.has(`${e.uid}|${ms}`)) continue
        emit(e, wall)
      }
    } catch {
      // One broken event must not hide the rest of the calendar.
    }
  }

  return out.sort(compareEvents)
}
