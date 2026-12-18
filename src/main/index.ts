import { app, shell, BrowserWindow, dialog, ipcMain, Notification, type Tray } from 'electron'
import { writeFileSync, readFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { createCalendarFetcher } from './calendar'
import { createStore, normalize } from './store'
import { backupFileName, parseBackup, readDataIn, resolveDataDir, saveDataDir } from './dataDir'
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

    // The data file can live in a folder the person chose (e.g. another drive when C: is full).
    const defaultDir = app.getPath('userData')
    let dataDir = resolveDataDir(defaultDir)
    let store = createStore(dataDir)
    const fetchCalendar = createCalendarFetcher(app.getPath('userData'))
    ipcMain.handle('calendar:fetch', (_event, url: unknown) => fetchCalendar(url))
    ipcMain.handle('data:load', () => store.load())
    ipcMain.handle('data:save', (_event, data: unknown) => {
      const valid = normalize(data)
      if (!valid) throw new Error('Invalid app data')
      store.save(valid)
    })
    ipcMain.handle('data:dir', () => dataDir)

    // Backup: the renderer sends what is on screen, so the file has the very last edit.
    ipcMain.handle('data:export', async (_event, data: unknown) => {
      const valid = normalize(data)
      if (!valid || !mainWindow) return null
      const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
        title: 'Salvar backup',
        defaultPath: backupFileName(new Date()),
        filters: [{ name: 'Backup do Plano Semanal', extensions: ['json'] }]
      })
      if (canceled || !filePath) return null
      writeFileSync(filePath, JSON.stringify(valid, null, 2))
      return filePath
    })

    ipcMain.handle('data:import', async () => {
      if (!mainWindow) return null
      const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
        title: 'Restaurar backup',
        properties: ['openFile'],
        filters: [{ name: 'Backup do Plano Semanal', extensions: ['json'] }]
      })
      if (canceled || !filePaths[0]) return null
      const data = parseBackup(readFileSync(filePaths[0], 'utf8'))
      if (!data) {
        await dialog.showMessageBox(mainWindow, {
          type: 'error',
          title: 'Restaurar backup',
          message: 'Esse arquivo não é um backup do Plano Semanal.'
        })
        return null
      }
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Restaurar backup',
        message: `Trocar seus dados atuais pelos do backup (${data.tasks.length} tarefas)?`,
        detail: 'Os dados atuais ficam guardados no arquivo .bak da pasta de dados.',
        buttons: ['Restaurar', 'Cancelar'],
        defaultId: 1,
        cancelId: 1
      })
      if (response !== 0) return null
      store.save(data)
      return data
    })

    // Moves the data file to another folder; if that folder already has data, asks which to keep.
    ipcMain.handle('data:move', async (_event, current: unknown) => {
      const valid = normalize(current)
      if (!valid || !mainWindow) return null
      const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
        title: 'Escolher pasta dos dados',
        properties: ['openDirectory', 'createDirectory']
      })
      const target = filePaths[0]
      if (canceled || !target || target === dataDir) return null
      let data = valid
      const there = readDataIn(target)
      if (there) {
        const { response } = await dialog.showMessageBox(mainWindow, {
          type: 'question',
          title: 'Pasta dos dados',
          message: 'Essa pasta já tem dados do Plano Semanal.',
          buttons: ['Usar os dados de lá', 'Substituir pelos atuais', 'Cancelar'],
          defaultId: 0,
          cancelId: 2
        })
        if (response === 2) return null
        if (response === 0) data = there
      }
      mkdirSync(target, { recursive: true })
      const next = createStore(target)
      next.save(data)
      saveDataDir(defaultDir, target)
      store = next
      dataDir = target
      return { dir: target, data }
    })

    ipcMain.handle('notify', (_event, title: unknown, body: unknown) => {
      if (typeof title !== 'string' || typeof body !== 'string') return
      if (!Notification.isSupported() || !shouldShowSystemNotification(mainWindow)) return
      const notification = new Notification({ title, body })
      notification.on('click', () => mainWindow && showWindow(mainWindow))
      notification.show()
    })

    // Dev runs must not register the dev Electron binary as a login item.
    const setLogin = (enabled: boolean, hidden: boolean): void => {
      if (app.isPackaged) applyLaunchAtLogin(app, enabled, hidden)
    }
    ipcMain.handle('login:set', (_event, enabled: unknown, hidden: unknown) => {
      if (typeof enabled === 'boolean') setLogin(enabled, hidden !== false)
    })
    const { settings } = store.load()
    setLogin(settings.launchAtLogin, settings.startHidden)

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
