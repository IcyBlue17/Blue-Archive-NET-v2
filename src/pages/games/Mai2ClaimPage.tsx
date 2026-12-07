import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, Save, Search, Trash2 } from 'lucide-react'
import { apiSdx } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { fmtAccuracy, fmtRating, levelLabel } from '@/lib/format'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  PageSkeleton,
  SectionHeader,
  Select,
  Stat,
  StatGrid,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'
import {
  DifficultyBadge,
  getErrMessage,
  getMusicMeta,
  mai2ComboLabel,
  mai2ScoreRankLabel,
  mai2SyncLabel,
  MusicJacket,
  useMusicCatalog,
} from './shared'

// maimai DX score claim: /api/sdx/game/mai2/claim/{overview,preview} and /claims

interface ClaimScore {
  musicId: number
  level: number
  achievement: number
  scoreRank: number
  comboStatus: number
  syncStatus: number
  deluxscoreMax: number
  playCount: number
  chartRating: number | null
}

interface ClaimOverview {
  userName: string
  playerRating: number
  highestRating: number
  lastVersion: string
  music: ClaimScore[]
  rating: { playerRating: number; best35Total: number; best15Total: number; recomputed: boolean }
  maxAchievement: number
  levels: number[]
}

interface ClaimResult {
  created: boolean
  dryRun: boolean
  musicId: number
  level: number
  before: ClaimScore | null
  after: ClaimScore
  ratingBefore: number
  ratingAfter: number
  ratingRecomputed: boolean
  playlogId: number | null
}

interface ClaimDeleteResult {
  deleted: boolean
  musicId: number
  level: number
  before: ClaimScore
  deletedPlaylogs: number
  ratingBefore: number
  ratingAfter: number
  ratingRecomputed: boolean
}

interface ClaimLog {
  id: number
  createdAt: string
  musicId: number
  level: number
  beforeAchievement: number
  afterAchievement: number
  beforeScoreRank: number
  afterScoreRank: number
  beforeComboStatus: number
  afterComboStatus: number
  beforeSyncStatus: number
  afterSyncStatus: number
  beforeDeluxscore: number
  afterDeluxscore: number
  ratingBefore: number
  ratingAfter: number
  wasNew: boolean
  playlogId: number
}

const COMBO_OPTIONS = [
  { value: '0', label: '—' },
  { value: '1', label: 'FC' },
  { value: '2', label: 'FC+' },
  { value: '3', label: 'AP' },
  { value: '4', label: 'AP+' },
]

const SYNC_OPTIONS = [
  { value: '0', label: '—' },
  { value: '1', label: 'FS' },
  { value: '2', label: 'FS+' },
  { value: '3', label: 'FDX' },
  { value: '4', label: 'FDX+' },
  { value: '5', label: 'SYNC' },
]

const LEVEL_NAMES: Record<number, string> = {
  0: 'Basic',
  1: 'Advanced',
  2: 'Expert',
  3: 'Master',
  4: 'Re:MASTER',
}

function lamps(combo: number, sync: number): string {
  return [mai2ComboLabel(combo), mai2SyncLabel(sync)].filter(Boolean).join(' ')
}

function scoreText(achievement: number, rank: number, combo: number, sync: number): string {
  const lamp = lamps(combo, sync)
  return `${fmtAccuracy('mai2', achievement)} ${mai2ScoreRankLabel(rank)}${lamp ? ` ${lamp}` : ''}`
}

/** Percentage the player types (`100.7500`) to the integer the API stores. */
function parseAchievement(raw: string, maxAchievement: number): number | null {
  const pct = Number(raw)
  if (!Number.isFinite(pct) || pct < 0) return null
  const achievement = Math.round(pct * 10000)
  if (achievement > maxAchievement) return null
  return achievement
}

