import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, isLoggedIn } from '@/api/client'
import { getAdminStatus } from '@/features/admin/api/status'
import { getAdminMe } from '@/features/admin/api/sdxAdmin'
import { qk } from '@/lib/query'
import { siteConfig } from '@/lib/siteConfig'

export type ResolvedAdminState = {
  isAdmin: boolean
  isSdxAdmin: boolean
  username: string | null
  displayName?: string | null
  role: string | null
  permissions: string[]
}

async function fetchAdminState(): Promise<ResolvedAdminState> {
  if (siteConfig.features.sorutoSdx) {
    try {
      const me = await getAdminMe()
      return {
        isAdmin: true,
        isSdxAdmin: true,
        username: me.username,
        displayName: me.displayName ?? null,
        role: me.role,
        permissions: me.permissions ?? [],
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        return {
          isAdmin: false,
          isSdxAdmin: true,
          username: null,
          role: null,
          permissions: [],
        }
      }
      // If /api/sdx/admin/me is 404/405/501 (e.g. legacy AquaDX), fall through to v2 status
      if (!(err instanceof ApiError) || (err.status !== 404 && err.status !== 405 && err.status !== 501)) {
        throw err
      }
    }
  }

  const legacy = await getAdminStatus()
  return {
    isAdmin: !!legacy.isAdmin,
    isSdxAdmin: false,
    username: legacy.username ?? null,
    role: legacy.isAdmin ? 'legacy_admin' : null,
    permissions: [],
  }
}

export function useAdmin() {
  const qc = useQueryClient()
  const loggedIn = isLoggedIn()

  const statusQuery = useQuery({
    queryKey: qk.adminStatus,
    enabled: loggedIn,
    queryFn: fetchAdminState,
  })

  const check = useCallback(async (): Promise<ResolvedAdminState> => {
    if (!loggedIn) {
      await qc.cancelQueries({ queryKey: qk.adminStatus })
      qc.removeQueries({ queryKey: qk.adminStatus })
      return {
        isAdmin: false,
        isSdxAdmin: false,
        username: null,
        role: null,
        permissions: [],
      }
    }
    return qc.fetchQuery({
      queryKey: qk.adminStatus,
      queryFn: fetchAdminState,
    })
  }, [loggedIn, qc])

  const data = loggedIn ? statusQuery.data : undefined
  const isAdmin = !!data?.isAdmin
  const isSdxAdmin = !!data?.isSdxAdmin
  const permissions = useMemo(() => data?.permissions ?? [], [data?.permissions])

  const hasPerm = useCallback(
    (perm: string) => {
      if (!isAdmin) return false
      if (!isSdxAdmin) return false
      return permissions.includes(perm)
    },
    [isAdmin, isSdxAdmin, permissions],
  )

  return {
    isAdmin,
    isSdxAdmin,
    role: data?.role ?? null,
    permissions,
    hasPerm,
    username: data?.username ?? null,
    loading: loggedIn ? statusQuery.isPending : false,
    error: statusQuery.error instanceof Error ? statusQuery.error.message : statusQuery.error ? 'Forbidden' : null,
    recheck: check,
  }
}
