import { normalize } from '../../core/normalize'
import { emptyData, type AppData } from '../../core/types'

/**
 * In the browser (GitHub Pages) there is no Electron preload, so `window.api` is missing.
 * This gives the app the same API, keeping the data in this browser's localStorage.
 */
const KEY = 'plano-semanal'
export const WEB_DATA_LABEL = 'Salvo neste navegador'

function backupName(now: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `plano-semanal-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null))
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}

const webApi: Window['api'] = {
  load: async () => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) return normalize(JSON.parse(raw)) ?? structuredClone(emptyData)
    } catch {
      /* unreadable data: start empty */
    }
    return structuredClone(emptyData)
  },
  save: async (data: AppData) => {
    localStorage.setItem(KEY, JSON.stringify(data))
  },
  setLaunchAtLogin: async () => {},
  dataDir: async () => WEB_DATA_LABEL,
  exportData: async (data: AppData) => {
    const name = backupName(new Date())
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return `Downloads (${name})`
  },
  importData: async () => {
    const file = await pickFile()
    if (!file) return null
    let data: AppData | null = null
    try {
      data = normalize(JSON.parse(await file.text()))
    } catch {
      data = null
    }
    if (!data) throw new Error('not a backup')
    if (!confirm('Restaurar este backup? As tarefas atuais deste navegador serão substituídas.')) return null
    return data
  },
  moveData: async () => null,
  notify: async (title: string, body: string) => {
    if (typeof Notification === 'undefined') return
    if (Notification.permission === 'default') await Notification.requestPermission()
    if (Notification.permission === 'granted') new Notification(title, { body })
  },
  fetchCalendar: async () => {
    throw new Error('Agendas externas só funcionam no app para Windows.')
  },
  onFlushRequest: () => () => {},
  onWindowVisibility: (cb) => {
    const handler = (): void => cb(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }
}

/** True when the app runs in a browser with the web API, not inside Electron. */
export const runningInBrowser = (): boolean => window.api === webApi

/** Gives the browser the app's API when there is no Electron preload. */
export function installWebApi(): void {
  if (window.api) return
  window.api = webApi
  // Browsers only ask for notification permission after a click.
  const ask = (): void => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission()
    }
  }
  window.addEventListener('pointerdown', ask, { once: true })
}
