import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { installWebApi, runningInBrowser } from './webApi'
import { emptyData } from '../../core/types'

describe('web API (browser build)', () => {
  const saved = window.api
  beforeEach(() => {
    // @ts-expect-error simulate a browser without the Electron preload
    delete window.api
    localStorage.clear()
  })
  afterEach(() => {
    window.api = saved
  })

  it('keeps the data in localStorage between loads', async () => {
    installWebApi()
    expect(runningInBrowser()).toBe(true)
    expect(await window.api.load()).toEqual(emptyData)
    const data = {
      ...structuredClone(emptyData),
      tasks: [{ id: 't1', title: 'Ligar', day: '2026-12-18', due: '2026-12-18T23:59:59', steps: [], state: 'pending' as const }]
    }
    await window.api.save(data)
    expect((await window.api.load()).tasks[0].title).toBe('Ligar')
  })

  it('starts empty when the stored data is broken', async () => {
    installWebApi()
    localStorage.setItem('plano-semanal', '{not json')
    expect(await window.api.load()).toEqual(emptyData)
  })

  it('leaves the Electron API alone', () => {
    const electronApi = { load: async () => emptyData } as unknown as Window['api']
    window.api = electronApi
    installWebApi()
    expect(window.api).toBe(electronApi)
    expect(runningInBrowser()).toBe(false)
  })
})
