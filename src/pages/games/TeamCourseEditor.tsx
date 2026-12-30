/* eslint-disable react-refresh/only-export-components -- course helpers are shared with TeamCoursePanel */
import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { Chu3TeamCourse, Chu3TeamCourseTrack, MusicMeta } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  FormAlert,
  Input,
  Select,
  toast,
} from '@/components/ui'
import { getErrMessage, getMusicMeta, MusicJacket, useMusicCatalog } from './shared'

export type Bi = (zh: string, en: string, ja?: string) => string

export const DIFF_NAMES = ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER'] as const
const DIFF_SHORT = ['BSC', 'ADV', 'EXP', 'MAS'] as const

/** Allowed `selectLevel` values: Lv1–Lv6 without `+`, then Lv7–Lv15 with `+`. */
export const SELECT_LEVELS: number[] = [1, 3, 5, 7, 9, 11, 13, ...Array.from({ length: 17 }, (_, i) => 14 + i)]

export function selectLevelLabel(v: number): string {
  return `Lv${Math.floor((v + 1) / 2)}${v >= 13 && v % 2 === 0 ? '+' : ''}`
}

export function ruleLabel(ruleId: number, bi: Bi): string {
  if (ruleId === 1001) return bi('ATTACK 及以下 -1', 'ATTACK or worse: -1')
  if (ruleId === 1002) return bi('MISS -1', 'MISS: -1')
  return bi('JUSTICE 及以下 -1', 'JUSTICE or worse: -1')
}

export function availableLevels(meta: MusicMeta | undefined): number[] {
  const out: number[] = []
  for (let i = 0; i < 4; i++) {
    if ((meta?.notes?.[i]?.lv ?? 0) > 0) out.push(i)
  }
  return out
}

export function isSelectableSong(meta: MusicMeta): boolean {
  if (meta.id >= 8000) return false
  if ((meta.worldsEndStars ?? 0) > 0) return false
  if (meta.worldsEndTag && meta.worldsEndTag !== 'Invalid') return false
  return availableLevels(meta).length > 0
}

export function trackMusicName(
  catalog: Record<string, MusicMeta> | undefined,
  track: { musicId?: number; title?: string },
): string {
  const meta = track.musicId != null ? getMusicMeta(catalog, track.musicId) : undefined
  return meta?.name ?? track.title ?? `#${track.musicId ?? 0}`
}

export function trackChartLv(
  catalog: Record<string, MusicMeta> | undefined,
  track: { musicId?: number; level?: number },
): number | undefined {
  if (track.musicId == null || track.level == null) return undefined
  const lv = getMusicMeta(catalog, track.musicId)?.notes?.[track.level]?.lv
  return lv != null && lv > 0 ? lv : undefined
}

export function trackSummary(
  catalog: Record<string, MusicMeta> | undefined,
  track: Chu3TeamCourseTrack,
  bi: Bi,
): string {
  if (track.type === 'level') {
    const lv = selectLevelLabel(track.selectLevel ?? 0)
    return bi(`${lv} 随机`, `${lv} Random`, `${lv} ランダム`)
  }
  const diff = track.level != null ? (DIFF_SHORT[track.level] ?? '') : ''
  return `${trackMusicName(catalog, track)} ${diff}`.trim()
}

interface TrackDraft {
  mode: 'music' | 'level'
  musicId: number | null
  level: number
  selectLevel: number
  search: string
  title?: string
}

function emptyDraft(): TrackDraft {
  return { mode: 'music', musicId: null, level: 3, selectLevel: 25, search: '' }
}

function toDraft(track: Chu3TeamCourseTrack | undefined): TrackDraft {
  if (!track) return emptyDraft()
  if (track.type === 'level') {
    return { ...emptyDraft(), mode: 'level', selectLevel: track.selectLevel ?? 25 }
  }
  return {
    ...emptyDraft(),
    mode: 'music',
    musicId: track.musicId ?? null,
    level: track.level ?? 3,
    title: track.title,
  }
}

function trackValid(track: TrackDraft): boolean {
  if (track.mode === 'music') {
    return track.musicId != null && track.musicId > 0 && track.level >= 0 && track.level <= 3
  }
  return SELECT_LEVELS.includes(track.selectLevel)
}

