import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowUpRight,
  Building2,
  Check,
  Clock,
  CreditCard,
  Gamepad2,
  KeyRound,
  Settings,
  Terminal,
  Trophy,
  User,
} from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { GenericGamePlaylog, GenericGameSummary } from '@/api/types'
import { GAMES, siteConfig, type GameId, type GameMeta } from '@/lib/config'
import { useUserGames } from '@/lib/useUserGames'
import { fetchMyKeychips, MY_KEYCHIPS_KEY } from '@/lib/keychips'
import { difficultyBadgeBackground, useMusicCatalog } from '@/pages/games/shared'
import { CommunityLinks } from '@/components/CommunityLinks'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { fmtAccuracy, fmtNumber, fmtRating, fmtRelative, levelLabel } from '@/lib/format'
import { useCountUp, usePageEnter, useStaggerReveal } from '@/lib/motion'
import { PlayerAvatar } from '@/components/Avatar'
import { CountryCode } from '@/components/CountryCode'
import { GameIcon } from '@/components/GameIcon'
import {
  Badge,
  Button,
  EmptyState,
  PageSkeleton,
  SectionHeader,
  Stat,
  StatGrid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'

interface GameSummaryCardProps {
  game: GameMeta
  gData?: { name: string; rating: number; lastLogin?: string } | null
  locale: 'zh' | 'en' | 'ja'
  noPlaysLabel: string
}

function GameSummaryCard({ game, gData, locale, noPlaysLabel }: GameSummaryCardProps) {
  const animatedRating = useCountUp(gData?.rating ?? 0)

  return (
    <Link
      data-animate
      to={`/games/${game.id}`}
      className="group flex min-w-0 flex-col rounded-lg border border-border bg-surface p-3 transition-colors hover:border-border-strong hover:bg-surface-subtle/40 sm:p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 sm:gap-2.5">
          <GameIcon game={game.id} size={24} />
          <span className="text-[13px] font-semibold tracking-tight text-fg truncate sm:text-sm">
            {game.name}
          </span>
        </div>
        <ArrowUpRight className="h-3.5 w-3.5 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg shrink-0" />
      </div>

      {gData ? (
        <div className="mt-2.5 space-y-1 sm:mt-3">
          <div className="text-lg font-semibold tracking-tight tabular-nums text-fg sm:text-xl">
            {fmtRating(game.id, animatedRating)}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-fg-subtle">
            <span className="min-w-0 truncate">{gData.name}</span>
            {gData.lastLogin ? (
              <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                <Clock className="h-3 w-3" />
                {fmtRelative(gData.lastLogin, locale)}
              </span>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-auto pt-3 text-xs text-fg-subtle sm:pt-4">{noPlaysLabel}</div>
      )}
    </Link>
  )
}

export function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null)
  const { bi, locale, t } = useI18n()
  const { user, isAuthenticated, isLoading } = useAuth()

  const userGamesQuery = useUserGames()

  const keychipsQuery = useQuery({
    queryKey: MY_KEYCHIPS_KEY,
    queryFn: fetchMyKeychips,
    enabled: isAuthenticated,
  })

  const summary = userGamesQuery.data
  const activeGames = GAMES.filter((g) => Boolean(summary?.[g.id]))
  // The game played most recently, not simply the first one in the list.
  const primaryGame: GameId = userGamesQuery.played[0] ?? 'mai2'
  const hasAnySave = userGamesQuery.played.length > 0

  const primarySummaryQuery = useQuery({
    queryKey: ['game', primaryGame, 'summary', user?.username],
    queryFn: () =>
      apiSdx<GenericGameSummary>(`/api/sdx/game/${primaryGame}/summary`),
    enabled: Boolean(user?.username) && hasAnySave,
  })

  const musicCatalogQuery = useMusicCatalog(primaryGame, Boolean(user?.username) && hasAnySave)

  // The ghost card is the account's virtual card, not one the user tapped in.
  const realCards = (user?.cards ?? []).filter((c) => !c.isGhost)
  const cardCount = realCards.length
  const keychipCount = keychipsQuery.data?.length ?? 0
  const primaryPlays = primarySummaryQuery.data?.plays

  const animatedCards = useCountUp(cardCount)
  const animatedActiveGames = useCountUp(activeGames.length)
  const animatedKeychips = useCountUp(keychipCount)
  const animatedPlays = useCountUp(primaryPlays ?? 0)

  usePageEnter(pageRef, [isAuthenticated, isLoading])
  useStaggerReveal(pageRef, '[data-animate]', [isAuthenticated, isLoading])

  if (isLoading) return <PageSkeleton />

  if (!isAuthenticated || !user) {
    const features = [
      { icon: <Trophy className="h-4 w-4" />, title: bi('成绩与 Rating', 'Scores & rating'), body: bi('B35 / B30 构成、Rating 趋势、每首歌的最佳成绩。', 'Rating breakdown, trend chart and your best on every chart.') },
      { icon: <Gamepad2 className="h-4 w-4" />, title: bi('四款游戏', 'Four games'), body: GAMES.map((g) => g.name).join(locale === 'en' ? ', ' : '、') },
      { icon: <CreditCard className="h-4 w-4" />, title: bi('卡片与存档', 'Cards & saves'), body: bi('绑卡、导入导出存档、自定义收藏品。', 'Link cards, import / export saves, edit collectibles.') },
    ]
    return (
      <div ref={pageRef} className="mx-auto max-w-3xl space-y-8 py-10">
        <div data-animate className="space-y-3 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
            {siteConfig.app?.name || 'Blue Archive NET'}
          </h1>
          <p className="mx-auto max-w-xl text-sm text-fg-muted">
            {bi(
              '音游私服的网页端：查看成绩、管理卡片和机台、修改游戏内设置。登录后即可看到你自己的数据。',
              'The web portal for this arcade network: check your scores, manage cards and cabinets, and change in-game settings. Sign in to see your own data.',
            )}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <Link to="/login">
              <Button variant="primary" size="sm">
                {t('auth.signIn')}
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="outline" size="sm">
                {t('auth.signUp')}
              </Button>
            </Link>
            <Link to="/rankings">
              <Button variant="ghost" size="sm">
                {t('nav.rankings')}
              </Button>
            </Link>
          </div>
        </div>
        <div data-animate className="grid gap-3 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-lg border border-border bg-surface p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                <span className="text-fg-subtle">{f.icon}</span>
                {f.title}
              </div>
              <p className="text-xs text-fg-muted">{f.body}</p>
            </div>
          ))}
        </div>
        <CommunityLinks className="justify-center" />
      </div>
    )
  }

  const recentLogs: GenericGamePlaylog[] = (primarySummaryQuery.data?.recent ?? []).slice(0, 8)
  const musicMap = musicCatalogQuery.data ?? {}

  const quickLinks = [
    { to: '/cards', label: t('nav.cards'), icon: <CreditCard className="h-3.5 w-3.5" /> },
    { to: '/arcades', label: t('nav.arcades'), icon: <Building2 className="h-3.5 w-3.5" /> },
    { to: '/rankings', label: t('nav.rankings'), icon: <Trophy className="h-3.5 w-3.5" /> },
    { to: '/setup', label: 'segatools.ini', icon: <Terminal className="h-3.5 w-3.5" /> },
    { to: '/settings', label: t('nav.settings'), icon: <Settings className="h-3.5 w-3.5" /> },
  ]

  return (
    <div ref={pageRef} className="space-y-4">
      {/* Greeting Header */}
      <div data-animate className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border sm:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <PlayerAvatar
            name={user.displayName || user.username}
            username={user.username}
            profilePicture={user.profilePicture}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="max-w-full text-lg font-semibold tracking-tight text-fg truncate">
                {user.displayName || user.username}
              </h1>
              <span className="text-xs text-fg-subtle">@{user.username}</span>
              <CountryCode code={user.country} />
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-fg-subtle tabular-nums">
              <span>
                {bi('加入于', 'Joined')} {fmtRelative(user.regTime, locale)}
              </span>
              {user.lastLogin ? (
                <span>
                  {bi('最近登录', 'Last login')} {fmtRelative(user.lastLogin, locale)}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto [&>a]:flex-1 sm:[&>a]:flex-none [&_button]:w-full">
          <Link to={`/u/${encodeURIComponent(user.username)}`}>
            <Button variant="outline" size="sm">
              <User className="h-3.5 w-3.5" />
              {t('nav.profile')}
            </Button>
          </Link>
          <Link to="/settings">
            <Button variant="ghost" size="sm">
              <Settings className="h-3.5 w-3.5" />
              {t('nav.settings')}
            </Button>
          </Link>
        </div>
      </div>

      {/* First-run checklist: shown until the user has a card and a save */}
      {userGamesQuery.isSuccess && (!hasAnySave || cardCount === 0) ? (
        <section data-animate className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <SectionHeader title={bi('开始使用', 'Getting started')} />
          <ol className="space-y-2">
            {[
              { done: cardCount > 0, to: '/cards', title: bi('绑定你的卡', 'Link your card'), body: bi('在“卡片”页输入卡背的 20 位 Access Code。', 'Enter the 20-digit access code on the back of your card.') },
              { done: hasAnySave, to: '/setup', title: bi('配置机台连到本服', 'Point your cabinet here'), body: bi('按“接入配置”填写 segatools.ini。', 'Fill in segatools.ini from the Setup page.') },
              { done: hasAnySave, to: '/setup', title: bi('刷卡玩一局', 'Play one credit'), body: bi('第一局结束后这里就会出现成绩。', 'Scores appear here after your first credit.') },
            ].map((step, i) => (
              <li key={i}>
                <Link
                  to={step.to}
                  className="flex items-start gap-3 rounded-md p-2 -m-2 hover:bg-surface-subtle/60 transition-colors"
                >
                  <span
                    className={
                      step.done
                        ? 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success text-white'
                        : 'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-[11px] font-semibold text-fg-muted'
                    }
                  >
                    {step.done ? <Check className="h-3 w-3" /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className={step.done ? 'block text-sm font-medium text-fg-subtle line-through' : 'block text-sm font-medium text-fg'}>
                      {step.title}
                    </span>
                    <span className="block text-xs text-fg-subtle">{step.body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="text-xs text-fg-subtle">
            {bi('在别的服务器有存档？', 'Have a save on another server?')}{' '}
            <Link to="/transfer" className="text-accent hover:underline">
              {bi('导入存档', 'Import it')}
            </Link>
          </p>
        </section>
      ) : null}

      {/* KPI Stat Strip */}
      <div data-animate>
        <StatGrid>
          <Stat
            label={bi('已绑卡片', 'Cards')}
            value={fmtNumber(Math.round(animatedCards))}
            icon={<CreditCard className="h-3.5 w-3.5" />}
          />
          <Stat
            label={bi('活跃游戏', 'Active Games')}
            value={`${Math.round(animatedActiveGames)} / ${GAMES.length}`}
            icon={<Gamepad2 className="h-3.5 w-3.5" />}
          />
          <Stat
            label="Keychips"
            value={fmtNumber(Math.round(animatedKeychips))}
            icon={<KeyRound className="h-3.5 w-3.5" />}
          />
          <Stat
            label={bi('最近游戏总游玩', 'Plays (latest game)')}
            value={primaryPlays != null ? fmtNumber(Math.round(animatedPlays)) : '—'}
            meta={
              primarySummaryQuery.data?.serverRank ? (
                <span className="inline-flex items-center gap-2">
                  <span>{GAMES.find((g) => g.id === primaryGame)?.name}</span>
                  <span>
                    {bi('全服', 'Server', 'サーバー')} #{fmtNumber(primarySummaryQuery.data.serverRank)}
                  </span>
                </span>
              ) : hasAnySave ? (
                GAMES.find((g) => g.id === primaryGame)?.name
              ) : undefined
            }
            icon={<Trophy className="h-3.5 w-3.5" />}
          />
        </StatGrid>
      </div>

      {/* 4 Game Cards */}
      <section className="space-y-3">
        <SectionHeader
          title={t('nav.games')}
          meta={`${activeGames.length}/${GAMES.length}`}
        />
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {GAMES.map((game) => (
            <GameSummaryCard
              key={game.id}
              game={game}
              gData={summary?.[game.id]}
              locale={locale}
              noPlaysLabel={bi('未游玩', 'No plays')}
            />
          ))}
        </div>
      </section>

      {/* Quick Links */}
      <section data-animate className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {quickLinks.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:bg-surface-subtle hover:text-fg"
          >
            <span className="text-fg-subtle">{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </section>

      {/* Recent Activity */}
      <section data-animate className="space-y-3">
        <SectionHeader
          title={bi('最近游玩', 'Recent Activity')}
          meta={GAMES.find((g) => g.id === primaryGame)?.name}
          action={
            <Link to={`/games/${primaryGame}/recent`}>
              <Button variant="ghost" size="xs">
                {bi('查看全部', 'View all')}
                <ArrowUpRight className="h-3 w-3" />
              </Button>
            </Link>
          }
        />

        {recentLogs.length === 0 ? (
          <EmptyState
            title={hasAnySave ? bi('最近没有游玩记录', 'No recent plays') : bi('还没有游玩记录', 'No plays yet')}
            description={hasAnySave ? undefined : bi('完成上面的“开始使用”步骤后，这里会显示最近的成绩。', 'Finish the getting-started steps above and your latest scores will show here.')}
          />
        ) : (
          <>
          {/* Phones: one compact row per play instead of a sideways-scrolling table */}
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface sm:hidden">
            {recentLogs.map((row, idx) => {
              const meta = musicMap[String(row.musicId)]
              const delta = (row.afterRating ?? 0) - (row.beforeRating ?? 0)
              return (
                <li key={`${row.musicId}-${row.playDate}-${idx}`} className="flex items-center gap-3 px-3 py-2.5">
                  <Badge
                    mono
                    className="w-11 shrink-0 justify-center border-transparent font-semibold text-white"
                    style={{ background: difficultyBadgeBackground(primaryGame, row.level) }}
                  >
                    {levelLabel(primaryGame, row.level)}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-fg">{meta?.name ?? `#${row.musicId}`}</div>
                    <div className="text-[11px] text-fg-subtle tabular-nums">{fmtRelative(row.playDate, locale)}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-sm tabular-nums text-fg">{fmtAccuracy(primaryGame, row.achievement)}</div>
                    <div className="font-mono text-[11px] tabular-nums text-fg-subtle">
                      {fmtRating(primaryGame, row.afterRating)}
                      {delta !== 0 ? (
                        <span className={delta > 0 ? 'ml-1 text-success' : 'ml-1 text-danger'}>
                          {delta > 0 ? '+' : ''}
                          {fmtRating(primaryGame, delta)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="hidden sm:block">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('乐曲', 'Track')}</TableHeader>
                <TableHeader>{bi('难度', 'Diff')}</TableHeader>
                <TableHeader className="text-right">{t('metric.score')}</TableHeader>
                <TableHeader className="text-right">{bi('游玩后 Rating', 'Rating after')}</TableHeader>
                <TableHeader className="text-right">{bi('时间', 'Time')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {recentLogs.map((row, idx) => {
                const meta = musicMap[String(row.musicId)]
                const delta = (row.afterRating ?? 0) - (row.beforeRating ?? 0)
                return (
                  <TableRow key={`${row.musicId}-${row.playDate}-${idx}`}>
                    <TableCell className="font-medium max-w-[260px] truncate">
                      {meta?.name ?? `#${row.musicId}`}
                    </TableCell>
                    <TableCell>
                      <Badge
                        mono
                        className="border-transparent font-semibold text-white"
                        style={{ background: difficultyBadgeBackground(primaryGame, row.level) }}
                      >
                        {levelLabel(primaryGame, row.level)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {fmtAccuracy(primaryGame, row.achievement)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      <span>{fmtRating(primaryGame, row.afterRating)}</span>
                      {delta !== 0 ? (
                        <span
                          className={
                            delta > 0 ? 'ml-1.5 text-xs text-success' : 'ml-1.5 text-xs text-danger'
                          }
                        >
                          {delta > 0 ? '+' : ''}
                          {fmtRating(primaryGame, delta)}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right text-xs text-fg-subtle tabular-nums whitespace-nowrap">
                      {fmtRelative(row.playDate, locale)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          </div>
          </>
        )}
      </section>
    </div>
  )
}
