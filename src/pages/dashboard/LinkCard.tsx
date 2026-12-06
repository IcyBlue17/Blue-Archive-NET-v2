import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowsClockwise, CreditCard, IdentificationBadge } from '@phosphor-icons/react'
import { CardSummaryGrid } from '@/components/common/CardSummaryGrid'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Input,
  PageHeader,
  ResponsiveTable,
  SectionCard,
  SkeletonBox,
  Text,
  Textarea,
  useToast,
} from '@/components/ui'
import { useAppTexts } from '@/content/texts'
import { useAuth } from '@/hooks/useAuth'
import { qk } from '@/lib/query'
import * as cardApi from '@/api/card'
import * as bridgeApi from '@/api/bridge'
import * as sdxCardApi from '@/api/sdxCard'
import type { SdgbForward } from '@/api/bridge'
import type { Card, CardSummary } from '@/lib/types'
import { useI18n } from '@/lib/i18n'
import { siteConfig } from '@/lib/siteConfig'

const DEFAULT_MIGRATE = 'mai2,chu3'

function forwardWhen(raw: string) {
  return raw.replace('T', ' ').replace(/\.\d+$/, '')
}

function forwardDetail(detail: string, forwarded: string, localOnly: string) {
  if (detail === 'forwarded') return forwarded
  if (detail === 'local-only') return localOnly
  return detail
}

function aimeDigits(raw: string) {
  return raw.replace(/\D/g, '').slice(0, 20)
}

function aimeCardFmt(raw: string) {
  const digits = aimeDigits(raw)
  return digits.replace(/(.{4})(?=.)/g, '$1 ').trim()
}

