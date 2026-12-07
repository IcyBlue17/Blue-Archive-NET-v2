import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiSdx, clearStoredToken, getToken, setStoredToken } from '@/api/client'
import type { AquaNetUser, SdxAdminMe } from '@/api/types'
import { IS_MOCK_DEMO } from '@/lib/config'

interface AuthContextValue {
  token: string | null
  user: AquaNetUser | null
  admin: SdxAdminMe | null
  isAuthenticated: boolean
  isAdmin: boolean
  isLoading: boolean
  setToken: (token: string) => void
  logout: () => Promise<void>
  refetchMe: () => Promise<void>
  hasPermission: (perm: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

// GET /me says whether the user has an admin role at all; only then is
// /admin/me asked for the permissions. Remember the answer for this tab and token.
const ADMIN_CACHE_KEY = 'ban.adminProbe'
const ADMIN_CACHE_TTL = 10 * 60_000

function readAdminCache(token: string | null): { data: SdxAdminMe | null; at: number } | undefined {
  if (!token) return undefined
  try {
    const raw = sessionStorage.getItem(ADMIN_CACHE_KEY)
    if (!raw) return undefined
    const c = JSON.parse(raw) as { token: string; data: SdxAdminMe | null; at: number }
    if (c.token !== token || Date.now() - c.at > ADMIN_CACHE_TTL) return undefined
    return { data: c.data, at: c.at }
  } catch {
    return undefined
  }
}

function writeAdminCache(token: string, data: SdxAdminMe | null) {
  try {
    sessionStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify({ token, data, at: Date.now() }))
  } catch {
    /* storage unavailable */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setTokenState] = useState<string | null>(() => getToken())

  const meQuery = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: () => apiSdx<AquaNetUser>('/api/sdx/me'),
    enabled: Boolean(token),
    staleTime: 60_000,
    retry: false,
  })

  // A stored token that the server no longer accepts: drop it so the app shows the
  // signed-out state instead of a half-logged-in one.
  useEffect(() => {
    if (meQuery.error instanceof ApiError && meQuery.error.status === 401) {
      clearStoredToken()
      setTokenState(null)
    }
  }, [meQuery.error])

  const cachedAdmin = readAdminCache(token)
  const adminQuery = useQuery({
    queryKey: ['auth', 'admin', token],
    queryFn: async (): Promise<SdxAdminMe | null> => {
      const result = await probeAdmin()
      if (token) writeAdminCache(token, result)
      return result
    },
    initialData: cachedAdmin?.data,
    initialDataUpdatedAt: cachedAdmin?.at,
    enabled: Boolean(token && meQuery.data?.isAdmin),
    staleTime: ADMIN_CACHE_TTL,
    retry: false,
  })

  async function probeAdmin(): Promise<SdxAdminMe | null> {
    try {
      return await apiSdx<SdxAdminMe>('/api/sdx/admin/me')
    } catch (err) {
      // 401/403: a role without admin-panel access.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null
      throw err
    }
  }

  const setToken = useCallback(
    (next: string) => {
      setStoredToken(next)
      setTokenState(next)
      void qc.invalidateQueries({ queryKey: ['auth'] })
    },
    [qc],
  )

  const logout = useCallback(async () => {
    try {
      if (token && !IS_MOCK_DEMO) {
        await apiSdx('/api/sdx/auth/logout', { method: 'POST' })
      }
    } catch {
      // ignore
    }
    clearStoredToken()
    try {
      sessionStorage.removeItem(ADMIN_CACHE_KEY)
    } catch {
      /* ignore */
    }
    setTokenState(null)
    qc.clear()
  }, [qc, token])

  const refetchMe = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['auth', 'me'] })
  }, [qc])

  const admin = meQuery.data?.isAdmin ? (adminQuery.data ?? null) : null

  const hasPermission = useCallback(
    (perm: string) => {
      const perms = admin?.permissions
      if (!perms) return false
      return perms.includes('*') || perms.includes(perm)
    },
    [admin],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user: meQuery.data ?? null,
      admin,
      isAuthenticated: Boolean(token && meQuery.data),
      isAdmin: Boolean(admin),
      isLoading: Boolean(token) && meQuery.isLoading,
      setToken,
      logout,
      refetchMe,
      hasPermission,
    }),
    [token, meQuery.data, meQuery.isLoading, admin, setToken, logout, refetchMe, hasPermission],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
