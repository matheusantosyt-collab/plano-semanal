import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { emptyData, type AppData } from '../core/types'

const FILE = 'plano-semanal.json'

export interface Store {
  load(): AppData
  save(data: AppData): void
}

function isAppData(value: unknown): value is AppData {
  const v = value as Partial<AppData> | null
  return !!v && v.version === 1 && Array.isArray(v.tasks) && Array.isArray(v.goals)
}

function read(path: string): AppData | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
    return isAppData(parsed) ? { ...parsed, settings: { ...emptyData.settings, ...parsed.settings } } : null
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
