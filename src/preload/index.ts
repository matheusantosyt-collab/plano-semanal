import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { AppData } from '../core/types'

const api = {
  load: (): Promise<AppData> => ipcRenderer.invoke('data:load'),
  save: (data: AppData): Promise<void> => ipcRenderer.invoke('data:save', data),
  setLaunchAtLogin: (value: boolean): Promise<void> => ipcRenderer.invoke('login:set', value),
  notify: (title: string, body: string): Promise<void> => ipcRenderer.invoke('notify', title, body),
  /** Downloads a public .ics calendar (main process, so no browser CORS limits). */
  fetchCalendar: (url: string): Promise<{ text: string; fromCache: boolean }> =>
    ipcRenderer.invoke('calendar:fetch', url),
  /** Main asks for a last save before quitting; the renderer answers once it is written. */
  onFlushRequest: (cb: () => Promise<void>): (() => void) => {
    const handler = async (): Promise<void> => {
      try {
        await cb()
      } finally {
        ipcRenderer.send('app:flushed')
      }
    }
    ipcRenderer.on('app:flush', handler)
    return () => ipcRenderer.removeListener('app:flush', handler)
  },
  /** Fires with false when the window is hidden or minimized, true when it is shown again. */
  onWindowVisibility: (cb: (visible: boolean) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, visible: boolean): void => cb(visible)
    ipcRenderer.on('window:visibility', handler)
    return () => ipcRenderer.removeListener('window:visibility', handler)
  }
}

export type Api = typeof api

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
