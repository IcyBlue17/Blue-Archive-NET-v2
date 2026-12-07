/* eslint-disable react-refresh/only-export-components -- small hooks / helpers live next to the components that use them */
import { useRef, useState } from 'react'
import { Check, ImagePlus, Palette, X } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { GAME_MAP } from '@/lib/config'
import { cn } from '@/lib/cn'
import { useI18n } from '@/lib/i18n'
import { Button, Field, Input, Sheet, Textarea, toast } from '@/components/ui'
import {
  ACCENT_PRESETS,
  BANNER_MAX_BYTES,
  bannerBackground,
  SECTION_IDS,
  type ProfileCustomization,
  type SectionId,
} from './customization'
import { VisibilityPicker } from './ProfileSection'

export function useSectionTitles(): Record<SectionId, string> {
  const { bi } = useI18n()
  return {
    stats: bi('数据概览', 'Overview'),
    records: bi('个人纪录', 'Personal records'),
    pinned: bi('置顶成绩', 'Pinned scores'),
    trend: bi('Rating 走势', 'Rating trend'),
    heatmap: bi('游玩热力图', 'Activity'),
    best: bi('最好成绩', 'Best scores'),
    completion: bi('各等级完成度', 'Completion by level'),
    timeline: bi('最近游玩', 'Recent activity'),
  }
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h4 className="text-xs font-semibold text-fg">{children}</h4>
}

