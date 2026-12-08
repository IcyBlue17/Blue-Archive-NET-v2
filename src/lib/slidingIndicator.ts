import { useLayoutEffect, useRef, type DependencyList, type RefObject } from 'react'

/** Last spot per `memory` key, so a control that remounts with the next page still slides from where it was. */
const lastSpot = new Map<string, { left: number; width: number }>()

/**
 * Moves one indicator element under the active item of a list instead of each
 * item toggling its own background / underline. Placed before paint, so it
 * never flashes at 0; slides on later changes via the indicator's CSS transition.
 */
export function useSlidingIndicator(
  listRef: RefObject<HTMLElement | null>,
  indicatorRef: RefObject<HTMLElement | null>,
  activeSelector: string,
  deps: DependencyList,
  memory?: string,
): void {
  const placed = useRef(false)

  useLayoutEffect(() => {
    const list = listRef.current
    const bar = indicatorRef.current
    if (!list || !bar) return

    const set = (left: number, width: number) => {
      bar.style.width = `${width}px`
      bar.style.transform = `translateX(${left}px)`
    }
    const place = () => {
      const item = list.querySelector<HTMLElement>(activeSelector)
      if (!item || item.offsetWidth === 0) {
        bar.style.opacity = '0'
        placed.current = false
        return
      }
      bar.style.opacity = '1'
      if (!placed.current) {
        // First placement: jump there, or start from the remembered spot and slide.
        const from = memory ? lastSpot.get(memory) : undefined
        bar.style.transition = 'none'
        if (from) set(from.left, from.width)
        else set(item.offsetLeft, item.offsetWidth)
        void bar.offsetWidth
        bar.style.transition = ''
        placed.current = true
      }
      set(item.offsetLeft, item.offsetWidth)
      if (memory) lastSpot.set(memory, { left: item.offsetLeft, width: item.offsetWidth })
    }

    place()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(place)
    ro.observe(list)
    for (const child of list.children) ro.observe(child)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
