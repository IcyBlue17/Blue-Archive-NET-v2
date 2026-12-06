/* eslint-disable react-refresh/only-export-components -- small hooks / helpers live next to the components that use them */
import { useMemo, useRef, useState } from 'react'
import { Check, ImagePlus, Search, X } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { GAME_MAP } from '@/lib/config'
import { cn } from '@/lib/cn'
import { useI18n } from '@/lib/i18n'
import { Button, Field, Input, Select, Sheet, Textarea, toast } from '@/components/ui'
import {
  ACCENT_PRESETS,
  BANNER_MAX_BYTES,
  BANNER_PRESETS,
  bannerBackground,
  MAX_FAVORITE_SONGS,
  SECTION_IDS,
  type ProfileCustomization,
  type SectionId,
} from './customization'
import { VisibilityPicker } from './ProfileSection'
import type { CollectibleResolver } from './collectibles'

export function useSectionTitles(): Record<SectionId, string> {
  const { bi } = useI18n()
  return {
    stats: bi('数据概览', 'Overview'),
    showcase: bi('名片（名牌、称号、角色、喜欢的曲目）', 'Showcase'),
    pinned: bi('置顶成绩', 'Pinned scores'),
    records: bi('个人纪录', 'Personal records'),
    trend: bi('Rating 走势', 'Rating trend'),
    best: bi('最好成绩', 'Best scores'),
    completion: bi('各等级完成度', 'Completion by level'),
    heatmap: bi('游玩热力图', 'Activity'),
    timeline: bi('最近游玩', 'Recent activity'),
    top: bi('最常玩（曲目、店铺）', 'Most played'),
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
  collectibles,
  fallbackAbout,
}: {
  open: boolean
  onClose: () => void
  value: ProfileCustomization
  onSave: (next: ProfileCustomization) => Promise<unknown>
  saving: boolean
  game: GameId
  catalog: Record<string, MusicMeta> | undefined
  collectibles: CollectibleResolver
  fallbackAbout?: string | null
}) {
  const { bi, locale } = useI18n()
  const [draft, setDraft] = useState(value)
  const [songQuery, setSongQuery] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const titles = useSectionTitles()
  const gameAccent = GAME_MAP[game]?.accent ?? '#0ea5e9'
  const accent = draft.accent ?? gameAccent
  const favSongs = draft.favoriteSongs[game] ?? []

  const songResults = useMemo(() => {
    const q = songQuery.trim().toLowerCase()
    if (!q) return []
    return Object.values(catalog ?? {})
      .filter((m) => m.name.toLowerCase().includes(q) || (m.artist ?? '').toLowerCase().includes(q))
      .slice(0, 8)
  }, [songQuery, catalog])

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
      subtitle={bi(`曲目、角色和置顶按游戏分开保存（当前：${GAME_MAP[game]?.name}）`, `Songs, character and pins are per game (now: ${GAME_MAP[game]?.name})`)}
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
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {Object.entries(BANNER_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => patch({ banner: key })}
                className={cn(
                  'relative h-12 overflow-hidden rounded-md border text-[10px] font-medium text-white cursor-pointer',
                  draft.banner === key ? 'border-fg ring-2 ring-fg/20' : 'border-border',
                )}
                style={{ background: preset.css.replaceAll('{a}', accent) }}
              >
                <span className="absolute inset-x-0 bottom-0 bg-black/35 py-0.5">{locale === 'zh' ? preset.zh : preset.en}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                'flex h-12 flex-col items-center justify-center gap-0.5 rounded-md border border-dashed text-[10px] text-fg-muted cursor-pointer hover:text-fg',
                draft.banner === 'image' ? 'border-fg ring-2 ring-fg/20' : 'border-border-strong',
              )}
            >
              <ImagePlus className="h-4 w-4" />
              {bi('上传图片', 'Upload')}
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
              onChange={(e) => patch({ banner: e.target.value ? 'image' : 'aurora', bannerImage: e.target.value })}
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

        {/* Favourite songs */}
        <section className="space-y-2.5">
          <SubHeading>
            {bi('喜欢的曲目', 'Favourite songs')}{' '}
            <span className="font-normal text-fg-subtle">
              {favSongs.length}/{MAX_FAVORITE_SONGS}
            </span>
          </SubHeading>
          {favSongs.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {favSongs.map((id) => (
                <span key={id} className="inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-surface-subtle py-0.5 pl-2.5 pr-1 text-xs">
                  <span className="truncate">{catalog?.[String(id)]?.name ?? `#${id}`}</span>
                  <button
                    type="button"
                    aria-label={bi('移除', 'Remove')}
                    onClick={() => patch({ favoriteSongs: { ...draft.favoriteSongs, [game]: favSongs.filter((x) => x !== id) } })}
                    className="rounded-full p-0.5 text-fg-subtle hover:text-fg cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
            <Input
              className="pl-8"
              placeholder={bi('搜索曲名或艺术家', 'Search songs')}
              value={songQuery}
              disabled={favSongs.length >= MAX_FAVORITE_SONGS}
              onChange={(e) => setSongQuery(e.target.value)}
            />
          </div>
          {songResults.length > 0 ? (
            <ul className="divide-y divide-border rounded-md border border-border">
              {songResults.map((m) => {
                const picked = favSongs.includes(m.id)
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      disabled={picked}
                      onClick={() => {
                        patch({ favoriteSongs: { ...draft.favoriteSongs, [game]: [...favSongs, m.id].slice(0, MAX_FAVORITE_SONGS) } })
                        setSongQuery('')
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-surface-subtle disabled:opacity-50 cursor-pointer"
                    >
                      <span className="truncate">
                        {m.name} <span className="text-fg-subtle">· {m.artist}</span>
                      </span>
                      {picked ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </section>

        {/* Favourite character */}
        {collectibles.characters.length > 0 ? (
          <section className="space-y-2">
            <SubHeading>{bi('喜欢的角色', 'Favourite character')}</SubHeading>
            <Select
              value={String(draft.favoriteCharacter[game] ?? '')}
              onChange={(e) =>
                patch({
                  favoriteCharacter: {
                    ...draft.favoriteCharacter,
                    [game]: e.target.value ? Number(e.target.value) : undefined,
                  },
                })
              }
              options={[{ value: '', label: bi('不展示', 'None') }, ...collectibles.characters.map((c) => ({ value: String(c.id), label: c.name }))]}
            />
          </section>
        ) : null}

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