export function CustomizeSheet({
  open,
  onClose,
  value,
  onSave,
  saving,
  game,
  catalog,
  fallbackAbout,
}: {
  open: boolean
  onClose: () => void
  value: ProfileCustomization
  onSave: (next: ProfileCustomization) => Promise<unknown>
  saving: boolean
  game: GameId
  catalog: Record<string, MusicMeta> | undefined
  fallbackAbout?: string | null
}) {
  const { bi } = useI18n()
  const [draft, setDraft] = useState(value)
  const fileRef = useRef<HTMLInputElement>(null)
  const titles = useSectionTitles()
  const gameAccent = GAME_MAP[game]?.accent ?? '#0ea5e9'
  const accent = draft.accent ?? gameAccent

  const patch = (p: Partial<ProfileCustomization>) => setDraft((d) => ({ ...d, ...p }))

  const onPickFile = (file: File | undefined) => {
    if (!file) return
    if (file.size > BANNER_MAX_BYTES) {
      toast.error(bi('图片太大，请选 1.5 MB 以内的图片', 'Image too large (max 1.5 MB)'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => patch({ banner: 'image', bannerImage: String(reader.result) })
    reader.readAsDataURL(file)
  }

  const save = async () => {
    try {
      await onSave({ ...draft, about: draft.about.slice(0, 300) })
      toast.success(bi('主页已更新', 'Profile updated'))
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : bi('保存失败', 'Save failed'))
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      width="lg"
      title={bi('自定义主页', 'Customize profile', 'プロフィールをカスタマイズ')}
      subtitle={bi(`置顶成绩按游戏分开保存（当前：${GAME_MAP[game]?.name}）`, `Pins are saved per game (now: ${GAME_MAP[game]?.name})`)}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {bi('取消', 'Cancel')}
          </Button>
          <Button variant="primary" size="sm" loading={saving} onClick={save}>
            {bi('保存', 'Save')}
          </Button>
        </>
      }
    >
      <div className="space-y-7">
        {/* Banner */}
        <section className="space-y-3">
          <SubHeading>{bi('横幅', 'Banner')}</SubHeading>
          <div className="h-20 rounded-lg border border-border" style={{ background: bannerBackground(draft, accent) }} />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => patch({ banner: 'plain', bannerImage: undefined })}
              className={cn(
                'flex h-10 items-center justify-center gap-1.5 rounded-md border text-xs cursor-pointer',
                draft.banner === 'plain' ? 'border-fg text-fg ring-2 ring-fg/20' : 'border-border text-fg-muted hover:text-fg',
              )}
            >
              <Palette className="h-3.5 w-3.5" />
              {bi('主题色', 'Theme colour')}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                'flex h-10 items-center justify-center gap-1.5 rounded-md border text-xs cursor-pointer',
                draft.banner === 'image' ? 'border-fg text-fg ring-2 ring-fg/20' : 'border-border text-fg-muted hover:text-fg',
              )}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {bi('上传图片', 'Upload image')}
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => onPickFile(e.target.files?.[0])}
          />
          <Field label={bi('或填图片链接', 'Or an image URL')} htmlFor="banner-url">
            <Input
              id="banner-url"
              placeholder="https://…"
              value={draft.banner === 'image' && !draft.bannerImage?.startsWith('data:') ? (draft.bannerImage ?? '') : ''}
              onChange={(e) => patch(e.target.value ? { banner: 'image', bannerImage: e.target.value } : { banner: 'plain', bannerImage: undefined })}
            />
          </Field>
        </section>

        {/* Accent */}
        <section className="space-y-3">
          <SubHeading>{bi('主题色', 'Theme colour')}</SubHeading>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => patch({ accent: null })}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs cursor-pointer',
                draft.accent == null ? 'border-fg text-fg' : 'border-border text-fg-muted',
              )}
            >
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: gameAccent }} />
              {bi('跟随游戏', 'Game colour')}
            </button>
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => patch({ accent: c })}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border cursor-pointer"
                style={{ background: c }}
              >
                {draft.accent === c ? <Check className="h-4 w-4 text-white" /> : null}
              </button>
            ))}
            <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-border-strong text-[10px] text-fg-muted" title={bi('自定义', 'Custom')}>
              +
              <input
                type="color"
                value={accent}
                onChange={(e) => patch({ accent: e.target.value })}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </section>

        {/* About */}
        <section className="space-y-2">
          <SubHeading>{bi('简介', 'About')}</SubHeading>
          <Textarea
            value={draft.about}
            maxLength={300}
            rows={3}
            placeholder={fallbackAbout || bi('介绍一下自己：常去的机厅、主力曲目、目标……', 'A few words about you')}
            onChange={(e) => patch({ about: e.target.value })}
          />
          <p className="text-right text-[11px] text-fg-subtle tabular-nums">{draft.about.length}/300</p>
        </section>

        {/* Pins */}
        <section className="space-y-2">
          <SubHeading>{bi('置顶成绩', 'Pinned scores')}</SubHeading>
          {(draft.pinned[game] ?? []).length === 0 ? (
            <p className="text-xs text-fg-subtle">{bi('在「最好成绩」卡片上点图钉来置顶，最多 4 张。', 'Pin up to 4 from the Best scores wall.')}</p>
          ) : (
            <ul className="space-y-1">
              {(draft.pinned[game] ?? []).map((p) => (
                <li key={`${p.musicId}:${p.level}`} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs">
                  <span className="truncate">{catalog?.[String(p.musicId)]?.name ?? `#${p.musicId}`}</span>
                  <button
                    type="button"
                    aria-label={bi('取消置顶', 'Unpin')}
                    onClick={() =>
                      patch({
                        pinned: {
                          ...draft.pinned,
                          [game]: (draft.pinned[game] ?? []).filter((x) => !(x.musicId === p.musicId && x.level === p.level)),
                        },
                      })
                    }
                    className="rounded p-0.5 text-fg-subtle hover:text-fg cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Privacy */}
        <section className="space-y-2">
          <SubHeading>{bi('板块可见范围', 'Section visibility')}</SubHeading>
          <p className="text-[11px] text-fg-subtle">
            {bi('公开：所有人可见；仅自己：只有登录的你能看到；隐藏：谁都不显示。', 'Public: everyone. Only me: just you. Hidden: nobody.')}
          </p>
          <ul className="divide-y divide-border rounded-md border border-border">
            {SECTION_IDS.map((id) => (
              <li key={id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate text-xs text-fg">{titles[id]}</span>
                <VisibilityPicker
                  value={draft.visibility[id]}
                  onChange={(v) => patch({ visibility: { ...draft.visibility, [id]: v } })}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Sheet>
  )
}
