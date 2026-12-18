import { addDays, dayKey } from './dates'

export interface QuickAddParse {
  /** What is left once the date words are taken out. */
  title: string
  /** `YYYY-MM-DD`, when the text named a day. */
  day?: string
  /** `HH:MM`, when the text named an hour. */
  time?: string
  /** Weekdays (0 = Monday) when the text asked for a repeating task, e.g. "toda segunda". */
  repeat?: number[]
}

const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Full names are always read as days; short ones only after "na", "no", "toda"… (so "ter reunião" stays a title). */
const WEEKDAYS: Array<{ full: string[]; short: string }> = [
  { full: ['segunda', 'segunda-feira'], short: 'seg' },
  { full: ['terca', 'terca-feira'], short: 'ter' },
  { full: ['quarta', 'quarta-feira'], short: 'qua' },
  { full: ['quinta', 'quinta-feira'], short: 'qui' },
  { full: ['sexta', 'sexta-feira'], short: 'sex' },
  { full: ['sabado'], short: 'sab' },
  { full: ['domingo'], short: 'dom' }
]

function weekdayOf(word: string, allowShort: boolean): number | null {
  const w = word.replace(/[,.;]$/, '')
  const i = WEEKDAYS.findIndex((d) => d.full.includes(w) || (allowShort && d.short === w))
  return i < 0 ? null : i
}

const pad = (n: number): string => String(n).padStart(2, '0')
const PREP = new Set(['na', 'no', 'nesta', 'neste', 'nessa', 'nesse', 'proxima', 'proximo', 'para', 'pra'])
const AT = new Set(['as', 'ate'])

/** Monday-based weekday of a day key. */
const weekdayOfKey = (key: string): number => {
  const [y, m, d] = key.split('-').map(Number)
  return (new Date(y, m - 1, d).getDay() + 6) % 7
}

/** Next date with that weekday, after today (said on a Monday, "segunda" is the next one). */
function nextWeekday(today: string, weekday: number): string {
  const diff = (weekday - weekdayOfKey(today) + 7) % 7 || 7
  return addDays(today, diff)
}

function readTime(word: string): string | null {
  const m = /^(\d{1,2})(?:(?:h|:)(\d{2})?|h)$/.exec(word.replace(/[,.;]$/, ''))
  if (!m) return null
  const h = Number(m[1])
  const min = m[2] ? Number(m[2]) : 0
  if (h > 23 || min > 59) return null
  return `${pad(h)}:${pad(min)}`
}

function readDate(word: string, today: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(word.replace(/[,.;]$/, ''))
  if (!m) return null
  const [ty] = today.split('-').map(Number)
  let year = m[3] ? Number(m[3]) : ty
  if (year < 100) year += 2000
  const date = new Date(year, Number(m[2]) - 1, Number(m[1]))
  if (date.getDate() !== Number(m[1])) return null
  let key = dayKey(date)
  // Without a year, a date already past means next year.
  if (!m[3] && key < today) key = dayKey(new Date(year + 1, Number(m[2]) - 1, Number(m[1])))
  return key
}

/** Day `n` of this month, or of the next one if it is already past. */
function dayOfMonth(n: number, today: string): string | null {
  if (n < 1 || n > 31) return null
  const [y, m] = today.split('-').map(Number)
  for (let k = 0; k < 13; k++) {
    const date = new Date(y, m - 1 + k, n)
    if (date.getDate() !== n) continue
    const key = dayKey(date)
    if (key >= today) return key
  }
  return null
}

/**
 * Reads dates written in Portuguese inside a new task's text: "hoje", "amanhã", "depois de amanhã",
 * weekday names, "dia 20", "20/12", hours ("14h", "14h30", "às 9"), and repeats ("todo dia",
 * "dias úteis", "toda segunda e quarta"). The words used are removed from the title.
 */
