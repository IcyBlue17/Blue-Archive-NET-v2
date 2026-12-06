import { useEffect, useLayoutEffect, useRef, useState, type DependencyList, type RefObject } from 'react'
import gsap from 'gsap'

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Subtle fade + 8px rise on mount, automatically cleaned up with gsap.context().
 */
export function usePageEnter(
  ref: RefObject<HTMLElement | null>,
  deps: DependencyList = [],
): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    const ctx = gsap.context(() => {
      gsap.from(el, {
        opacity: 0,
        y: 8,
        duration: 0.32,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })
    }, ref)

    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/**
 * Crisp staggered reveal for matching descendant elements inside `ref`.
 */
export function useStaggerReveal(
  ref: RefObject<HTMLElement | null>,
  selector = '[data-animate]',
  deps: DependencyList = [],
): void {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    const targets = el.querySelectorAll(selector)
    if (targets.length === 0) return

    const ctx = gsap.context(() => {
      gsap.from(targets, {
        opacity: 0,
        y: 10,
        duration: 0.35,
        stagger: 0.045,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })
    }, ref)

    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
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
