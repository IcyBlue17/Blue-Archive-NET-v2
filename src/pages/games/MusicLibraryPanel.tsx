import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, Star, Trophy } from 'lucide-react'
import { apiV2 } from '@/api/client'
import type { Chu3FavoriteBox, MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { cn } from '@/lib/cn'
import { fmtAccuracy, fmtNumber, levelLabel } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useDetailUnfold, useStaggerReveal } from '@/lib/motion'
import { gameGeneration, generationRank } from '@/lib/gameVersions'
import { chusanRating, getMult, ongekiRating } from '@/lib/scoring'
import { Badge, Button, Card, EmptyState, Input, Pagination, Select, Skeleton } from '@/components/ui'
import { toast } from '@/components/ui'
import {
  DifficultyBadge,
  MusicJacket,
  getErrMessage,
  getMusicMeta,
  mai2ComboLabel,
  mai2SyncLabel,
  rankTone,
} from './shared'
import { MusicRankingCard } from './MusicRanking'
import { hasMusicRanking, useMusicStatsSummary } from './musicStats'

const PAGE_SIZE = 20

interface ChartBest {
  level: number
  playCount: number
  score: number
  isFc: boolean
  isAp: boolean
  dxScore: number
  comboStatus: number
  syncStatus: number
  missCount: number
  fullBell: boolean
}

interface SongRow {
  musicId: number
  meta: MusicMeta
  best: Map<number, ChartBest>
  levels: number[]
  playCount: number
  genre: string
  version: string
  search: string
}

