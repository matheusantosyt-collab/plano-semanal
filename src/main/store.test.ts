import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { createStore, normalize } from './store'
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
  it('repairs tasks with missing fields and drops tasks that cannot be used', () => {
    writeFileSync(
      main(),
      JSON.stringify({
        version: 1,
        goals: [{ id: 'g', title: 'ok', target: 2, weekStart: '2026-10-26' }, { id: 'bad', title: 'x', target: 'many' }],
        tasks: [
          { id: 'a', title: 'sem passos', day: '2026-10-28' },
          { id: 'b', title: 'prazo ruim', day: '2026-10-28', due: 'ontem', steps: 'x', state: 'weird' },
          { id: 'c', day: '2026-10-28' },
          { id: 'd', title: 'dia ruim', day: 'amanha' },
          null
        ]
      })
    )
    const data = createStore(dir).load()
    expect(data.tasks.map((t) => t.id)).toEqual(['a', 'b'])
    expect(data.tasks[0]).toMatchObject({ steps: [], state: 'pending', due: '2026-10-28T23:59:59' })
    expect(data.tasks[1]).toMatchObject({ steps: [], state: 'pending', due: '2026-10-28T23:59:59' })
    expect(data.goals.map((g) => g.id)).toEqual(['g'])
  })
  it('normalize rejects things that are not app data', () => {
    expect(normalize(null)).toBeNull()
    expect(normalize('x')).toBeNull()
    expect(normalize({ version: 2, tasks: [], goals: [] })).toBeNull()
  })
  it('keeps valid calendar sources, cleans their address and drops the rest', () => {
    writeFileSync(
      main(),
      JSON.stringify({
        version: 1,
        tasks: [],
        goals: [],
        calendars: [
          { id: 'c1', name: 'Trabalho', url: 'webcal://calendar.example.com/a.ics' },
          { id: 'c2', name: 'Ruim', url: 'http://calendar.example.com/a.ics' },
          { id: 'c3', name: 'Local', url: 'https://192.168.0.1/a.ics' },
          { name: 'sem id', url: 'https://calendar.example.com/b.ics' }
        ]
      })
    )
    expect(createStore(dir).load().calendars).toEqual([
      { id: 'c1', name: 'Trabalho', url: 'https://calendar.example.com/a.ics' }
    ])
  })
  it('a file with no calendars field loads with an empty list', () => {
    writeFileSync(main(), JSON.stringify({ version: 1, tasks: [], goals: [] }))
    expect(createStore(dir).load().calendars).toEqual([])
  })
  it('keeps the "one day" list, routines and the reviewed week', () => {
    const data = normalize({
      version: 1,
      tasks: [{ id: 't', title: 'Academia', day: '2026-10-28', routineId: 'r', state: 'pending' }],
      goals: [],
      inbox: [{ id: 'i', title: 'Aprender violão', createdAt: '2026-10-01T10:00:00.000Z' }, { id: 1 }],
      routines: [
        { id: 'r', title: 'Academia', time: '07:00', weekdays: [4, 0, 2, 2, 9], generatedUntil: '2026-11-01' },
        { id: 'x', title: 'Sem dias', weekdays: [], generatedUntil: '2026-11-01' },
        { id: 'y', title: 'Hora ruim', time: '7h', weekdays: [1], generatedUntil: '2026-11-01' }
      ],
      reviewedWeek: '2026-10-26'
    })!
    expect(data.tasks[0].routineId).toBe('r')
    expect(data.inbox).toEqual([{ id: 'i', title: 'Aprender violão', createdAt: '2026-10-01T10:00:00.000Z' }])
    expect(data.routines).toEqual([
      { id: 'r', title: 'Academia', time: '07:00', weekdays: [0, 2, 4], generatedUntil: '2026-11-01' },
      { id: 'y', title: 'Hora ruim', weekdays: [1], generatedUntil: '2026-11-01' }
    ])
    expect(data.reviewedWeek).toBe('2026-10-26')
  })

  it('an older file without the new lists loads with empty ones and starts hidden', () => {
    const data = normalize({ version: 1, tasks: [], goals: [] })!
    expect(data).toMatchObject({ inbox: [], routines: [], settings: { startHidden: true } })
    expect(data.reviewedWeek).toBeUndefined()
  })

  it('does not leave a .tmp file behind', () => {
    createStore(dir).save(sample('a'))
    expect(existsSync(join(dir, 'plano-semanal.json.tmp'))).toBe(false)
  })
})
