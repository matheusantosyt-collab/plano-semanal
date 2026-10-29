const pad = (n: number): string => String(n).padStart(2, '0')

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

/** Monday of the week containing `d`. */
export function weekStart(d: Date): string {
  const offset = (d.getDay() + 6) % 7
  return addDays(dayKey(d), -offset)
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function endOfDay(key: string): string {
  return `${key}T23:59:59`
}

/** Monday of the week that contains the given day key. */
export function weekStartOfKey(key: string): string {
  return weekStart(parseKey(key))
}

/** Signed calendar-day difference `to - from`. */
export function diffDays(from: string, to: string): number {
  const utc = (key: string): number => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}
