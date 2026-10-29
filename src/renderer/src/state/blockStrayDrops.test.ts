import { describe, it, expect } from 'vitest'
import { blockStrayDrops } from './blockStrayDrops'

const fire = (type: string): Event => {
  const e = new Event(type, { cancelable: true, bubbles: true })
  document.body.dispatchEvent(e)
  return e
}

describe('blockStrayDrops', () => {
  it('prevents the browser from navigating to a file dropped outside a column', () => {
    const stop = blockStrayDrops()
    expect(fire('drop').defaultPrevented).toBe(true)
    expect(fire('dragover').defaultPrevented).toBe(true)
    stop()
  })
  it('stops intercepting after cleanup', () => {
    blockStrayDrops()()
    expect(fire('drop').defaultPrevented).toBe(false)
  })
})
