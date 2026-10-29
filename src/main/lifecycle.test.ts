import { describe, it, expect, vi } from 'vitest'
import { applyLaunchAtLogin, ensureSingleInstance, shouldStartHidden } from './lifecycle'

describe('applyLaunchAtLogin', () => {
  it('enables launch at login in hidden mode', () => {
    const app = { setLoginItemSettings: vi.fn() }
    applyLaunchAtLogin(app, true)
    expect(app.setLoginItemSettings).toHaveBeenCalledWith({ openAtLogin: true, args: ['--hidden'] })
  })
  it('disables launch at login', () => {
    const app = { setLoginItemSettings: vi.fn() }
    applyLaunchAtLogin(app, false)
    expect(app.setLoginItemSettings).toHaveBeenCalledWith({ openAtLogin: false, args: ['--hidden'] })
  })
})

describe('shouldStartHidden', () => {
  it('true with the --hidden flag', () => {
    expect(shouldStartHidden(['app.exe', '--hidden'])).toBe(true)
  })
  it('false without it', () => {
    expect(shouldStartHidden(['app.exe'])).toBe(false)
  })
})

describe('ensureSingleInstance', () => {
  it('quits and returns false when another instance holds the lock', () => {
    const app = { requestSingleInstanceLock: vi.fn(() => false), quit: vi.fn(), on: vi.fn() }
    expect(ensureSingleInstance(app, () => {})).toBe(false)
    expect(app.quit).toHaveBeenCalled()
  })
  it('focuses the existing window when a second instance starts', () => {
    const handlers: Record<string, () => void> = {}
    const app = {
      requestSingleInstanceLock: vi.fn(() => true),
      quit: vi.fn(),
      on: vi.fn((event: string, cb: () => void) => {
        handlers[event] = cb
      })
    }
    const focus = vi.fn()
    expect(ensureSingleInstance(app, focus)).toBe(true)
    expect(app.quit).not.toHaveBeenCalled()
    handlers['second-instance']()
    expect(focus).toHaveBeenCalled()
  })
})
