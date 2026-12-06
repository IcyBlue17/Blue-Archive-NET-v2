import { lazy, type ComponentType } from 'react'

/** `React.lazy` for modules that use named exports: `lazyNamed(() => import('./X'), 'X')`. */
export function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(
  loader: () => Promise<M>,
  name: K,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return lazy(() => loader().then((m) => ({ default: m[name] as ComponentType<any> })))
}
