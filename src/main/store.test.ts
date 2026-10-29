import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { createStore } from './store'
import { emptyData, type AppData } from '../core/types'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'plano-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const sample = (title: string): AppData => ({
  ...emptyData,
  tasks: [{ id: '1', title, day: '2026-10-28', due: '2026-10-28T23:59:59', steps: [], state: 'pending' }]
})
const main = () => join(dir, 'plano-semanal.json')
const bak = () => join(dir, 'plano-semanal.json.bak')

describe('createStore', () => {
  it('returns empty data when there is no file', () => {
    expect(createStore(dir).load()).toEqual(emptyData)
  })
  it('round-trips saved data', () => {
    const s = createStore(dir)
    s.save(sample('a'))
    expect(s.load()).toEqual(sample('a'))
  })
  it('keeps the previous content in .bak on the second save', () => {
    const s = createStore(dir)
    s.save(sample('first'))
    s.save(sample('second'))
    expect(JSON.parse(readFileSync(bak(), 'utf8')).tasks[0].title).toBe('first')
    expect(s.load().tasks[0].title).toBe('second')
  })
  it('restores the backup when the main file is invalid JSON', () => {
    const s = createStore(dir)
    s.save(sample('first'))
    s.save(sample('second'))
    writeFileSync(main(), '{ not json')
    expect(s.load().tasks[0].title).toBe('first')
  })
  it('returns empty data, without throwing, when both files are invalid', () => {
    writeFileSync(main(), 'garbage')
    writeFileSync(bak(), 'garbage')
    expect(createStore(dir).load()).toEqual(emptyData)
  })
  it('treats an empty (0 byte) file as empty data', () => {
    writeFileSync(main(), '')
    expect(createStore(dir).load()).toEqual(emptyData)
  })
  it('rejects valid JSON that has no version field', () => {
    writeFileSync(main(), JSON.stringify({ tasks: [], goals: [] }))
    expect(createStore(dir).load()).toEqual(emptyData)
  })
  it('fills in default settings when the file has none or only some', () => {
    writeFileSync(main(), JSON.stringify({ version: 1, tasks: [], goals: [], settings: { sound: false } }))
    expect(createStore(dir).load().settings).toEqual({ ...emptyData.settings, sound: false })
    writeFileSync(main(), JSON.stringify({ version: 1, tasks: [], goals: [] }))
    expect(createStore(dir).load().settings).toEqual(emptyData.settings)
  })
  it('does not leave a .tmp file behind', () => {
    createStore(dir).save(sample('a'))
    expect(existsSync(join(dir, 'plano-semanal.json.tmp'))).toBe(false)
  })
})
