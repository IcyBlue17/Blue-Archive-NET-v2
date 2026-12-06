import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { GameSummaryPanel } from '@/components/game/GameSummaryPanel'
import { ReportModal } from '@/components/moderation/ReportModal'
import { BuildInfoFooter } from '@/components/layout/buildinfo'
import * as userApi from '@/api/user'
import * as gameApi from '@/api/game'
import { qk } from '@/lib/query'
import type { AquaNetUser, GameName, GenericGameSummary } from '@/lib/types'
import { isLoggedIn } from '@/api/client'
import { gameTitle } from '@/lib/gameTitles'
import { useI18n } from '@/lib/i18n'
import { useAppTexts } from '@/content/texts'
import { Alert, Button, SectionCard, Tabs, Text, useToast } from '@/components/ui'

const GAMES: GameName[] = ['chu3', 'mai2', 'ongeki', 'wacca']

function pickPublicUser(raw: unknown): Partial<AquaNetUser> {
  if (typeof raw !== 'object' || raw === null) return {}
  return raw as Partial<AquaNetUser>
}

export function UserProfilePage() {
  const { username, game: gameParam } = useParams<{ username: string; game?: string }>()
  const { locale } = useI18n()
  const texts = useAppTexts()
  const toast = useToast()
  const qc = useQueryClient()
  const loc = locale === 'en' ? 'en' : 'zh'
  const [game, setGame] = useState<GameName>((gameParam as GameName) || 'chu3')
  const [publicInfo, setPublicInfo] = useState<Partial<AquaNetUser> | null>(null)
  const [summary, setSummary] = useState<GenericGameSummary | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [rivalBusy, setRivalBusy] = useState(false)

  useEffect(() => {
    if (gameParam && GAMES.includes(gameParam as GameName)) setGame(gameParam as GameName)
  }, [gameParam])

  useEffect(() => {
    if (!username) return
    setErr(null)
    void userApi
      .userInfo(username)
      .then((d) => setPublicInfo(pickPublicUser(d)))
      .catch((e) => setErr(e instanceof Error ? e.message : texts.userProfile.notFound))
  }, [texts.userProfile.notFound, username])

  useEffect(() => {
    if (!username) return
    let cancelled = false
    setSummary(null)
    void gameApi
      .userSummary(username, game)
      .then((s) => {
        if (!cancelled) setSummary(s)
      })
      .catch(() => {
        if (!cancelled) setSummary(null)
      })
    return () => {
      cancelled = true
    }
  }, [username, game])

  async function toggleRival() {
    if (!username || !summary || rivalBusy) return
    const isAdd = !summary.rival
    setRivalBusy(true)
    try {
      if (game === 'chu3') {
        if (isAdd) {
          const row = await gameApi.chu3RivalAdd(username)
          setSummary((old) => (old ? { ...old, rival: true, rivalExtId: row.rivalExtId } : old))
        } else {
          if (!summary.rivalExtId) throw new Error(texts.userProfile.missingRivalId)
          await gameApi.chu3RivalRemove(summary.rivalExtId)
          setSummary((old) => (old ? { ...old, rival: false, rivalExtId: null } : old))
        }
        await qc.invalidateQueries({ queryKey: qk.chu3Rivals })
      } else if (game === 'ongeki') {
        if (isAdd) {
          const row = await gameApi.ongekiRivalAdd(username)
          setSummary((old) => (old ? { ...old, rival: true, rivalExtId: row.rivalExtId } : old))
        } else {
          if (!summary.rivalExtId) throw new Error(texts.userProfile.missingRivalId)
          await gameApi.ongekiRivalRemove(summary.rivalExtId)
          setSummary((old) => (old ? { ...old, rival: false, rivalExtId: null } : old))
        }
        await qc.invalidateQueries({ queryKey: qk.ongekiRivals })
      } else if (game === 'mai2') {
        if (isAdd) {
          const row = await gameApi.mai2RivalAdd(username)
          setSummary((old) => (old ? { ...old, rival: true, rivalExtId: row.rivalId } : old))
        } else {
          if (!summary.rivalExtId) throw new Error(texts.userProfile.missingRivalId)
          await gameApi.mai2RivalRemove(summary.rivalExtId)
          setSummary((old) => (old ? { ...old, rival: false, rivalExtId: null } : old))
        }
        await qc.invalidateQueries({ queryKey: qk.mai2Rivals })
      } else {
        await gameApi.setRival(game, username, isAdd)
        setSummary((old) => (old ? { ...old, rival: isAdd } : old))
      }

      toast.add({
        title: isAdd ? texts.userProfile.friendAdded : texts.userProfile.friendRemoved,
        description: texts.userProfile.friendChangedDesc(username, isAdd),
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : texts.common.requestFailed
      toast.add({
        title: texts.userProfile.friendActionFailed,
        description: msg,
        variant: 'error',
      })
    } finally {
      setRivalBusy(false)
    }
  }

  if (!username) return <Text>{texts.userProfile.invalidUser}</Text>

  const display = publicInfo?.displayName || publicInfo?.username || username
  const showRivalBtn =
    isLoggedIn() &&
    typeof summary?.rival === 'boolean' &&
    (game === 'mai2' || game === 'chu3' || game === 'ongeki')
  const rivalText =
    game === 'chu3' || game === 'ongeki'
      ? summary?.rival
        ? texts.userProfile.removeFriend
        : texts.userProfile.addFriend
      : summary?.rival
        ? texts.userProfile.removeRival
        : texts.userProfile.addRival

  return (
    <div className="bg-app-surface flex min-h-dvh flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-4">
          <Link to="/home">
            <Button size="xs" variant="ghost">
              ← {texts.nav.home}
            </Button>
          </Link>
        </div>

        <SectionCard
          title={display}
          subtitle={<span className="font-mono">@{username}</span>}
          extra={
            <div className="flex items-center gap-2">
              {showRivalBtn ? (
                <Button size="xs" variant="primary" onClick={() => void toggleRival()} disabled={rivalBusy}>
                  {rivalBusy ? texts.common.working : rivalText}
                </Button>
              ) : null}
              {isLoggedIn() ? (
                <ReportModal
                  kind="user_name"
                  targetId={username}
                  content={summary?.name || display}
                />
              ) : null}
            </div>
          }
        >
          {publicInfo?.profileBio ? (
            <p className="text-app-default text-sm">{publicInfo.profileBio}</p>
          ) : null}
          {publicInfo?.country ? (
            <p className="text-app-subtle mt-2 text-xs">
              {publicInfo.country}
              {publicInfo.region ? ` · ${publicInfo.region}` : ''}
            </p>
          ) : null}
          {err ? <Alert tone="danger" description={err} className="mt-3" /> : null}
        </SectionCard>

        <div className="mt-6">
          <Tabs
            items={GAMES.map((g) => ({ key: g, label: gameTitle(g, loc) }))}
            activeKey={game}
            onChange={(v) => setGame(v as GameName)}
          />
        </div>

        <div className="mt-4">
          <GameSummaryPanel
            game={game}
            summary={summary}
            title={texts.userProfile.gameDataTitle(game)}
          />
        </div>
      </main>
      <BuildInfoFooter className="mx-auto w-full max-w-3xl px-6 pb-6" />
    </div>
  )
}
