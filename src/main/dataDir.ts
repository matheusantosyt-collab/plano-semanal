import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { normalize } from './store'
import type { AppData } from '../core/types'

const CONFIG = 'config.json'
export const DATA_FILE = 'plano-semanal.json'

/** Where the data lives: a folder the person chose (kept in `config.json`), or the default one. */
export function resolveDataDir(defaultDir: string): string {
  try {
    const raw = JSON.parse(readFileSync(join(defaultDir, CONFIG), 'utf8')) as { dataDir?: unknown }
    if (typeof raw.dataDir === 'string' && existsSync(raw.dataDir)) return raw.dataDir
  } catch {
    // No config, or unreadable: the default folder.
  }
  return defaultDir
}

/** Remembers the chosen folder; choosing the default folder clears the setting. */
export function saveDataDir(defaultDir: string, dir: string): void {
  mkdirSync(defaultDir, { recursive: true })
  writeFileSync(join(defaultDir, CONFIG), JSON.stringify(dir === defaultDir ? {} : { dataDir: dir }))
}

/** The app data already in a folder, or null when there is none (or it is not app data). */
export function readDataIn(dir: string): AppData | null {
  try {
    return normalize(JSON.parse(readFileSync(join(dir, DATA_FILE), 'utf8')))
  } catch {
    return null
  }
}

/** A backup is the same JSON as the data file. Returns null for anything that is not app data. */
export function parseBackup(text: string): AppData | null {
  try {
    return normalize(JSON.parse(text))
  } catch {
    return null
  }
}

export function backupFileName(now: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `plano-semanal-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}
