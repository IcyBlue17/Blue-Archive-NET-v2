import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map<string, number>()
/** History entry the current scroll offset belongs to; switched in the same commit as the new page. */
let currentKey = ''
let restoring = false

/**
 * Client-side navigation keeps the old scroll offset, so a new page could open
 * halfway down. New pages start at the top; Back / Forward return to where the
 * user was. Only path changes count: filters kept in ?query or #hash stay put.
 */
export function ScrollManager() {
  const { key, pathname } = useLocation()
  const navType = useNavigationType()
  const lastPath = useRef<string | null>(null)

  useEffect(() => {
    const save = () => {
      if (!restoring) positions.set(currentKey, window.scrollY)
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [])

  useLayoutEffect(() => {
    currentKey = key
    const firstMount = lastPath.current === null
    const pathChanged = !firstMount && lastPath.current !== pathname
    lastPath.current = pathname
    // A fresh mount after Back from an auth page (which lives outside this
    // shell) still has a saved offset for this entry; a cold page load has none.
    const returning = firstMount && navType === 'POP' && positions.has(key)
    if (!pathChanged && !returning) return

    const y = navType === 'POP' ? positions.get(key) : undefined
    if (y == null) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    // The page may still be filling in from cache: wait (briefly) until it is
    // tall enough to land on the old offset instead of being clamped short.
    restoring = true
    const start = performance.now()
    let raf = 0
    const tick = () => {
      const tallEnough = document.documentElement.scrollHeight - window.innerHeight >= y
      if (tallEnough || performance.now() - start > 1500) {
        window.scrollTo({ top: y, behavior: 'instant' })
        restoring = false
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      restoring = false
    }
  }, [key, pathname, navType])

  return null
}
