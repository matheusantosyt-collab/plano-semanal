import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { normalizeCalendarUrl } from '../core/calendarUrl'
import { endOfDay } from '../core/dates'
import {
  emptyData,
  type AppData,
  type CalendarSource,
  type Goal,
  type InboxItem,
  type Routine,
  type Settings,
  type Step,
  type Task,
  type TaskState
} from '../core/types'

const FILE = 'plano-semanal.json'
const DAY = /^\d{4}-\d{2}-\d{2}$/
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
const STATES: TaskState[] = ['pending', 'doing', 'done']

export interface Store {
  load(): AppData
  save(data: AppData): void
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object'

function normalizeStep(raw: unknown): Step | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.text !== 'string') return null
  return { id: raw.id, text: raw.text, done: raw.done === true }
}

function normalizeTask(raw: unknown): Task | null {
  if (!isObject(raw)) return null
  if (typeof raw.id !== 'string' || typeof raw.title !== 'string') return null
  if (typeof raw.day !== 'string' || !DAY.test(raw.day)) return null
  const due =
    typeof raw.due === 'string' && DATETIME.test(raw.due) && !Number.isNaN(new Date(raw.due).getTime())
      ? raw.due
      : endOfDay(raw.day)
  const task: Task = {
    id: raw.id,
    title: raw.title,
    day: raw.day,
    due,
    steps: Array.isArray(raw.steps)
      ? raw.steps.map(normalizeStep).filter((s): s is Step => s !== null)
      : [],
    state: STATES.includes(raw.state as TaskState) ? (raw.state as TaskState) : 'pending'
  }
  if (typeof raw.goalId === 'string') task.goalId = raw.goalId
  if (typeof raw.doneAt === 'string') task.doneAt = raw.doneAt
  if (typeof raw.routineId === 'string') task.routineId = raw.routineId
  return task
}

function normalizeInbox(raw: unknown): InboxItem | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') return null
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : new Date(0).toISOString()
  return { id: raw.id, title: raw.title, createdAt }
}

const TIME = /^\d{2}:\d{2}$/

function normalizeRoutine(raw: unknown): Routine | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') return null
  if (typeof raw.generatedUntil !== 'string' || !DAY.test(raw.generatedUntil)) return null
  const weekdays = Array.isArray(raw.weekdays)
    ? [...new Set(raw.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    : []
  if (weekdays.length === 0) return null
  const routine: Routine = { id: raw.id, title: raw.title, weekdays, generatedUntil: raw.generatedUntil }
  if (typeof raw.time === 'string' && TIME.test(raw.time)) routine.time = raw.time
  return routine
}

function normalizeGoal(raw: unknown): Goal | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') return null
  if (typeof raw.target !== 'number' || !Number.isFinite(raw.target) || raw.target < 1) return null
  if (typeof raw.weekStart !== 'string' || !DAY.test(raw.weekStart)) return null
  return { id: raw.id, title: raw.title, target: raw.target, weekStart: raw.weekStart }
}

function normalizeCalendar(raw: unknown): CalendarSource | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  const url = typeof raw.url === 'string' ? normalizeCalendarUrl(raw.url) : null
  return url ? { id: raw.id, name: raw.name, url } : null
}

function normalizeSettings(raw: unknown): Settings {
  const s = isObject(raw) ? raw : {}
  const pick = (key: keyof Settings): boolean =>
    typeof s[key] === 'boolean' ? (s[key] as boolean) : emptyData.settings[key]
  return {
    launchAtLogin: pick('launchAtLogin'),
    sound: pick('sound'),
    reducedEffects: pick('reducedEffects'),
    startHidden: pick('startHidden')
  }
}

/** Turns anything parsed from disk or sent over IPC into valid app data, or null if it is not app data at all. */
export function normalize(value: unknown): AppData | null {
  if (!isObject(value) || value.version !== 1) return null
  if (!Array.isArray(value.tasks) || !Array.isArray(value.goals)) return null
  return {
    version: 1,
    tasks: value.tasks.map(normalizeTask).filter((t): t is Task => t !== null),
    goals: value.goals.map(normalizeGoal).filter((g): g is Goal => g !== null),
    calendars: Array.isArray(value.calendars)
      ? value.calendars.map(normalizeCalendar).filter((c): c is CalendarSource => c !== null)
      : [],
    inbox: Array.isArray(value.inbox)
      ? value.inbox.map(normalizeInbox).filter((i): i is InboxItem => i !== null)
      : [],
    routines: Array.isArray(value.routines)
      ? value.routines.map(normalizeRoutine).filter((r): r is Routine => r !== null)
      : [],
    ...(typeof value.reviewedWeek === 'string' && DAY.test(value.reviewedWeek)
      ? { reviewedWeek: value.reviewedWeek }
      : {}),
    settings: normalizeSettings(value.settings)
  }
}

function read(path: string): AppData | null {
  try {
    return normalize(JSON.parse(readFileSync(path, 'utf8')))
  } catch {
    return null
  }
}

export function createStore(dir: string): Store {
  const main = join(dir, FILE)
  const bak = `${main}.bak`
  const tmp = `${main}.tmp`

  return {
    load() {
      return read(main) ?? read(bak) ?? structuredClone(emptyData)
    },
    save(data) {
      mkdirSync(dir, { recursive: true })
      writeFileSync(tmp, JSON.stringify(data, null, 2))
      if (existsSync(main)) copyFileSync(main, bak)
      renameSync(tmp, main)
    }
  }
}