export function Mai2ClaimPage() {
  const { bi } = useI18n()
  const qc = useQueryClient()
  const catalogQuery = useMusicCatalog('mai2')
  const catalog = catalogQuery.data

  const overviewQuery = useQuery({
    queryKey: ['mai2', 'claim', 'overview'],
    queryFn: () => apiSdx<ClaimOverview>('/api/sdx/game/mai2/claim/overview'),
  })
  const logQuery = useQuery({
    queryKey: ['mai2', 'claim', 'log'],
    queryFn: async () =>
      (await apiSdx<{ items: ClaimLog[] }>('/api/sdx/game/mai2/claims', { query: { page: 0, size: 50 } })).items,
  })

  const [search, setSearch] = useState('')
  const [musicId, setMusicId] = useState<number | null>(null)
  const [level, setLevel] = useState(3)
  const [achievementText, setAchievementText] = useState('101.0000')
  const [comboStatus, setComboStatus] = useState(0)
  const [syncStatus, setSyncStatus] = useState(0)
  const [dxText, setDxText] = useState('')
  const [placeName, setPlaceName] = useState('')
  const [preview, setPreview] = useState<ClaimResult | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePlaylogs, setDeletePlaylogs] = useState(false)
  const [removal, setRemoval] = useState<ClaimDeleteResult | null>(null)

  const levels = overviewQuery.data?.levels ?? [0, 1, 2, 3, 4]
  const maxAchievement = overviewQuery.data?.maxAchievement ?? 1010000
  const maxPct = (maxAchievement / 10000).toFixed(4)
  const achievement = parseAchievement(achievementText, maxAchievement)
  const dxScore = dxText.trim() === '' ? null : Number(dxText)
  const dxValid = dxScore == null || (Number.isInteger(dxScore) && dxScore >= 0)

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q || !catalog) return []
    return Object.values(catalog)
      .filter((m) => String(m.id) === q || m.name.toLowerCase().includes(q) || (m.artist?.toLowerCase().includes(q) ?? false))
      .slice(0, 12)
  }, [catalog, search])

  const existing = useMemo(
    () => overviewQuery.data?.music.find((m) => m.musicId === musicId && m.level === level) ?? null,
    [overviewQuery.data, musicId, level],
  )

  const body = () => ({
    musicId,
    level,
    achievement,
    comboStatus,
    syncStatus,
    ...(dxScore != null ? { deluxscoreMax: dxScore } : {}),
    ...(placeName.trim() ? { placeName: placeName.trim() } : {}),
  })

  const valid = musicId != null && achievement != null && dxValid

  const previewMut = useMutation({
    mutationFn: () => apiSdx<ClaimResult>('/api/sdx/game/mai2/claim/preview', { method: 'POST', body: body() }),
    onSuccess: (res) => setPreview(res),
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const saveMut = useMutation({
    mutationFn: () => apiSdx<ClaimResult>('/api/sdx/game/mai2/claims', { method: 'POST', body: body() }),
    onSuccess: (res) => {
      setPreview(res)
      setConfirmOpen(false)
      void qc.invalidateQueries({ queryKey: ['mai2', 'claim'] })
      void qc.invalidateQueries({ queryKey: ['game', 'mai2'] })
      toast.success(bi('理赔已到账', 'Claim saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const deleteMut = useMutation({
    mutationFn: () =>
      apiSdx<ClaimDeleteResult>(`/api/sdx/game/mai2/claims/${musicId}/${level}`, {
        method: 'DELETE',
        query: deletePlaylogs ? { deletePlaylogs: true } : undefined,
      }),
    onSuccess: (res) => {
      setRemoval(res)
      setPreview(null)
      setDeleteOpen(false)
      setDeletePlaylogs(false)
      void qc.invalidateQueries({ queryKey: ['mai2', 'claim'] })
      void qc.invalidateQueries({ queryKey: ['game', 'mai2'] })
      toast.success(bi('成绩已删除', 'Score deleted'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  if (overviewQuery.isLoading) return <PageSkeleton />
  if (overviewQuery.isError) {
    return <EmptyState title={bi('读取失败', 'Failed to load')} description={getErrMessage(overviewQuery.error)} />
  }

  const ov = overviewQuery.data
  const selectedMeta = musicId != null ? getMusicMeta(catalog, musicId) : undefined
  const levelName = LEVEL_NAMES[level] ?? levelLabel('mai2', level)

  return (
    <div className="space-y-4">
      <StatGrid>
        <Stat label="Rating" value={fmtRating('mai2', ov?.playerRating ?? 0)} />
        <Stat label={bi('最高 Rating', 'Highest')} value={fmtRating('mai2', ov?.highestRating ?? 0)} />
        <Stat label="B35" value={fmtRating('mai2', ov?.rating.best35Total ?? 0)} />
        <Stat label="B15" value={fmtRating('mai2', ov?.rating.best15Total ?? 0)} />
      </StatGrid>

      <Card className="space-y-4 max-w-2xl">
        <SectionHeader
          title={bi('创哥理赔', 'Score claim')}
          meta={ov?.lastVersion ? `v${ov.lastVersion}` : undefined}
        />
        <p className="text-xs text-fg-subtle">
          {bi(
            '机台没记上的成绩可以在这里补录。达成率按百分比填写，例如 100.7500。先预览确认前后变化，再提交；提交会写入成绩、一条游玩记录并重算 B35、B15 和 Rating。',
            'Record a score the cabinet missed. Enter achievement as a percentage, such as 100.7500. Preview first, then save: it writes the score, a playlog, and recomputes B35, B15 and rating.',
          )}
        </p>

        <Field label={bi('乐曲', 'Song')} htmlFor="mai2-claim-search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
            <Input
              id="mai2-claim-search"
              className="pl-8"
              placeholder={bi('输入曲名、艺术家或 ID', 'Title, artist or ID')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </Field>
        {matches.length > 0 ? (
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border divide-y divide-border">
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-subtle"
                onClick={() => {
                  setMusicId(m.id)
                  setSearch('')
                  setPreview(null)
                  setRemoval(null)
                }}
              >
                <MusicJacket musicId={m.id} game="mai2" meta={m} size="xs" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-fg">{m.name}</span>
                  <span className="block truncate text-xs text-fg-subtle">{m.artist}</span>
                </span>
                <Badge tone="neutral" mono>#{m.id}</Badge>
              </button>
            ))}
          </div>
        ) : null}

        {musicId != null ? (
          <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
            <MusicJacket musicId={musicId} game="mai2" meta={selectedMeta} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-fg">{selectedMeta?.name ?? `#${musicId}`}</div>
              <div className="text-xs text-fg-subtle">
                {existing
                  ? bi(
                      `当前 ${scoreText(existing.achievement, existing.scoreRank, existing.comboStatus, existing.syncStatus)}`,
                      `Current ${scoreText(existing.achievement, existing.scoreRank, existing.comboStatus, existing.syncStatus)}`,
                    )
                  : bi('这个难度还没有成绩', 'No score on this chart yet')}
              </div>
            </div>
            <DifficultyBadge game="mai2" level={level} />
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={bi('难度', 'Difficulty')} htmlFor="mai2-claim-level">
            <Select
              id="mai2-claim-level"
              value={String(level)}
              onChange={(e) => {
                setLevel(Number(e.target.value))
                setPreview(null)
                setRemoval(null)
              }}
              options={levels.map((lv) => ({ value: String(lv), label: LEVEL_NAMES[lv] ?? levelLabel('mai2', lv) }))}
            />
          </Field>
          <Field label={bi(`达成率（0 – ${maxPct}%）`, `Achievement (0 – ${maxPct}%)`)} htmlFor="mai2-claim-ach">
            <Input
              id="mai2-claim-ach"
              type="number"
              inputMode="decimal"
              min={0}
              max={Number(maxPct)}
              step="0.0001"
              value={achievementText}
              onChange={(e) => {
                setAchievementText(e.target.value)
                setPreview(null)
              }}
            />
          </Field>
          <Field label={bi('Combo', 'Combo')} htmlFor="mai2-claim-combo">
            <Select
              id="mai2-claim-combo"
              value={String(comboStatus)}
              onChange={(e) => {
                setComboStatus(Number(e.target.value))
                setPreview(null)
              }}
              options={COMBO_OPTIONS}
            />
          </Field>
          <Field label={bi('Sync', 'Sync')} htmlFor="mai2-claim-sync">
            <Select
              id="mai2-claim-sync"
              value={String(syncStatus)}
              onChange={(e) => {
                setSyncStatus(Number(e.target.value))
                setPreview(null)
              }}
              options={SYNC_OPTIONS}
            />
          </Field>
          <Field label={bi('DX 分（可空）', 'DX score (optional)')} htmlFor="mai2-claim-dx">
            <Input
              id="mai2-claim-dx"
              type="number"
              min={0}
              step={1}
              value={dxText}
              placeholder={existing ? String(existing.deluxscoreMax) : ''}
              onChange={(e) => {
                setDxText(e.target.value)
                setPreview(null)
              }}
            />
          </Field>
          <Field label={bi('店铺名（可空）', 'Place (optional)')} htmlFor="mai2-claim-place">
            <Input
              id="mai2-claim-place"
              value={placeName}
              placeholder={bi('创哥理赔', 'Score claim')}
              onChange={(e) => setPlaceName(e.target.value)}
            />
          </Field>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" disabled={!valid} loading={previewMut.isPending} onClick={() => previewMut.mutate()}>
            <Eye className="h-3.5 w-3.5" />
            {bi('预览', 'Preview')}
          </Button>
          <Button variant="primary" disabled={!valid || !preview?.dryRun} onClick={() => setConfirmOpen(true)}>
            <Save className="h-3.5 w-3.5" />
            {bi('提交理赔', 'Save claim')}
          </Button>
          <Button variant="danger" className="sm:ml-auto" disabled={!existing} onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            {bi('删除成绩', 'Delete score')}
          </Button>
        </div>

        {preview ? (
          <div className="rounded-lg border border-border bg-surface-subtle p-3 text-xs text-fg-muted space-y-1">
            <div className="font-medium text-fg">
              {preview.dryRun ? bi('预览（尚未写入）', 'Preview (not saved)') : bi('已写入', 'Saved')}
              {preview.created ? ` ${bi('新成绩', 'New score')}` : ''}
            </div>
            <div>
              {bi('达成率', 'Achievement')}: {preview.before ? scoreText(preview.before.achievement, preview.before.scoreRank, preview.before.comboStatus, preview.before.syncStatus) : bi('无', 'none')}
              {' → '}
              <span className="text-fg">
                {scoreText(preview.after.achievement, preview.after.scoreRank, preview.after.comboStatus, preview.after.syncStatus)}
              </span>
            </div>
            <div>
              DX: {preview.before ? preview.before.deluxscoreMax.toLocaleString() : bi('无', 'none')}
              {' → '}
              <span className="text-fg">{preview.after.deluxscoreMax.toLocaleString()}</span>
            </div>
            {preview.after.chartRating != null ? (
              <div>{bi('单曲 Rating', 'Chart rating')}: {fmtRating('mai2', preview.after.chartRating)}</div>
            ) : null}
            <div>
              Rating: {fmtRating('mai2', preview.ratingBefore)} → <span className="text-fg">{fmtRating('mai2', preview.ratingAfter)}</span>
            </div>
          </div>
        ) : null}

        {removal ? (
          <div className="rounded-lg border border-border bg-surface-subtle p-3 text-xs text-fg-muted space-y-1">
            <div className="font-medium text-fg">{bi('成绩已删除', 'Score deleted')}</div>
            <div>
              {bi('达成率', 'Achievement')}: {scoreText(removal.before.achievement, removal.before.scoreRank, removal.before.comboStatus, removal.before.syncStatus)}
              {' → '}
              <span className="text-fg">{bi('无', 'none')}</span>
            </div>
            <div>
              Rating: {fmtRating('mai2', removal.ratingBefore)} → <span className="text-fg">{fmtRating('mai2', removal.ratingAfter)}</span>
            </div>
            {removal.deletedPlaylogs > 0 ? (
              <div>{bi(`同时删除了 ${removal.deletedPlaylogs} 条游玩记录`, `Also deleted ${removal.deletedPlaylogs} playlogs`)}</div>
            ) : null}
          </div>
        ) : null}
      </Card>

      <section className="space-y-2">
        <SectionHeader title={bi('理赔记录', 'Claim history')} meta={logQuery.data?.length} />
        {(logQuery.data ?? []).length === 0 ? (
          <p className="text-xs text-fg-subtle">{bi('还没有理赔记录。', 'No claims yet.')}</p>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('时间', 'Time')}</TableHeader>
                <TableHeader>{bi('乐曲', 'Song')}</TableHeader>
                <TableHeader>{bi('达成率', 'Achievement')}</TableHeader>
                <TableHeader>Rating</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {(logQuery.data ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{l.createdAt.replace('T', ' ').slice(0, 16)}</TableCell>
                  <TableCell>
                    <span className="text-sm">{getMusicMeta(catalog, l.musicId)?.name ?? `#${l.musicId}`}</span>
                    <span className="ml-1.5"><DifficultyBadge game="mai2" level={l.level} /></span>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {l.wasNew ? '—' : scoreText(l.beforeAchievement, l.beforeScoreRank, l.beforeComboStatus, l.beforeSyncStatus)}
                    {' → '}
                    {l.afterAchievement === 0 ? bi('无', 'none') : scoreText(l.afterAchievement, l.afterScoreRank, l.afterComboStatus, l.afterSyncStatus)}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {fmtRating('mai2', l.ratingBefore)} → {fmtRating('mai2', l.ratingAfter)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => saveMut.mutate()}
        loading={saveMut.isPending}
        title={bi('确认提交理赔？', 'Save this claim?')}
        confirmLabel={bi('提交', 'Save')}
        cancelLabel={bi('取消', 'Cancel')}
      >
        <p className="text-sm text-fg-muted">
          {bi(
            `将把 ${selectedMeta?.name ?? `#${musicId}`} ${levelName} 写为 ${achievementText}% ，并重算 Rating。`,
            `This writes ${achievementText}% on ${selectedMeta?.name ?? `#${musicId}`} ${levelName} and recomputes rating.`,
          )}
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMut.mutate()}
        loading={deleteMut.isPending}
        danger
        title={bi('删除这条成绩？', 'Delete this score?')}
        confirmLabel={bi('删除', 'Delete')}
        cancelLabel={bi('取消', 'Cancel')}
      >
        <div className="space-y-3">
          <p className="text-sm text-fg-muted">
            {bi(
              `将删除 ${selectedMeta?.name ?? `#${musicId}`} ${levelName} 的成绩，并重算 Rating。`,
              `This deletes the score on ${selectedMeta?.name ?? `#${musicId}`} ${levelName} and recomputes rating.`,
            )}
          </p>
          <label className="flex items-center gap-2 text-sm text-fg">
            <Switch
              label={bi('同时删除游玩记录', 'Also delete playlogs')}
              checked={deletePlaylogs}
              onCheckedChange={setDeletePlaylogs}
            />
            {bi('同时删除这条谱面的游玩记录', 'Also delete playlogs for this chart')}
          </label>
        </div>
      </ConfirmDialog>
    </div>
  )
}
