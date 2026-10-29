import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAppData } from './useAppData'
import { emptyData, type AppData, type Task } from '../../../core/types'

const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Relatório',
  day: '2026-10-28',
  due: '2026-10-28T23:59:59',
  steps: [],
  state: 'pending',
  ...over
})
const withTasks = (tasks: Task[]): AppData => ({ ...emptyData, tasks })

let api: { load: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> }
const boot = async (data: AppData) => {
  api.load.mockResolvedValue(data)
  const hook = renderHook(() => useAppData())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })
  return hook
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 28, 23, 59, 0))
  api = { load: vi.fn(), save: vi.fn().mockResolvedValue(undefined) }
  ;(window as unknown as { api: unknown }).api = api
})
afterEach(() => vi.useRealTimers())

describe('useAppData', () => {
  it('loads data from the api', async () => {
    const { result } = await boot(withTasks([task()]))
    expect(result.current.loaded).toBe(true)
    expect(result.current.data.tasks).toHaveLength(1)
  })

  it('moves old unfinished tasks to today on startup', async () => {
    const { result } = await boot(withTasks([task({ day: '2026-10-26' })]))
    expect(result.current.data.tasks[0].day).toBe('2026-10-28')
  })

  it('saves once, debounced, after an update', async () => {
    const { result } = await boot(withTasks([task()]))
    act(() => result.current.update((d) => ({ ...d, tasks: [] })))
    expect(api.save).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
    expect(api.save).toHaveBeenCalledTimes(1)
    expect(api.save.mock.calls[0][0].tasks).toEqual([])
  })

  it('flags a failed save, keeps the edit and retries until it works', async () => {
    const { result } = await boot(withTasks([task()]))
    api.save.mockRejectedValueOnce(new Error('ENOSPC'))
    act(() => result.current.update((d) => ({ ...d, tasks: [] })))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
    expect(api.save).toHaveBeenCalledTimes(1)
    expect(result.current.saveError).toBe(true)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(api.save).toHaveBeenCalledTimes(2)
    expect(api.save.mock.calls[1][0].tasks).toEqual([])
    expect(result.current.saveError).toBe(false)
  })

  it('flushes an unsaved edit when the main process asks before quitting', async () => {
    let request: () => Promise<void> = async () => {}
    ;(api as unknown as Record<string, unknown>).onFlushRequest = (cb: () => Promise<void>) => {
      request = cb
      return () => {}
    }
    const { result } = await boot(withTasks([task()]))
    act(() => result.current.update((d) => ({ ...d, tasks: [] })))
    expect(api.save).not.toHaveBeenCalled()
    await act(async () => {
      await request()
    })
    expect(api.save).toHaveBeenCalledTimes(1)
    expect(api.save.mock.calls[0][0].tasks).toEqual([])
  })

  it('rolls tasks over when the clock passes midnight, without a restart', async () => {
    const { result } = await boot(withTasks([task()]))
    expect(result.current.data.tasks[0].day).toBe('2026-10-28')
    vi.setSystemTime(new Date(2026, 9, 29, 0, 0, 5))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000)
    })
    expect(result.current.data.tasks[0].day).toBe('2026-10-29')
    expect(result.current.data.tasks[0].due).toBe('2026-10-28T23:59:59')
  })
})
