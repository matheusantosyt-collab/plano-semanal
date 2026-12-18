import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { backupFileName, parseBackup, readDataIn, resolveDataDir, saveDataDir } from './dataDir'
import { emptyData } from '../core/types'

// Under the project, not the system temp folder (the C: drive may be full).
const base = join(process.cwd(), 'node_modules', '.tmp-tests')
let dir: string
beforeEach(() => {
  mkdirSync(base, { recursive: true })
  dir = mkdtempSync(join(base, 'data-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('data folder', () => {
  it('defaults to the app folder', () => expect(resolveDataDir(dir)).toBe(dir))
  it('remembers a chosen folder that exists', () => {
    const other = join(dir, 'outra')
    mkdirSync(other)
    saveDataDir(dir, other)
    expect(resolveDataDir(dir)).toBe(other)
  })
  it('falls back to the default when the chosen folder is gone', () => {
    saveDataDir(dir, join(dir, 'sumiu'))
    expect(resolveDataDir(dir)).toBe(dir)
  })
  it('choosing the default folder again clears the setting', () => {
    const other = join(dir, 'outra')
    mkdirSync(other)
    saveDataDir(dir, other)
    saveDataDir(dir, dir)
    expect(resolveDataDir(dir)).toBe(dir)
  })
  it('reads the data already in a folder', () => {
    expect(readDataIn(dir)).toBeNull()
    writeFileSync(join(dir, 'plano-semanal.json'), JSON.stringify(emptyData))
    expect(readDataIn(dir)).toEqual(emptyData)
  })
})

describe('backup', () => {
  it('accepts app data and rejects anything else', () => {
    expect(parseBackup(JSON.stringify(emptyData))).toEqual(emptyData)
    expect(parseBackup('{"foo":1}')).toBeNull()
    expect(parseBackup('não é json')).toBeNull()
  })
  it('names the file with the date', () =>
    expect(backupFileName(new Date(2026, 11, 7))).toBe('plano-semanal-backup-2026-12-07.json'))
})
