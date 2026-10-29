import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCalendar } from './useCalendar'
import type { CalendarSource } from '../../../core/types'

const a: CalendarSource = { id: 'a', name: 'Trabalho', url: 'https://calendar.example.com/a.ics' }
const b: CalendarSource = { id: 'b', name: 'Pessoal', url: 'https://calendar.example.com/b.ics' }

let fetchCalendar: ReturnType<typeof vi.fn>
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })

beforeEach(() => {
  vi.useFakeTimers()
  fetchCalendar = vi.fn(async (url: string) => ({ text: `ICS for ${url}`, fromCache: false }))
  ;(window as unknown as { api: unknown }).api = { fetchCalendar }
})
afterEach(() => vi.useRealTimers())

describe('useCalendar', () => {
  it('does nothing without calendars', async () => {
    const { result } = renderHook(() => useCalendar([]))
    await settle()
    expect(fetchCalendar).not.toHaveBeenCalled()
    expect(result.current.texts).toEqual({})
  })

  it('loads every calendar and reports its status', async () => {
    const { result } = renderHook(() => useCalendar([a, b]))
    expect(result.current.status).toEqual({ a: 'loading', b: 'loading' })
    await settle()
    expect(result.current.texts).toEqual({
      a: 'ICS for https://calendar.example.com/a.ics',
      b: 'ICS for https://calendar.example.com/b.ics'
    })
    expect(result.current.status).toEqual({ a: 'ok', b: 'ok' })
  })

  it('marks a calendar that came from the saved copy', async () => {
    fetchCalendar.mockResolvedValueOnce({ text: 'old', fromCache: true })
    const { result } = renderHook(() => useCalendar([a]))
    await settle()
    expect(result.current.status.a).toBe('cached')
    expect(result.current.texts.a).toBe('old')
  })

  it('a failing calendar shows its error and does not stop the others', async () => {
    fetchCalendar.mockImplementation(async (url: string) => {
      if (url.endsWith('a.ics')) throw new Error('Error invoking remote method: O servidor respondeu 404')
      return { text: 'ok', fromCache: false }
    })
    const { result } = renderHook(() => useCalendar([a, b]))
    await settle()
    expect(result.current.status).toEqual({ a: 'error', b: 'ok' })
    expect(result.current.errors.a).toContain('404')
    expect(result.current.texts.b).toBe('ok')
  })

  it('refreshes every 15 minutes', async () => {
    renderHook(() => useCalendar([a]))
    await settle()
    expect(fetchCalendar).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15 * 60_000)
    })
    expect(fetchCalendar).toHaveBeenCalledTimes(2)
  })

  it('refresh() fetches again right away', async () => {
    const { result } = renderHook(() => useCalendar([a]))
    await settle()
    act(() => result.current.refresh())
    await settle()
    expect(fetchCalendar).toHaveBeenCalledTimes(2)
  })

  it('forgets a calendar that was removed', async () => {
    const { result, rerender } = renderHook(({ s }) => useCalendar(s), { initialProps: { s: [a, b] } })
    await settle()
    rerender({ s: [a] })
    await settle()
    expect(Object.keys(result.current.texts)).toEqual(['a'])
    expect(Object.keys(result.current.status)).toEqual(['a'])
  })

  it('a new calendar is loaded without refetching the old one', async () => {
    const { rerender } = renderHook(({ s }) => useCalendar(s), { initialProps: { s: [a] } })
    await settle()
    rerender({ s: [a, b] })
    await settle()
    const urls = fetchCalendar.mock.calls.map((c) => c[0])
    expect(urls.filter((u) => u.endsWith('b.ics'))).toHaveLength(1)
  })
})
