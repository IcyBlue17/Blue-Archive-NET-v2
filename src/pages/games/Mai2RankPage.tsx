import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Save, Swords, Trophy } from 'lucide-react'
import { ApiError, apiSdx } from '@/api/client'
import type { Mai2FriendBattle, Mai2FriendSeasonRanking, Mai2UserUdemae } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime, fmtNumber } from '@/lib/format'
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Select,
  Stat,
  StatGrid,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  toast,
} from '@/components/ui'
import { getErrMessage } from './shared'

const CLASS_RANK_LABELS = [
  'B5', 'B4', 'B3', 'B2', 'B1',
  'A5', 'A4', 'A3', 'A2', 'A1',
  'S5', 'S4', 'S3', 'S2', 'S1',
  'SS5', 'SS4', 'SS3', 'SS2', 'SS1',
  'SSS5', 'SSS4', 'SSS3', 'SSS2', 'SSS1',
  'LEGEND',
]

export function Mai2RankPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'udemae' | 'season'>('udemae')
  // Raw save editing is an advanced, easy-to-break operation: hidden until asked for.
  const [editing, setEditing] = useState(false)

  const battleQuery = useQuery({
    queryKey: ['mai2', 'friend-battle'],
    queryFn: () => apiSdx<Mai2FriendBattle>('/api/sdx/game/mai2/friend-battle'),
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  })

  const seasonsQuery = useQuery({
    queryKey: ['mai2', 'friend-season'],
    queryFn: async () =>
      (await apiSdx<{ items: Mai2FriendSeasonRanking[] }>('/api/sdx/game/mai2/friend-seasons')).items,
  })

  const [classRank, setClassRank] = useState(0)
  const [udemae, setUdemae] = useState<Mai2UserUdemae>({
    rate: 0,
    maxRate: 0,
    classValue: 0,
    maxClassValue: 0,
    totalWinNum: 0,
    totalLoseNum: 0,
    maxWinNum: 0,
    maxLoseNum: 0,
    winNum: 0,
    loseNum: 0,
    npcTotalWinNum: 0,
    npcTotalLoseNum: 0,
    npcMaxWinNum: 0,
    npcMaxLoseNum: 0,
    npcWinNum: 0,
    npcLoseNum: 0,
  })

  useEffect(() => {
    if (battleQuery.data) {
      setClassRank(battleQuery.data.classRank)
      setUdemae(battleQuery.data.udemae)
    }
  }, [battleQuery.data])

  const saveBattleMut = useMutation({
    mutationFn: () =>
      apiSdx<Mai2FriendBattle>('/api/sdx/game/mai2/friend-battle', {
        method: 'PUT',
        body: { classRank, ...udemae },
      }),
    onSuccess: (res) => {
      qc.setQueryData(['mai2', 'friend-battle'], res)
      setEditing(false)
      toast.success(bi('友人对战数据已保存', 'Friend battle saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  // Season modal
  const [seasonModalOpen, setSeasonModalOpen] = useState(false)
  const [seasonForm, setSeasonForm] = useState({
    seasonId: 42,
    point: 1000,
    rank: 1,
    rewardGet: true,
  })

  const saveSeasonMut = useMutation({
    mutationFn: () =>
      apiSdx<Mai2FriendSeasonRanking>(`/api/sdx/game/mai2/friend-seasons/${seasonForm.seasonId}`, {
        method: 'PUT',
        body: { point: seasonForm.point, rank: seasonForm.rank, rewardGet: seasonForm.rewardGet },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['mai2', 'friend-season'] })
      setSeasonModalOpen(false)
      toast.success(bi('赛季记录已更新', 'Season ranking updated'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const openEditSeason = (row?: Mai2FriendSeasonRanking) => {
    if (row) {
      setSeasonForm({
        seasonId: row.seasonId,
        point: row.point,
        rank: row.rank,
        rewardGet: row.rewardGet,
      })
    } else {
      setSeasonForm({ seasonId: 42, point: 1000, rank: 1, rewardGet: true })
    }
    setSeasonModalOpen(true)
  }

  const updateField = (key: keyof Mai2UserUdemae, val: string) => {
    setUdemae((prev) => ({ ...prev, [key]: Number(val) || 0 }))
  }

  if (battleQuery.isLoading) return <PageSkeleton />

  // No maimai save (or no friend battle row yet): nothing to edit, don't offer a form
  // that would only fail on save.
  if (battleQuery.isError) {
    return (
      <EmptyState
        icon={<Swords className="h-6 w-6" />}
        title={bi('还没有友人对战数据', 'No friend battle data yet')}
        description={
          battleQuery.error instanceof ApiError && battleQuery.error.status === 404
            ? bi('先在机台上玩一次 maimai DX，存档建立后这里就能查看。', 'Play maimai DX once on a cabinet; this page works once your save exists.')
            : battleQuery.error instanceof Error
              ? battleQuery.error.message
              : undefined
        }
      />
    )
  }

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title={bi('maimai DX 友人对战与赛季', 'maimai DX Friend Battle & Seasons')}
          badge={
            <Badge tone="accent" mono>
              {CLASS_RANK_LABELS[classRank] ?? `Rank ${classRank}`}
            </Badge>
          }
        />
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'udemae' | 'season')}>
        <TabList>
          <Tab value="udemae">
            <Swords className="h-3.5 w-3.5" />
            {bi('友人对战 (Udemae)', 'Friend Battle (Udemae)')}
          </Tab>
          <Tab value="season" badge={(seasonsQuery.data ?? []).length}>
            <Trophy className="h-3.5 w-3.5" />
            {bi('赛季排行', 'Season Rankings')}
          </Tab>
        </TabList>

        <TabPanel value="udemae" className="space-y-4">
          <StatGrid>
            <Stat label={bi('段位', 'Class')} value={CLASS_RANK_LABELS[classRank] ?? `#${classRank}`} />
            <Stat label="Rate" value={fmtNumber(udemae.rate)} meta={`${bi('最高', 'Max')} ${fmtNumber(udemae.maxRate)}`} />
            <Stat
              label={bi('胜 / 负', 'Wins / Losses')}
              value={`${fmtNumber(udemae.totalWinNum)} / ${fmtNumber(udemae.totalLoseNum)}`}
            />
            <Stat label={bi('最长连胜', 'Best streak')} value={fmtNumber(udemae.maxWinNum)} />
          </StatGrid>

          <Card className="space-y-4">
            <SectionHeader
              title={bi('高级：直接修改存档', 'Advanced: edit save values')}
              action={
                editing ? (
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => {
                      setEditing(false)
                      if (battleQuery.data) {
                        setClassRank(battleQuery.data.classRank)
                        setUdemae(battleQuery.data.udemae)
                      }
                    }}>
                      {t('common.cancel')}
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      loading={saveBattleMut.isPending}
                      onClick={() => saveBattleMut.mutate()}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {t('common.save')}
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                    <Pencil className="h-3.5 w-3.5" />
                    {bi('编辑', 'Edit')}
                  </Button>
                )
              }
            />
            <p className="text-xs text-fg-subtle">
              {bi(
                '这些是游戏存档里的原始数值，改错可能让游戏内段位显示异常。一般不需要修改。',
                'These are raw values from your game save. Wrong values can break the in-game class display; most players never need this.',
              )}
            </p>

            {editing ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={bi('友人对战段位', 'Class Rank')}>
                <Select
                  value={String(classRank)}
                  onChange={(e) => setClassRank(Number(e.target.value))}
                >
                  {CLASS_RANK_LABELS.map((lbl, idx) => (
                    <option key={idx} value={String(idx)}>
                      {idx} — {lbl}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label={bi('段位点数', 'Class value')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.classValue}
                  onChange={(e) => updateField('classValue', e.target.value)}
                />
              </Field>
              <Field label={bi('最高段位点数', 'Max class value')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.maxClassValue}
                  onChange={(e) => updateField('maxClassValue', e.target.value)}
                />
              </Field>
              <Field label={bi('Rate', 'Rate')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.rate}
                  onChange={(e) => updateField('rate', e.target.value)}
                />
              </Field>
              <Field label={bi('最高 Rate', 'Max rate')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.maxRate}
                  onChange={(e) => updateField('maxRate', e.target.value)}
                />
              </Field>
              <Field label={bi('总胜场', 'Total Wins')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.totalWinNum}
                  onChange={(e) => updateField('totalWinNum', e.target.value)}
                />
              </Field>
              <Field label={bi('总负场', 'Total Losses')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.totalLoseNum}
                  onChange={(e) => updateField('totalLoseNum', e.target.value)}
                />
              </Field>
              <Field label={bi('连胜记录', 'Max Streak')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.maxWinNum}
                  onChange={(e) => updateField('maxWinNum', e.target.value)}
                />
              </Field>
              <Field label={bi('当前连胜', 'Current Wins')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.winNum}
                  onChange={(e) => updateField('winNum', e.target.value)}
                />
              </Field>
              <Field label={bi('NPC 总胜场', 'NPC total wins')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.npcTotalWinNum}
                  onChange={(e) => updateField('npcTotalWinNum', e.target.value)}
                />
              </Field>
              <Field label={bi('NPC 总负场', 'NPC total losses')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.npcTotalLoseNum}
                  onChange={(e) => updateField('npcTotalLoseNum', e.target.value)}
                />
              </Field>
              <Field label={bi('NPC 最长连胜', 'NPC best streak')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={udemae.npcMaxWinNum}
                  onChange={(e) => updateField('npcMaxWinNum', e.target.value)}
                />
              </Field>
            </div>
            ) : null}
          </Card>
        </TabPanel>

        <TabPanel value="season" className="space-y-4">
          <SectionHeader
            title={bi('赛季记录', 'Season Records')}
            action={
              <Button size="sm" variant="primary" onClick={() => openEditSeason()}>
                <Plus className="h-3.5 w-3.5" />
                {bi('新增 / 编辑赛季', 'Add / Edit Season')}
              </Button>
            }
          />

          {(seasonsQuery.data ?? []).length === 0 ? (
            <EmptyState icon={<Trophy className="h-6 w-6" />} title={bi('暂无赛季记录', 'No season rankings')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>{bi('赛季 ID', 'Season')}</TableHeader>
                  <TableHeader className="text-right">{bi('积分', 'Points')}</TableHeader>
                  <TableHeader className="text-right">{t('metric.rank')}</TableHeader>
                  <TableHeader>{bi('奖励', 'Reward')}</TableHeader>
                  <TableHeader className="text-right">{bi('记录时间', 'Recorded')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {(seasonsQuery.data ?? []).map((row) => (
                  <TableRow key={row.seasonId}>
                    <TableCell className="font-mono font-semibold">S{row.seasonId}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{fmtNumber(row.point)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">#{row.rank}</TableCell>
                    <TableCell>
                      <Badge tone={row.rewardGet ? 'success' : 'neutral'}>
                        {row.rewardGet ? bi('已领取', 'Claimed') : bi('未领取', 'Unclaimed')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                      {fmtDateTime(row.recordDate)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="outline" onClick={() => openEditSeason(row)}>
                        {t('common.edit')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabPanel>
      </Tabs>

      <Dialog
        open={seasonModalOpen}
        onClose={() => setSeasonModalOpen(false)}
        title={bi('编辑赛季记录', 'Edit Season Ranking')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setSeasonModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveSeasonMut.isPending}
              onClick={() => saveSeasonMut.mutate()}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={bi('赛季 ID', 'Season ID')}>
            <Input
              type="number"
              className="font-mono"
              value={seasonForm.seasonId}
              onChange={(e) => setSeasonForm((p) => ({ ...p, seasonId: Number(e.target.value) || 0 }))}
            />
          </Field>
          <Field label={bi('赛季积分', 'Points')}>
            <Input
              type="number"
              className="font-mono"
              value={seasonForm.point}
              onChange={(e) => setSeasonForm((p) => ({ ...p, point: Number(e.target.value) || 0 }))}
            />
          </Field>
          <Field label={bi('赛季排名', 'Rank')}>
            <Input
              type="number"
              className="font-mono"
              value={seasonForm.rank}
              onChange={(e) => setSeasonForm((p) => ({ ...p, rank: Number(e.target.value) || 1 }))}
            />
          </Field>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-fg-muted">{bi('已领取奖励', 'Reward Claimed')}</span>
            <Switch
              checked={seasonForm.rewardGet}
              onCheckedChange={(v) => setSeasonForm((p) => ({ ...p, rewardGet: v }))}
            label={bi('已领取奖励', 'Reward Claimed')} />
          </div>
        </div>
      </Dialog>
    </div>
  )
}