function matchesQuery(meta: MusicMeta, q: string): boolean {
  return (
    String(meta.id) === q ||
    meta.name.toLowerCase().includes(q) ||
    (meta.artist?.toLowerCase().includes(q) ?? false)
  )
}

function parseRuleId(value: string): number {
  const n = Number(value)
  return n === 1000 || n === 1001 || n === 1002 ? n : 1000
}

export function TeamCourseEditor({
  course,
  onClose,
}: {
  course: Chu3TeamCourse | null
  onClose: () => void
}) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const catalogQuery = useMusicCatalog('chu3')
  const catalog = catalogQuery.data
  const catalogReady = !catalogQuery.isLoading && !!catalog && Object.keys(catalog).length > 0
  const catalogEmpty = !catalogQuery.isLoading && (!catalog || Object.keys(catalog).length === 0)

  const isEdit = course != null
  // Initial values are captured once on mount (the parent keys the editor per open).
  const [courseName, setCourseName] = useState(() => course?.courseName ?? '')
  const [ruleId, setRuleId] = useState(() => course?.ruleId ?? 1000)
  const [life, setLife] = useState(() => String(course?.life ?? 100))
  const [tracks, setTracks] = useState<TrackDraft[]>(() => [0, 1, 2].map((i) => toDraft(course?.tracks[i])))
  const [formError, setFormError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const trimmedName = courseName.trim()
  const nameLength = [...trimmedName].length
  const nameTooLong = nameLength > 20
  const nameValid = nameLength >= 1 && !nameTooLong
  const lifeNum = Number(life)
  const lifeValid = Number.isInteger(lifeNum) && lifeNum >= 1 && lifeNum <= 999
  const tracksValid = tracks.every(trackValid)
  const formValid = nameValid && lifeValid && tracksValid

  const sameConfig =
    course == null ||
    (ruleId === course.ruleId &&
      lifeValid &&
      lifeNum === course.life &&
      tracks.length === 3 &&
      course.tracks.length === 3 &&
      tracks.every((tr, i) => {
        const orig = course.tracks[i]
        if (tr.mode !== orig.type) return false
        if (tr.mode === 'music') return tr.musicId === orig.musicId && tr.level === orig.level
        return tr.selectLevel === orig.selectLevel
      }))
  const configChanged = isEdit && !sameConfig
  const nameChanged = !isEdit || trimmedName !== course.courseName
  const unchanged = isEdit && sameConfig && !nameChanged
  const canSave = formValid && !unchanged

  const body = () => ({
    courseName: trimmedName,
    ruleId,
    life: lifeNum,
    tracks: tracks.map((tr, i) =>
      tr.mode === 'music'
        ? { track: i, type: 'music' as const, musicId: tr.musicId as number, level: tr.level }
        : { track: i, type: 'level' as const, selectLevel: tr.selectLevel },
    ),
  })

  const saveMut = useMutation({
    mutationFn: () => apiSdx<Chu3TeamCourse>('/api/sdx/game/chu3/team/course', { method: 'PUT', body: body() }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['chu3'] })
      toast.success(bi('队伍课题已保存', 'Team course saved', 'チームコースを保存しました'))
      onClose()
    },
    onError: (err) => {
      setConfirmOpen(false)
      setFormError(getErrMessage(err))
    },
  })

  const requestSave = () => {
    setFormError('')
    if (configChanged) {
      setConfirmOpen(true)
      return
    }
    saveMut.mutate()
  }

  const updateTrack = (index: number, patch: Partial<TrackDraft>) => {
    setTracks((prev) => prev.map((tr, i) => (i === index ? { ...tr, ...patch } : tr)))
  }

  const selectSong = (index: number, meta: MusicMeta) => {
    const avail = availableLevels(meta)
    setTracks((prev) =>
      prev.map((tr, i) => {
        if (i !== index) return tr
        const level = avail.includes(tr.level) ? tr.level : avail.length > 0 ? avail[avail.length - 1] : tr.level
        return { ...tr, musicId: meta.id, level, title: meta.name, search: '' }
      }),
    )
  }

  return (
    <>
      <Dialog
        open
        onClose={() => {
          if (!saveMut.isPending) onClose()
        }}
        title={
          isEdit
            ? bi('编辑队伍课题', 'Edit Team Course', 'チームコースを編集')
            : bi('新建队伍课题', 'New Team Course', 'チームコースを作成')
        }
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="sm" disabled={saveMut.isPending} onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" size="sm" loading={saveMut.isPending} disabled={!canSave} onClick={requestSave}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError ? <FormAlert>{formError}</FormAlert> : null}
          {configChanged ? (
            <p className="rounded-md border border-warning/30 bg-warning-subtle px-3 py-2 text-xs text-warning">
              {bi(
                '修改曲目、规则或 LIFE 会开始新一期，排名从零开始。',
                'Changing songs, rule or LIFE starts a new order; rankings reset to zero.',
                '楽曲・ルール・LIFE を変更すると新しい期が始まり、ランキングはゼロからになります。',
              )}
            </p>
          ) : null}

          <Field
            label={bi('课题名', 'Course Name', 'コース名')}
            htmlFor="team-course-name"
            required
            error={
              nameTooLong
                ? bi('课题名最多 20 个字符', 'Course name can be at most 20 characters', '課題名は20文字以内にしてください')
                : undefined
            }
            hint={`${nameLength} / 20`}
          >
            <Input
              id="team-course-name"
              value={courseName}
              error={nameTooLong}
              onChange={(e) => setCourseName(e.target.value)}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={bi('规则', 'Rule', 'ルール')} htmlFor="team-course-rule">
              <Select
                id="team-course-rule"
                value={String(ruleId)}
                onChange={(e) => setRuleId(parseRuleId(e.target.value))}
                options={[1000, 1001, 1002].map((r) => ({ value: String(r), label: ruleLabel(r, bi) }))}
              />
            </Field>
            <Field label="LIFE" htmlFor="team-course-life">
              <Input
                id="team-course-life"
                type="number"
                min={1}
                max={999}
                className="font-mono"
                value={life}
                error={!lifeValid}
                onChange={(e) => setLife(e.target.value)}
              />
            </Field>
          </div>

          <div className="space-y-3">
            {tracks.map((track, i) => (
              <TrackEditor
                key={i}
                index={i}
                track={track}
                catalog={catalog}
                catalogReady={catalogReady}
                catalogEmpty={catalogEmpty}
                onChange={(patch) => updateTrack(i, patch)}
                onSelectSong={(meta) => selectSong(i, meta)}
              />
            ))}
          </div>

          <p className="text-xs text-fg-subtle">
            {bi(
              '只要有一首曲目未解锁或未配信，机台就不会显示整个课题，建议选大家都有的曲子。',
              'If any song is locked or unavailable for a player, the cabinet hides the whole course. Pick songs everyone has.',
              '1曲でも未解放または未配信の楽曲があると、筐体ではコース全体が表示されません。全員が持っている楽曲を選ぶことをおすすめします。',
            )}
          </p>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          if (!saveMut.isPending) setConfirmOpen(false)
        }}
        onConfirm={() => saveMut.mutate()}
        loading={saveMut.isPending}
        title={bi('开始新一期课题？', 'Start a new order?', '新しい期のコースを開始しますか？')}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      >
        <p className="text-sm text-fg-muted">
          {bi(
            '当前一期会移到往期，可以在往期里查看。',
            'The current order moves to Past courses, where you can still view it.',
            '現在の期は過去のコースに移動し、過去のコースから確認できます。',
          )}
        </p>
      </ConfirmDialog>
    </>
  )
}

