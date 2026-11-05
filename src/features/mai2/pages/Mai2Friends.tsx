import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonBox } from '@/components/ui/Skeleton'
import * as gameApi from '@/api/game'
import * as dataApi from '@/api/data'
import { formatDateTimeMaybe } from '@/lib/format'
import { formatDisplayRating } from '@/lib/gameRatingDisplay'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/query'
import { mai2CollectibleImageUrl, mai2JacketImageUrl } from '@/lib/mai2Assets'
import { imgCross } from '@/lib/imgSign'
import { comboLabel, diffLabel, rank, syncLabel } from '@/lib/mai2PlaylogView'
import type { AllMusicMap, Mai2RivalCompareRow, Mai2RivalEntry } from '@/lib/types'
import { useAppTexts } from '@/content/texts'
import { Button, Checkbox, Input } from 'antd'
import { SectionCard } from '@/components/ui/SectionCard'
import { useToast } from '@/components/ui/toast'
import { Text } from '@/components/ui/Text'
import { DifficultyBadge, RankText } from '@/components/ui/ScoreLabels'

const RIVAL_MAX = 4

function RivalCardSkeleton() {
  return (
    <div className="border-app-line rounded-xl border p-4">
      <div className="flex items-start gap-4">
        <SkeletonBox className="size-20 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <SkeletonBox className="h-5 w-40 rounded-md" />
          <SkeletonBox className="h-4 w-24 rounded-md" />
          <SkeletonBox className="h-4 w-32 rounded-md" />
          <SkeletonBox className="h-4 w-48 rounded-md" />
        </div>
      </div>
    </div>
  )
}

function fmtAchievement(achievement: number | null | undefined) {
  return `${((achievement ?? 0) / 10000).toFixed(4)}%`
}

function ScoreCell({ label, row }: { label: string; row: Mai2RivalCompareRow['mine'] }) {
  const texts = useAppTexts()
  if (!row) {
    return (
      <div className="bg-app-recessed rounded-lg p-3">
        <div className="text-app-subtle text-xs">{label}</div>
        <div className="text-app-subtle mt-1 text-sm">{texts.common.empty}</div>
      </div>
    )
  }
  const combo = comboLabel(row.comboStatus)
  const sync = syncLabel(row.syncStatus)
  return (
    <div className="bg-app-recessed rounded-lg p-3">
      <div className="text-app-subtle text-xs">{label}</div>
      <div className="mt-1 font-semibold">
        {fmtAchievement(row.achievement)} · <RankText rank={rank(row.achievement)} />
      </div>
      <div className="text-app-subtle mt-1 flex flex-wrap gap-x-2 text-xs">
        <span>DX {row.deluxscoreMax}</span>
        {combo ? <span className="text-app-brand">{combo}</span> : null}
        {sync ? <span className="text-sky-700 dark:text-sky-300">{sync}</span> : null}
      </div>
    </div>
  )
}

