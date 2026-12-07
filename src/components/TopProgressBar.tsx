import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useIsFetching } from '@tanstack/react-query'
import { getRouteLoadingCount, subscribeRouteLoading } from '@/lib/routeLoading'

/** Short loads (cached data, chunk already in the HTTP cache) never show the bar. */
const SHOW_DELAY_MS = 150
const TRICKLE_MS = 250
const FADE_MS = 300

/**
 * Thin bar pinned to the top of the viewport while a route chunk or any query
 * is loading. It creeps towards 90% and jumps to 100% once everything settles.
 */
export function TopProgressBar() {
  const routeLoads = useSyncExternalStore(subscribeRouteLoading, getRouteLoadingCount, getRouteLoadingCount)
  const fetching = useIsFetching()
  const busy = routeLoads > 0 || fetching > 0

  const [progress, setProgress] = useState(0)
  const [visible, setVisible] = useState(false)
  const shownRef = useRef(false)

  useEffect(() => {
    if (busy) {
      const show = setTimeout(() => {
        shownRef.current = true
        setVisible(true)
        setProgress((p) => (p > 0 && p < 90 ? p : 8))
      }, shownRef.current ? 0 : SHOW_DELAY_MS)
      const trickle = setInterval(() => {
        if (!shownRef.current) return
        // Each step covers part of the remaining gap, so it slows down but never reaches 90.
        setProgress((p) => p + (90 - p) * 0.12)
      }, TRICKLE_MS)
      return () => {
        clearTimeout(show)
        clearInterval(trickle)
      }
    }
    if (!shownRef.current) return
    setProgress(100)
    const hide = setTimeout(() => {
      shownRef.current = false
      setVisible(false)
      setProgress(0)
    }, FADE_MS)
    return () => clearTimeout(hide)
  }, [busy])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5"
      style={{ opacity: visible && progress < 100 ? 1 : 0, transition: `opacity ${FADE_MS}ms ease` }}
    >
      <div
        className="h-full bg-accent shadow-[0_0_8px_var(--accent)]"
        style={{
          width: `${progress}%`,
          transition: progress === 0 ? 'none' : `width ${TRICKLE_MS}ms ease-out`,
        }}
      />
    </div>
  )
}
