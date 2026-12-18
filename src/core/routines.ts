import { addDays, endOfDay } from './dates'
import type { Routine, Task } from './types'

/** How far ahead routine tasks are created, in days after today. */
export const ROUTINE_AHEAD_DAYS = 6

/** Monday-based weekday (0 = Monday) of a day key. */
export function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return (new Date(y, m - 1, d).getDay() + 6) % 7
}

export function newRoutine(title: string, weekdays: number[], today: string, time?: string): Routine {
  const routine: Routine = {
    id: crypto.randomUUID(),
    title,
    weekdays: [...new Set(weekdays)].sort(),
    generatedUntil: addDays(today, -1)
  }
  if (time) routine.time = time
  return routine
}

/**
 * Creates the routine tasks due from today to `ROUTINE_AHEAD_DAYS` ahead that were not created yet.
 * Days missed while the app was closed are skipped (no pile of old repeats), and a task the person
 * removed is not created again, because each routine remembers how far it already went.
 */
export function generateRoutineTasks(
  routines: Routine[],
  today: string
): { tasks: Task[]; routines: Routine[] } {
  const until = addDays(today, ROUTINE_AHEAD_DAYS)
  const tasks: Task[] = []
  const next = routines.map((r) => {
    if (r.generatedUntil >= until) return r
    let day = r.generatedUntil < today ? today : addDays(r.generatedUntil, 1)
    while (day <= until) {
      if (r.weekdays.includes(weekdayOfKey(day))) {
        tasks.push({
          id: crypto.randomUUID(),
          title: r.title,
          day,
          due: r.time ? `${day}T${r.time}:00` : endOfDay(day),
          steps: [],
          state: 'pending',
          routineId: r.id
        })
      }
      day = addDays(day, 1)
    }
    return { ...r, generatedUntil: until }
  })
  return { tasks, routines: next }
}

const NAMES = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

/** "todo dia", "dias úteis", "seg, qua e sex". */
export function weekdaysLabel(weekdays: number[]): string {
  const d = [...weekdays].sort()
  if (d.length === 7) return 'todo dia'
  if (d.join() === '0,1,2,3,4') return 'dias úteis'
  if (d.join() === '5,6') return 'fim de semana'
  const names = d.map((i) => NAMES[i])
  return names.length === 1 ? `toda ${names[0]}` : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
}
