/**
 * Counts route chunks that are still downloading, so the top progress bar can
 * show while React keeps the previous page on screen during the transition.
 */
let pending = 0
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function trackRouteLoad<T>(promise: Promise<T>): Promise<T> {
  pending++
  emit()
  return promise.finally(() => {
    pending--
    emit()
  })
}

export function subscribeRouteLoading(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getRouteLoadingCount(): number {
  return pending
}
