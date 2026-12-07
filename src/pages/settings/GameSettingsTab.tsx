import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, SlidersHorizontal } from 'lucide-react'
import { apiSdx, ApiError } from '@/api/client'
import type { GameOption } from '@/api/types'
import { Link } from 'react-router-dom'
import { GAMES, siteConfig, type GameId } from '@/lib/config'
import { gameSectionPath } from '@/lib/gameSections'
import { GameIcon } from '@/components/GameIcon'
import { useI18n } from '@/lib/i18n'
import { Button, EmptyState, Input, PageSkeleton, SectionHeader, Select, Switch, toast } from '@/components/ui'

type Bi = (zh: string, en: string, ja?: string) => string

/** Shown under every unlock-style switch. */
const UNLOCK_NOTE = ['- 不推荐使用', '- Not recommended'] as const

function unlockSetting(zh: string, en: string): [string, string, string, string] {
  return [zh, en, UNLOCK_NOTE[0], UNLOCK_NOTE[1]]
}

/** Readable names for the AquaDX `/settings/get` keys (SettingsApi.kt). Unknown keys fall back to the raw key. */
function settingLabel(key: string, bi: Bi): { label: string; hint?: string } {
  const m: Record<string, [string, string, string?, string?]> = {
    mai2UnlockMusic: unlockSetting('解锁全部乐曲', 'Unlock all songs'),
    mai2UnlockChara: unlockSetting('解锁全部旅行伙伴', 'Unlock all characters'),
    mai2UnlockCharaMaxLevel: unlockSetting('旅行伙伴满级', 'Max out character levels'),
    mai2UnlockPartners: unlockSetting('解锁全部搭档', 'Unlock all partners'),
    mai2UnlockCollectables: unlockSetting('解锁全部收藏品', 'Unlock all collectibles'),
    mai2UnlockTickets: unlockSetting('解锁全部功能票', 'Unlock all tickets'),
    enableMusicRank: ['参与乐曲全国统计', 'Include me in per-song stats', '关闭后你的成绩不会出现在单曲排行里', 'When off, your scores are left out of per-song leaderboards'],
    waccaUnlockMusic: unlockSetting('解锁全部乐曲', 'Unlock all songs'),
    waccaUnlockPlates: unlockSetting('解锁全部名牌', 'Unlock all plates'),
    waccaUnlockCollectables: unlockSetting('解锁全部收藏品', 'Unlock all collectibles'),
    waccaUnlockTickets: unlockSetting('解锁全部功能票', 'Unlock all tickets'),
    waccaInfiniteWp: ['无限 WP', 'Infinite WP'],
    waccaAlwaysVip: ['始终 VIP', 'Always VIP'],
    chusanTeamName: ['团队名称（覆盖）', 'Team name override', '留空则使用游戏内团队', 'Leave empty to use your in-game team'],
    chusanUnlockMusic: unlockSetting('解锁全部乐曲', 'Unlock all songs'),
    chusanUnlockLvUlt: unlockSetting('解锁 ULTIMA 难度', 'Unlock ULTIMA charts'),
    chusanInfinitePenguins: ['无限企鹅', 'Infinite penguins'],
    chusanLoginRewardItems: ['每日登录领取的功能票', 'Daily login ticket', '每次刷卡登录游戏时发放一张', 'Granted once on every login'],
    chusanMatchingServer: ['匹配服务器', 'Matching server'],
    chusanMatchingReflector: ['匹配 Reflector', 'Matching reflector'],
    chusanLvUnlockAll: unlockSetting('LINKED VERSE 全部解锁', 'LINKED VERSE: unlock all'),
    chusanLvDifficulty: ['LINKED VERSE 难度', 'LINKED VERSE difficulty'],
    chusanSymbolChat1: ['匹配快捷聊天 1', 'Match quick chat 1'],
    chusanSymbolChat2: ['匹配快捷聊天 2', 'Match quick chat 2'],
    chusanSymbolChat3: ['匹配快捷聊天 3', 'Match quick chat 3'],
    chusanSymbolChat4: ['匹配快捷聊天 4', 'Match quick chat 4'],
    ongekiInfiniteKaika: ['无限Kaika', 'Infinite kaika'],
    countryOverride: ['国家/地区覆盖', 'Country override', '在游戏内显示的国家/地区代码', 'Country code shown in game'],
    chusanBanState: ['Ban 状态（娱乐功能）', 'Ban status (just for fun)'],
  }
  const e = m[key]
  if (!e) return { label: key }
  return { label: bi(e[0], e[1]), hint: e[2] ? bi(e[2], e[3] ?? e[2]) : undefined }
}

