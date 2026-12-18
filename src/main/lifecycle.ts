import type { App } from 'electron'

const HIDDEN_FLAG = '--hidden'

/** Registers (or removes) the app as a Windows login item; `hidden` keeps it in the tray at startup. */
export function applyLaunchAtLogin(
  app: Pick<App, 'setLoginItemSettings'>,
  enabled: boolean,
  hidden = true
): void {
  app.setLoginItemSettings({ openAtLogin: enabled, args: hidden ? [HIDDEN_FLAG] : [] })
}

export function shouldStartHidden(argv: string[]): boolean {
  return argv.includes(HIDDEN_FLAG)
}

/** A system notification is only useful when the window is not already in front of the user. */
export function shouldShowSystemNotification(
  win: { isVisible(): boolean; isFocused(): boolean } | null
): boolean {
  return !win || !(win.isVisible() && win.isFocused())
}

interface SingleInstanceApp {
  requestSingleInstanceLock(): boolean
  quit(): void
  on(event: 'second-instance', listener: () => void): unknown
}

/** Returns false (and quits) when another instance is already running; otherwise focuses it on a second launch. */
export function ensureSingleInstance(
  app: SingleInstanceApp,
  focus: () => void
): boolean {
  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return false
  }
  app.on('second-instance', focus)
  return true
}
