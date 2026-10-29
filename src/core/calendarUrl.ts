const PRIVATE_HOST = /^(localhost|127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?fe80:|\[?f[cd][0-9a-f]{2}:)/i

/**
 * Accepts only public https calendar addresses (webcal:// is https in disguise).
 * Returns the cleaned address, or null when it must not be fetched.
 */
export function normalizeCalendarUrl(input: string): string | null {
  const text = input.trim().replace(/^webcal:\/\//i, 'https://')
  if (!text) return null
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  const host = url.hostname
  if (!host.includes('.') && !host.includes(':')) return null // "intranet", "localhost"
  if (PRIVATE_HOST.test(host)) return null
  return url.toString()
}