function groupLabel(group: string, bi: Bi): string {
  const m: Record<string, string> = {
    mai2: 'maimai DX',
    chu3: 'CHUNITHM',
    'chu3-matching': bi('全国对战匹配', 'National matching'),
    'chu3-matching-chat': bi('匹配快捷聊天', 'Match chat'),
    'chu3-linked-verse': 'LINKED VERSE',
    'chu3-login-reward': bi('登录奖励', 'Login rewards'),
    ongeki: 'O.N.G.E.K.I.',
    wacca: 'WACCA',
    profile: bi('通用', 'General'),
    general: bi('通用', 'General'),
  }
  return m[group] ?? group
}

/** Tickets a player can pick as the daily CHUNITHM login reward (itemKind 5). Same list as the old frontend. */
const CHU3_LOGIN_TICKETS: Array<[number, string, string]> = [
  [110, 'CHUNITHM-NET 标准票', 'CHUNITHM-NET Standard Ticket'],
  [302, '角色 EXP x3.0 票', 'Character EXP x3.0 Ticket'],
  [312, '角色 EXP x6.0 票', 'Character EXP x6.0 Ticket'],
  [313, '角色 EXP x9.0 票', 'Character EXP x9.0 Ticket'],
  [314, '角色 EXP x12.0 票', 'Character EXP x12.0 Ticket'],
  [320, '角色 EXP 储存票', 'Character EXP Stock Ticket'],
  [321, '角色 EXP 储存票（赠送）', 'Character EXP Stock Ticket (gift)'],
  [402, 'MASTER 游玩票', 'MASTER Play Ticket'],
  [601, 'ULTIMA 游玩票', 'ULTIMA Play Ticket'],
  [701, "WORLD'S END 游玩票", "WORLD'S END Play Ticket"],
  [2020, '地图进度 x2（高级）', 'Map progress x2 (premium)'],
  [2040, '地图进度 x3（高级）', 'Map progress x3 (premium)'],
  [2060, '地图进度 x4（高级）', 'Map progress x4 (premium)'],
  [3060, '角色 EXP x6.0 票（高级）', 'Character EXP x6.0 Ticket (premium)'],
  [3090, '角色 EXP x9.0 票（高级）', 'Character EXP x9.0 Ticket (premium)'],
  [3120, '角色 EXP x12.0 票（高级）', 'Character EXP x12.0 Ticket (premium)'],
  [5020, '地图进度 x2（礼物）', 'Map progress x2 (gift)'],
  [5040, '地图进度 x3（礼物）', 'Map progress x3 (gift)'],
  [5060, '地图进度 x4（礼物）', 'Map progress x4 (gift)'],
  [5510, 'SPECIAL 票（当日限定）', 'SPECIAL Ticket (today only)'],
]

/** First `kind:id` token of chusanLoginRewardItems, or '' when none is set. */
function firstRewardToken(raw: string): string {
  const m = /^\s*(\d+)\s*:\s*(\d+)/.exec(raw.split(/[,;\n\r]+/).find((t) => t.trim()) ?? '')
  return m ? `${m[1]}:${m[2]}` : ''
}

const isBoolType = (opt: GameOption) => opt.type.toLowerCase() === 'boolean' || typeof opt.value === 'boolean'
const isIntType = (opt: GameOption) => opt.type.toLowerCase() === 'int' || opt.type.toLowerCase() === 'number'

/** Which game a settings group belongs to, or null for account-wide groups. */
function groupGame(group: string): GameId | null {
  if (group.startsWith('mai2')) return 'mai2'
  if (group.startsWith('chu3') || group.startsWith('chusan')) return 'chu3'
  if (group.startsWith('ongeki')) return 'ongeki'
  if (group.startsWith('wacca')) return 'wacca'
  return null
}

