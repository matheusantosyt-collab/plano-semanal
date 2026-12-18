import { addDays, dayKey, weekStart } from './dates'
import type { Task } from './types'

export interface HistoryItem {
  task: Task
  /** Local `HH:MM` it was finished, or '' when the time was not recorded. */
  time: string
  /** Finished by its deadline. */
  onTime: boolean
}

export interface HistoryDay {
  /** Local `YYYY-MM-DD` it was finished. */
  day: string
  items: HistoryItem[]
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** When a task was finished; old data without `doneAt` falls back to its planned day. */
function finishedAt(task: Task): Date | null {
  if (!task.doneAt) return null
  const d = new Date(task.doneAt)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Text comparison that ignores case and accents ("relatorio" finds "Relatório"). */
const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** Finished tasks grouped by the day they were finished, newest first, filtered by `query`. */
export function historyGroups(tasks: Task[], query = ''): HistoryDay[] {
  const q = fold(query.trim())
  const items = tasks
    .filter((t) => t.state === 'done' && (!q || fold(t.title).includes(q)))
    .map((task) => {
      const at = finishedAt(task)
      return {
        task,
        at,
        day: at ? dayKey(at) : task.day,
        time: at ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : '',
        onTime: at ? at.getTime() <= new Date(task.due).getTime() : true
      }
    })
    .sort((a, b) => {
      if (a.day !== b.day) return a.day < b.day ? 1 : -1
      return (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0)
    })

  const groups: HistoryDay[] = []
  for (const { task, day, time, onTime } of items) {
    const last = groups[groups.length - 1]
    const item = { task, time, onTime }
    if (last && last.day === day) last.items.push(item)
    else groups.push({ day, items: [item] })
  }
  return groups
}

/** Tasks finished in each of the last `weeks` weeks (Monday start), oldest first, this week last. */
export function weeklyDone(tasks: Task[], now: Date, weeks = 8): { weekStart: string; count: number }[] {
  const current = weekStart(now)
  const starts = Array.from({ length: weeks }, (_, i) => addDays(current, (i - weeks + 1) * 7))
  const counts = new Map(starts.map((s) => [s, 0]))
  for (const t of tasks) {
    if (t.state !== 'done') continue
    const at = finishedAt(t)
    const ws = weekStart(at ?? new Date(`${t.day}T12:00:00`))
    if (counts.has(ws)) counts.set(ws, counts.get(ws)! + 1)
  }
  return starts.map((s) => ({ weekStart: s, count: counts.get(s)! }))
}
