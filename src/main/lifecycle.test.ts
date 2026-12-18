import { describe, it, expect, vi } from 'vitest'
import {
  applyLaunchAtLogin,
  ensureSingleInstance,
  shouldShowSystemNotification,
  shouldStartHidden
} from './lifecycle'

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
  it('opens with the window when start hidden is off', () => {
    const app = { setLoginItemSettings: vi.fn() }
    applyLaunchAtLogin(app, true, false)
    expect(app.setLoginItemSettings).toHaveBeenCalledWith({ openAtLogin: true, args: [] })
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

describe('shouldShowSystemNotification', () => {
  const win = (visible: boolean, focused: boolean) => ({ isVisible: () => visible, isFocused: () => focused })
  it('shows when there is no window', () => expect(shouldShowSystemNotification(null)).toBe(true))
  it('stays quiet while the window is visible and focused', () =>
    expect(shouldShowSystemNotification(win(true, true))).toBe(false))
  it('shows when the window is visible but not focused', () =>
    expect(shouldShowSystemNotification(win(true, false))).toBe(true))
  it('shows when the window is hidden in the tray', () =>
    expect(shouldShowSystemNotification(win(false, false))).toBe(true))
})
