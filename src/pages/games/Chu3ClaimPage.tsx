import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, Save, Search, Trash2 } from 'lucide-react'
import { apiSdx } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { fmtRating } from '@/lib/format'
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
import { chu3ScoreRankLabel, getErrMessage, getMusicMeta, MusicJacket, useMusicCatalog } from './shared'

// 创哥理赔 — port of the fork's Chu3ClaimController.kt, served at /api/sdx/game/chu3/{claim/overview,claim/preview,claims}.

interface ClaimScore {
  musicId: number
  level: number
  score: number
  rank: number
  isFullCombo: boolean
  isAllJustice: boolean
  chartRating: number | null
}

interface ClaimOverview {
  userName: string
  playerRating: number
  highestRating: number
  music: ClaimScore[]
  rating: { playerRating: number; best30Average: number; new20Average: number; recomputed: boolean }
  maxScore: number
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
  beforeScore: number
  afterScore: number
  beforeFullCombo: boolean
  afterFullCombo: boolean
  beforeAllJustice: boolean
  afterAllJustice: boolean
  ratingBefore: number
  ratingAfter: number
  wasNew: boolean
}

const LEVEL_NAMES: Record<number, string> = { 0: 'BASIC', 1: 'ADVANCED', 2: 'EXPERT', 3: 'MASTER', 4: 'ULTIMA', 10: "WORLD'S END" }

function lamp(fc: boolean, aj: boolean): string {
  return aj ? 'AJ' : fc ? 'FC' : ''
}

