import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Buildings, Cards, GearSix, Trophy, UsersThree } from '@phosphor-icons/react'
import { CardSummaryGrid } from '@/components/common/CardSummaryGrid'
import { Alert, Badge, Button, PageHeader, SectionCard, SkeletonBox, Text } from '@/components/ui'
import * as gameApi from '@/api/game'
import * as cardApi from '@/api/card'
import { useAuth } from '@/hooks/useAuth'
import { chu3CharacterImageUrl } from '@/lib/chu3Assets'
import { fetchOn9AssetJson, on9CardImageUrl, type On9CardJsonEntry } from '@/lib/on9Assets'
import { imgCross } from '@/lib/imgSign'
import { qk } from '@/lib/query'
import type { CardSummary } from '@/lib/types'
import { formatDisplayRating } from '@/lib/gameRatingDisplay'
import { coerceInt, formatDateMaybe, formatRatioPercent } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useAppTexts } from '@/content/texts'

const SUMMARY_KEYS: (keyof CardSummary)[] = ['chu3', 'mai2', 'ongeki', 'wacca', 'diva']
const CHU3_COMPLETE_MAX = 50000

type Chu3HomeProfile = {
  userName?: string
  level?: number | string
  playerRating?: number | string
  characterId?: number | string
  totalMapNum?: number | string
  lastPlayDate?: string
}

type Chu3HomeBox = {
  user?: Chu3HomeProfile | null
}

type On9HomeProfile = {
  userName?: string
  level?: number | string
  reincarnationNum?: number | string
  playerRating?: number | string
  battlePoint?: number | string
  playCount?: number | string
  cardId?: number | string
  lastPlayDate?: string
}

type On9HomeBox = {
  user?: On9HomeProfile | null
  cards?: Array<{ cardId?: number | string }>
}

function ProfileCardSkeleton({ portrait = false }: { portrait?: boolean }) {
  return (
    <SectionCard className="overflow-hidden" padding="none">
      <div className="border-app-line border-b px-5 py-4">
        <SkeletonBox className="h-7 w-48 rounded-lg" />
      </div>
      <div className="grid gap-5 px-5 py-4 md:grid-cols-[104px_minmax(0,1fr)] md:items-center">
        <SkeletonBox className={portrait ? 'mx-auto aspect-[3/4] w-24 rounded-xl' : 'mx-auto size-24 rounded-xl'} />
        <div className="space-y-2.5">
          <SkeletonBox className="h-4 w-40 rounded-md" />
          <SkeletonBox className="h-4 w-28 rounded-md" />
          <SkeletonBox className="h-4 w-32 rounded-md" />
          <SkeletonBox className="h-4 w-36 rounded-md" />
        </div>
      </div>
    </SectionCard>
  )
}

