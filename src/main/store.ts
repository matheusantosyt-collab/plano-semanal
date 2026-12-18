import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { emptyData, type AppData } from '../core/types'
import { normalize } from '../core/normalize'

export { normalize }

const FILE = 'plano-semanal.json'

export interface Store {
  load(): AppData
  save(data: AppData): void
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
