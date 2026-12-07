import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { apiSdx } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { Button, EmptyState, Input, PageSkeleton, SectionHeader, Select, Switch, toast } from '@/components/ui'
import { getErrMessage } from './shared'
import { CHU3_OPTION_FIELDS, CHU3_OPTION_GROUPS } from './chu3UserOption'

type OptionGame = 'chu3' | 'mai2' | 'ongeki'
type OptionRow = Record<string, unknown>

/** Keys that identify the row instead of being an option. */
const HIDDEN_KEYS = new Set(['id', 'user', 'userId', 'userID'])

/** Readable names for the common in-game options; anything else shows its raw key. */
const LABELS: Record<string, [string, string]> = {
  speed: ['音符速度', 'Note speed'],
  speed_120: ['音符速度（120）', 'Note speed (120)'],
  speed120: ['音符速度（120）', 'Note speed (120)'],
  playTimingOffset: ['游玩判定偏移', 'Play timing offset'],
  judgeTimingOffset: ['判定时机偏移', 'Judge timing offset'],
  fieldColor: ['轨道颜色', 'Field color'],
  fieldWallPosition: ['墙壁位置', 'Wall position'],
  guideSound: ['引导音', 'Guide sound'],
  soundEffect: ['打击音效', 'Sound effect'],
  guideLine: ['引导线', 'Guide line'],
  judgePos: ['判定显示位置', 'Judge position'],
  headphone: ['耳机音量', 'Headphone volume'],
  mirrorFumen: ['镜像谱面', 'Mirror chart'],
  notesThickness: ['音符厚度', 'Note thickness'],
  hardJudge: ['严格判定', 'Hard judge'],
  privacy: ['隐私', 'Privacy'],
  matching: ['全国对战匹配', 'Matching'],
  noteSpeed: ['音符速度', 'Note speed'],
  touchSpeed: ['TOUCH 速度', 'Touch speed'],
  slideSpeed: ['SLIDE 速度', 'Slide speed'],
  judgeTiming: ['判定时机', 'Judge timing'],
  adjustTiming: ['画面调整', 'Adjust timing'],
  mirrorMode: ['镜像模式', 'Mirror mode'],
  dispJudge: ['判定显示', 'Judge display'],
  headPhoneVolume: ['耳机音量', 'Headphone volume'],
  optionKind: ['选项类型', 'Option kind'],
  noteSize: ['音符大小', 'Note size'],
  outlineDesign: ['轮廓样式', 'Outline design'],
  starType: ['星星类型', 'Star type'],
  trackSkip: ['跳过曲目', 'Track skip'],
}

