import { useEffect, useLayoutEffect, useRef, useState, type DependencyList, type RefObject } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion } from './overlay'

/**
 * Subtle fade + rise when `deps` change (e.g. data finished loading or the
 * game switched in place). The first mount is skipped: the route boundary
 * already plays the page entrance, and doing both made pages fade in twice.
 */
export function usePageEnter(
  ref: RefObject<HTMLElement | null>,
  deps: DependencyList = [],
): void {
  const mounted = useRef(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!mounted.current) {
      mounted.current = true
      return
    }
    if (!el || prefersReducedMotion()) return

    // fromTo with explicit end values: a tween cut short by a fast re-render can
    // never leave the page parked at a half-faded state.
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', overwrite: true, clearProps: 'transform,opacity' },
      )
    }, ref)

    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * Crisp staggered reveal for matching descendant elements inside `ref`.
 */
export interface StaggerRevealOptions {
  y?: number
  stagger?: number
  duration?: number
}

/** Only this many elements get the staggered entrance; the rest show at once. */
const STAGGER_LIMIT = 16
const REVEALED = 'data-revealed'

export function useStaggerReveal(
  ref: RefObject<HTMLElement | null>,
  selector = '[data-animate]',
  deps: DependencyList = [],
  options: StaggerRevealOptions = {},
): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    // Elements that already played their entrance stay put: clicking the same
    // tab or filter again must not fade the whole page out and back in.
    const fresh = [...el.querySelectorAll<HTMLElement>(selector)].filter((t) => !t.hasAttribute(REVEALED))
    for (const t of fresh) t.setAttribute(REVEALED, '')
    if (fresh.length === 0 || prefersReducedMotion()) return

    const targets = fresh.slice(0, STAGGER_LIMIT)
    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { opacity: 0, y: options.y ?? 8 },
        {
          opacity: 1,
          y: 0,
          duration: options.duration ?? 0.24,
          stagger: Math.min(options.stagger ?? 0.03, 0.4 / targets.length),
          ease: 'power2.out',
          overwrite: true,
          clearProps: 'transform,opacity',
        },
      )
    }, ref)

    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * Unfolds a detail container when `key` changes. The first open grows from 0.
 * Later keys collapse back to the first child's height (the header) and grow
 * the rest open, so a same-sized panel still reads as an expand. Marked
 * children rise in with a short stagger. Height and overflow are cleared on
 * completion, interruption and unmount. Reduced motion leaves the final state.
 */
export function useDetailUnfold(
  ref: RefObject<HTMLElement | null>,
  key: string | number | null,
  itemSelector = '[data-unfold]',
): void {
  const opened = useRef(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || key == null || prefersReducedMotion()) return

    el.style.height = ''
    el.style.overflow = ''
    const target = el.offsetHeight
    if (target <= 0) return

    const items = [...el.querySelectorAll<HTMLElement>(itemSelector)]
    const headerH = items[0]?.offsetHeight ?? 0
    const first = !opened.current
    opened.current = true
    const from = first ? 0 : Math.min(headerH, target)
    const rows = first ? items : items.slice(1)

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power2.out', overwrite: true } })
      if (target - from > 2) {
        tl.fromTo(
          el,
          { height: from, overflow: 'hidden' },
          { height: target, duration: 0.24, clearProps: 'height,overflow' },
          0,
        )
      }
      if (rows.length > 0) {
        tl.fromTo(
          rows,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: 0.18,
            stagger: Math.min(0.03, 0.24 / rows.length),
            clearProps: 'transform,opacity',
          },
          0.04,
        )
      }
    }, ref)

    return () => {
      ctx.revert()
      el.style.height = ''
      el.style.overflow = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

/**
 * Smooth GSAP number tween for hero ratings and KPI counters.
 */
export function useCountUp(
  value: number | null | undefined,
  duration = 0.55,
): number {
  const target = typeof value === 'number' && Number.isFinite(value) ? value : 0
  const [display, setDisplay] = useState<number>(() => (prefersReducedMotion() ? target : 0))
  const currentRef = useRef<number>(prefersReducedMotion() ? target : 0)

  useEffect(() => {
    if (prefersReducedMotion()) {
      currentRef.current = target
      setDisplay(target)
      return
    }

    const proxy = { val: currentRef.current }
    const tween = gsap.to(proxy, {
      val: target,
      duration,
      ease: 'power2.out',
      onUpdate: () => {
        currentRef.current = proxy.val
        setDisplay(proxy.val)
      },
      onComplete: () => {
        currentRef.current = target
        setDisplay(target)
      },
    })

    return () => {
      tween.kill()
    }
  }, [target, duration])

  return display
}
