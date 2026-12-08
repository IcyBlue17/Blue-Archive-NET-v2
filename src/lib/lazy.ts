import { lazy, type ComponentType } from 'react'
import { matchPath } from 'react-router-dom'
import { trackRouteLoad } from './routeLoading'

/** One quick retry covers a dropped connection; a missing chunk (old deploy) still fails and the route boundary reloads. */
function retryOnce<M>(loader: () => Promise<M>): Promise<M> {
  return loader().catch(() => new Promise<M>((resolve, reject) => setTimeout(() => loader().then(resolve, reject), 600)))
}

/** Shares one download between hover preloading and the real render; a failed one can be tried again. */
function cachedLoader<M>(loader: () => Promise<M>) {
  let pending: Promise<M> | null = null
  return () => {
    pending ??= retryOnce(loader).catch((err: unknown) => {
      pending = null
      throw err
    })
    return pending
  }
}

export type PreloadableComponent = ReturnType<typeof lazy<ComponentType<any>>> & { preload: () => Promise<unknown> } // eslint-disable-line @typescript-eslint/no-explicit-any

/** `React.lazy` for modules that use named exports: `lazyNamed(() => import('./X'), 'X')`. */
export function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(
  loader: () => Promise<M>,
  name: K,
): PreloadableComponent {
  const load = cachedLoader(loader)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const component = lazy(() => trackRouteLoad(load()).then((m) => ({ default: m[name] as ComponentType<any> })))
  return Object.assign(component, { preload: load })
}

const routes: { pattern: string; preload: () => Promise<unknown> }[] = []

/** Tells hover preloading which chunk a path needs. */
export function registerRoutePreload(pattern: string, ...components: PreloadableComponent[]): void {
  routes.push({ pattern, preload: () => Promise.all(components.map((c) => c.preload())) })
}

const preloaded = new Set<string>()

/**
 * Starts downloading the page chunk for `path` (on link hover / focus / touch)
 * so the click itself feels instant. Errors are ignored: the real navigation
 * loads it again and shows its own error.
 */
export function preloadRoute(path: string): void {
  const pathname = path.split(/[?#]/)[0]
  if (preloaded.has(pathname)) return
  preloaded.add(pathname)
  for (const r of routes) {
    if (matchPath(r.pattern, pathname)) {
      r.preload().catch(() => preloaded.delete(pathname))
      return
    }
  }
}

/** Spread onto a link: `<Link to={to} {...preloadOn(to)}>`. */
export function preloadOn(to: string) {
  const go = () => preloadRoute(to)
  return { onMouseEnter: go, onFocus: go, onTouchStart: go }
}
