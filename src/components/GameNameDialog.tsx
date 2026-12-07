import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Save } from 'lucide-react'
import { apiSdx } from '@/api/client'
import { GAME_MAP, type GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { Badge, Button, Dialog, Input, toast } from '@/components/ui'

const MAX_SEGA_USERNAME_LENGTH = 8

const SEGA_SPECIAL_SYMBOLS = [
  '．', '・', '：', '；', '？', '！', '～', '／',
  '＋', '－', '×', '÷', '＝', '♂', '♀', '∀',
  '＃', '＆', '＊', '＠', '☆', '○', '◎', '◇',
  '□', '△', '▽', '♪', '†', '‡', 'Σ', 'α',
  'β', 'γ', 'θ', 'φ', 'ψ', 'ω', 'Д', 'ё',
] as const

function normalizeGameUsername(game: GameId, raw: string): string {
  if (game === 'wacca') {
    return Array.from(raw).slice(0, MAX_SEGA_USERNAME_LENGTH).join('')
  }
  const fullWidth = Array.from(raw)
    .map((ch) => {
      if (ch === ' ') return '　'
      const code = ch.charCodeAt(0)
      if (code >= 33 && code <= 126) return String.fromCharCode(code + 65248)
      return ch
    })
    .join('')
  return Array.from(fullWidth).slice(0, MAX_SEGA_USERNAME_LENGTH).join('')
}

export function GameNameButton({
  game,
  currentName,
}: {
  game: GameId
  currentName?: string
}) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')

  const isSega = game !== 'wacca'
  const meta = GAME_MAP[game]
  const charCount = Array.from(value).length

  const renameMut = useMutation({
    mutationFn: (newName: string) =>
      apiSdx<{ name: string }>(`/api/sdx/game/${game}/name`, {
        method: 'PUT',
        body: { name: newName },
      }),
    onSuccess: (res) => {
      setOpen(false)
      void qc.invalidateQueries({ queryKey: ['game', game, 'summary'] })
      void qc.invalidateQueries({ queryKey: ['user-box', game] })
      void qc.invalidateQueries({ queryKey: ['game', game, 'ranking'] })
      toast.success(
        bi(
          `游戏名已修改为 ${res?.name ?? value}`,
          `In-game name updated to ${res?.name ?? value}`,
        ),
      )
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : bi('修改游戏名失败', 'Failed to rename'))
    },
  })

  const handleOpen = () => {
    setValue(normalizeGameUsername(game, currentName ?? ''))
    setOpen(true)
  }

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault()
    const next = normalizeGameUsername(game, value).trim()
    if (!next) {
      toast.error(bi('请输入新的游戏名', 'Please enter a new name'))
      return
    }
    renameMut.mutate(next)
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title={bi('修改游戏内玩家名', 'Change in-game player name')}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg hover:bg-surface-subtle hover:border-border-strong transition-colors cursor-pointer"
      >
        <span className="max-w-[120px] truncate">{currentName || bi('未设置名称', 'No Name')}</span>
        <Pencil className="h-3 w-3 text-fg-muted shrink-0" />
        <span className="text-[11px] text-fg-muted">{bi('改名', 'Rename')}</span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={bi(`修改 ${meta.name} 游戏名`, `Rename ${meta.name} Player`)}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={renameMut.isPending}
              disabled={charCount === 0}
              onClick={() => handleSubmit()}
            >
              <Save className="h-3.5 w-3.5" />
              {bi('保存名称', 'Save Name')}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-fg">
                {bi('游戏内名称', 'In-game Name')}
              </span>
              <Badge tone={charCount >= MAX_SEGA_USERNAME_LENGTH ? 'warning' : 'neutral'} mono>
                {charCount} / {MAX_SEGA_USERNAME_LENGTH}
              </Badge>
            </div>
            <Input
              value={value}
              maxLength={MAX_SEGA_USERNAME_LENGTH}
              onChange={(e) => setValue(normalizeGameUsername(game, e.target.value))}
              placeholder={bi('输入最多 8 个字符...', 'Up to 8 characters...')}
              autoFocus
            />
            {isSega ? (
              <p className="text-[11px] text-fg-subtle">
                {bi(
                  'SEGA 机台自动转换为全角字符，最多 8 字。可点选下方机台支持的特殊符号。',
                  'Automatically converted to full-width characters (max 8). Tap below for cabinet symbols.',
                )}
              </p>
            ) : null}
          </div>

          {isSega ? (
            <div className="grid grid-cols-8 gap-1.5">
              {SEGA_SPECIAL_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  disabled={charCount >= MAX_SEGA_USERNAME_LENGTH}
                  onClick={() => setValue((prev) => normalizeGameUsername(game, prev + sym))}
                  className="flex h-8 items-center justify-center rounded-md border border-border bg-surface-subtle/50 text-sm text-fg hover:bg-surface-subtle hover:border-border-strong disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {sym}
                </button>
              ))}
            </div>
          ) : null}
        </form>
      </Dialog>
    </>
  )
}