export function HomePage() {
  const { locale } = useI18n()
  const texts = useAppTexts()
  const { user } = useAuth()
  const username = user?.username ?? ''

  const summaryQuery = useQuery<CardSummary>({
    queryKey: qk.homeSummary(username),
    enabled: !!username,
    placeholderData: (old) => old,
    queryFn: async () => cardApi.userGames(username),
  })
  const summary = summaryQuery.data ?? null

  const chu3BoxQuery = useQuery<Chu3HomeBox>({
    queryKey: qk.homeChu3Box(username),
    enabled: !!username && !!summary?.chu3,
    placeholderData: (old) => old,
    queryFn: async () => gameApi.userBox() as Promise<Chu3HomeBox>,
  })

  const on9BoxQuery = useQuery<{ box: On9HomeBox; totalCards: number }>({
    queryKey: qk.homeOn9Box(username),
    enabled: !!username && !!summary?.ongeki,
    placeholderData: (old) => old,
    queryFn: async () => {
      const [box, cardCatalog] = await Promise.all([
        gameApi.ongekiUserBox() as Promise<On9HomeBox>,
        fetchOn9AssetJson<On9CardJsonEntry[]>('card.json').catch(() => [] as On9CardJsonEntry[]),
      ])
      return { box, totalCards: cardCatalog.length }
    },
  })

  const showSummarySkeleton = summaryQuery.isPending && !summary
  const hasSummary = SUMMARY_KEYS.some((key) => Boolean(summary?.[key]))
  const accessCardId =
    user?.ghostCard?.extId != null ? String(user.ghostCard.extId) : user?.ghostCard?.luid || '—'

  const chu3Row = summary?.chu3 ?? null
  const chu3Profile = chu3BoxQuery.data?.user ?? null
  const showChu3Card = !!chu3Row
  const showChu3CardSkeleton = showChu3Card && chu3BoxQuery.isPending && !chu3Profile
  const chu3NameRaw = chu3Profile?.userName || chu3Row?.name || user?.displayName || user?.username || '—'
  const chu3Name = /[a-z]/i.test(chu3NameRaw) ? chu3NameRaw.toUpperCase() : chu3NameRaw
  const chu3Avatar = chu3CharacterImageUrl(coerceInt(chu3Profile?.characterId), '02')
  const chu3Rating = formatDisplayRating(coerceInt(chu3Profile?.playerRating) || chu3Row?.rating || 0, 'chu3')
  const chu3Level = coerceInt(chu3Profile?.level)
  const chu3Complete = formatRatioPercent(coerceInt(chu3Profile?.totalMapNum), CHU3_COMPLETE_MAX)
  const chu3LastPlay = formatDateMaybe(chu3Profile?.lastPlayDate || chu3Row?.lastLogin, locale)

  const on9Row = summary?.ongeki ?? null
  const on9Box = on9BoxQuery.data?.box ?? null
  const on9Profile = on9Box?.user ?? null
  const showOn9Card = !!on9Row
  const showOn9CardSkeleton = showOn9Card && on9BoxQuery.isPending && !on9Profile
  const on9NameRaw = on9Profile?.userName || on9Row?.name || user?.displayName || user?.username || '—'
  const on9Name = /[a-z]/i.test(on9NameRaw) ? on9NameRaw.toUpperCase() : on9NameRaw
  const on9Avatar = on9CardImageUrl(coerceInt(on9Profile?.cardId))
  const on9Rating = formatDisplayRating(coerceInt(on9Profile?.playerRating) || on9Row?.rating || 0, 'ongeki')
  const on9Level = coerceInt(on9Profile?.level)
  const on9Reincarnation = coerceInt(on9Profile?.reincarnationNum)
  const on9LevelText = on9Level
    ? on9Reincarnation > 0
      ? `${on9Level} · ${texts.homePage.reincarnation(on9Reincarnation)}`
      : String(on9Level)
    : '—'
  const on9BattlePoint = coerceInt(on9Profile?.battlePoint)
  const on9PlayCount = coerceInt(on9Profile?.playCount)
  const on9OwnedCards = new Set(
    (on9Box?.cards ?? []).map((one) => coerceInt(one.cardId)).filter((one) => one > 0),
  ).size
  const on9Complete = formatRatioPercent(on9OwnedCards, on9BoxQuery.data?.totalCards ?? 0)
  const on9LastPlay = formatDateMaybe(on9Profile?.lastPlayDate || on9Row?.lastLogin, locale)

  return (
    <div className="space-y-6">
      <PageHeader
        title={texts.nav.home}
        crumbs={[{ label: texts.nav.dashboard, href: '/home' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/cards">
              <Button size="sm" variant="primary" icon={<Cards className="size-4" />}>
                {texts.nav.cards}
              </Button>
            </Link>
            <Link to="/arcades">
              <Button size="sm" icon={<Buildings className="size-4" />}>
                {texts.sdx.nav.arcades}
              </Button>
            </Link>
          </div>
        }
      />

      {/* Quick Identity Cards Grid */}
      {(showChu3Card || showOn9Card) && (
        <div className="grid gap-5 lg:grid-cols-2">
          {showChu3CardSkeleton ? (
            <ProfileCardSkeleton />
          ) : showChu3Card ? (
            <SectionCard padding="none" className="overflow-hidden">
              <div className="border-app-line flex items-center justify-between gap-3 border-b px-5 py-3.5">
                <div className="text-app-strong truncate font-sans text-lg font-bold tracking-[0.22em]">
                  {chu3Name}
                </div>
                <Badge tone="chu3" dot>
                  CHUNITHM
                </Badge>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-[96px_minmax(0,1fr)] sm:items-center">
                <div className="border-app-line bg-app-recessed mx-auto flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border">
                  {chu3Avatar ? (
                    <img
                      src={chu3Avatar}
                      crossOrigin={imgCross(chu3Avatar)}
                      alt={chu3NameRaw}
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <Text tone="muted" className="text-xs">
                      {texts.homePage.noAvatar}
                    </Text>
                  )}
                </div>
                <dl className="grid min-w-0 grid-cols-[max-content_1fr] gap-x-5 gap-y-1.5 text-sm">
                  <dt className="text-app-subtle">{texts.homePage.id}</dt>
                  <dd className="text-app-default truncate font-mono tabular-nums">{accessCardId}</dd>
                  <dt className="text-app-subtle">{texts.homePage.level}</dt>
                  <dd className="text-app-default font-mono tabular-nums">{chu3Level || '—'}</dd>
                  <dt className="text-app-subtle">{texts.homePage.rating}</dt>
                  <dd className="text-app-brand font-mono font-semibold tabular-nums">{chu3Rating}</dd>
                  <dt className="text-app-subtle">{texts.homePage.completion}</dt>
                  <dd className="text-app-default font-mono tabular-nums">{chu3Complete}</dd>
                </dl>
              </div>
              <div className="border-app-line bg-app-recessed/50 flex items-center justify-between border-t px-5 py-2.5 text-xs">
                <Link to="/games/chu3" className="text-app-brand hover:underline">
                  {texts.layout.games} →
                </Link>
                <span className="text-app-subtle font-mono tabular-nums">
                  {texts.homePage.lastPlayed(chu3LastPlay)}
                </span>
              </div>
            </SectionCard>
          ) : null}

          {showOn9CardSkeleton ? (
            <ProfileCardSkeleton portrait />
          ) : showOn9Card ? (
            <SectionCard padding="none" className="overflow-hidden">
              <div className="border-app-line flex items-center justify-between gap-3 border-b px-5 py-3.5">
                <div className="text-app-strong truncate font-sans text-lg font-bold tracking-[0.22em]">
                  {on9Name}
                </div>
                <Badge tone="ongeki" dot>
                  O.N.G.E.K.I.
                </Badge>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-[88px_minmax(0,1fr)] sm:items-center">
                <div className="border-app-line bg-app-recessed mx-auto flex aspect-[3/4] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-xl border">
                  {on9Avatar ? (
                    <img
                      src={on9Avatar}
                      crossOrigin={imgCross(on9Avatar)}
                      alt={on9NameRaw}
                      className="size-full object-cover object-top"
                      loading="lazy"
                    />
                  ) : (
                    <Text tone="muted" className="text-xs">
                      {texts.homePage.noAvatar}
                    </Text>
                  )}
                </div>
                <dl className="grid min-w-0 grid-cols-[max-content_1fr] gap-x-5 gap-y-1.5 text-sm">
                  <dt className="text-app-subtle">{texts.homePage.id}</dt>
                  <dd className="text-app-default truncate font-mono tabular-nums">{accessCardId}</dd>
                  <dt className="text-app-subtle">{texts.homePage.level}</dt>
                  <dd className="text-app-default font-mono tabular-nums">{on9LevelText}</dd>
                  <dt className="text-app-subtle">{texts.homePage.rating}</dt>
                  <dd className="text-app-brand font-mono font-semibold tabular-nums">{on9Rating}</dd>
                  <dt className="text-app-subtle">{texts.homePage.battlePoint}</dt>
                  <dd className="text-app-default font-mono tabular-nums">
                    {on9BattlePoint ? on9BattlePoint.toLocaleString() : '—'}
                  </dd>
                  <dt className="text-app-subtle">{texts.gamesPage.playCount}</dt>
                  <dd className="text-app-default font-mono tabular-nums">
                    {on9PlayCount ? on9PlayCount.toLocaleString() : '—'}
                  </dd>
                  <dt className="text-app-subtle">{texts.homePage.completion}</dt>
                  <dd className="text-app-default font-mono tabular-nums">{on9Complete}</dd>
                </dl>
              </div>
              <div className="border-app-line bg-app-recessed/50 flex items-center justify-between border-t px-5 py-2.5 text-xs">
                <Link to="/games/ongeki" className="text-app-brand hover:underline">
                  {texts.layout.games} →
                </Link>
                <span className="text-app-subtle font-mono tabular-nums">
                  {texts.homePage.lastPlayed(on9LastPlay)}
                </span>
              </div>
            </SectionCard>
          ) : null}
        </div>
      )}

      <SectionCard
        title={texts.homePage.games}
        extra={
          <div className="flex flex-wrap gap-1.5">
            <Link to="/team">
              <Button size="xs" variant="ghost" icon={<Trophy className="size-3.5" />}>
                {texts.nav.team}
              </Button>
            </Link>
            <Link to="/friends">
              <Button size="xs" variant="ghost" icon={<UsersThree className="size-3.5" />}>
                {texts.nav.friends}
              </Button>
            </Link>
            <Link to="/friends/ongeki">
              <Button size="xs" variant="ghost" icon={<UsersThree className="size-3.5" />}>
                {texts.nav.on9Friends}
              </Button>
            </Link>
            <Link to="/settings/profile">
              <Button size="xs" variant="ghost" icon={<GearSix className="size-3.5" />}>
                {texts.nav.settings}
              </Button>
            </Link>
          </div>
        }
      >
        {showSummarySkeleton ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="border-app-line rounded-xl border px-4 py-3.5">
                <SkeletonBox className="h-5 w-24 rounded-md" />
                <SkeletonBox className="mt-3 h-4 w-32 rounded-md" />
                <SkeletonBox className="mt-2 h-4 w-24 rounded-md" />
                <SkeletonBox className="mt-2 h-3 w-40 rounded-md" />
              </div>
            ))}
          </div>
        ) : summaryQuery.error ? (
          <Alert
            tone="danger"
            description={
              summaryQuery.error instanceof Error ? summaryQuery.error.message : texts.common.error
            }
          />
        ) : summary && hasSummary ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <CardSummaryGrid
              summary={summary}
              locale={locale === 'en' ? 'en' : 'zh'}
              texts={texts}
              ratingLabel={texts.common.rating}
              lastLoginLabel={texts.homePage.lastLogin}
            />
          </div>
        ) : (
          <Text tone="subtle" className="text-sm">
            {texts.homePage.noGameData}
          </Text>
        )}
      </SectionCard>
    </div>
  )
}
