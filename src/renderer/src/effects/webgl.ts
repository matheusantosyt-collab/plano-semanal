/** True when a WebGL context can be created here (false in tests and on broken GPU drivers). */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

let paused = false

/** Called from the window's show/hide events: a hidden window must not keep drawing frames. */
export function setEffectsPaused(value: boolean): void {
  paused = value
}

/** Calls `fn` on animation frames at most `fps` times a second, and not at all while the page is hidden. */
export function startLoop(fn: (timeMs: number) => void, fps = 30): () => void {
  let raf = 0
  let last = 0
  const interval = 1000 / fps
  const tick = (t: number): void => {
    raf = requestAnimationFrame(tick)
    if (paused || document.hidden || t - last < interval) return
    last = t
    fn(t)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}
