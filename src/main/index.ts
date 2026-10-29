import { app, shell, BrowserWindow, ipcMain, Notification, type Tray } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { createStore } from './store'
import { applyLaunchAtLogin, ensureSingleInstance, shouldStartHidden } from './lifecycle'
import { createTray, showWindow } from './tray'
import type { AppData } from '../core/types'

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
    ipcMain.handle('data:load', () => store.load())
    ipcMain.handle('data:save', (_event, data: AppData) => store.save(data))
    ipcMain.handle('notify', (_event, title: string, body: string) => {
      if (!Notification.isSupported()) return
      const notification = new Notification({ title, body })
      notification.on('click', () => mainWindow && showWindow(mainWindow))
      notification.show()
    })

    // Dev runs must not register the dev Electron binary as a login item.
    const setLogin = (enabled: boolean): void => {
      if (app.isPackaged) applyLaunchAtLogin(app, enabled)
    }
    ipcMain.handle('login:set', (_event, enabled: boolean) => setLogin(enabled))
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

  app.on('before-quit', () => {
    isQuitting = true
    tray?.destroy()
  })
}
