import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiSdx, apiV2, apiV2Admin, clearStoredToken, getToken, setStoredToken } from '@/api/client'
import type { AquaNetUser, SdxAdminMe } from '@/api/types'
import { IS_MOCK_DEMO, siteConfig } from '@/lib/config'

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setTokenState] = useState<string | null>(() => getToken())

  const meQuery = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: () => apiV2<AquaNetUser>('/api/v2/user/me'),
    enabled: Boolean(token),
    staleTime: 60_000,
    retry: false,
  })

  const adminQuery = useQuery({
    queryKey: ['auth', 'admin', token],
    queryFn: async (): Promise<SdxAdminMe | null> => {
      if (siteConfig.features?.sorutoSdx !== false) {
        try {
          return await apiSdx<SdxAdminMe>('/api/sdx/admin/me')
        } catch {
          // fallback to legacy admin status
        }
      }
      try {
        const res = await apiV2Admin<{ isAdmin: boolean; username: string }>('/api/v2/admin/status')
        if (res?.isAdmin) {
          return { auId: meQuery.data?.auId ?? 0, username: res.username, role: 'admin', permissions: ['*'] }
        }
      } catch {
        // not admin
      }
      return null
    },
    enabled: Boolean(token && meQuery.data),
    staleTime: 120_000,
    retry: false,
  })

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
        await apiV2('/api/v2/user/logout')
      }
    } catch {
      // ignore
    }
    clearStoredToken()
    setTokenState(null)
    qc.clear()
  }, [qc, token])

  const refetchMe = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['auth', 'me'] })
  }, [qc])

  const hasPermission = useCallback(
    (perm: string) => {
      const perms = adminQuery.data?.permissions
      if (!perms) return false
      return perms.includes('*') || perms.includes(perm)
    },
    [adminQuery.data],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user: meQuery.data ?? null,
      admin: adminQuery.data ?? null,
      isAuthenticated: Boolean(token && meQuery.data),
      isAdmin: Boolean(adminQuery.data),
      isLoading: Boolean(token) && meQuery.isLoading,
      setToken,
      logout,
      refetchMe,
      hasPermission,
    }),
    [token, meQuery.data, meQuery.isLoading, adminQuery.data, setToken, logout, refetchMe, hasPermission],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
