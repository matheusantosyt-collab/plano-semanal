import { Menu, Tray, nativeImage, type BrowserWindow } from 'electron'

export function showWindow(win: BrowserWindow): void {
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

export function createTray(iconPath: string, win: BrowserWindow, onQuit: () => void): Tray {
  const tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }))
  tray.setToolTip('Plano Semanal')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir', click: () => showWindow(win) },
      { type: 'separator' },
      { label: 'Sair', click: onQuit }
    ])
  )
  tray.on('click', () => showWindow(win))
  return tray
}
