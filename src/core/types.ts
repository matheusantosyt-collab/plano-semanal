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
  /** Set on tasks a routine created. */
  routineId?: string
}

/** Something to do "one day": no date yet, kept out of the week. */
export interface InboxItem {
  id: string
  title: string
  createdAt: string
}

/** A task that repeats on some weekdays. */
export interface Routine {
  id: string
  title: string
  /** Optional `HH:MM` deadline; without it the deadline is the end of the day. */
  time?: string
  /** 0 = Monday … 6 = Sunday. */
  weekdays: number[]
  /** Last day (`YYYY-MM-DD`) tasks were created up to; a removed task is not created again. */
  generatedUntil: string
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
  /** When the app starts with Windows, stay in the tray instead of opening the window. */
  startHidden: boolean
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
  inbox: InboxItem[]
  routines: Routine[]
  /** Monday of the last week whose summary was seen. */
  reviewedWeek?: string
  settings: Settings
}

export const emptyData: AppData = {
  version: 1,
  tasks: [],
  goals: [],
  calendars: [],
  inbox: [],
  routines: [],
  settings: { launchAtLogin: true, sound: true, reducedEffects: false, startHidden: true }
}
