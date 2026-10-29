import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, readdirSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { createCalendarFetcher } from './calendar'

const URL_OK = 'https://calendar.example.com/private/basic.ics'
const ICS = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'plano-cal-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const respond = (body: string, init: ResponseInit & { url?: string } = {}) =>
  vi.fn(async () => {
    const res = new Response(body, { status: 200, ...init })
    if (init.url) Object.defineProperty(res, 'url', { value: init.url })
    return res
  }) as unknown as typeof fetch

describe('createCalendarFetcher', () => {
  it('downloads the calendar and keeps a copy', async () => {
    const fetchImpl = respond(ICS)
    const result = await createCalendarFetcher(dir, fetchImpl)(URL_OK)
    expect(result).toEqual({ text: ICS, fromCache: false })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(readdirSync(join(dir, 'calendars'))).toHaveLength(1)
  })

  it('turns webcal:// into https before fetching', async () => {
    const fetchImpl = respond(ICS)
    await createCalendarFetcher(dir, fetchImpl)('webcal://calendar.example.com/a.ics')
    expect((fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe(
      'https://calendar.example.com/a.ics'
    )
  })

  it('uses the saved copy when the network fails', async () => {
    await createCalendarFetcher(dir, respond(ICS))(URL_OK)
    const offline = vi.fn(async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    expect(await createCalendarFetcher(dir, offline)(URL_OK)).toEqual({ text: ICS, fromCache: true })
  })

  it('uses the saved copy when the server answers with an error', async () => {
    await createCalendarFetcher(dir, respond(ICS))(URL_OK)
    const result = await createCalendarFetcher(dir, respond('nope', { status: 404 }))(URL_OK)
    expect(result.fromCache).toBe(true)
  })

  it('fails when the network fails and there is no saved copy', async () => {
    const offline = vi.fn(async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    await expect(createCalendarFetcher(dir, offline)(URL_OK)).rejects.toThrow()
  })

  it('refuses a page that is not a calendar and keeps the good copy', async () => {
    await createCalendarFetcher(dir, respond(ICS))(URL_OK)
    const result = await createCalendarFetcher(dir, respond('<html>login</html>'))(URL_OK)
    expect(result).toEqual({ text: ICS, fromCache: true })
    await expect(createCalendarFetcher(mkdtempSync(join(tmpdir(), 'plano-cal2-')), respond('<html>'))(URL_OK)).rejects.toThrow(
      /calend/i
    )
  })

  it('does not fetch addresses that are not public https', async () => {
    const fetchImpl = respond(ICS)
    const fetcher = createCalendarFetcher(dir, fetchImpl)
    for (const bad of ['http://calendar.example.com/a.ics', 'https://192.168.0.2/a.ics', 'abc', 42, null]) {
      await expect(fetcher(bad)).rejects.toThrow()
    }
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects a redirect to a private address', async () => {
    const fetcher = createCalendarFetcher(dir, respond(ICS, { url: 'https://192.168.0.2/a.ics' }))
    await expect(fetcher(URL_OK)).rejects.toThrow()
  })

  it('rejects an oversized download', async () => {
    const huge = 'BEGIN:VCALENDAR\r\n' + 'X'.repeat(6 * 1024 * 1024)
    await expect(createCalendarFetcher(dir, respond(huge))(URL_OK)).rejects.toThrow()
  })
})
