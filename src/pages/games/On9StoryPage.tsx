import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Layers, Plus, Sparkles } from 'lucide-react'
import { apiV2 } from '@/api/client'
import type { OngekiProgress } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { fmtNumber } from '@/lib/format'
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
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

type ChapterRow = OngekiProgress['chapters'][number]
type StoryRow = OngekiProgress['stories'][number]
type MemoryRow = OngekiProgress['memoryChapters'][number]

export function On9StoryPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'chapters' | 'stories' | 'memory'>('chapters')

  const progressQuery = useQuery({
    queryKey: ['ongeki', 'progress'],
    queryFn: () => apiV2<OngekiProgress>('/api/v2/game/ongeki/user-progress'),
  })

  // Chapter modal
  const [chapterEdit, setChapterEdit] = useState<ChapterRow | null>(null)
  const chapterMut = useMutation({
    mutationFn: (row: ChapterRow) =>
      apiV2('/api/v2/game/ongeki/user-chapter-set', {
        query: {
          chapterId: row.chapterId,
          jewelCount: row.jewelCount,
          isStoryWatched: row.isStoryWatched ? 1 : 0,
          isClear: row.isClear ? 1 : 0,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ongeki', 'progress'] })
      setChapterEdit(null)
      toast.success(bi('章节进度已保存', 'Chapter progress saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  // Story modal
  const [storyEdit, setStoryEdit] = useState<StoryRow | null>(null)
  const storyMut = useMutation({
    mutationFn: (row: StoryRow) =>
      apiV2('/api/v2/game/ongeki/user-story-set', {
        query: {
          storyId: row.storyId,
          lastChapterId: row.lastChapterId,
          jewelCount: row.jewelCount,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ongeki', 'progress'] })
      setStoryEdit(null)
      toast.success(bi('剧情进度已保存', 'Story progress saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  // Memory chapter modal
  const [memoryEdit, setMemoryEdit] = useState<MemoryRow | null>(null)
  const memoryMut = useMutation({
    mutationFn: (row: MemoryRow) =>
      apiV2('/api/v2/game/ongeki/user-memory-chapter-set', {
        query: {
          chapterId: row.chapterId,
          jewelCount: row.jewelCount,
          isDialogWatched: row.isDialogWatched ? 1 : 0,
          isStoryWatched: row.isStoryWatched ? 1 : 0,
          isBossWatched: row.isBossWatched ? 1 : 0,
          isClear: row.isClear ? 1 : 0,
          isEndingWatched: row.isEndingWatched ? 1 : 0,
          gaugeId: row.gaugeId,
          gaugeNum: row.gaugeNum,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ongeki', 'progress'] })
      setMemoryEdit(null)
      toast.success(bi('回忆章节已保存', 'Memory chapter saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const data = progressQuery.data

  if (progressQuery.isLoading) return <PageSkeleton />

  return (
    <div className="space-y-4">
      {!embedded ? (
        <PageHeader
          title={bi('O.N.G.E.K.I. 章节与剧情进度', 'O.N.G.E.K.I. Story Progress')}
          badge={<Badge tone="neutral" mono>SDDT</Badge>}
        />
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as 'chapters' | 'stories' | 'memory')}>
        <TabList>
          <Tab value="chapters" badge={data?.chapters.length ?? 0}>
            <Layers className="h-3.5 w-3.5" />
            {bi('章节', 'Chapters')}
          </Tab>
          <Tab value="stories" badge={data?.stories.length ?? 0}>
            <BookOpen className="h-3.5 w-3.5" />
            {bi('主线剧情', 'Stories')}
          </Tab>
          <Tab value="memory" badge={data?.memoryChapters.length ?? 0}>
            <Sparkles className="h-3.5 w-3.5" />
            {bi('回忆章节', 'Memory Chapters')}
          </Tab>
        </TabList>

        {/* Chapters */}
        <TabPanel value="chapters" className="space-y-4">
          <SectionHeader
            title={bi('普通章节进度', 'Chapter Progress')}
            action={
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  setChapterEdit({ chapterId: 1001, jewelCount: 0, isStoryWatched: true, isClear: true })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {bi('新增章节', 'Add Chapter')}
              </Button>
            }
          />
          {(data?.chapters ?? []).length === 0 ? (
            <EmptyState title={bi('暂无章节数据', 'No chapter records')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Chapter ID</TableHeader>
                  <TableHeader className="text-right">{bi('宝石数', 'Jewels')}</TableHeader>
                  <TableHeader>{bi('剧情已看', 'Story')}</TableHeader>
                  <TableHeader>{bi('已通关', 'Clear')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.chapters ?? []).map((row) => (
                  <TableRow key={row.chapterId}>
                    <TableCell className="font-mono font-semibold">#{row.chapterId}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{fmtNumber(row.jewelCount)}</TableCell>
                    <TableCell>
                      <Badge tone={row.isStoryWatched ? 'success' : 'neutral'}>
                        {row.isStoryWatched ? bi('已观看', 'Watched') : bi('未观看', 'Unwatched')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge tone={row.isClear ? 'success' : 'neutral'}>
                        {row.isClear ? 'CLEAR' : '—'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="outline" onClick={() => setChapterEdit({ ...row })}>
                        {t('common.edit')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabPanel>

        {/* Stories */}
        <TabPanel value="stories" className="space-y-4">
          <SectionHeader
            title={bi('主线剧情进度', 'Story Progress')}
            action={
              <Button
                size="sm"
                variant="primary"
                onClick={() => setStoryEdit({ storyId: 1, lastChapterId: 1001, jewelCount: 0 })}
              >
                <Plus className="h-3.5 w-3.5" />
                {bi('新增剧情', 'Add Story')}
              </Button>
            }
          />
          {(data?.stories ?? []).length === 0 ? (
            <EmptyState title={bi('暂无剧情数据', 'No story records')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Story ID</TableHeader>
                  <TableHeader className="text-right">Last Chapter ID</TableHeader>
                  <TableHeader className="text-right">{bi('宝石数', 'Jewels')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.stories ?? []).map((row) => (
                  <TableRow key={row.storyId}>
                    <TableCell className="font-mono font-semibold">#{row.storyId}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">#{row.lastChapterId}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{fmtNumber(row.jewelCount)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="outline" onClick={() => setStoryEdit({ ...row })}>
                        {t('common.edit')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabPanel>

        {/* Memory Chapters */}
        <TabPanel value="memory" className="space-y-4">
          <SectionHeader
            title={bi('回忆章节进度', 'Memory Chapters')}
            action={
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  setMemoryEdit({
                    chapterId: 70001,
                    jewelCount: 0,
                    isDialogWatched: true,
                    isStoryWatched: true,
                    isBossWatched: true,
                    isClear: true,
                    isEndingWatched: true,
                    gaugeId: 1,
                    gaugeNum: 0,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                {bi('新增回忆章节', 'Add Memory Chapter')}
              </Button>
            }
          />
          {(data?.memoryChapters ?? []).length === 0 ? (
            <EmptyState title={bi('暂无回忆章节数据', 'No memory chapter records')} />
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Chapter ID</TableHeader>
                  <TableHeader className="text-right">{bi('宝石', 'Jewels')}</TableHeader>
                  <TableHeader className="text-right">Gauge</TableHeader>
                  <TableHeader>{bi('进度标记', 'Flags')}</TableHeader>
                  <TableHeader className="text-right">{t('common.actions')}</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.memoryChapters ?? []).map((row) => (
                  <TableRow key={row.chapterId}>
                    <TableCell className="font-mono font-semibold">#{row.chapterId}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{fmtNumber(row.jewelCount)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-fg-muted">
                      #{row.gaugeId} ({row.gaugeNum})
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {row.isClear ? <Badge tone="success" mono>CLEAR</Badge> : null}
                        {row.isStoryWatched ? <Badge tone="neutral" mono>STORY</Badge> : null}
                        {row.isBossWatched ? <Badge tone="neutral" mono>BOSS</Badge> : null}
                        {row.isEndingWatched ? <Badge tone="info" mono>END</Badge> : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="xs" variant="outline" onClick={() => setMemoryEdit({ ...row })}>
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

      {/* Chapter Edit Dialog */}
      <Dialog
        open={chapterEdit != null}
        onClose={() => setChapterEdit(null)}
        title={bi('编辑章节进度', 'Edit Chapter')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setChapterEdit(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={chapterMut.isPending}
              onClick={() => chapterEdit && chapterMut.mutate(chapterEdit)}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        {chapterEdit ? (
          <div className="space-y-3">
            <Field label="Chapter ID">
              <Input
                type="number"
                className="font-mono"
                value={chapterEdit.chapterId}
                onChange={(e) => setChapterEdit({ ...chapterEdit, chapterId: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label={bi('宝石数', 'Jewel Count')}>
              <Input
                type="number"
                className="font-mono"
                value={chapterEdit.jewelCount}
                onChange={(e) => setChapterEdit({ ...chapterEdit, jewelCount: Number(e.target.value) || 0 })}
              />
            </Field>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-fg-muted">{bi('剧情已观看', 'Story Watched')}</span>
              <Switch
                checked={chapterEdit.isStoryWatched}
                onCheckedChange={(v) => setChapterEdit({ ...chapterEdit, isStoryWatched: v })}
              label={bi('剧情已观看', 'Story Watched')} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-fg-muted">{bi('章节已通关', 'Chapter Clear')}</span>
              <Switch
                checked={chapterEdit.isClear}
                onCheckedChange={(v) => setChapterEdit({ ...chapterEdit, isClear: v })}
              label={bi('章节已通关', 'Chapter Clear')} />
            </div>
          </div>
        ) : null}
      </Dialog>

      {/* Story Edit Dialog */}
      <Dialog
        open={storyEdit != null}
        onClose={() => setStoryEdit(null)}
        title={bi('编辑主线剧情', 'Edit Story')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setStoryEdit(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={storyMut.isPending}
              onClick={() => storyEdit && storyMut.mutate(storyEdit)}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        {storyEdit ? (
          <div className="space-y-3">
            <Field label="Story ID">
              <Input
                type="number"
                className="font-mono"
                value={storyEdit.storyId}
                onChange={(e) => setStoryEdit({ ...storyEdit, storyId: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="Last Chapter ID">
              <Input
                type="number"
                className="font-mono"
                value={storyEdit.lastChapterId}
                onChange={(e) => setStoryEdit({ ...storyEdit, lastChapterId: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label={bi('宝石数', 'Jewel Count')}>
              <Input
                type="number"
                className="font-mono"
                value={storyEdit.jewelCount}
                onChange={(e) => setStoryEdit({ ...storyEdit, jewelCount: Number(e.target.value) || 0 })}
              />
            </Field>
          </div>
        ) : null}
      </Dialog>

      {/* Memory Chapter Edit Dialog */}
      <Dialog
        open={memoryEdit != null}
        onClose={() => setMemoryEdit(null)}
        title={bi('编辑回忆章节', 'Edit Memory Chapter')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setMemoryEdit(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={memoryMut.isPending}
              onClick={() => memoryEdit && memoryMut.mutate(memoryEdit)}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        {memoryEdit ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Chapter ID">
                <Input
                  type="number"
                  className="font-mono"
                  value={memoryEdit.chapterId}
                  onChange={(e) => setMemoryEdit({ ...memoryEdit, chapterId: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label={bi('宝石数', 'Jewels')}>
                <Input
                  type="number"
                  className="font-mono"
                  value={memoryEdit.jewelCount}
                  onChange={(e) => setMemoryEdit({ ...memoryEdit, jewelCount: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Gauge ID">
                <Input
                  type="number"
                  className="font-mono"
                  value={memoryEdit.gaugeId}
                  onChange={(e) => setMemoryEdit({ ...memoryEdit, gaugeId: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Gauge Num">
                <Input
                  type="number"
                  className="font-mono"
                  value={memoryEdit.gaugeNum}
                  onChange={(e) => setMemoryEdit({ ...memoryEdit, gaugeNum: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>
            {(
              [
                ['isDialogWatched', bi('对话已看', 'Dialog Watched')],
                ['isStoryWatched', bi('剧情已看', 'Story Watched')],
                ['isBossWatched', bi('Boss 已看', 'Boss Watched')],
                ['isClear', bi('已通关', 'Clear')],
                ['isEndingWatched', bi('结局已看', 'Ending Watched')],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between">
                <span className="text-xs font-medium text-fg-muted">{label}</span>
                <Switch
                  checked={memoryEdit[key]}
                  onCheckedChange={(v) => setMemoryEdit({ ...memoryEdit, [key]: v })}
                label={label} />
              </div>
            ))}
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}
