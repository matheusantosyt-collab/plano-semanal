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

export interface AppData {
  version: 1
  tasks: Task[]
  goals: Goal[]
  settings: Settings
}

export const emptyData: AppData = {
  version: 1,
  tasks: [],
  goals: [],
  settings: { launchAtLogin: true, sound: true, reducedEffects: false }
}