export function Chu3ClaimPage() {
  const { bi } = useI18n()
  const qc = useQueryClient()
  const catalogQuery = useMusicCatalog('chu3')
  const catalog = catalogQuery.data

  const overviewQuery = useQuery({
    queryKey: ['chu3', 'claim', 'overview'],
    queryFn: () => apiSdx<ClaimOverview>('/api/sdx/game/chu3/claim/overview'),
  })
  const logQuery = useQuery({
    queryKey: ['chu3', 'claim', 'log'],
    queryFn: () => apiSdx<{ items: ClaimLog[] }>('/api/sdx/game/chu3/claims', { query: { size: 50 } }).then((r) => r.items),
  })

  const [search, setSearch] = useState('')
  const [musicId, setMusicId] = useState<number | null>(null)
  const [level, setLevel] = useState(3)
  const [score, setScore] = useState('1010000')
  const [fc, setFc] = useState(true)
  const [aj, setAj] = useState(true)
  const [preview, setPreview] = useState<ClaimResult | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePlaylogs, setDeletePlaylogs] = useState(false)
  const [removal, setRemoval] = useState<ClaimDeleteResult | null>(null)

  const levels = overviewQuery.data?.levels ?? [0, 1, 2, 3, 4, 10]
  const maxScore = overviewQuery.data?.maxScore ?? 1010000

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
    score: Number(score),
    isFullCombo: fc || aj,
    isAllJustice: aj,
  })

  const valid = musicId != null && Number.isInteger(Number(score)) && Number(score) >= 0 && Number(score) <= maxScore

  const previewMut = useMutation({
    mutationFn: () => apiSdx<ClaimResult>('/api/sdx/game/chu3/claim/preview', { method: 'POST', body: body() }),
    onSuccess: (res) => setPreview(res),
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const saveMut = useMutation({
    mutationFn: () => apiSdx<ClaimResult>('/api/sdx/game/chu3/claims', { method: 'POST', body: body() }),
    onSuccess: (res) => {
      setPreview(res)
      setConfirmOpen(false)
      void qc.invalidateQueries({ queryKey: ['chu3'] })
      toast.success(bi('理赔已到账', 'Claim saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const deleteMut = useMutation({
    mutationFn: () =>
      apiSdx<ClaimDeleteResult>(`/api/sdx/game/chu3/claims/${musicId}/${level}`, {
        method: 'DELETE',
        query: { deletePlaylogs },
      }),
    onSuccess: (res) => {
      setRemoval(res)
      setPreview(null)
      setDeleteOpen(false)
      setDeletePlaylogs(false)
      void qc.invalidateQueries({ queryKey: ['chu3', 'claim'] })
      void qc.invalidateQueries({ queryKey: ['game', 'chu3'] })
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

  return (
    <div className="space-y-6">
      <StatGrid>
        <Stat label="Rating" value={fmtRating('chu3', ov?.playerRating ?? 0)} />
        <Stat label={bi('最高 Rating', 'Highest')} value={fmtRating('chu3', ov?.highestRating ?? 0)} />
      </StatGrid>

      <Card className="space-y-4 max-w-2xl">
        <SectionHeader title={bi('创哥理赔', 'Score claim')} />
        <p className="text-xs text-fg-subtle">
          {bi(
            '机台没记上的成绩可以在这里补录。先预览确认前后变化，再提交；提交会写入成绩、一条游玩记录并重算 Rating。',
            'Record a score the cabinet missed. Preview first, then save: it writes the score, a playlog and recomputes rating.',
          )}
        </p>

        <Field label={bi('乐曲', 'Song')} htmlFor="claim-search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
            <Input
              id="claim-search"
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
                <MusicJacket musicId={m.id} game="chu3" meta={m} size="xs" />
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
            <MusicJacket musicId={musicId} game="chu3" meta={selectedMeta} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-fg">{selectedMeta?.name ?? `#${musicId}`}</div>
              <div className="text-xs text-fg-subtle">
                {existing
                  ? bi(
                      `当前成绩 ${existing.score.toLocaleString()} ${lamp(existing.isFullCombo, existing.isAllJustice)}`,
                      `Current ${existing.score.toLocaleString()} ${lamp(existing.isFullCombo, existing.isAllJustice)}`,
                    )
                  : bi('这个难度还没有成绩', 'No score on this chart yet')}
              </div>
            </div>
            <Badge tone="neutral" mono>#{musicId}</Badge>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={bi('难度', 'Difficulty')} htmlFor="claim-level">
            <Select
              id="claim-level"
              value={String(level)}
              onChange={(e) => {
                setLevel(Number(e.target.value))
                setPreview(null)
                setRemoval(null)
              }}
              options={levels.map((lv) => ({ value: String(lv), label: LEVEL_NAMES[lv] ?? `LV${lv}` }))}
            />
          </Field>
          <Field label={bi(`分数（0 – ${maxScore.toLocaleString()}）`, `Score (0 – ${maxScore.toLocaleString()})`)} htmlFor="claim-score">
            <Input
              id="claim-score"
              type="number"
              min={0}
              max={maxScore}
              value={score}
              onChange={(e) => {
                setScore(e.target.value)
                setPreview(null)
              }}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm text-fg">
            <Switch label="FULL COMBO" checked={fc || aj} disabled={aj} onCheckedChange={(v) => { setFc(v); setPreview(null) }} />
            FULL COMBO
          </label>
          <label className="flex items-center gap-2 text-sm text-fg">
            <Switch label="ALL JUSTICE" checked={aj} onCheckedChange={(v) => { setAj(v); setPreview(null) }} />
            ALL JUSTICE
          </label>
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
            </div>
            <div>
              {bi('成绩', 'Score')}: {preview.before ? `${preview.before.score.toLocaleString()} ${chu3ScoreRankLabel(preview.before.rank)} ${lamp(preview.before.isFullCombo, preview.before.isAllJustice)}` : bi('无', 'none')}
              {' → '}
              <span className="text-fg">
                {preview.after.score.toLocaleString()} {chu3ScoreRankLabel(preview.after.rank)} {lamp(preview.after.isFullCombo, preview.after.isAllJustice)}
              </span>
            </div>
            {preview.after.chartRating != null ? (
              <div>{bi('单曲 Rating', 'Chart rating')}: {fmtRating('chu3', preview.after.chartRating)}</div>
            ) : null}
            <div>
              Rating: {fmtRating('chu3', preview.ratingBefore)} → <span className="text-fg">{fmtRating('chu3', preview.ratingAfter)}</span>
            </div>
          </div>
        ) : null}

        {removal ? (
          <div className="rounded-lg border border-border bg-surface-subtle p-3 text-xs text-fg-muted space-y-1">
            <div className="font-medium text-fg">{bi('成绩已删除', 'Score deleted')}</div>
            <div>
              {bi('成绩', 'Score')}: {removal.before.score.toLocaleString()} {chu3ScoreRankLabel(removal.before.rank)} {lamp(removal.before.isFullCombo, removal.before.isAllJustice)}
              {' → '}
              <span className="text-fg">{bi('无', 'none')}</span>
            </div>
            <div>
              Rating: {fmtRating('chu3', removal.ratingBefore)} → <span className="text-fg">{fmtRating('chu3', removal.ratingAfter)}</span>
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
                <TableHeader>{bi('成绩', 'Score')}</TableHeader>
                <TableHeader>Rating</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {(logQuery.data ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{l.createdAt.replace('T', ' ').slice(0, 16)}</TableCell>
                  <TableCell>
                    <span className="text-sm">{getMusicMeta(catalog, l.musicId)?.name ?? `#${l.musicId}`}</span>
                    <span className="ml-1.5 text-xs text-fg-subtle">{LEVEL_NAMES[l.level] ?? l.level}</span>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {l.wasNew ? '—' : `${l.beforeScore.toLocaleString()} ${lamp(l.beforeFullCombo, l.beforeAllJustice)}`} →{' '}
                    {l.afterScore === 0 ? bi('无', 'none') : `${l.afterScore.toLocaleString()} ${lamp(l.afterFullCombo, l.afterAllJustice)}`}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {fmtRating('chu3', l.ratingBefore)} → {fmtRating('chu3', l.ratingAfter)}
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
            `将把 ${selectedMeta?.name ?? `#${musicId}`} ${LEVEL_NAMES[level] ?? level} 写为 ${Number(score).toLocaleString()} 分，并重算 Rating。`,
            `This writes ${Number(score).toLocaleString()} on ${selectedMeta?.name ?? `#${musicId}`} ${LEVEL_NAMES[level] ?? level} and recomputes rating.`,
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
              `将删除 ${selectedMeta?.name ?? `#${musicId}`} ${LEVEL_NAMES[level] ?? level} 的成绩，并重算 Rating。`,
              `This deletes the score on ${selectedMeta?.name ?? `#${musicId}`} ${LEVEL_NAMES[level] ?? level} and recomputes rating.`,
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
