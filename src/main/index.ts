import { app, shell, BrowserWindow, ipcMain, Notification, type Tray } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { createCalendarFetcher } from './calendar'
import { createStore, normalize } from './store'
import {
  applyLaunchAtLogin,
  ensureSingleInstance,
  shouldShowSystemNotification,
  shouldStartHidden
} from './lifecycle'
import { createTray, showWindow } from './tray'

// Lets the data folder live outside the default profile (e.g. when the C: drive is full).
if (process.env['PLANO_DATA_DIR']) app.setPath('userData', process.env['PLANO_DATA_DIR'])

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false

function createWindow(startHidden: boolean): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Plano Semanal',
    show: false,
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      backgroundThrottling: false
    }
  })

  win.on('ready-to-show', () => {
    if (!startHidden) win.show()
  })

  const sendVisibility = (visible: boolean): void => {
    if (!win.isDestroyed()) win.webContents.send('window:visibility', visible)
  }
  win.on('hide', () => sendVisibility(false))
  win.on('minimize', () => sendVisibility(false))
  win.on('show', () => sendVisibility(true))
  win.on('restore', () => sendVisibility(true))

  // Closing the window keeps the app (and its alerts) alive in the tray.
  win.on('close', (event) => {
    if (isQuitting) return
    event.preventDefault()
    win.hide()
  })

  // A dropped file or clicked link must never replace the app inside this window.
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.setWindowOpenHandler((details) => {
    if (details.url.startsWith('https://')) shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return win
}

/** Asks the renderer to save, and resolves when it says so (or after 2 s, so quitting never hangs). */
function requestFlush(win: BrowserWindow): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer)
      ipcMain.removeListener('app:flushed', done)
      resolve()
    }
    const timer = setTimeout(done, 2000)
    ipcMain.once('app:flushed', done)
    win.webContents.send('app:flush')
  })
}

const gotLock = ensureSingleInstance(app, () => {
  if (mainWindow) showWindow(mainWindow)
})

if (gotLock) {
  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.planosemanal.app')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    const store = createStore(app.getPath('userData'))
    const fetchCalendar = createCalendarFetcher(app.getPath('userData'))
    ipcMain.handle('calendar:fetch', (_event, url: unknown) => fetchCalendar(url))
    ipcMain.handle('data:load', () => store.load())
    ipcMain.handle('data:save', (_event, data: unknown) => {
      const valid = normalize(data)
      if (!valid) throw new Error('Invalid app data')
      store.save(valid)
    })
    ipcMain.handle('notify', (_event, title: unknown, body: unknown) => {
      if (typeof title !== 'string' || typeof body !== 'string') return
      if (!Notification.isSupported() || !shouldShowSystemNotification(mainWindow)) return
      const notification = new Notification({ title, body })
      notification.on('click', () => mainWindow && showWindow(mainWindow))
      notification.show()
    })

    // Dev runs must not register the dev Electron binary as a login item.
    const setLogin = (enabled: boolean): void => {
      if (app.isPackaged) applyLaunchAtLogin(app, enabled)
    }
    ipcMain.handle('login:set', (_event, enabled: unknown) => {
      if (typeof enabled === 'boolean') setLogin(enabled)
    })
    setLogin(store.load().settings.launchAtLogin)

    mainWindow = createWindow(shouldStartHidden(process.argv))
    tray = createTray(icon, mainWindow, () => {
      isQuitting = true
      app.quit()
    })

    app.on('activate', () => {
      if (mainWindow) showWindow(mainWindow)
    })
  })

  // Before quitting from the tray, give the window a moment to write its last edit.
  let flushed = false
  app.on('before-quit', (event) => {
    isQuitting = true
    if (flushed || !mainWindow || mainWindow.isDestroyed()) {
      tray?.destroy()
      return
    }
    event.preventDefault()
    flushed = true
    requestFlush(mainWindow).finally(() => {
      tray?.destroy()
      app.quit()
    })
  })
}
