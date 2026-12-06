import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowUpRight,
  Building2,
  Clock,
  CreditCard,
  Gamepad2,
  KeyRound,
  Settings,
  Terminal,
  Trophy,
  User,
} from 'lucide-react'
import { apiV2, apiStatic } from '@/api/client'
import type { CardSummary, GenericGamePlaylog, GenericGameSummary, MusicMeta } from '@/api/types'
import { GAMES, type GameId, type GameMeta } from '@/lib/config'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { fmtAccuracy, fmtNumber, fmtRating, fmtRelative, levelLabel } from '@/lib/format'
import { useCountUp, usePageEnter, useStaggerReveal } from '@/lib/motion'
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
  locale: 'zh' | 'en'
  noPlaysLabel: string
}

function GameSummaryCard({ game, gData, locale, noPlaysLabel }: GameSummaryCardProps) {
  const animatedRating = useCountUp(gData?.rating ?? 0)

  return (
    <Link
      data-animate
      to={`/games/${game.id}`}
      className="group rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-subtle/40"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <GameIcon game={game.id} size={26} />
          <span className="text-sm font-semibold tracking-tight text-fg truncate">
            {game.name}
          </span>
        </div>
        <ArrowUpRight className="h-3.5 w-3.5 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg shrink-0" />
      </div>

      {gData ? (
        <div className="mt-3 space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xl font-semibold tracking-tight tabular-nums text-fg">
              {fmtRating(game.id, animatedRating)}
            </span>
            <Badge mono>{game.code}</Badge>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-fg-subtle">
            <span className="truncate">{gData.name}</span>
            <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
              <Clock className="h-3 w-3" />
              {fmtRelative(gData.lastLogin, locale)}
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex items-center justify-between text-xs text-fg-subtle">
          <span>{noPlaysLabel}</span>
          <Badge mono>{game.code}</Badge>
        </div>
      )}
    </Link>
  )
}

export function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null)
  const { bi, locale, t } = useI18n()
  const { user, isAuthenticated, isLoading } = useAuth()

  const userGamesQuery = useQuery({
    queryKey: ['home', 'user-games', user?.username],
    queryFn: () =>
      apiV2<CardSummary>('/api/v2/card/user-games', {
        query: { username: user?.username },
      }),
    enabled: Boolean(user?.username),
  })

  const keychipsQuery = useQuery({
    queryKey: ['settings', 'keychips'],
    queryFn: () => apiV2<{ keychips?: string[] }>('/api/v2/user/keychip'),
    enabled: isAuthenticated,
  })

  const summary = userGamesQuery.data
  const activeGames = GAMES.filter((g) => Boolean(summary?.[g.id]))
  const primaryGame: GameId = activeGames[0]?.id ?? 'mai2'

  const primarySummaryQuery = useQuery({
    queryKey: ['game', primaryGame, 'summary', user?.username],
    queryFn: () =>
      apiV2<GenericGameSummary>(`/api/v2/game/${primaryGame}/user-summary`, {
        query: { username: user?.username },
      }),
    enabled: Boolean(user?.username),
  })

  const musicCatalogQuery = useQuery({
    queryKey: ['static', primaryGame, 'all-music'],
    queryFn: () => apiStatic<Record<string, MusicMeta>>(`/d/${primaryGame}/00/all-music.json`),
    staleTime: 600_000,
    enabled: Boolean(user?.username),
  })

  const cardCount = user?.cards?.length ?? 0
  const keychipCount = keychipsQuery.data?.keychips?.length ?? 0
  const primaryPlays = primarySummaryQuery.data?.plays

  const animatedCards = useCountUp(cardCount)
  const animatedActiveGames = useCountUp(activeGames.length)
  const animatedKeychips = useCountUp(keychipCount)
  const animatedPlays = useCountUp(primaryPlays ?? 0)

  usePageEnter(pageRef, [isAuthenticated, isLoading])
  useStaggerReveal(pageRef, '[data-animate]', [isAuthenticated, isLoading])

  if (isLoading) return <PageSkeleton />

  if (!isAuthenticated || !user) {
    return (
      <div ref={pageRef} className="py-16">
        <EmptyState
          icon={<Gamepad2 className="h-7 w-7" />}
          title={bi('登录后查看数据与成绩', 'Sign in to view your dashboard')}
          action={
            <div className="flex items-center gap-2">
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
            </div>
          }
        />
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
    <div ref={pageRef} className="space-y-6">
      {/* Greeting Header */}
      <div data-animate className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3 min-w-0">
          {user.profilePicture ? (
            <img
              src={user.profilePicture}
              alt={user.displayName}
              className="h-10 w-10 rounded-full object-cover border border-border shrink-0"
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-subtle border border-border text-sm font-semibold uppercase text-fg shrink-0">
              {user.displayName.slice(0, 2)}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-fg truncate">
                {user.displayName}
              </h1>
              <span className="text-xs font-mono text-fg-subtle">@{user.username}</span>
              {user.country ? <Badge tone="neutral">{user.country}</Badge> : null}
            </div>
            <div className="mt-0.5 flex items-center gap-3 text-xs text-fg-subtle tabular-nums">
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

        <div className="flex items-center gap-2">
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
            label={bi('主游戏总游玩', 'Primary Plays')}
            value={primaryPlays != null ? fmtNumber(Math.round(animatedPlays)) : '—'}
            meta={
              primarySummaryQuery.data?.serverRank
                ? `#${primarySummaryQuery.data.serverRank}`
                : undefined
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
      <section data-animate className="flex flex-wrap items-center gap-2">
        {quickLinks.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:bg-surface-subtle hover:text-fg"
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
          <EmptyState title={t('common.empty')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('乐曲', 'Track')}</TableHeader>
                <TableHeader>{bi('难度', 'Diff')}</TableHeader>
                <TableHeader className="text-right">{t('metric.score')}</TableHeader>
                <TableHeader className="text-right">{t('metric.rating')}</TableHeader>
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
                      <Badge mono>{levelLabel(primaryGame, row.level)}</Badge>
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
        )}
      </section>
    </div>
  )
}