function RivalCompare({ rival, onBack }: { rival: Mai2RivalEntry; onBack: () => void }) {
  const texts = useAppTexts()
  const [onlyBoth, setOnlyBoth] = useState(true)

  const compareQuery = useQuery({
    queryKey: qk.mai2RivalMusic(rival.rivalId),
    queryFn: async () => gameApi.mai2RivalMusic(rival.rivalId),
  })
  const allMusicQuery = useQuery<AllMusicMap>({
    queryKey: qk.gameAllMusic('mai2'),
    placeholderData: (old) => old,
    queryFn: async () => dataApi.allMusic('mai2') as Promise<AllMusicMap>,
  })

  const rows = useMemo(() => {
    const list = compareQuery.data?.rows ?? []
    return list.filter((r) => !onlyBoth || r.result != null)
  }, [compareQuery.data, onlyBoth])

  const icon = mai2CollectibleImageUrl('iconId', rival.iconId)

  return (
    <div className="mt-6">
      <SectionCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="border-app-line bg-app-recessed flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border">
              {icon ? (
                <img src={icon} crossOrigin={imgCross(icon)} alt="" className="size-full object-cover" loading="lazy" />
              ) : (
                <Text className="text-sm">{rival.userName.slice(0, 1)}</Text>
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-semibold text-app-default">
                {rival.userName} · {texts.mai2FriendsPage.scoreCompare}
              </div>
              <div className="text-app-subtle mt-1 flex flex-wrap gap-x-3 text-sm">
                <span>{texts.mai2FriendsPage.wins(compareQuery.data?.wins ?? 0)}</span>
                <span>{texts.mai2FriendsPage.losses(compareQuery.data?.losses ?? 0)}</span>
                <span>{texts.mai2FriendsPage.draws(compareQuery.data?.draws ?? 0)}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox checked={onlyBoth} onChange={(e) => setOnlyBoth(e.target.checked)}>
              {texts.mai2FriendsPage.onlyCompared}
            </Checkbox>
            <Button size="small" onClick={onBack}>
              {texts.common.back}
            </Button>
          </div>
        </div>

        {compareQuery.isPending && !compareQuery.data ? (
          <div className="mt-4 grid gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonBox key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : compareQuery.error ? (
          <Text className="text-app-danger mt-3">
            {compareQuery.error instanceof Error ? compareQuery.error.message : texts.common.error}
          </Text>
        ) : rows.length ? (
          <div className="mt-4 flex flex-col gap-3">
            {rows.map((row) => {
              const meta = allMusicQuery.data?.[String(row.musicId)]
              const jacket = mai2JacketImageUrl(row.musicId)
              const resultCls =
                row.result === 'win'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : row.result === 'lose'
                    ? 'text-app-danger'
                    : 'text-app-subtle'
              const resultText =
                row.result === 'win'
                  ? texts.mai2FriendsPage.winTag
                  : row.result === 'lose'
                    ? texts.mai2FriendsPage.loseTag
                    : row.result === 'draw'
                      ? texts.mai2FriendsPage.drawTag
                      : texts.common.empty
              return (
                <div key={`${row.musicId}-${row.level}`} className="border-app-line rounded-xl border p-3">
                  <div className="flex items-center gap-3">
                    {jacket ? (
                      <img
                        src={jacket}
                        crossOrigin={imgCross(jacket)}
                        alt=""
                        width={48}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">
                        {meta?.name ?? texts.common.musicWithId(row.musicId)}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <DifficultyBadge level={row.level} game="mai2">
                          {diffLabel(row.level)}
                        </DifficultyBadge>
                        <span className={`text-sm font-semibold ${resultCls}`}>{resultText}</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <ScoreCell label={texts.mai2FriendsPage.myScore} row={row.mine} />
                    <ScoreCell label={texts.mai2FriendsPage.rivalScore} row={row.rival} />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <Text className="text-app-subtle mt-4 block text-sm">{texts.mai2FriendsPage.noCompare}</Text>
        )}
      </SectionCard>
    </div>
  )
}

export function Mai2FriendsPage() {
  const { locale } = useI18n()
  const texts = useAppTexts()
  const toast = useToast()
  const qc = useQueryClient()
  const [addName, setAddName] = useState('')
  const [adding, setAdding] = useState(false)
  const [removingId, setRemovingId] = useState<number | null>(null)
  const [compareId, setCompareId] = useState<number | null>(null)

  const rivalQuery = useQuery<Mai2RivalEntry[]>({
    queryKey: qk.mai2Rivals,
    placeholderData: (old) => old,
    queryFn: async () => gameApi.mai2RivalList(),
  })

  const rows = useMemo(() => rivalQuery.data ?? [], [rivalQuery.data])
  const comparing = rows.find((r) => r.rivalId === compareId) ?? null

  async function addOne() {
    const username = addName.trim()
    if (!username || adding) return
    setAdding(true)
    try {
      const row = await gameApi.mai2RivalAdd(username)
      qc.setQueryData(qk.mai2Rivals, (old: Mai2RivalEntry[] | undefined) => {
        const list = old?.filter((it) => it.rivalId !== row.rivalId) ?? []
        return [...list, row]
      })
      setAddName('')
      toast.add({
        title: texts.mai2FriendsPage.addSuccessTitle,
        description: texts.mai2FriendsPage.addSuccessDesc(row.userName),
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : texts.mai2FriendsPage.addFailed
      toast.add({
        title: texts.mai2FriendsPage.addFailedTitle,
        description: msg,
        variant: 'error',
      })
    } finally {
      setAdding(false)
    }
  }

  async function removeOne(row: Mai2RivalEntry) {
    if (removingId != null) return
    setRemovingId(row.rivalId)
    try {
      await gameApi.mai2RivalRemove(row.rivalId)
      qc.setQueryData(qk.mai2Rivals, (old: Mai2RivalEntry[] | undefined) =>
        (old ?? []).filter((it) => it.rivalId !== row.rivalId),
      )
      if (compareId === row.rivalId) setCompareId(null)
      toast.add({
        title: texts.mai2FriendsPage.removeSuccessTitle,
        description: texts.mai2FriendsPage.removeSuccessDesc(row.userName),
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : texts.mai2FriendsPage.removeFailed
      toast.add({
        title: texts.mai2FriendsPage.removeFailedTitle,
        description: msg,
        variant: 'error',
      })
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title={texts.nav.mai2Friends}
        crumbs={[{ label: texts.nav.dashboard, href: '/home' }, { label: texts.nav.mai2Friends }]}
      />

      <SectionCard title={<>{texts.mai2FriendsPage.addSection}</>}>
        <Text className="text-app-subtle mt-2 block text-sm">{texts.mai2FriendsPage.addHint}</Text>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Input
            placeholder={texts.mai2FriendsPage.usernamePlaceholder}
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void addOne()
              }
            }}
          />
          <Button
            type="primary"
            onClick={() => void addOne()}
            disabled={adding || !addName.trim() || rows.length >= RIVAL_MAX}
          >
            {adding ? texts.mai2FriendsPage.adding : texts.mai2FriendsPage.add}
          </Button>
        </div>
      </SectionCard>

      <SectionCard className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Text strong>{texts.mai2FriendsPage.list}</Text>
          <Text className="text-app-subtle text-sm">{texts.mai2FriendsPage.count(rows.length)}</Text>
        </div>
        <Text className="text-app-subtle mt-2 block text-sm">{texts.mai2FriendsPage.cap(RIVAL_MAX)}</Text>

        {rivalQuery.isPending && !rivalQuery.data ? (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <RivalCardSkeleton key={i} />
            ))}
          </div>
        ) : rivalQuery.error ? (
          <Text className="text-app-danger mt-3">
            {rivalQuery.error instanceof Error ? rivalQuery.error.message : texts.common.error}
          </Text>
        ) : rows.length ? (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {rows.map((row) => {
              const icon = mai2CollectibleImageUrl('iconId', row.iconId)
              const removing = removingId === row.rivalId
              return (
                <div key={row.rivalId} className="border-app-line rounded-xl border p-4">
                  <div className="flex items-start gap-4">
                    <div className="border-app-line bg-app-recessed flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border">
                      {icon ? (
                        <img
                          src={icon}
                          crossOrigin={imgCross(icon)}
                          alt={row.userName}
                          className="size-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <Text className="text-sm">{row.userName.slice(0, 1)}</Text>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-base font-semibold text-app-default">{row.userName}</div>
                          <div className="text-app-subtle mt-1 truncate text-sm">@{row.username}</div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button type="primary" size="small" onClick={() => setCompareId(row.rivalId)}>
                            {texts.mai2FriendsPage.compare}
                          </Button>
                          <Button size="small" onClick={() => void removeOne(row)} disabled={removing}>
                            {removing ? texts.mai2FriendsPage.removing : texts.mai2FriendsPage.remove}
                          </Button>
                        </div>
                      </div>
                      <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                        <dt className="text-app-subtle">{texts.mai2FriendsPage.rating}</dt>
                        <dd className="text-app-default">{formatDisplayRating(row.playerRating, 'mai2')}</dd>
                        <dt className="text-app-subtle">{texts.mai2FriendsPage.best}</dt>
                        <dd className="text-app-default">{formatDisplayRating(row.highestRating, 'mai2')}</dd>
                        <dt className="text-app-subtle">{texts.mai2FriendsPage.lastPlay}</dt>
                        <dd className="text-app-default">{formatDateTimeMaybe(row.lastPlayDate, locale)}</dd>
                      </dl>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <Text className="text-app-subtle mt-4 block text-sm">{texts.mai2FriendsPage.empty}</Text>
        )}
      </SectionCard>

      {comparing ? <RivalCompare rival={comparing} onBack={() => setCompareId(null)} /> : null}
    </div>
  )
}
