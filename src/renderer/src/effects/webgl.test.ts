import { describe, it, expect, vi, afterEach } from 'vitest'
import { setEffectsPaused, startLoop } from './webgl'

afterEach(() => {
  setEffectsPaused(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startLoop', () => {
  it('skips frames while effects are paused (window hidden in the tray) and resumes after', () => {
    vi.useFakeTimers()
    let t = 0
    vi.stubGlobal('requestAnimationFrame', (cb: (n: number) => void) =>
      setTimeout(() => {
        t += 50
        cb(t)
      }, 50)
    )
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
    const frame = vi.fn()
    const stop = startLoop(frame, 30)

    vi.advanceTimersByTime(300)
    expect(frame).toHaveBeenCalled()
    frame.mockClear()

    setEffectsPaused(true)
    vi.advanceTimersByTime(300)
    expect(frame).not.toHaveBeenCalled()

    setEffectsPaused(false)
    vi.advanceTimersByTime(300)
    expect(frame).toHaveBeenCalled()
    stop()
  })
})
