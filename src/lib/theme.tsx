import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { Toaster } from 'sonner'
import { siteConfig } from '@/lib/siteConfig'

type Mode = 'light' | 'dark'

type ThemeContextValue = {
  theme: Mode
  setTheme: (t: Mode) => void
  toggle: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const STORAGE = 'aquanet-theme'

function initialTheme(): Mode {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(STORAGE) as Mode | null
    if (saved === 'light' || saved === 'dark') return saved
  }
  const pref = siteConfig.app.defaultTheme
  if (pref === 'light' || pref === 'dark') return pref
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Mode>(initialTheme)

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    if (theme === 'dark') root.setAttribute('data-mode', 'dark')
    else root.removeAttribute('data-mode')
    root.style.colorScheme = theme
    localStorage.setItem(STORAGE, theme)
  }, [theme])

  const setTheme = useCallback((t: Mode) => setThemeState(t), [])
  const toggle = useCallback(() => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), [])

  const value = useMemo(() => ({ theme, setTheme, toggle }), [theme, setTheme, toggle])

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <Toaster
        theme={theme}
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          classNames: {
            toast:
              'font-sans border border-app-line bg-app-elevated text-app-default shadow-md rounded-xl',
            title: 'font-medium text-sm text-app-strong',
            description: 'text-xs text-app-subtle',
          },
        }}
      />
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme outside ThemeProvider')
  return ctx
}
