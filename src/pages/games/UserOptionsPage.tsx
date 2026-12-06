import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { apiV2 } from '@/api/client'
import { useI18n } from '@/lib/i18n'
import { Button, EmptyState, Input, PageSkeleton, toast } from '@/components/ui'
import { getErrMessage } from './shared'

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
    queryFn: () => apiV2<OptionRow | null>(`/api/v2/game/${game}/user-option`),
  })

  const setMut = useMutation({
    mutationFn: ({ field, value }: { field: string; value: number }) =>
      apiV2(`/api/v2/game/${game}/user-option-set`, { form: { field, value } }),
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

  return (
    <div className="space-y-3 max-w-2xl">
      <p className="text-xs text-fg-subtle">
        {bi(
          '这些是游戏内的玩家设置（与机台上「设置」菜单一致），下次刷卡登录生效。数值含义以游戏为准。',
          'These are your in-game player options (same as the cabinet menu). Changes apply on your next login.',
        )}
      </p>
      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
        {fields.map(([key, raw]) => {
          const saved = typeof raw === 'boolean' ? (raw ? '1' : '0') : String(raw)
          const draft = drafts[key] ?? saved
          const dirty = draft !== saved
          const label = LABELS[key]
          const inputId = `uo-${game}-${key}`
          return (
            <form
              key={key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
              onSubmit={(e) => {
                e.preventDefault()
                const n = Number(draft)
                if (!dirty || !Number.isInteger(n)) return
                setMut.mutate({ field: key, value: n })
              }}
            >
              <label htmlFor={inputId} className="min-w-0 flex-1">
                <span className="block text-sm text-fg">{label ? bi(label[0], label[1]) : key}</span>
                {label ? <span className="block font-mono text-[11px] text-fg-subtle">{key}</span> : null}
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  id={inputId}
                  type="number"
                  step={1}
                  className="h-8 w-28 font-mono text-xs"
                  value={draft}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                />
                <Button
                  type="submit"
                  size="xs"
                  variant={dirty ? 'primary' : 'outline'}
                  disabled={!dirty}
                  loading={setMut.isPending && setMut.variables?.field === key}
                >
                  {t('common.save')}
                </Button>
              </div>
            </form>
          )
        })}
      </div>
    </div>
  )
}
