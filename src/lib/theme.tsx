import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { siteConfig } from './config'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

interface ThemeContextValue {
  theme: ThemeMode
  resolved: ResolvedTheme
  setTheme: (mode: ThemeMode) => void
  cycleTheme: () => void
}

const STORAGE_KEY = 'banet-theme'

const ThemeContext = createContext<ThemeContextValue | null>(null)

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return siteConfig.app?.defaultTheme ?? 'system'
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  return siteConfig.app?.defaultTheme ?? 'system'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolved: ResolvedTheme = theme === 'system' ? systemTheme : theme

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolved === 'dark')
    root.style.colorScheme = resolved
  }, [resolved])

  const value = useMemo<ThemeContextValue>(() => {
    const setTheme = (mode: ThemeMode) => {
      window.localStorage.setItem(STORAGE_KEY, mode)
      const nextResolved = mode === 'system' ? systemTheme : mode
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      // Crossfade the whole page instead of every surface snapping to the new colours.
      if (nextResolved !== resolved && doc.startViewTransition && !reduced) {
        doc.startViewTransition(() => {
          flushSync(() => setThemeState(mode))
          document.documentElement.classList.toggle('dark', nextResolved === 'dark')
          document.documentElement.style.colorScheme = nextResolved
        })
        return
      }
      setThemeState(mode)
    }
    const cycleTheme = () => {
      const next: ThemeMode = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
      setTheme(next)
    }
    return { theme, resolved, setTheme, cycleTheme }
  }, [theme, resolved, systemTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
