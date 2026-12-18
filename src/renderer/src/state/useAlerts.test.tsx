import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { render } from '@testing-library/react'
import { useAlerts } from './useAlerts'
import { AlertBanner } from '../components/AlertBanner'
import type { Settings, Task } from '../../../core/types'

const play = vi.fn().mockResolvedValue(undefined)
class FakeAudio {
  play = play
}

const task = (due: string, over: Partial<Task> = {}): Task => ({
  id: due,
  title: 'x',
  day: due.slice(0, 10),
  due,
  steps: [],
  state: 'pending',
  ...over
})
const overdue = task('2026-10-27T23:59:59')
const at = (h: number, m = 0) => new Date(2026, 9, 28, h, m)
const settings = (over: Partial<Settings> = {}): Settings => ({
  launchAtLogin: true,
  sound: true,
  reducedEffects: false,
  startHidden: true,
  ...over
})

let notify: ReturnType<typeof vi.fn>
beforeEach(() => {
  play.mockClear()
  notify = vi.fn().mockResolvedValue(undefined)
  ;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio
  ;(window as unknown as { api: unknown }).api = { notify }
})

describe('useAlerts', () => {
  it('plays the sound once and notifies when something is overdue', () => {
    renderHook(() => useAlerts([overdue], at(10), settings()))
    expect(play).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][1]).toBe('1 tarefa atrasada')
  })

  it('does not repeat within 15 minutes but repeats after', () => {
    const { rerender } = renderHook(({ now }) => useAlerts([overdue], now, settings()), {
      initialProps: { now: at(10) }
    })
    rerender({ now: at(10, 5) })
    expect(play).toHaveBeenCalledTimes(1)
    rerender({ now: at(10, 15) })
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('stays silent when nothing is overdue', () => {
    renderHook(() => useAlerts([task('2026-10-28T23:59:59')], at(10), settings()))
    expect(play).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('sound off: no sound, but the summary is still produced', () => {
    const { result } = renderHook(() => useAlerts([overdue], at(10), settings({ sound: false })))
    expect(play).not.toHaveBeenCalled()
    expect(result.current.summary.text).toBe('1 tarefa atrasada')
  })

  it('a denied system notification does not break the hook', () => {
    notify.mockRejectedValue(new Error('denied'))
    const { result } = renderHook(() => useAlerts([overdue], at(10), settings()))
    expect(result.current.level).toBe(3)
  })

  it('a failing audio element does not break the hook', () => {
    play.mockRejectedValueOnce(new Error('blocked'))
    const { result } = renderHook(() => useAlerts([overdue], at(10), settings()))
    expect(result.current.level).toBe(3)
  })

  it('resets the daily sound count on a new day', () => {
    const { rerender } = renderHook(({ now }) => useAlerts([overdue], now, settings()), {
      initialProps: { now: new Date(2026, 9, 28, 8, 0) }
    })
    // 8 plays on day one, 15 minutes apart (08:00 .. 09:45)
    for (let i = 1; i < 8; i++) rerender({ now: new Date(2026, 9, 28, 8, i * 15) })
    expect(play).toHaveBeenCalledTimes(8)
    rerender({ now: new Date(2026, 9, 28, 12, 0) })
    expect(play).toHaveBeenCalledTimes(8)
    rerender({ now: new Date(2026, 9, 29, 8, 0) })
    expect(play).toHaveBeenCalledTimes(9)
  })
})

describe('useAlerts reminders before a deadline', () => {
  const at14 = task('2026-10-28T14:00:00', { id: 'r', title: 'Ligar pro banco' })

  it('notifies once, 30 minutes before a task with an hour', () => {
    const { result, rerender } = renderHook(({ now }) => useAlerts([at14], now, settings()), {
      initialProps: { now: at(13, 20) }
    })
    expect(notify).not.toHaveBeenCalled()
    expect(result.current.reminder).toBe('')
    rerender({ now: at(13, 30) })
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][1]).toBe('Ligar pro banco vence em 30 min')
    expect(play).toHaveBeenCalledTimes(1)
    rerender({ now: at(13, 45) })
    expect(notify).toHaveBeenCalledTimes(1)
    expect(result.current.reminder).toBe('Ligar pro banco vence em 15 min')
  })

  it('a new hour reminds again', () => {
    const { rerender } = renderHook(({ tasks }) => useAlerts(tasks, at(13, 40), settings()), {
      initialProps: { tasks: [at14] }
    })
    rerender({ tasks: [{ ...at14, due: '2026-10-28T14:05:00' }] })
    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('sound off: reminds without sound', () => {
    renderHook(() => useAlerts([at14], at(13, 40), settings({ sound: false })))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(play).not.toHaveBeenCalled()
  })
})

describe('AlertBanner', () => {
  it('shows the summary text', () => {
    render(<AlertBanner summary={{ overdue: 2, today: 0, text: '2 tarefas atrasadas' }} />)
    expect(document.body).toHaveTextContent('2 tarefas atrasadas')
  })
  it('renders nothing when there is no text', () => {
    const { container } = render(<AlertBanner summary={{ overdue: 0, today: 0, text: '' }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
