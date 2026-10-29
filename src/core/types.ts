export type TaskState = 'pending' | 'doing' | 'done'

export interface Step {
  id: string
  text: string
  done: boolean
}

export interface Task {
  id: string
  title: string
  /** Planned day, local `YYYY-MM-DD`. */
  day: string
  /** Deadline, local ISO datetime without zone, e.g. `2026-10-28T23:59:59`. */
  due: string
  steps: Step[]
  goalId?: string
  state: TaskState
  doneAt?: string
}

export interface Goal {
  id: string
  title: string
  target: number
  /** Monday of the week this goal belongs to. */
  weekStart: string
}

export interface Settings {
  launchAtLogin: boolean
  sound: boolean
  reducedEffects: boolean
}

/** An external calendar followed by its public .ics address (read-only). */
export interface CalendarSource {
  id: string
  name: string
  url: string
}

export interface AppData {
  version: 1
  tasks: Task[]
  goals: Goal[]
  calendars: CalendarSource[]
  settings: Settings
}

export const emptyData: AppData = {
  version: 1,
  tasks: [],
  goals: [],
  calendars: [],
  settings: { launchAtLogin: true, sound: true, reducedEffects: false }
}