function asRecord(row: unknown): Record<string, unknown> {
  return row && typeof row === 'object' ? (row as Record<string, unknown>) : {}
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function genreOf(meta: MusicMeta): string {
  const direct = textOf(meta.genre)
  if (direct) return direct
  const list = (meta as { genreNames?: unknown }).genreNames
  if (!Array.isArray(list)) return ''
  for (const one of list) {
    if (typeof one === 'string' && one.trim()) return one.trim()
    if (one && typeof one === 'object') {
      const name = textOf((one as { str?: unknown }).str)
      if (name) return name
    }
  }
  return ''
}

function versionRaw(meta: MusicMeta): string {
  const extra = meta as { addVersion?: unknown; versionKey?: unknown; ver?: unknown }
  for (const value of [extra.addVersion, extra.versionKey, extra.ver]) {
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
    const text = textOf(value)
    if (text) return text
  }
  return ''
}

function versionLabel(game: GameId, meta: MusicMeta): string {
  const raw = versionRaw(meta)
  if (!raw) return ''
  return gameGeneration(game, raw) ?? raw
}

function worldsEndTag(meta: MusicMeta): string {
  const tag = textOf((meta as { worldsEndTag?: unknown }).worldsEndTag)
  return tag && tag !== 'Invalid' ? tag : ''
}

function toChartBest(row: Record<string, unknown>): ChartBest | null {
  const level = Number(row.level ?? NaN)
  if (!Number.isFinite(level)) return null
  const comboStatus = Number(row.comboStatus ?? 0)
  return {
    level,
    playCount: Number(row.playCount ?? 0) || 0,
    score: Number(row.achievement ?? row.scoreMax ?? row.techScoreMax ?? 0) || 0,
    isFc: Boolean(row.isFullCombo || comboStatus >= 1),
    isAp: Boolean(row.isAllPerfect || row.isAllJustice || row.isAllBreake || comboStatus >= 3),
    dxScore: Number(row.deluxscoreMax ?? row.platinumScoreMax ?? 0) || 0,
    comboStatus,
    syncStatus: Number(row.syncStatus ?? 0) || 0,
    missCount: Number(row.missCount ?? 0) || 0,
    fullBell: Boolean(row.isFullBell),
  }
}

function chartConstant(meta: MusicMeta, level: number): number | undefined {
  const lv = meta.notes?.[level]?.lv
  const n = lv == null ? NaN : Number(lv)
  return Number.isFinite(n) ? n : undefined
}

function sortLevels(levels: Iterable<number>): number[] {
  return [...levels].sort((a, b) => {
    if (a === 10) return 1
    if (b === 10) return -1
    return a - b
  })
}

function levelsFor(game: GameId, meta: MusicMeta, best: Map<number, ChartBest>): number[] {
  const set = new Set<number>()
  if (Array.isArray(meta.notes)) {
    meta.notes.forEach((note, index) => {
      if (note) set.add(index)
    })
  }
  best.forEach((_, level) => set.add(level))
  if (game === 'chu3' && worldsEndTag(meta)) set.add(10)
  return sortLevels(set)
}

function chartRating(game: GameId, lv: number | undefined, best: ChartBest | undefined): string | null {
  if (lv == null || !best || !Number.isFinite(best.score)) return null
  if (game === 'mai2') {
    const mult = Number(getMult(best.score, game)[1])
    return String(Math.floor(lv * mult * (Math.min(100.5, best.score / 10000) / 100)))
  }
  if (game === 'chu3') return (Math.floor(chusanRating(lv, best.score)) / 100).toFixed(2)
  if (game === 'ongeki') {
    const rating = ongekiRating(lv, best.score, {
      allBreak: best.isAp,
      fullCombo: best.isFc,
      fullBell: best.fullBell,
    })
    return (Math.floor(rating * 100) / 100).toFixed(2)
  }
  return null
}

function FilterPill({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'h-9 rounded-md border px-3 text-xs font-medium transition-colors',
        pressed
          ? 'border-fg bg-fg text-surface'
          : 'border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}

export function MusicLibraryPanel({
  game,
  catalog,
  catalogLoading,
  scoreRows,
  canFavorite,
  onOpenRanking,
}: {
  game: GameId
  catalog: Record<string, MusicMeta> | undefined
  catalogLoading: boolean
  scoreRows: unknown[]
  canFavorite: boolean
  /** Opens the full nationwide ranking sheet (mai2 / chu3). */
  onOpenRanking?: (musicId: number, level: number) => void
}) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('all')
  const [version, setVersion] = useState('all')
  const [diff, setDiff] = useState('all')
  const [onlyPlayed, setOnlyPlayed] = useState(false)
  const [onlyFavorite, setOnlyFavorite] = useState(false)
  const [page, setPage] = useState(0)
  const [pickId, setPickId] = useState<number | null>(null)
  const query = useDeferredValue(search.trim().toLowerCase())
  const ranked = hasMusicRanking(game)
  const summaryQuery = useMusicStatsSummary(game, ranked)

  const favQuery = useQuery({
    queryKey: ['chu3', 'favorites'],
    queryFn: () => apiV2<Chu3FavoriteBox>('/api/v2/game/chu3/favorite/list'),
    enabled: canFavorite,
  })
  // Join the ids so an in-place push (same array the cache already holds) still updates the stars.
  const favKey = (favQuery.data?.music ?? []).join(',')
  const favSet = useMemo(() => new Set(favKey ? favKey.split(',').map(Number) : []), [favKey])

  const favMut = useMutation({
    mutationFn: ({ id, add }: { id: number; add: boolean }) =>
      apiV2<Chu3FavoriteBox>(`/api/v2/game/chu3/favorite/${add ? 'add' : 'remove'}`, {
        query: { kind: 1, id },
      }),
    onSuccess: (data, vars) => {
      qc.setQueryData(['chu3', 'favorites'], {
        ...data,
        music: [...(data.music ?? [])],
        character: [...(data.character ?? [])],
      })
      const name = getMusicMeta(catalog, vars.id)?.name ?? `#${vars.id}`
      toast.success(
        vars.add
          ? bi(`已收藏 ${name}`, `Favorited ${name}`, `${name} をお気に入りに追加しました`)
          : bi(`已取消收藏 ${name}`, `Unfavorited ${name}`, `${name} をお気に入りから外しました`),
      )
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const songs = useMemo(() => {
    const bestBySong = new Map<number, Map<number, ChartBest>>()
    for (const raw of scoreRows) {
      const row = asRecord(raw)
      const musicId = Number(row.musicId ?? 0)
      const best = toChartBest(row)
      if (!musicId || !best) continue
      const map = bestBySong.get(musicId) ?? new Map<number, ChartBest>()
      const prev = map.get(best.level)
      if (!prev || best.score > prev.score) map.set(best.level, best)
      bestBySong.set(musicId, map)
    }

    const out: SongRow[] = []
    const seen = new Set<number>()
    const push = (musicId: number, meta: MusicMeta | undefined) => {
      if (!Number.isFinite(musicId) || musicId <= 0 || seen.has(musicId)) return
      seen.add(musicId)
      const resolved = meta ?? { id: musicId, name: `#${musicId}` }
      const best = bestBySong.get(musicId) ?? new Map<number, ChartBest>()
      const genreName = genreOf(resolved)
      const versionName = versionLabel(game, resolved)
      const playCount = [...best.values()].reduce((sum, chart) => sum + chart.playCount, 0)
      out.push({
        musicId,
        meta: resolved,
        best,
        levels: levelsFor(game, resolved, best),
        playCount,
        genre: genreName,
        version: versionName,
        search: `${musicId} ${resolved.name} ${resolved.artist ?? ''} ${genreName} ${versionName} ${versionRaw(resolved)}`.toLowerCase(),
      })
    }

    for (const [key, meta] of Object.entries(catalog ?? {})) {
      push(Number(meta?.id ?? key), meta)
    }
    // Scores for songs missing from the catalog still belong on the list.
    for (const musicId of bestBySong.keys()) push(musicId, getMusicMeta(catalog, musicId))
    out.sort((a, b) => a.musicId - b.musicId)
    return out
  }, [catalog, game, scoreRows])

  const genres = useMemo(() => {
    const set = new Set<string>()
    for (const song of songs) if (song.genre) set.add(song.genre)
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [songs])

  const versions = useMemo(() => {
    const set = new Set<string>()
    for (const song of songs) if (song.version) set.add(song.version)
    return [...set].sort((a, b) => generationRank(game, a) - generationRank(game, b) || a.localeCompare(b))
  }, [game, songs])

  const diffOptions = useMemo(() => {
    const set = new Set<number>([0, 1, 2, 3, 4])
    for (const song of songs) for (const level of song.levels) set.add(level)
    return sortLevels(set)
  }, [songs])

  const filtered = useMemo(() => {
    const diffId = diff === 'all' ? null : Number(diff)
    return songs.filter((song) => {
      if (onlyPlayed && song.playCount <= 0) return false
      if (onlyFavorite && !favSet.has(song.musicId)) return false
      if (genre !== 'all' && song.genre !== genre) return false
      if (version !== 'all' && song.version !== version) return false
      if (diffId != null && !song.levels.includes(diffId)) return false
      if (query && !song.search.includes(query)) return false
      return true
    })
  }, [diff, favSet, genre, onlyFavorite, onlyPlayed, query, songs, version])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const picked = filtered.find((song) => song.musicId === pickId) ?? filtered[0] ?? null

  const resetPage = () => setPage(0)

  const listRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const listReady = songs.length > 0
  // Page and the discrete filters only. Typing in search should not replay the list.
  const filterSig = `${genre}|${version}|${diff}|${onlyPlayed}|${onlyFavorite}`
  useStaggerReveal(listRef, '[data-song]', [listReady, safePage, filterSig], {
    y: 8,
    stagger: 0.03,
    duration: 0.28,
  })
  useDetailUnfold(detailRef, picked?.musicId ?? null)

  if (catalogLoading && songs.length === 0) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (songs.length === 0) {
    return <EmptyState title={bi('曲库还没有乐曲', 'No songs in the catalog')} />
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.85fr)]">
      <div ref={listRef} className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[200px] flex-1">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                resetPage()
              }}
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              placeholder={bi('搜索曲名、曲师或 ID...', 'Search title, artist, or ID...')}
            />
          </div>
          <div className="w-36">
            <Select
              value={genre}
              aria-label={bi('流派', 'Genre', 'ジャンル')}
              onChange={(e) => {
                setGenre(e.target.value)
                resetPage()
              }}
            >
              <option value="all">{bi('全部流派', 'All genres')}</option>
              {genres.map((one) => (
                <option key={one} value={one}>
                  {one}
                </option>
              ))}
            </Select>
          </div>
          {versions.length > 0 ? (
            <div className="w-36">
              <Select
                value={version}
                aria-label={bi('版本', 'Version', 'バージョン')}
                onChange={(e) => {
                  setVersion(e.target.value)
                  resetPage()
                }}
              >
                <option value="all">{bi('全部版本', 'All versions')}</option>
                {versions.map((one) => (
                  <option key={one} value={one}>
                    {one}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="w-36">
            <Select
              value={diff}
              aria-label={bi('难度', 'Difficulty', '難易度')}
              onChange={(e) => {
                setDiff(e.target.value)
                resetPage()
              }}
            >
              <option value="all">{bi('全部难度', 'All Levels')}</option>
              {diffOptions.map((level) => (
                <option key={level} value={String(level)}>
                  {levelLabel(game, level)}
                </option>
              ))}
            </Select>
          </div>
          <FilterPill
            pressed={onlyPlayed}
            onClick={() => {
              setOnlyPlayed((v) => !v)
              resetPage()
            }}
          >
            {bi('只看已游玩', 'Played only')}
          </FilterPill>
          {canFavorite ? (
            <FilterPill
              pressed={onlyFavorite}
              onClick={() => {
                setOnlyFavorite((v) => !v)
                resetPage()
              }}
            >
              {bi('只看收藏', 'Favorites only')}
            </FilterPill>
          ) : null}
        </div>

        {canFavorite ? (
          <p className="text-xs text-fg-subtle tabular-nums">
            {bi('收藏', 'Favorites', 'お気に入り')} {favQuery.data?.music.length ?? 0} / {favQuery.data?.musicMax ?? 30}
            <span className="ml-3">
              {bi('乐曲', 'Songs', '楽曲')} {filtered.length} / {songs.length}
            </span>
          </p>
        ) : (
          <p className="text-xs text-fg-subtle tabular-nums">
            {bi('乐曲', 'Songs', '楽曲')} {filtered.length} / {songs.length}
          </p>
        )}

        {pageRows.length === 0 ? (
          <EmptyState
            title={bi('没有匹配的乐曲', 'No matching songs')}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setGenre('all')
                  setVersion('all')
                  setDiff('all')
                  setOnlyPlayed(false)
                  setOnlyFavorite(false)
                  resetPage()
                }}
              >
                {bi('清除筛选', 'Clear filters')}
              </Button>
            }
          />
        ) : (
          <div className="space-y-1.5">
            {pageRows.map((song) => {
              const active = song.musicId === picked?.musicId
              const fav = favSet.has(song.musicId)
              const favBusy = favMut.isPending && favMut.variables?.id === song.musicId
              return (
                <div
                  key={song.musicId}
                  data-song
                  role="button"
                  tabIndex={0}
                  onClick={() => setPickId(song.musicId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setPickId(song.musicId)
                    }
                  }}
                  className={cn(
                    'cursor-pointer rounded-lg border px-2.5 py-2 text-left transition-colors',
                    active ? 'border-fg/40 bg-surface-subtle' : 'border-border bg-surface hover:border-border-strong',
                  )}
                >
                  <div className="flex gap-2.5">
                    <MusicJacket musicId={song.musicId} game={game} meta={song.meta} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-fg-subtle">#{song.musicId}</span>
                        {song.playCount > 0 ? (
                          <span className="text-[11px] leading-4 text-fg-subtle tabular-nums">
                            {bi(`游玩${fmtNumber(song.playCount)}次`, `${fmtNumber(song.playCount)} plays`, `${fmtNumber(song.playCount)}回`)}
                          </span>
                        ) : null}
                        {ranked && summaryQuery.data?.[String(song.musicId)] ? (
                          <span className="inline-flex items-center gap-0.5 text-[11px] leading-4 text-fg-subtle tabular-nums">
                            <Trophy className="h-3 w-3" />
                            {bi(
                              `全服${fmtNumber(summaryQuery.data[String(song.musicId)].players)}人`,
                              `${fmtNumber(summaryQuery.data[String(song.musicId)].players)} players`,
                              `${fmtNumber(summaryQuery.data[String(song.musicId)].players)}人`,
                            )}
                          </span>
                        ) : null}
                        {canFavorite ? (
                          <button
                            type="button"
                            className={cn(
                              'ml-auto rounded p-1 transition-colors disabled:opacity-50',
                              fav ? 'text-amber-500' : 'text-fg-subtle hover:text-amber-500',
                            )}
                            aria-pressed={fav}
                            aria-label={fav ? bi('取消收藏', 'Remove favorite', 'お気に入りから外す') : bi('收藏', 'Favorite', 'お気に入り')}
                            disabled={favMut.isPending}
                            onClick={(e) => {
                              e.stopPropagation()
                              favMut.mutate({ id: song.musicId, add: !fav })
                            }}
                          >
                            <Star className={cn('h-4 w-4', fav && 'fill-current')} />
                            {favBusy ? <span className="sr-only">…</span> : null}
                          </button>
                        ) : null}
                      </div>
                      <div className="truncate text-sm font-medium leading-5 text-fg">{song.meta.name}</div>
                      <div className="truncate text-xs text-fg-subtle">
                        {song.meta.artist || bi('未知曲师', 'Unknown artist', '作曲者不明')}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-fg-subtle">
                        {song.version ? <span>{song.version}</span> : null}
                        {song.genre ? <span>{song.genre}</span> : null}
                        {song.meta.bpm ? <span className="tabular-nums">{song.meta.bpm} BPM</span> : null}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {song.levels.map((level) => (
                          <DifficultyBadge
                            key={`${song.musicId}-${level}`}
                            game={game}
                            level={level}
                            chartLv={chartConstant(song.meta, level)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {totalPages > 1 ? (
          <Pagination page={safePage} totalPages={totalPages} total={filtered.length} onPageChange={setPage} showJump />
        ) : null}
      </div>

      <Card className="min-w-0 space-y-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto">
        {picked ? (
          <div ref={detailRef} className="space-y-4">
            <div data-unfold className="flex gap-3">
              <MusicJacket musicId={picked.musicId} game={game} meta={picked.meta} size="lg" className="h-20 w-20" />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] text-fg-subtle">#{picked.musicId}</div>
                <h3 className="mt-0.5 break-words text-base font-semibold text-fg">{picked.meta.name}</h3>
                <p className="mt-1 text-sm text-fg-subtle">
                  {picked.meta.artist || bi('未知曲师', 'Unknown artist', '作曲者不明')}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-fg-subtle">
                  {picked.version ? <span>{picked.version}</span> : null}
                  {picked.genre ? <span>{picked.genre}</span> : null}
                  {worldsEndTag(picked.meta) ? <span>{worldsEndTag(picked.meta)}</span> : null}
                </div>
                <p className="mt-2 text-[11px] leading-4 text-fg-subtle tabular-nums">
                  {bi(`游玩${fmtNumber(picked.playCount)}次`, `${fmtNumber(picked.playCount)} plays`, `${fmtNumber(picked.playCount)}回`)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {picked.levels.map((level) => {
                const best = picked.best.get(level)
                const lv = chartConstant(picked.meta, level)
                const rating = chartRating(game, lv, best)
                const rank = best ? String(getMult(best.score, game)[2] ?? '').replace(/p$/, '+') : ''
                const combo = game === 'mai2' && best ? mai2ComboLabel(best.comboStatus) : best?.isAp ? (game === 'chu3' ? 'AJ' : game === 'ongeki' ? 'AB' : 'AP') : best?.isFc ? 'FC' : null
                const sync = game === 'mai2' && best ? mai2SyncLabel(best.syncStatus) : null
                return (
                  <div key={`${picked.musicId}-${level}`} data-unfold className="rounded-lg border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <DifficultyBadge game={game} level={level} chartLv={lv} />
                        {level === 10 && worldsEndTag(picked.meta) ? (
                          <div className="text-[11px] text-fg-subtle">{worldsEndTag(picked.meta)}</div>
                        ) : null}
                      </div>
                      {best ? (
                        <div className="flex flex-wrap gap-1">
                          {rank && rank !== '0' ? (
                            <Badge tone={rankTone(rank)} mono>
                              {rank}
                            </Badge>
                          ) : null}
                          {combo ? (
                            <Badge tone={combo.startsWith('A') ? 'warning' : 'success'} mono>
                              {combo}
                            </Badge>
                          ) : null}
                          {sync ? (
                            <Badge tone="info" mono>
                              {sync}
                            </Badge>
                          ) : null}
                          {best.fullBell ? (
                            <Badge tone="info" mono>
                              FB
                            </Badge>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    {best ? (
                      <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-y-1.5 text-sm">
                        <dt className="text-fg-subtle">{bi('最佳成绩', 'Best score')}</dt>
                        <dd className="font-mono font-semibold tabular-nums text-fg">{fmtAccuracy(game, best.score)}</dd>
                        {rating ? (
                          <>
                            <dt className="text-fg-subtle">{bi('单曲 Rating', 'Chart rating')}</dt>
                            <dd className="font-mono tabular-nums text-fg">{rating}</dd>
                          </>
                        ) : null}
                        {best.dxScore > 0 ? (
                          <>
                            <dt className="text-fg-subtle">{game === 'mai2' ? 'DX' : 'PT'}</dt>
                            <dd className="font-mono tabular-nums text-fg">{fmtNumber(best.dxScore)}</dd>
                          </>
                        ) : null}
                        <dt className="text-fg-subtle">{t('metric.plays')}</dt>
                        <dd className="font-mono tabular-nums text-fg">{fmtNumber(best.playCount)}</dd>
                        {game === 'chu3' ? (
                          <>
                            <dt className="text-fg-subtle">{bi('MISS', 'Miss')}</dt>
                            <dd className="font-mono tabular-nums text-fg">{fmtNumber(best.missCount)}</dd>
                          </>
                        ) : null}
                      </dl>
                    ) : (
                      <p className="mt-3 text-sm text-fg-subtle">{bi('这个谱面还没有成绩', 'No record on this chart')}</p>
                    )}
                  </div>
                )
              })}
            </div>

            {ranked ? (
              <div data-unfold>
                <MusicRankingCard
                  key={picked.musicId}
                  game={game}
                  musicId={picked.musicId}
                  preferLevels={picked.levels}
                  onOpenFull={(level) => onOpenRanking?.(picked.musicId, level)}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-fg-subtle">{bi('选择一首乐曲，查看各难度的最好成绩。', 'Select a song to see the best score on each chart.', '曲を選ぶと、各難易度のベストスコアを表示します。')}</p>
        )}
      </Card>
    </div>
  )
}
