import { createHash } from 'crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { normalizeCalendarUrl } from '../core/calendarUrl'

const TIMEOUT_MS = 15_000
const MAX_BYTES = 5 * 1024 * 1024

export interface CalendarResult {
  text: string
  /** True when the network failed and the last saved copy was used. */
  fromCache: boolean
}

/**
 * Downloads a calendar (.ics) from a public https address. The last good copy is kept on disk so the
 * agenda still works offline; a failed download or a page that is not a calendar never overwrites it.
 */
export function createCalendarFetcher(
  dir: string,
  fetchImpl: typeof fetch = fetch
): (url: unknown) => Promise<CalendarResult> {
  return async function fetchCalendar(url) {
    const clean = typeof url === 'string' ? normalizeCalendarUrl(url) : null
    if (!clean) throw new Error('Endereço de calendário inválido')

    const cacheDir = join(dir, 'calendars')
    const cacheFile = join(cacheDir, `${createHash('sha1').update(clean).digest('hex')}.ics`)

    try {
      const res = await fetchImpl(clean, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { accept: 'text/calendar, text/plain, */*' }
      })
      // A redirect must not lead to http or to a machine on the local network.
      if (res.url && !normalizeCalendarUrl(res.url)) throw new Error('Redirecionamento não permitido')
      if (!res.ok) throw new Error(`O servidor respondeu ${res.status}`)
      const text = await res.text()
      if (text.length > MAX_BYTES) throw new Error('Calendário grande demais')
      if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('O endereço não devolveu um calendário')
      mkdirSync(cacheDir, { recursive: true })
      writeFileSync(cacheFile, text)
      return { text, fromCache: false }
    } catch (error) {
      if (existsSync(cacheFile)) return { text: readFileSync(cacheFile, 'utf8'), fromCache: true }
      throw error
    }
  }
}
