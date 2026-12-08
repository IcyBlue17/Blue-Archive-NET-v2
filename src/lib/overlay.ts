import { useEffect, useRef, useState, type RefObject } from 'react'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Keeps an overlay mounted for `exitMs` after `open` turns false, so it can
 * play its exit animation. `closing` is true during that window.
 */
export function usePresence(open: boolean, exitMs = 160): { mounted: boolean; closing: boolean } {
  const [mounted, setMounted] = useState(open)
  // Adjusting state during render is React's recommended way to mirror a prop.
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open || !mounted) return
    if (prefersReducedMotion()) {
      setMounted(false)
      return
    }
    const t = setTimeout(() => setMounted(false), exitMs)
    return () => clearTimeout(t)
  }, [open, mounted, exitMs])

  return { mounted, closing: mounted && !open }
}

/**
 * Returns `value` while `open`, and the last open value while closing, so an
 * overlay whose content comes from state the parent just cleared does not go
 * blank during its exit animation.
 */
export function useLatchedWhileOpen<T>(value: T, open: boolean): T {
  // A render-time ref is the point here: the last open content must survive the
  // render that closes the overlay, and state would loop (value is a new object each render).
  const ref = useRef(value)
  /* eslint-disable react-hooks/refs */
  if (open) ref.current = value
  return open ? value : ref.current
  /* eslint-enable react-hooks/refs */
}

let lockCount = 0
let savedOverflow = ''
let savedPaddingRight = ''

/** Stops the page behind an open overlay from scrolling. Nested overlays share one lock. */
export function useScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const body = document.body
    if (lockCount === 0) {
      const scrollbar = window.innerWidth - document.documentElement.clientWidth
      savedOverflow = body.style.overflow
      savedPaddingRight = body.style.paddingRight
      body.style.overflow = 'hidden'
      // Keep the layout from shifting when the scrollbar disappears.
      if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`
    }
    lockCount++
    return () => {
      lockCount--
      if (lockCount === 0) {
        body.style.overflow = savedOverflow
        body.style.paddingRight = savedPaddingRight
      }
    }
  }, [active])
}

const layers: symbol[] = []

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Modal behaviour for an overlay panel:
 * - only the topmost open overlay reacts to Escape (a confirm dialog over a
 *   sheet closes alone, not both),
 * - focus moves into the panel on open, Tab stays inside it, and focus goes
 *   back to whatever opened it on close.
 */
export function useModalLayer(
  active: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onClose: () => void,
): void {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!active) return
    const id = Symbol('layer')
    layers.push(id)
    const previous = document.activeElement as HTMLElement | null

    const panel = panelRef.current
    // Leave an autoFocus field alone; otherwise focus the panel itself so
    // screen readers announce it and Tab starts from its first control.
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true })
    }

    const onKey = (e: KeyboardEvent) => {
      if (layers[layers.length - 1] !== id) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (e.shiftKey && (current === first || current === panelRef.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && current === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('keydown', onKey)
      const i = layers.indexOf(id)
      if (i >= 0) layers.splice(i, 1)
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true })
    }
  }, [active, panelRef])
}
