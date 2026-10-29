import { describe, it, expect, vi, afterEach } from 'vitest'
import { useRef } from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { LiquidBackground } from './LiquidBackground'
import { HeaderScene } from './HeaderScene'
import { Celebration } from './Celebration'
import { useReveal } from './useReveal'
import { useSpotlight } from './useSpotlight'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('heavy effects fall back to nothing', () => {
  it('LiquidBackground renders nothing when disabled', () => {
    const { container } = render(<LiquidBackground enabled={false} />)
    expect(container).toBeEmptyDOMElement()
  })
  it('HeaderScene renders nothing when disabled', () => {
    const { container } = render(<HeaderScene enabled={false} />)
    expect(container).toBeEmptyDOMElement()
  })
  it('both render nothing, without throwing, when WebGL is unavailable', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const a = render(<LiquidBackground enabled />)
    const b = render(<HeaderScene enabled />)
    expect(a.container).toBeEmptyDOMElement()
    expect(b.container).toBeEmptyDOMElement()
  })
})

function RevealProbe() {
  const ref = useRef<HTMLDivElement>(null)
  useReveal(ref)
  return <div ref={ref} data-testid="probe" />
}

describe('useReveal', () => {
  it('shows the element immediately when IntersectionObserver is missing', () => {
    render(<RevealProbe />)
    expect(screen.getByTestId('probe')).toHaveClass('is-visible')
  })

  it('adds is-visible once the element intersects', () => {
    let callback: IntersectionObserverCallback = () => {}
    class FakeObserver {
      constructor(cb: IntersectionObserverCallback) {
        callback = cb
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    render(<RevealProbe />)
    const el = screen.getByTestId('probe')
    expect(el).toHaveClass('reveal')
    expect(el).not.toHaveClass('is-visible')
    act(() => {
      callback([{ isIntersecting: true, target: el } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
    })
    expect(el).toHaveClass('is-visible')
  })
})

function SpotlightProbe() {
  const ref = useRef<HTMLDivElement>(null)
  useSpotlight(ref)
  return <div ref={ref} data-testid="spot" />
}

describe('useSpotlight', () => {
  it('stores the cursor position relative to the element', () => {
    render(<SpotlightProbe />)
    const el = screen.getByTestId('spot')
    el.getBoundingClientRect = () => ({ left: 10, top: 20 }) as DOMRect
    fireEvent.mouseMove(el, { clientX: 50, clientY: 80 })
    expect(el.style.getPropertyValue('--mx')).toBe('40px')
    expect(el.style.getPropertyValue('--my')).toBe('60px')
  })
})

describe('Celebration', () => {
  it('renders nothing before the first trigger', () => {
    const { container } = render(<Celebration trigger={0} />)
    expect(container).toBeEmptyDOMElement()
  })
  it('renders a decorative burst when triggered', () => {
    const { container, rerender } = render(<Celebration trigger={0} />)
    rerender(<Celebration trigger={1} />)
    const root = container.querySelector('.celebration')
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root?.querySelectorAll('.spark')).toHaveLength(16)
  })
})
