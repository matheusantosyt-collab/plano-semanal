import { useEffect, type RefObject } from 'react'

/**
 * Scroll reveal: the element starts hidden (class `reveal`) and fades in once it enters view.
 * Without IntersectionObserver it is shown at once, so content is never stuck hidden.
 */
export function useReveal(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      el.classList.add('is-visible')
      return
    }
    el.classList.add('reveal')
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        el.classList.add('is-visible')
        observer.disconnect()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
}