function TrackEditor({
  index,
  track,
  catalog,
  catalogReady,
  catalogEmpty,
  onChange,
  onSelectSong,
}: {
  index: number
  track: TrackDraft
  catalog: Record<string, MusicMeta> | undefined
  catalogReady: boolean
  catalogEmpty: boolean
  onChange: (patch: Partial<TrackDraft>) => void
  onSelectSong: (meta: MusicMeta) => void
}) {
  const { bi } = useI18n()
  const meta = track.musicId != null ? getMusicMeta(catalog, track.musicId) : undefined
  const matches = useMemo(() => {
    const q = track.search.trim().toLowerCase()
    if (!q || !catalog || !catalogReady) return []
    return Object.values(catalog)
      .filter(isSelectableSong)
      .filter((m) => matchesQuery(m, q))
      .slice(0, 12)
  }, [catalog, catalogReady, track.search])

  const avail = availableLevels(meta)
  const diffOptions = avail.map((lv) => ({
    value: String(lv),
    label: `${DIFF_NAMES[lv]} ${meta?.notes?.[lv]?.lv?.toFixed(1) ?? ''}`.trim(),
  }))
  if (track.musicId != null && !avail.includes(track.level)) {
    diffOptions.push({ value: String(track.level), label: DIFF_NAMES[track.level] ?? `LV${track.level}` })
  }

  const selectLevelOptions = SELECT_LEVELS.map((v) => ({ value: String(v), label: selectLevelLabel(v) }))
  if (!SELECT_LEVELS.includes(track.selectLevel)) {
    selectLevelOptions.push({ value: String(track.selectLevel), label: selectLevelLabel(track.selectLevel) })
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted font-mono">
          TRACK {index + 1}
        </span>
        <div className="w-44 shrink-0">
          <Select
            value={track.mode}
            onChange={(e) => onChange({ mode: e.target.value === 'level' ? 'level' : 'music' })}
            options={[
              { value: 'music', label: bi('指定乐曲', 'Pick a song', '楽曲を指定') },
              { value: 'level', label: bi('按等级随机', 'Random by level', 'レベルでランダム') },
            ]}
          />
        </div>
      </div>

      {track.mode === 'music' ? (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
            <Input
              className="pl-8"
              placeholder={bi('输入曲名、艺术家或 ID', 'Title, artist or ID', '曲名・アーティスト・ID を入力')}
              value={track.search}
              disabled={!catalogReady}
              onChange={(e) => onChange({ search: e.target.value })}
            />
          </div>
          {catalogEmpty ? (
            <p className="text-xs text-fg-subtle">
              {bi(
                '乐曲数据加载失败，暂时只能按等级随机。',
                'Music data failed to load; only random by level is available for now.',
                '楽曲データの読み込みに失敗しました。しばらくはレベル指定のランダムのみ利用できます。',
              )}
            </p>
          ) : null}
          {matches.length > 0 ? (
            <div className="max-h-64 overflow-y-auto rounded-lg border border-border divide-y divide-border">
              {matches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-subtle"
                  onClick={() => onSelectSong(m)}
                >
                  <MusicJacket musicId={m.id} game="chu3" meta={m} size="xs" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{m.name}</span>
                    <span className="block truncate text-xs text-fg-subtle">{m.artist}</span>
                  </span>
                  <Badge tone="neutral" mono>
                    #{m.id}
                  </Badge>
                </button>
              ))}
            </div>
          ) : null}
          {track.musicId != null ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                <MusicJacket musicId={track.musicId} game="chu3" meta={meta} size="sm" />
                <div className="min-w-0 flex-1 truncate text-sm font-medium text-fg">
                  {meta?.name ?? track.title ?? `#${track.musicId}`}
                </div>
                <Badge tone="neutral" mono>
                  #{track.musicId}
                </Badge>
              </div>
              <Field label={bi('难度', 'Difficulty', '難易度')} htmlFor={`team-course-track-${index}-level`}>
                <Select
                  id={`team-course-track-${index}-level`}
                  value={String(track.level)}
                  onChange={(e) => onChange({ level: Number(e.target.value) })}
                  options={diffOptions}
                />
              </Field>
            </div>
          ) : null}
        </div>
      ) : (
        <Field label={bi('等级', 'Level', 'レベル')} htmlFor={`team-course-track-${index}-select-level`}>
          <Select
            id={`team-course-track-${index}-select-level`}
            value={String(track.selectLevel)}
            onChange={(e) => onChange({ selectLevel: Number(e.target.value) })}
            options={selectLevelOptions}
          />
        </Field>
      )}
    </div>
  )
}
