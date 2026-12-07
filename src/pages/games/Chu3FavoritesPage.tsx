import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Heart, Music, Plus, Search, Trash2, User } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { Chu3FavoriteBox, Chu3FavoriteKind } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { loadChu3CollectibleCatalog } from '@/lib/collectibleAssets'
import { PlayerAvatar } from '@/components/Avatar'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  toast,
} from '@/components/ui'
import { MusicJacket, getErrMessage, getMusicMeta, useMusicCatalog } from './shared'

interface Chu3UserBox {
  characters?: number[]
  characterRows?: Array<{ characterId: number; level: number }>
}

export function Chu3FavoritesPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { bi } = useI18n()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'music' | 'character'>('music')
  const [musicSearch, setMusicSearch] = useState('')
  const [manualId, setManualId] = useState('')

  const catalogQuery = useMusicCatalog('chu3')
  const catalog = catalogQuery.data
  const itemCatalogQuery = useQuery({
    queryKey: ['collectible-catalog', 'chu3'],
    queryFn: loadChu3CollectibleCatalog,
    staleTime: 10 * 60_000,
  })
  const charaName = (id: number) => itemCatalogQuery.data?.byKey.chara?.[String(id)]?.name || `#${id}`

  const favQuery = useQuery({
    queryKey: ['chu3', 'favorites'],
    queryFn: () => apiSdx<Chu3FavoriteBox>('/api/sdx/game/chu3/favorites'),
  })

  const boxQuery = useQuery({
    queryKey: ['chu3', 'user-box'],
    queryFn: () => apiSdx<Chu3UserBox>('/api/sdx/game/chu3/box'),
  })

  const addMut = useMutation({
    mutationFn: ({ kind, id }: { kind: Chu3FavoriteKind; id: number }) =>
      apiSdx<Chu3FavoriteBox>(`/api/sdx/game/chu3/favorites/${kind === 3 ? 'character' : 'music'}/${id}`, { method: 'PUT' }),
    onSuccess: (data) => {
      qc.setQueryData(['chu3', 'favorites'], data)
      toast.success(bi('已添加到收藏夹', 'Added to favorites'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const removeMut = useMutation({
    mutationFn: ({ kind, id }: { kind: Chu3FavoriteKind; id: number }) =>
      apiSdx<Chu3FavoriteBox>(`/api/sdx/game/chu3/favorites/${kind === 3 ? 'character' : 'music'}/${id}`, { method: 'DELETE' }),
    onSuccess: (data) => {
      qc.setQueryData(['chu3', 'favorites'], data)
      toast.success(bi('已移除收藏', 'Removed from favorites'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const fav = favQuery.data
  const favMusicSet = useMemo(() => new Set(fav?.music ?? []), [fav?.music])
  const favCharSet = useMemo(() => new Set(fav?.character ?? []), [fav?.character])

  const catalogCandidates = useMemo(() => {
    const entries = Object.values(catalog ?? {})
    const q = musicSearch.trim().toLowerCase()
    return entries
      .filter((m) => !favMusicSet.has(m.id))
      .filter((m) => !q || m.name.toLowerCase().includes(q) || (m.artist?.toLowerCase().includes(q) ?? false) || String(m.id).includes(q))
      .slice(0, 18)
  }, [catalog, musicSearch, favMusicSet])

  const ownedChars = useMemo(() => {
    const rows = boxQuery.data?.characterRows ?? []
    if (rows.length > 0) return rows
    return (boxQuery.data?.characters ?? []).map((characterId) => ({ characterId, level: 1 }))
  }, [boxQuery.data])

  const handleAddManual = (kind: Chu3FavoriteKind) => {
    const id = Number(manualId.trim())
    if (!Number.isInteger(id) || id <= 0) {
      toast.error(bi('请输入有效的数字 ID', 'Enter a valid numeric ID'))
      return
    }
    addMut.mutate({ kind, id })
    setManualId('')
  }

  if (favQuery.isLoading) return <PageSkeleton />

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title={bi('CHUNITHM 收藏夹', 'CHUNITHM Favorites')}
          badge={<Badge tone="neutral" mono>SDHD</Badge>}
        />
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'music' | 'character')}>
        <TabList>
          <Tab value="music" badge={`${fav?.music.length ?? 0}/${fav?.musicMax ?? 30}`}>
            <Music className="h-3.5 w-3.5" />
            {bi('收藏乐曲', 'Favorite Music')}
          </Tab>
          <Tab value="character" badge={`${fav?.character.length ?? 0}/${fav?.characterMax ?? 20}`}>
            <User className="h-3.5 w-3.5" />
            {bi('收藏角色', 'Favorite Characters')}
          </Tab>
        </TabList>

        <TabPanel value="music" className="space-y-5">
          {/* Current Favorite Music */}
          <Card className="space-y-3">
            <SectionHeader
              title={bi('已收藏乐曲', 'Pinned Music')}
              meta={`${fav?.music.length ?? 0} / ${fav?.musicMax ?? 30}`}
            />
            {!fav || fav.music.length === 0 ? (
              <EmptyState icon={<Heart className="h-5 w-5" />} title={bi('暂无收藏乐曲', 'No favorite music yet')} />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {fav.music.map((id) => {
                  const m = getMusicMeta(catalog, id)
                  return (
                    <div
                      key={id}
                      className="flex items-center gap-2.5 rounded-md border border-border bg-surface-subtle/40 p-2"
                    >
                      <MusicJacket musicId={id} game="chu3" meta={m} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-fg truncate">{m?.name ?? `#${id}`}</div>
                        <div className="text-[11px] text-fg-subtle truncate">{m?.artist ?? `ID ${id}`}</div>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeMut.mutate({ kind: 1, id })}
                        disabled={removeMut.isPending}
                        aria-label="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-fg-muted hover:text-danger" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Add Music */}
          <Card className="space-y-3">
            <SectionHeader title={bi('添加乐曲', 'Add Music')} />
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[200px]">
                <Input
                  value={musicSearch}
                  onChange={(e) => setMusicSearch(e.target.value)}
                  leadingIcon={<Search className="h-3.5 w-3.5" />}
                  placeholder={bi('搜索曲名或曲师...', 'Search title or artist...')}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Input
                  value={manualId}
                  onChange={(e) => setManualId(e.target.value)}
                  placeholder={bi('乐曲 ID', 'Music ID')}
                  className="w-28 font-mono"
                />
                <Button
                  size="sm"
                  variant="primary"
                  loading={addMut.isPending}
                  onClick={() => handleAddManual(1)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {bi('添加', 'Add')}
                </Button>
              </div>
            </div>

            {catalogCandidates.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                {catalogCandidates.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2.5 rounded-md border border-border p-2 hover:bg-surface-subtle/60 transition-colors"
                  >
                    <MusicJacket musicId={m.id} game="chu3" meta={m} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-fg truncate">{m.name}</div>
                      {m.artist ? <div className="text-[11px] text-fg-subtle truncate">{m.artist}</div> : null}
                    </div>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={addMut.isPending}
                      onClick={() => addMut.mutate({ kind: 1, id: m.id })}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>
        </TabPanel>

        <TabPanel value="character" className="space-y-5">
          <Card className="space-y-3">
            <SectionHeader
              title={bi('已收藏角色', 'Pinned Characters')}
              meta={`${fav?.character.length ?? 0} / ${fav?.characterMax ?? 20}`}
            />
            {!fav || fav.character.length === 0 ? (
              <EmptyState icon={<User className="h-5 w-5" />} title={bi('暂无收藏角色', 'No favorite characters yet')} />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {fav.character.map((id) => (
                  <div
                    key={id}
                    className="flex items-center gap-2.5 rounded-md border border-border bg-surface-subtle/40 p-2.5"
                  >
                    <PlayerAvatar
                      game="chu3"
                      characterId={id}
                      name={charaName(id)}
                      size="sm"
                      rounded="md"
                      enableLookup={false}
                      className="h-9 w-9"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-fg truncate">{charaName(id)}</div>
                      <div className="text-[11px] text-fg-subtle">{bi('角色', 'Character')}</div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeMut.mutate({ kind: 3, id })}
                      disabled={removeMut.isPending}
                      aria-label="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-fg-muted hover:text-danger" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <SectionHeader title={bi('添加角色', 'Add Character')} />
            <div className="flex items-center gap-2">
              <Input
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
                placeholder={bi('角色 ID', 'Character ID')}
                className="max-w-xs font-mono"
              />
              <Button
                size="sm"
                variant="primary"
                loading={addMut.isPending}
                onClick={() => handleAddManual(3)}
              >
                <Plus className="h-3.5 w-3.5" />
                {bi('添加', 'Add')}
              </Button>
            </div>

            {ownedChars.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4 pt-1">
                {ownedChars
                  .filter((c) => !favCharSet.has(c.characterId))
                  .map((c) => (
                    <div
                      key={c.characterId}
                      className="flex items-center gap-2.5 rounded-md border border-border p-2"
                    >
                      <PlayerAvatar
                        game="chu3"
                        characterId={c.characterId}
                        name={charaName(c.characterId)}
                        size="sm"
                        rounded="md"
                        enableLookup={false}
                        className="h-8 w-8"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-fg truncate">{charaName(c.characterId)}</div>
                        <div className="text-[11px] text-fg-subtle tabular-nums">Lv.{c.level}</div>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={addMut.isPending}
                        onClick={() => addMut.mutate({ kind: 3, id: c.characterId })}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
              </div>
            ) : null}
          </Card>
        </TabPanel>
      </Tabs>
    </div>
  )
}
