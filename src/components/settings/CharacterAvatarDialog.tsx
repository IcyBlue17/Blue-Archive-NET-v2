import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, Search } from 'lucide-react'
import { apiSdx, ApiError } from '@/api/client'
import { Avatar } from '@/components/Avatar'
import { GameIcon } from '@/components/GameIcon'
import { Button, Dialog, EmptyState, Input, Pagination, Skeleton, toast } from '@/components/ui'
import { cn } from '@/lib/cn'
import {
  chu3CharacterFaceUrl,
  loadChu3CollectibleCatalog,
  loadMai2CollectibleCatalog,
  loadOn9CollectibleCatalog,
  mai2CollectibleImageUrl,
  on9CollectibleImageUrl,
} from '@/lib/collectibleAssets'
import { useI18n } from '@/lib/i18n'

type AvatarGame = 'chu3' | 'ongeki' | 'mai2'

interface AvatarChoice {
  key: string
  id: number
  name: string
  subtitle?: string
  /** Image that gets uploaded. CHUNITHM uses the homepage face portrait (`_02`). */
  url: string
  /** Shown only if `url` fails to load. */
  fallbacks?: string[]
}

const PAGE_SIZE = 36

async function blobToSquareJpegFile(blob: Blob, nameBase: string): Promise<File> {
  if (typeof document === 'undefined') {
    return new File([blob], `${nameBase}.png`, { type: blob.type || 'image/png' })
  }
  const objectUrl = URL.createObjectURL(blob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('decode_failed'))
      el.src = objectUrl
    })
    const size = 512
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return new File([blob], `${nameBase}.png`, { type: blob.type || 'image/png' })
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = Math.max(0, (img.naturalWidth - side) / 2)
    const sy = Math.max(0, (img.naturalHeight - side) / 2)
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
    const jpegBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('encode_failed'))),
        'image/jpeg',
        0.92,
      )
    })
    return new File([jpegBlob], `${nameBase}.jpg`, { type: 'image/jpeg' })
  } catch {
    return new File([blob], `${nameBase}.png`, { type: blob.type || 'image/png' })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function urlToAvatarFile(url: string, nameBase: string): Promise<File> {
  const res = await fetch(url, url.startsWith('data:') ? undefined : { mode: 'cors' })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  const blob = await res.blob()
  return blobToSquareJpegFile(blob, nameBase)
}

export function CharacterAvatarDialog({
  open,
  onClose,
  onUploaded,
}: {
  open: boolean
  onClose: () => void
  onUploaded: () => Promise<void> | void
}) {
  const { bi, t } = useI18n()
  const [game, setGame] = useState<AvatarGame>('chu3')
  const [mai2Kind, setMai2Kind] = useState<'chara' | 'icon'>('chara')
  const [on9Kind, setOn9Kind] = useState<'chara' | 'card'>('chara')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<AvatarChoice | null>(null)

  const chu3Query = useQuery({
    queryKey: ['collectible-catalog', 'chu3'],
    queryFn: loadChu3CollectibleCatalog,
    enabled: open && game === 'chu3',
    staleTime: 10 * 60_000,
  })

  const on9Query = useQuery({
    queryKey: ['collectible-catalog', 'ongeki'],
    queryFn: loadOn9CollectibleCatalog,
    enabled: open && game === 'ongeki',
    staleTime: 10 * 60_000,
  })

  const mai2Query = useQuery({
    queryKey: ['collectible-catalog', 'mai2'],
    queryFn: loadMai2CollectibleCatalog,
    enabled: open && game === 'mai2',
    staleTime: 10 * 60_000,
  })

  const items = useMemo<AvatarChoice[]>(() => {
    if (game === 'chu3') {
      const cat = chu3Query.data
      if (!cat) return []
      return cat.character
        .map((c): AvatarChoice | null => {
          // Old homepage avatar is the `_02` face, not the `_00` full-body collectible art.
          const url = chu3CharacterFaceUrl(c.id, '02')
          if (!url) return null
          const fullBody = chu3CharacterFaceUrl(c.id, '00')
          return {
            key: `chu3-${c.id}`,
            id: c.id,
            name: c.name || `#${c.id}`,
            subtitle: c.worksName,
            url,
            fallbacks: fullBody && fullBody !== url ? [fullBody] : undefined,
          }
        })
        .filter((x): x is AvatarChoice => x !== null)
    }
    if (game === 'ongeki') {
      const cat = on9Query.data
      if (!cat) return []
      if (on9Kind === 'chara') {
        const charas = cat.chara
          .map((c): AvatarChoice | null => {
            const url = on9CollectibleImageUrl('characterId', c.id, cat)
            if (!url) return null
            return { key: `on9-chara-${c.id}`, id: c.id, name: c.name || `#${c.id}`, url }
          })
          .filter((x): x is AvatarChoice => x !== null)
        if (charas.length > 0) return charas
      }
      return cat.card
        .map((c): AvatarChoice | null => {
          const url = on9CollectibleImageUrl('cardId', c.id, cat)
          if (!url) return null
          return { key: `on9-card-${c.id}`, id: c.id, name: c.name || `#${c.id}`, subtitle: c.charaName, url }
        })
        .filter((x): x is AvatarChoice => x !== null)
    }
    const cat = mai2Query.data
    if (!cat) return []
    if (mai2Kind === 'icon') {
      return cat.icon
        .filter((i) => i.id !== 10 && i.id > 0)
        .map((i): AvatarChoice | null => {
          const url = mai2CollectibleImageUrl('iconId', i.id, cat)
          if (!url) return null
          return { key: `mai2-icon-${i.id}`, id: i.id, name: i.name || `#${i.id}`, url }
        })
        .filter((x): x is AvatarChoice => x !== null)
    }
    return cat.chara
      .filter((c) => c.id > 0)
      .map((c): AvatarChoice | null => {
        const url = mai2CollectibleImageUrl('characterId', c.id, cat)
        if (!url) return null
        return { key: `mai2-chara-${c.id}`, id: c.id, name: c.name || `#${c.id}`, url }
      })
      .filter((x): x is AvatarChoice => x !== null)
  }, [game, chu3Query.data, on9Query.data, mai2Query.data, on9Kind, mai2Kind])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (x) =>
        x.name.toLowerCase().includes(q) ||
        String(x.id).includes(q) ||
        (x.subtitle?.toLowerCase().includes(q) ?? false),
    )
  }, [items, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const paged = useMemo(() => {
    const start = safePage * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, safePage])

  const isLoading =
    (game === 'chu3' && chu3Query.isLoading) ||
    (game === 'ongeki' && on9Query.isLoading) ||
    (game === 'mai2' && mai2Query.isLoading)

  const applyMutation = useMutation({
    mutationFn: async (choice: AvatarChoice) => {
      const file = await urlToAvatarFile(choice.url, choice.key)
      const formData = new FormData()
      formData.append('file', file)
      await apiSdx('/api/sdx/me/avatar', { method: 'PUT', formData })
    },
    onSuccess: async () => {
      await onUploaded()
      toast.success(bi('头像已更新', 'Avatar updated'))
      setSelected(null)
      onClose()
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        toast.error(err.message)
      } else {
        toast.error(
          bi(
            '无法读取该角色素材（可能是静态资源站未开启跨域 CORS），请改用本地图片上传。',
            'Could not fetch this character asset (the asset host may block CORS). Try uploading a local image instead.',
          ),
        )
      }
    },
  })

  const switchGame = (next: AvatarGame) => {
    setGame(next)
    setPage(0)
    setSelected(null)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={bi('选择游戏角色作为头像', 'Choose Game Character Avatar')}
      size="lg"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!selected}
            loading={applyMutation.isPending}
            onClick={() => {
              if (selected) applyMutation.mutate(selected)
            }}
          >
            <Check className="h-3.5 w-3.5" />
            {bi('设为头像', 'Use as Avatar')}
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <p className="text-xs text-fg-muted">
          {bi(
            '从 CHUNITHM、O.N.G.E.K.I. 或 maimai DX 角色中挑选并设为头像。',
            'Pick a character from CHUNITHM, O.N.G.E.K.I., or maimai DX as your profile avatar.',
          )}
        </p>
        {/* Game Switcher + Sub-kind */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
            {(
              [
                { id: 'chu3', label: 'CHUNITHM' },
                { id: 'ongeki', label: 'O.N.G.E.K.I.' },
                { id: 'mai2', label: 'maimai DX' },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => switchGame(g.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                  game === g.id
                    ? 'bg-surface text-fg shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                <GameIcon game={g.id} size={14} />
                <span>{g.label}</span>
              </button>
            ))}
          </div>

          {game === 'ongeki' ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOn9Kind('chara')
                  setPage(0)
                }}
                className={cn(
                  'rounded-md px-2 py-0.5 cursor-pointer',
                  on9Kind === 'chara' ? 'bg-surface text-fg font-medium' : 'text-fg-muted',
                )}
              >
                {bi('角色', 'Characters')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOn9Kind('card')
                  setPage(0)
                }}
                className={cn(
                  'rounded-md px-2 py-0.5 cursor-pointer',
                  on9Kind === 'card' ? 'bg-surface text-fg font-medium' : 'text-fg-muted',
                )}
              >
                {bi('卡牌', 'Cards')}
              </button>
            </div>
          ) : null}

          {game === 'mai2' ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMai2Kind('chara')
                  setPage(0)
                }}
                className={cn(
                  'rounded-md px-2 py-0.5 cursor-pointer',
                  mai2Kind === 'chara' ? 'bg-surface text-fg font-medium' : 'text-fg-muted',
                )}
              >
                {bi('旅行伙伴', 'Characters')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMai2Kind('icon')
                  setPage(0)
                }}
                className={cn(
                  'rounded-md px-2 py-0.5 cursor-pointer',
                  mai2Kind === 'icon' ? 'bg-surface text-fg font-medium' : 'text-fg-muted',
                )}
              >
                {bi('头像框', 'Icons')}
              </button>
            </div>
          ) : null}
        </div>

        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
          leadingIcon={<Search className="h-3.5 w-3.5" />}
          placeholder={bi('搜索角色名或 ID...', 'Search character name or ID...')}
        />

        {isLoading ? (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={bi('未找到可选角色', 'No characters found')}
            description={bi(
              '请检查静态资源站或名称关键字。',
              'Check your search filter or asset host configuration.',
            )}
          />
        ) : (
          <>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-[360px] overflow-y-auto pr-1">
              {paged.map((item) => {
                const isSelected = selected?.key === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelected(item)}
                    className={cn(
                      'group flex flex-col items-center gap-1.5 rounded-lg border p-2 text-center transition-colors cursor-pointer',
                      isSelected
                        ? 'border-accent bg-accent/10 ring-1 ring-accent'
                        : 'border-border bg-surface hover:border-border-strong hover:bg-surface-subtle/60',
                    )}
                  >
                    <Avatar src={item.url} srcs={item.fallbacks} name={item.name} size="lg" rounded="md" />
                    <div className="w-full min-w-0">
                      <div className="truncate text-[11px] font-medium text-fg">{item.name}</div>
                      <div className="truncate text-[10px] font-mono text-fg-subtle">#{item.id}</div>
                    </div>
                  </button>
                )
              })}
            </div>

            {totalPages > 1 ? (
              <Pagination
                page={safePage}
                totalPages={totalPages}
                total={filtered.length}
                onPageChange={setPage}
                showJump
              />
            ) : null}
          </>
        )}
      </div>
    </Dialog>
  )
}