export function UserOptionsPage({ game }: { game: OptionGame }) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const queryKey = [game, 'user-option']

  const query = useQuery({
    queryKey,
    // 204 (no options saved yet) reads as null.
    queryFn: async () => (await apiSdx<OptionRow | undefined>(`/api/sdx/game/${game}/options`)) ?? null,
  })

  const setMut = useMutation({
    mutationFn: ({ field, value }: { field: string; value: number }) =>
      apiSdx<OptionRow>(`/api/sdx/game/${game}/options`, { method: 'PATCH', body: { [field]: value } }),
    onSuccess: (_res, { field }) => {
      void qc.invalidateQueries({ queryKey })
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
      toast.success(bi('已保存', 'Saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  if (query.isLoading) return <PageSkeleton />

  const row = query.data && typeof query.data === 'object' ? query.data : null
  const fields = row
    ? Object.entries(row).filter(([k, v]) => !HIDDEN_KEYS.has(k) && (typeof v === 'number' || typeof v === 'boolean'))
    : []

  if (fields.length === 0) {
    return (
      <EmptyState
        icon={<SlidersHorizontal className="h-5 w-5" />}
        title={bi('还没有游戏内设置', 'No in-game options yet')}
        description={bi('先在机台上玩一局，游戏会创建设置记录。', 'Play one credit first; the game creates the options record.')}
      />
    )
  }

  const specs = new Map((game === 'chu3' ? CHU3_OPTION_FIELDS : []).map((f) => [f.key, f]))
  const sections: Array<{ id: string; title?: string; items: Array<[string, unknown]> }> = []
  if (specs.size > 0) {
    for (const [gid, zh, en] of CHU3_OPTION_GROUPS) {
      const items = fields.filter(([k]) => (specs.get(k)?.group ?? 'extra') === gid)
      if (items.length > 0) sections.push({ id: gid, title: bi(zh, en), items })
    }
  } else {
    sections.push({ id: 'all', items: fields })
  }

  const save = (field: string, value: number) => setMut.mutate({ field, value })

  return (
    <div className="space-y-5 max-w-2xl">
      <p className="text-xs text-fg-subtle">
        {bi(
          '这些是机台上的游玩选项，下次刷卡登录生效。CHUNITHM 若用的是预设选项档，改任意一项后请把「选项档」切到自定义。',
          'These are your in-game options; changes apply on your next login. On CHUNITHM, switch "Option set" to Custom so single options stick.',
        )}
      </p>
      {sections.map((sec) => (
        <section key={sec.id} className="space-y-2">
          {sec.title ? <SectionHeader title={sec.title} /> : null}
          <div className="divide-y divide-border rounded-lg border border-border bg-surface">
            {sec.items.map(([key, raw]) => {
              const spec = specs.get(key)
              const savedNum = typeof raw === 'boolean' ? (raw ? 1 : 0) : Number(raw)
              const saved = String(savedNum)
              const draft = drafts[key] ?? saved
              const dirty = draft !== saved
              const fallback = LABELS[key]
              const label = spec ? bi(spec.name[0], spec.name[1]) : fallback ? bi(fallback[0], fallback[1]) : key
              const inputId = `uo-${game}-${key}`
              const busy = setMut.isPending && setMut.variables?.field === key
              let control: ReactNode
              if (spec?.control === 'switch') {
                control = (
                  <Switch id={inputId} label={label} checked={savedNum !== 0} disabled={setMut.isPending} onCheckedChange={(v) => save(key, v ? 1 : 0)} />
                )
              } else if (spec?.control === 'select' && spec.choices) {
                const opts = spec.choices.map(([zh, en], i) => ({ value: String(i), label: bi(zh, en) }))
                if (savedNum >= opts.length || savedNum < 0) opts.push({ value: saved, label: saved })
                control = (
                  <div className="w-40">
                    <Select id={inputId} className="h-8 text-xs" value={saved} disabled={setMut.isPending} onChange={(e) => save(key, Number(e.target.value))} options={opts} />
                  </div>
                )
              } else {
                const n = Number(draft)
                control = (
                  <form
                    className="flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (dirty && Number.isInteger(n)) save(key, n)
                    }}
                  >
                    {spec?.control === 'range' ? (
                      <input
                        type="range"
                        aria-label={label}
                        className="w-32 accent-accent"
                        min={Math.min(spec.min ?? 0, n)}
                        max={Math.max(spec.max ?? 0, n)}
                        value={Number.isFinite(n) ? n : 0}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                      />
                    ) : null}
                    {spec?.format && Number.isFinite(n) ? (
                      <span className="w-14 text-right font-mono text-xs tabular-nums text-fg-muted">{spec.format(n)}</span>
                    ) : null}
                    <Input
                      id={inputId}
                      type="number"
                      step={1}
                      className="h-8 w-20 font-mono text-xs"
                      value={draft}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                    />
                    <Button type="submit" size="xs" variant={dirty ? 'primary' : 'outline'} disabled={!dirty} loading={busy}>
                      {t('common.save')}
                    </Button>
                  </form>
                )
              }
              return (
                <div key={key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                  <label htmlFor={inputId} className="min-w-0 flex-1">
                    <span className="block text-sm text-fg">{label}</span>
                    {label !== key ? <span className="block font-mono text-[11px] text-fg-subtle">{key}</span> : null}
                  </label>
                  {control}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