export function LinkCardPage() {
  const { locale } = useI18n()
  const copy = useAppTexts()
  const toast = useToast()
  const { user: me, refresh, loading } = useAuth()
  const qc = useQueryClient()

  const [cardId, setCardId] = useState('')
  const [linkBusy, setLinkBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  // SPAD0 FeliCa import (SorutoDX)
  const [idBlockHex, setIdBlockHex] = useState('')
  const [spad0Hex, setSpad0Hex] = useState('')
  const [bindAfterSpad0, setBindAfterSpad0] = useState(true)
  const [spad0Busy, setSpad0Busy] = useState(false)
  const [spad0Err, setSpad0Err] = useState<string | null>(null)
  const [spad0Res, setSpad0Res] = useState<sdxCardApi.Spad0ImportResult | null>(null)

  // Optional AquaDX SDGB Bridge
  const [qr, setQr] = useState('')
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [qrErr, setQrErr] = useState<string | null>(null)
  const [qrBusy, setQrBusy] = useState(false)

  const ghostQuery = useQuery<CardSummary | null>({
    queryKey: qk.cardSummary(me?.ghostCard?.luid ?? ''),
    enabled: !!me?.ghostCard?.luid,
    placeholderData: (old) => old,
    queryFn: async () => {
      const s = await cardApi.summary(me!.ghostCard!.luid)
      return s.summary
    },
  })
  const ghostSummary = ghostQuery.data ?? null
  const loadingSummary = ghostQuery.isPending && !ghostSummary

  const bridgeEnabled = siteConfig.features.sdgbBridge !== 'off'
  const statusQuery = useQuery({
    queryKey: ['sdgb-bridge-status'],
    enabled: !!me && bridgeEnabled,
    queryFn: () => bridgeApi.sdgbStatus(),
  })
  const bridgeSupported = statusQuery.data !== null && statusQuery.data !== undefined
  const forwardsQuery = useQuery({
    queryKey: ['sdgb-bridge-forwards'],
    enabled: !!me && bridgeEnabled && bridgeSupported,
    queryFn: () => bridgeApi.sdgbForwards(),
  })
  const bridgeStatus = statusQuery.data
  const forwards = forwardsQuery.data ?? []

  async function link() {
    setErr(null)
    setMsg(null)
    setLinkBusy(true)
    try {
      await cardApi.link({ cardId: aimeCardFmt(cardId), migrate: DEFAULT_MIGRATE })
      setMsg(copy.linkCard.bindSuccess)
      toast.add({ title: copy.linkCard.bindSuccess, variant: 'success' })
      await refresh()
      setCardId('')
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setLinkBusy(false)
    }
  }

  async function unlink(card: Card) {
    if (!card.luid || card.isGhost) return
    setErr(null)
    setMsg(null)
    try {
      await cardApi.unlink(card.luid)
      setMsg(copy.linkCard.unlinkSuccess)
      toast.add({ title: copy.linkCard.unlinkSuccess, variant: 'success' })
      await refresh()
      qc.removeQueries({ queryKey: qk.cardSummary(card.luid) })
    } catch (e) {
      setErr(e instanceof Error ? e.message : copy.common.failed)
    }
  }

  async function submitSpad0() {
    setSpad0Err(null)
    setSpad0Res(null)
    setSpad0Busy(true)
    try {
      const res = await sdxCardApi.importSpad0({
        idBlockHex: idBlockHex.trim(),
        spad0Hex: spad0Hex.trim(),
        bindToUser: bindAfterSpad0,
      })
      setSpad0Res(res)
      toast.add({ title: copy.sdx.spad0.success, variant: 'success' })
      if (res.linked) {
        await refresh()
      }
    } catch (e) {
      setSpad0Err(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setSpad0Busy(false)
    }
  }

  async function exchangeQr() {
    setQrErr(null)
    setQrCode(null)
    setQrBusy(true)
    try {
      const result = await bridgeApi.sdgbQrLogin(qr.trim())
      if (!/^\d{20}$/.test(result.accessCode)) {
        setQrErr(copy.common.failed)
        return
      }
      setQrCode(result.accessCode)
    } catch (e) {
      setQrErr(e instanceof Error ? e.message : copy.common.failed)
    } finally {
      setQrBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={copy.nav.cards} crumbs={[{ label: copy.nav.home, href: '/home' }]} />

      {/* Ghost Card Summary */}
      <SectionCard title={copy.linkCard.summary}>
        {loadingSummary && !ghostSummary ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="border-app-line rounded-xl border px-4 py-3">
                <SkeletonBox className="h-5 w-24 rounded-md" />
                <SkeletonBox className="mt-3 h-4 w-28 rounded-md" />
                <SkeletonBox className="mt-2 h-3 w-36 rounded-md" />
              </div>
            ))}
          </div>
        ) : !ghostSummary ? (
          <Text tone="subtle" className="text-sm">
            {copy.common.empty}
          </Text>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <CardSummaryGrid
              summary={ghostSummary}
              locale={locale === 'en' ? 'en' : 'zh'}
              texts={copy}
              ratingLabel={copy.linkCard.rating}
              lastLoginLabel={copy.homePage.lastLogin}
            />
          </div>
        )}
      </SectionCard>

      {/* Bind Aime Card & SorutoDX SPAD0 Import */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title={
            <span className="flex items-center gap-2">
              <CreditCard className="text-app-brand size-4" weight="duotone" />
              <span>{copy.linkCard.bindCard}</span>
            </span>
          }
        >
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <Text tone="subtle" className="text-xs font-medium">
                {copy.linkCard.accessCode}
              </Text>
              <Input
                value={cardId}
                inputMode="numeric"
                maxLength={24}
                className="font-mono tabular-nums"
                onChange={(e) => setCardId(aimeCardFmt(e.target.value))}
                placeholder={copy.linkCard.accessCodePlaceholder}
              />
            </label>
            {msg ? <Alert tone="success" description={msg} /> : null}
            {err ? <Alert tone="danger" description={err} /> : null}
            <div>
              <Button
                variant="primary"
                loading={linkBusy}
                disabled={aimeDigits(cardId).length !== 20}
                onClick={() => void link()}
              >
                {copy.linkCard.bind}
              </Button>
            </div>
          </div>
        </SectionCard>

        {siteConfig.features.sorutoSdx ? (
          <SectionCard
            title={
              <span className="flex items-center gap-2">
                <IdentificationBadge className="text-app-brand size-4" weight="duotone" />
                <span>{copy.sdx.spad0.title}</span>
              </span>
            }
            subtitle={copy.sdx.spad0.hint}
          >
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <Text tone="subtle" className="text-xs font-medium">
                  {copy.sdx.spad0.idBlockLabel}
                </Text>
                <Input
                  value={idBlockHex}
                  onChange={(e) => setIdBlockHex(e.target.value)}
                  className="font-mono text-xs"
                  placeholder="012E..."
                />
              </label>
              <label className="flex flex-col gap-1">
                <Text tone="subtle" className="text-xs font-medium">
                  {copy.sdx.spad0.spad0Label}
                </Text>
                <Input
                  value={spad0Hex}
                  onChange={(e) => setSpad0Hex(e.target.value)}
                  className="font-mono text-xs"
                  placeholder="32 hex chars"
                />
              </label>
              <Checkbox checked={bindAfterSpad0} onCheckedChange={setBindAfterSpad0}>
                <span className="text-xs">{copy.sdx.spad0.bindToUser}</span>
              </Checkbox>
              {spad0Err ? <Alert tone="danger" description={spad0Err} /> : null}
              {spad0Res ? (
                <div className="border-app-line bg-app-recessed space-y-1 rounded-xl border p-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-app-subtle">{copy.sdx.spad0.accessCode}</span>
                    <span className="font-mono font-semibold text-app-strong tabular-nums">
                      {spad0Res.accessCode}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-app-subtle">{copy.sdx.spad0.idm}</span>
                    <span className="font-mono tabular-nums">{spad0Res.idm}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-app-subtle">{copy.sdx.spad0.companyCode}</span>
                    <span className="font-mono tabular-nums">{spad0Res.companyCode}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-app-subtle">{copy.sdx.spad0.linked}</span>
                    <Badge tone={spad0Res.linked ? 'success' : 'neutral'}>
                      {spad0Res.linked ? copy.common.yes : copy.common.no}
                    </Badge>
                  </div>
                </div>
              ) : null}
              <div>
                <Button
                  variant="secondary"
                  loading={spad0Busy}
                  disabled={!idBlockHex.trim() || !spad0Hex.trim()}
                  onClick={() => void submitSpad0()}
                >
                  {copy.sdx.spad0.submit}
                </Button>
              </div>
            </div>
          </SectionCard>
        ) : null}
      </div>

      {/* Linked Cards Table */}
      <SectionCard title={copy.linkCard.linkedCards} padding="none">
        {loading && !me ? (
          <div className="space-y-3 p-4">
            <SkeletonBox className="h-10 w-full rounded-lg" />
            <SkeletonBox className="h-10 w-full rounded-lg" />
          </div>
        ) : (
          <ResponsiveTable<Card>
            className="border-0 rounded-none"
            rowKey={(c) => c.luid}
            dataSource={me?.cards ?? []}
            emptyText={copy.linkCard.noCards}
            columns={[
              {
                title: copy.linkCard.cardNumber,
                key: 'luid',
                render: (_, c) => <span className="font-mono text-xs sm:text-sm tabular-nums">{c.luid}</span>,
              },
              {
                title: copy.linkCard.status,
                key: 'status',
                render: (_, c) => (
                  <div className="flex flex-wrap gap-1.5">
                    {c.isGhost ? (
                      <Badge tone="neutral">{copy.linkCard.ghost}</Badge>
                    ) : (
                      <Badge tone="success" dot>
                        {copy.linkCard.linked}
                      </Badge>
                    )}
                    {c.rankingBanned ? <Badge tone="danger">{copy.linkCard.rankingBanned}</Badge> : null}
                  </div>
                ),
              },
              {
                title: copy.linkCard.action,
                key: 'action',
                align: 'end',
                render: (_, c) =>
                  !c.isGhost ? (
                    <Button danger size="xs" onClick={() => void unlink(c)}>
                      {copy.linkCard.unlink}
                    </Button>
                  ) : (
                    <Text tone="muted" className="text-xs">
                      {copy.common.empty}
                    </Text>
                  ),
              },
            ]}
          />
        )}
      </SectionCard>

      {/* Optional AquaDX SDGB Bridge (hidden gracefully on SorutoDX where bridge returns 404) */}
      {bridgeEnabled && bridgeSupported && bridgeStatus ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title={copy.linkCard.qrTitle} subtitle={copy.linkCard.qrHint}>
            <div className="flex flex-col gap-3">
              <Textarea
                value={qr}
                rows={3}
                maxLength={512}
                onChange={(e) => setQr(e.target.value)}
                placeholder={copy.linkCard.qrPlaceholder}
              />
              {qrCode ? (
                <Alert
                  tone="success"
                  description={
                    <span className="font-mono tabular-nums">
                      {copy.linkCard.qrAccessCode}: {qrCode}
                    </span>
                  }
                />
              ) : null}
              {qrErr ? <Alert tone="danger" description={qrErr} /> : null}
              <div>
                <Button
                  loading={qrBusy}
                  disabled={qr.trim().length === 0}
                  onClick={() => void exchangeQr()}
                >
                  {copy.linkCard.qrSubmit}
                </Button>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title={copy.linkCard.bridgeTitle}
            extra={
              <Button
                size="xs"
                icon={<ArrowsClockwise className="size-3.5" />}
                onClick={() => {
                  void statusQuery.refetch()
                  void forwardsQuery.refetch()
                }}
              >
                {copy.linkCard.refresh}
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="grid gap-2 text-xs sm:grid-cols-2">
                <div className="border-app-line bg-app-recessed rounded-lg border px-3 py-2">
                  <div className="text-app-muted">{copy.linkCard.bridgeState}</div>
                  <div className="mt-0.5 font-medium text-app-strong">
                    {bridgeStatus.ready
                      ? copy.linkCard.bridgeReady
                      : bridgeStatus.enabled
                        ? copy.linkCard.bridgeNotReady
                        : copy.linkCard.bridgeOff}
                  </div>
                </div>
                <div className="border-app-line bg-app-recessed rounded-lg border px-3 py-2">
                  <div className="text-app-muted">{copy.linkCard.liveSessions}</div>
                  <div className="mt-0.5 font-mono font-medium text-app-strong tabular-nums">
                    {bridgeStatus.liveSessions}
                  </div>
                </div>
                <div className="border-app-line bg-app-recessed rounded-lg border px-3 py-2">
                  <div className="text-app-muted">{copy.linkCard.musicCutoff}</div>
                  <div className="mt-0.5 font-mono font-medium text-app-strong tabular-nums">
                    {bridgeStatus.localOnlyMusicAbove > 0
                      ? bridgeStatus.localOnlyMusicAbove
                      : copy.linkCard.cutoffOff}
                  </div>
                </div>
                <div className="border-app-line bg-app-recessed rounded-lg border px-3 py-2">
                  <div className="text-app-muted">{copy.linkCard.socks}</div>
                  <div className="mt-0.5 font-medium text-app-strong">
                    {bridgeStatus.socks ? copy.linkCard.socksOn : copy.linkCard.socksOff} ·{' '}
                    {bridgeStatus.maiEncoding}
                  </div>
                </div>
              </div>

              <ResponsiveTable<SdgbForward>
                rowKey={(row) => row.id}
                dataSource={forwards}
                emptyText={copy.linkCard.noForwards}
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                columns={[
                  {
                    title: copy.linkCard.forwardTime,
                    key: 'time',
                    render: (_, row) => (
                      <span className="font-mono text-xs tabular-nums">{forwardWhen(row.createdAt)}</span>
                    ),
                  },
                  { title: copy.linkCard.forwardApi, dataIndex: 'api', key: 'api' },
                  {
                    title: copy.linkCard.forwardResult,
                    key: 'result',
                    render: (_, row) => (
                      <Badge
                        tone={
                          row.detail === 'local-only'
                            ? 'neutral'
                            : row.succeeded
                              ? 'success'
                              : 'danger'
                        }
                      >
                        {row.detail === 'local-only'
                          ? copy.linkCard.localOnly
                          : row.succeeded
                            ? copy.linkCard.forwarded
                            : copy.common.failed}
                      </Badge>
                    ),
                  },
                  {
                    title: copy.linkCard.forwardDetail,
                    key: 'detail',
                    render: (_, row) =>
                      forwardDetail(row.detail, copy.linkCard.forwarded, copy.linkCard.localOnly),
                  },
                  {
                    title: copy.linkCard.officialUser,
                    dataIndex: 'officialUserId',
                    key: 'user',
                    render: (_, row) => (
                      <span className="font-mono text-xs tabular-nums">{row.officialUserId}</span>
                    ),
                  },
                ]}
              />
            </div>
          </SectionCard>
        </div>
      ) : null}
    </div>
  )
}