/**
 * Per-user game settings (/api/sdx/me/settings). With `game` it shows only
 * that game's groups (used inside the game's own menu); without it only the
 * account-wide groups, plus links to each game's own settings page.
 */
export function GameSettingsTab({ game }: { game?: GameId } = {}) {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const settingsQuery = useQuery({
    queryKey: ['settings', 'global-game'],
    queryFn: async () => (await apiSdx<{ items?: GameOption[] }>('/api/sdx/me/settings'))?.items ?? [],
  })

  const setMutation = useMutation({
    mutationFn: async (pairs: Array<{ key: string; value: string }>) => {
      // One PATCH for all keys; the server checks them all before writing any.
      const body: Record<string, string> = {}
      for (const { key, value } of pairs) body[key] = value
      const res = await apiSdx<{ items?: GameOption[] }>('/api/sdx/me/settings', { method: 'PATCH', body })
      if (res?.items) qc.setQueryData(['settings', 'global-game'], res.items)
    },
    onSuccess: (_res, pairs) => {
      void qc.invalidateQueries({ queryKey: ['settings', 'global-game'] })
      setDrafts((prev) => {
        const next = { ...prev }
        for (const p of pairs) delete next[p.key]
        return next
      })
      toast.success(bi('已保存', 'Saved'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('保存失败', 'Save failed'))
    },
  })

  const grouped = useMemo(() => {
    const map = new Map<string, GameOption[]>()
    for (const item of settingsQuery.data ?? []) {
      const g = item.game || 'general'
      if (groupGame(g) !== (game ?? null)) continue
      const arr = map.get(g) ?? []
      arr.push(item)
      map.set(g, arr)
    }
    return Array.from(map.entries())
  }, [settingsQuery.data, game])

  const presets = siteConfig.matching?.chu3 ?? []
  const valueOf = (key: string) => String(settingsQuery.data?.find((o) => o.key === key)?.value ?? '')
  const currentServer = valueOf('chusanMatchingServer')
  const currentReflector = valueOf('chusanMatchingReflector')
  const activePreset = presets.find((p) => p.matching === currentServer && p.reflector === currentReflector)

  if (settingsQuery.isLoading) return <PageSkeleton />

  const perGameLinks = game ? null : (
    <section className="space-y-2.5">
      <SectionHeader title={bi('各游戏的设置', 'Per-game settings')} />
      <p className="text-xs text-fg-subtle">
        {bi(
          '解锁、功能票、匹配服务器等游戏专属设置已移到侧边栏对应游戏的「功能设置」里。',
          'Unlocks, tickets, matching servers and other game-specific settings now live under each game in the sidebar.',
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {GAMES.map((g) => (
          <Link key={g.id} to={gameSectionPath(g.id, 'settings')}>
            <Button variant="outline" size="sm">
              <GameIcon game={g.id} size={16} />
              {g.name}
            </Button>
          </Link>
        ))}
      </div>
    </section>
  )

  if (grouped.length === 0) {
    return (
      <div className="space-y-6 max-w-2xl">
        {game ? (
          <EmptyState
            icon={<SlidersHorizontal className="h-5 w-5" />}
            title={bi('这个游戏没有可调整的设置', 'No settings for this game')}
          />
        ) : (
          perGameLinks
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {perGameLinks}
      <p className="text-xs text-fg-subtle">
        {bi('这些设置在下次刷卡登录游戏时生效。', 'Changes apply the next time you log in on a cabinet.')}
      </p>
      {grouped.map(([group, items]) => (
        <section key={group} className="space-y-2.5">
          <SectionHeader title={groupLabel(group, bi)} />

          {group === 'chu3-matching' && presets.length > 0 ? (
            <div className="space-y-2 rounded-lg border border-border bg-surface px-4 py-3">
              <label htmlFor="chu3-matching-preset" className="block text-xs font-medium text-fg">
                {bi('选择匹配服务器', 'Pick a matching server')}
              </label>
              <Select
                id="chu3-matching-preset"
                value={activePreset?.id ?? (currentServer ? '__custom' : '')}
                onChange={(e) => {
                  const p = presets.find((x) => x.id === e.target.value)
                  if (e.target.value === '') {
                    setMutation.mutate([
                      { key: 'chusanMatchingServer', value: '' },
                      { key: 'chusanMatchingReflector', value: '' },
                    ])
                  } else if (p) {
                    setMutation.mutate([
                      { key: 'chusanMatchingServer', value: p.matching },
                      { key: 'chusanMatchingReflector', value: p.reflector },
                    ])
                  }
                }}
                options={[
                  { value: '', label: bi('不使用（默认）', 'None (default)') },
                  ...presets.map((p) => ({ value: p.id, label: p.id })),
                  ...(activePreset || !currentServer ? [] : [{ value: '__custom', label: bi('自定义', 'Custom') }]),
                ]}
              />
              {activePreset && (activePreset.ui || activePreset.guide) ? (
                <div className="flex flex-wrap gap-3 text-xs">
                  {activePreset.ui ? (
                    <a href={activePreset.ui} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">
                      {bi('房间列表', 'Room list')} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {activePreset.guide ? (
                    <a href={activePreset.guide} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">
                      {bi('使用说明', 'Guide')} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="divide-y divide-border rounded-lg border border-border bg-surface">
            {items.map((opt) => {
              const named = settingLabel(opt.key, bi)
              const label = named.label === opt.key && opt.title ? opt.title : named.label
              const hint = named.hint
              const isBool = isBoolType(opt)
              const saved = String(opt.value ?? '')
              const currentDraft = drafts[opt.key] ?? saved
              const dirty = currentDraft !== saved
              const inputId = `gs-${opt.key}`
              return (
                <div key={opt.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <label htmlFor={inputId} className="min-w-0 flex-1">
                    <span className="block text-sm text-fg">{label}</span>
                    {hint ? <span className="block text-xs text-fg-subtle">{hint}</span> : null}
                  </label>

                  {opt.key === 'chusanLoginRewardItems' ? (
                    <div className="w-56">
                    <Select
                      id={inputId}
                      className="h-8 text-xs"
                      value={firstRewardToken(saved)}
                      disabled={opt.locked || setMutation.isPending}
                      onChange={(e) => setMutation.mutate([{ key: opt.key, value: e.target.value }])}
                      options={[
                        { value: '', label: bi('不领取', 'None') },
                        ...CHU3_LOGIN_TICKETS.map(([id, zh, en]) => ({ value: `5:${id}`, label: bi(zh, en) })),
                        ...(firstRewardToken(saved) && !CHU3_LOGIN_TICKETS.some(([id]) => `5:${id}` === firstRewardToken(saved))
                          ? [{ value: firstRewardToken(saved), label: firstRewardToken(saved) }]
                          : []),
                      ]}
                    />
                    </div>
                  ) : opt.options && opt.options.length > 0 ? (
                    <Select
                      id={inputId}
                      className="h-8 w-44 text-xs"
                      value={saved}
                      disabled={opt.locked || setMutation.isPending}
                      onChange={(e) => setMutation.mutate([{ key: opt.key, value: e.target.value }])}
                      options={opt.options.map((o) => ({ value: String(o), label: String(o) }))}
                    />
                  ) : isBool ? (
                    <Switch
                      id={inputId}
                      label={label}
                      checked={opt.value === true || saved === 'true'}
                      disabled={opt.locked || setMutation.isPending}
                      onCheckedChange={(v) => setMutation.mutate([{ key: opt.key, value: String(v) }])}
                    />
                  ) : (
                    <form
                      className="flex items-center gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (dirty) setMutation.mutate([{ key: opt.key, value: currentDraft }])
                      }}
                    >
                      <Input
                        id={inputId}
                        className={`h-8 font-mono text-xs ${opt.key === 'chusanMatchingServer' || opt.key === 'chusanMatchingReflector' ? 'w-72' : 'w-44'}`}
                        type={isIntType(opt) ? 'number' : 'text'}
                        disabled={opt.locked}
                        value={currentDraft}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [opt.key]: e.target.value }))}
                      />
                      <Button type="submit" variant={dirty ? 'primary' : 'outline'} size="xs" disabled={!dirty} loading={setMutation.isPending && dirty}>
                        {t('common.save')}
                      </Button>
                    </form>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