export function parseQuickAdd(text: string, now: Date): QuickAddParse {
  const today = dayKey(now)
  const words = text.trim().split(/\s+/).filter(Boolean)
  const f = words.map(fold)
  const used = new Array<boolean>(words.length).fill(false)
  const out: QuickAddParse = { title: '' }
  const take = (from: number, count: number): void => {
    for (let k = from; k < from + count; k++) used[k] = true
  }

  for (let i = 0; i < words.length; i++) {
    if (used[i]) continue
    const w = f[i].replace(/[,.;]$/, '')

    // Repeats: "todo dia", "todos os dias", "dias uteis", "toda semana", "toda segunda e quarta".
    if (!out.repeat) {
      if ((w === 'todo' || w === 'todos') && /^dias?[,.;]?$/.test(f[i + 1] ?? '')) {
        out.repeat = [0, 1, 2, 3, 4, 5, 6]
        take(i, 2)
        continue
      }
      if (w === 'todos' && f[i + 1] === 'os' && /^dias[,.;]?$/.test(f[i + 2] ?? '')) {
        out.repeat = [0, 1, 2, 3, 4, 5, 6]
        take(i, 3)
        continue
      }
      if (w === 'dias' && /^uteis[,.;]?$/.test(f[i + 1] ?? '')) {
        out.repeat = [0, 1, 2, 3, 4]
        take(i, 2)
        continue
      }
      if ((w === 'toda' || w === 'todo') && /^semana[,.;]?$/.test(f[i + 1] ?? '')) {
        out.repeat = [weekdayOfKey(today)]
        take(i, 2)
        continue
      }
      if (w === 'toda' || w === 'todo' || w === 'todas' || w === 'todos') {
        const days: number[] = []
        let j = i + 1
        while (j < words.length) {
          const d = weekdayOf(f[j], true)
          if (d !== null) {
            days.push(d)
            j++
          } else if ((f[j] === 'e' || f[j] === ',') && weekdayOf(f[j + 1] ?? '', true) !== null) j++
          else break
        }
        if (days.length > 0) {
          out.repeat = [...new Set(days)].sort()
          take(i, j - i)
          continue
        }
      }
    }

    if (!out.day && !out.repeat) {
      if (w === 'hoje') {
        out.day = today
        take(i, 1)
        continue
      }
      if (w === 'amanha') {
        out.day = addDays(today, 1)
        take(i, 1)
        continue
      }
      if (w === 'depois' && f[i + 1] === 'de' && /^amanha[,.;]?$/.test(f[i + 2] ?? '')) {
        out.day = addDays(today, 2)
        take(i, 3)
        continue
      }
      if (w === 'dia' && /^\d{1,2}[,.;]?$/.test(f[i + 1] ?? '')) {
        const key = dayOfMonth(parseInt(f[i + 1], 10), today)
        if (key) {
          out.day = key
          take(i, 2)
          continue
        }
      }
      const date = readDate(w, today)
      if (date) {
        out.day = date
        take(i, 1)
        continue
      }
      const prep = PREP.has(w)
      const wd = weekdayOf(prep ? (f[i + 1] ?? '') : w, prep)
      if (wd !== null) {
        out.day = nextWeekday(today, wd)
        take(i, prep ? 2 : 1)
        continue
      }
    }

    if (!out.time) {
      const at = AT.has(w)
      const time = readTime(at ? (f[i + 1] ?? '') : w)
      // A bare number after "às" ("às 9") is an hour too.
      const bare = w === 'as' && /^\d{1,2}[,.;]?$/.test(f[i + 1] ?? '') ? readTime(`${parseInt(f[i + 1], 10)}h`) : null
      if (time || bare) {
        out.time = (time ?? bare)!
        take(i, at ? 2 : 1)
        continue
      }
    }
  }

  // Little words left dangling at the ends ("pagar luz na", "às") go too.
  let kept = words.filter((_, k) => !used[k])
  const loose = new Set(['na', 'no', 'as', 'a', 'e', 'de', 'para', 'pra', ','])
  while (kept.length > 1 && loose.has(fold(kept[kept.length - 1]))) kept = kept.slice(0, -1)
  out.title = kept.join(' ').replace(/[,;]$/, '').trim()
  if (!out.title) {
    // Nothing but date words: keep the text as written.
    return { title: text.trim() }
  }
  return out
}
