import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { AppData } from '../core/types'

const api = {
  load: (): Promise<AppData> => ipcRenderer.invoke('data:load'),
  save: (data: AppData): Promise<void> => ipcRenderer.invoke('data:save', data),
  setLaunchAtLogin: (value: boolean): Promise<void> => ipcRenderer.invoke('login:set', value),
  notify: (title: string, body: string): Promise<void> => ipcRenderer.invoke('notify', title, body)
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
