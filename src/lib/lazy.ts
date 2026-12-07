import { lazy, type ComponentType } from 'react'
import { trackRouteLoad } from './routeLoading'

/** One quick retry covers a dropped connection; a missing chunk (old deploy) still fails and the route boundary reloads. */
function retryOnce<M>(loader: () => Promise<M>): Promise<M> {
  return loader().catch(() => new Promise<M>((resolve, reject) => setTimeout(() => loader().then(resolve, reject), 600)))
}

/** `React.lazy` for modules that use named exports: `lazyNamed(() => import('./X'), 'X')`. */
export function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(
  loader: () => Promise<M>,
  name: K,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return lazy(() => trackRouteLoad(retryOnce(loader)).then((m) => ({ default: m[name] as ComponentType<any> })))
}
