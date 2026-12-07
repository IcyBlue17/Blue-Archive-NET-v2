import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  Link2,
  QrCode,
  Radio,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { apiSdx, apiV2, ApiError } from '@/api/client'
import type { Card, CardSummary, SdgbForward, SdgbStatus, Spad0ImportResult } from '@/api/types'
import { GAMES, siteConfig, type GameId } from '@/lib/config'
import { useUserGames } from '@/lib/useUserGames'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { fmtDateTime, fmtRating, fmtRelative, formatCardLuid } from '@/lib/format'
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Stat,
  StatGrid,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'

export function CardsPage() {
  const { bi, locale, t } = useI18n()
  const { user, isAuthenticated, isLoading, refetchMe } = useAuth()
  const qc = useQueryClient()

  // Link card dialog
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkCardId, setLinkCardId] = useState('')
  // Games whose save on the card should move onto the account (AquaDX `migrate=chu3,mai2`).
  const [linkMigrate, setLinkMigrate] = useState<GameId[] | null>(null)
  const parsedCard = parseCardInput(linkCardId)
  const userGames = useUserGames()

  // Unlink confirm
  const [unlinkTarget, setUnlinkTarget] = useState<Card | null>(null)

  // Summary preview dialog
  const [previewCardId, setPreviewCardId] = useState<string | null>(null)

  // SPAD0 dialog
  const [spad0Open, setSpad0Open] = useState(false)
  const [idBlockHex, setIdBlockHex] = useState('')
  const [spad0Hex, setSpad0Hex] = useState('')
  const [bindToUser, setBindToUser] = useState(true)
  const [spad0Result, setSpad0Result] = useState<Spad0ImportResult | null>(null)

  // SDGB QR login
  const [qrInput, setQrInput] = useState('')
  const [qrAccessCode, setQrAccessCode] = useState<string | null>(null)

  const bridgeEnabled = siteConfig.features?.sdgbBridge !== 'off'

  const previewQuery = useQuery({
    queryKey: ['card', 'summary', previewCardId],
    queryFn: () =>
      apiSdx<{ card: Card; summary: CardSummary }>('/api/sdx/me/cards/preview', {
        method: 'POST',
        body: { cardId: previewCardId ?? '' },
      }),
    enabled: Boolean(previewCardId),
  })

  const sdgbStatusQuery = useQuery({
    queryKey: ['bridge', 'status'],
    queryFn: () => apiV2<SdgbStatus>('/api/v2/bridge/status', { method: 'GET' }),
    enabled: isAuthenticated && bridgeEnabled,
    retry: false,
  })

  const sdgbForwardsQuery = useQuery({
    queryKey: ['bridge', 'forwards'],
    queryFn: () => apiV2<SdgbForward[]>('/api/v2/bridge/forwards', { method: 'GET' }),
    enabled: isAuthenticated && bridgeEnabled && Boolean(sdgbStatusQuery.data?.enabled),
    retry: false,
  })

  // Look the card up first so we can show which saves it carries.
  const linkPreviewQuery = useQuery({
    queryKey: ['card', 'summary', 'link', parsedCard.value],
    queryFn: () =>
      apiSdx<{ card: Card; summary: CardSummary }>('/api/sdx/me/cards/preview', {
        method: 'POST',
        body: { cardId: parsedCard.value },
      }),
    enabled: linkOpen && parsedCard.valid,
    retry: false,
  })
  const linkIsNewCard =
    linkPreviewQuery.error instanceof ApiError && linkPreviewQuery.error.status === 404
  const linkCardGames = GAMES.filter((g) => Boolean(linkPreviewQuery.data?.summary?.[g.id])).map((g) => g.id)
  // Default: move a card save over unless the account already has one for that game.
  const migrateSelection =
    linkMigrate ?? linkCardGames.filter((g) => !userGames.data?.[g])

  const closeLink = () => {
    setLinkOpen(false)
    setLinkCardId('')
    setLinkMigrate(null)
  }

  const linkMutation = useMutation({
    mutationFn: () =>
      apiSdx<Card>('/api/sdx/me/cards', {
        method: 'POST',
        body: {
          cardId: parsedCard.value,
          migrate: migrateSelection,
        },
      }),
    onSuccess: async () => {
      await refetchMe()
      void qc.invalidateQueries({ queryKey: ['home', 'user-games'] })
      toast.success(bi('卡片已绑定', 'Card linked'))
      closeLink()
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('绑定失败', 'Link failed'))
    },
  })

  const unlinkMutation = useMutation({
    mutationFn: (cardId: string) =>
      apiSdx(`/api/sdx/me/cards/${encodeURIComponent(cardId)}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await refetchMe()
      void qc.invalidateQueries({ queryKey: ['home', 'user-games'] })
      toast.success(bi('卡片已解绑', 'Card unlinked'))
      setUnlinkTarget(null)
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('解绑失败', 'Unlink failed'))
    },
  })

  const spad0Mutation = useMutation({
    mutationFn: () =>
      apiSdx<Spad0ImportResult>('/api/sdx/card/spad0', {
        method: 'POST',
        body: {
          idBlockHex: idBlockHex.trim(),
          spad0Hex: spad0Hex.trim(),
          bindToUser,
        },
      }),
    onSuccess: async (res) => {
      setSpad0Result(res)
      if (res.linked) {
        await refetchMe()
      }
      toast.success(bi('SPAD0 导入成功', 'SPAD0 imported'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('导入失败', 'Import failed'))
    },
  })

  const qrMutation = useMutation({
    mutationFn: () =>
      apiV2<{ accessCode: string }>('/api/v2/bridge/qr-login', {
        body: { qr: qrInput.trim() },
      }),
    onSuccess: (res) => {
      setQrAccessCode(res.accessCode)
      setQrInput('')
      void qc.invalidateQueries({ queryKey: ['bridge', 'forwards'] })
      toast.success(bi('QR 登录成功', 'QR login succeeded'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('QR 登录失败', 'QR login failed'))
    },
  })

  if (isLoading) return <PageSkeleton />

  // Real cards first; the account's ghost card is listed last and not counted.
  const cards = [...(user?.cards ?? [])].sort((a, b) => Number(Boolean(a.isGhost)) - Number(Boolean(b.isGhost)))
  const realCardCount = cards.filter((c) => !c.isGhost).length
  const bridgeStatus = sdgbStatusQuery.data
  const forwards = sdgbForwardsQuery.data ?? []
  const bridgeUnavailable =
    sdgbStatusQuery.isError &&
    sdgbStatusQuery.error instanceof ApiError &&
    [404, 405, 501].includes(sdgbStatusQuery.error.status)

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(t('common.copied'))
    } catch {
      toast.error(bi('复制失败', 'Copy failed'))
    }
  }

  const handleQrSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!qrInput.trim()) return
    qrMutation.mutate()
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('nav.cards')}
        badge={<Badge mono>{realCardCount}</Badge>}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSpad0Result(null)
                setSpad0Open(true)
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              {bi('导入 SPAD0', 'Import SPAD0')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => setLinkOpen(true)}>
              <Link2 className="h-3.5 w-3.5" />
              {bi('绑定卡片', 'Link Card')}
            </Button>
          </div>
        }
      />

      {/* Linked Cards */}
      <section className="space-y-3">
        <SectionHeader title={bi('已绑定卡片', 'Linked Cards')} meta={realCardCount} />

        {realCardCount === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-6 w-6" />}
            title={bi('尚未绑定卡片', 'No cards linked')}
            description={bi('绑定后，用这张卡在机台上的成绩会显示在这个账号里。', 'Once linked, plays with the card show up on this account.')}
            action={
              <Button variant="primary" size="sm" onClick={() => setLinkOpen(true)}>
                <Link2 className="h-3.5 w-3.5" />
                {bi('绑定卡片', 'Link Card')}
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{bi('卡号 (Access Code)', 'Access Code')}</TableHeader>
                <TableHeader>Ext ID</TableHeader>
                <TableHeader>{t('common.status')}</TableHeader>
                <TableHeader>{bi('最近刷卡', 'Last Access')}</TableHeader>
                <TableHeader className="text-right">{t('common.actions')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {cards.map((card) => (
                <TableRow key={card.luid}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs tabular-nums text-fg">
                        {formatCardLuid(card.luid)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText(card.luid)}
                        className="rounded p-1 text-fg-subtle hover:bg-surface-subtle hover:text-fg cursor-pointer"
                        title={t('common.copy')}
                        aria-label={`${t('common.copy')} ${formatCardLuid(card.luid)}`}
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums text-fg-muted">
                    {card.extId ?? '—'}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      {card.isGhost ? (
                        <Badge tone="info">
                          <span title={bi('账号自带的虚拟卡，用来存放网页端导入的存档，不能解绑。', 'Virtual card that comes with your account. It holds saves imported on the web and cannot be unlinked.')}>
                            {bi('账号虚拟卡', 'Account card')}
                          </span>
                        </Badge>
                      ) : null}
                      {card.rankingBanned ? (
                        <Badge tone="danger">{t('common.banned')}</Badge>
                      ) : (
                        <Badge tone="success">{t('common.active')}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-fg-subtle tabular-nums whitespace-nowrap">
                    {fmtRelative(card.accessTime, locale)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => setPreviewCardId(card.luid)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {bi('摘要', 'Summary')}
                      </Button>
                      {card.isGhost ? null : (
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-danger hover:text-danger"
                          onClick={() => setUnlinkTarget(card)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {bi('解绑', 'Unlink')}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {realCardCount > 0 && cards.some((c) => c.isGhost) ? (
          <p className="text-xs text-fg-subtle">
            {bi(
              '“账号虚拟卡”是注册时自动生成的，用来存放网页端导入的存档，不能解绑，也不会算进卡片数量。',
              'The "Account card" is created with your account to hold saves imported on the web. It cannot be unlinked and is not counted.',
            )}
          </p>
        ) : null}
      </section>

      {/* SDGB Bridge */}
      {bridgeEnabled && !bridgeUnavailable ? (
        <section className="space-y-4 pt-2 border-t border-border">
          <SectionHeader
            title="SDGB Bridge"
            action={
              bridgeStatus ? (
                <Badge tone={bridgeStatus.enabled && bridgeStatus.ready ? 'success' : 'neutral'}>
                  <Radio className="h-3 w-3" />
                  {bridgeStatus.enabled && bridgeStatus.ready
                    ? bi('就绪', 'Ready')
                    : t('common.disabled')}
                </Badge>
              ) : null
            }
          />

          {bridgeStatus ? (
            <>
              <StatGrid>
                <Stat
                  label={t('common.status')}
                  value={bridgeStatus.ready ? bi('在线', 'Online') : bi('离线', 'Offline')}
                />
                <Stat
                  label={bi('活跃会话', 'Live Sessions')}
                  value={bridgeStatus.liveSessions}
                />
                <Stat
                  label={bi('本地曲目阈值', 'Local Music >')}
                  value={bridgeStatus.localOnlyMusicAbove}
                />
                <Stat
                  label="Encoding"
                  value={bridgeStatus.maiEncoding || '—'}
                  meta={bridgeStatus.socks ? 'SOCKS5' : 'Direct'}
                />
              </StatGrid>

              <form onSubmit={handleQrSubmit} className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[240px]">
                  <Field label={bi('SDGB 二维码登录', 'SDGB QR Login')} htmlFor="sdgb-qr">
                    <Input
                      id="sdgb-qr"
                      leadingIcon={<QrCode className="h-3.5 w-3.5" />}
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value)}
                      placeholder="SGWCMAID..."
                      className="font-mono text-xs"
                    />
                  </Field>
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={qrMutation.isPending}
                  disabled={!qrInput.trim()}
                >
                  {bi('解析并登录', 'Submit QR')}
                </Button>
              </form>

              {qrAccessCode ? (
                <div className="flex items-center justify-between gap-3 rounded-md border border-success/20 bg-success-subtle px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                    <span className="text-fg-muted">Access Code:</span>
                    <span className="font-mono font-medium text-fg tabular-nums">
                      {formatCardLuid(qrAccessCode)}
                    </span>
                  </div>
                  <Button variant="ghost" size="xs" onClick={() => void copyText(qrAccessCode)}>
                    <Copy className="h-3 w-3" />
                    {t('common.copy')}
                  </Button>
                </div>
              ) : null}

              <div className="space-y-2.5">
                <SectionHeader
                  title={bi('转发记录', 'Forward History')}
                  meta={forwards.length}
                />
                {forwards.length === 0 ? (
                  <EmptyState title={t('common.empty')} />
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeader>API</TableHeader>
                        <TableHeader>{t('common.status')}</TableHeader>
                        <TableHeader>{bi('详情', 'Detail')}</TableHeader>
                        <TableHeader className="text-right">UID</TableHeader>
                        <TableHeader className="text-right">{bi('时间', 'Time')}</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {forwards.map((fw) => (
                        <TableRow key={fw.id}>
                          <TableCell className="font-mono text-xs font-medium">{fw.api}</TableCell>
                          <TableCell>
                            {fw.succeeded ? (
                              <Badge tone="success">
                                <CheckCircle2 className="h-3 w-3" />
                                OK
                              </Badge>
                            ) : (
                              <Badge tone="danger">
                                <XCircle className="h-3 w-3" />
                                ERR
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-fg-muted max-w-[260px] truncate">
                            {fw.detail}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs tabular-nums text-fg-muted">
                            {fw.officialUserId}
                          </TableCell>
                          <TableCell className="text-right text-xs text-fg-subtle tabular-nums whitespace-nowrap">
                            {fmtDateTime(fw.createdAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      {/* Link Card Dialog */}
      <Dialog
        open={linkOpen}
        onClose={closeLink}
        title={bi('绑定 Aime / FeliCa 卡片', 'Link Card')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeLink}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={linkMutation.isPending}
              disabled={!parsedCard.valid || linkPreviewQuery.isFetching}
              onClick={() => linkMutation.mutate()}
            >
              {bi('绑定', 'Link')}
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (parsedCard.valid && !linkPreviewQuery.isFetching) linkMutation.mutate()
          }}
        >
          <Field
            label={bi('卡号', 'Card number')}
            htmlFor="link-luid"
            required
            hint={
              linkCardId.trim() === ''
                ? bi(
                    '卡背面的 20 位 Access Code，或 Amusement IC / 手机的 16 位 FeliCa IDm。',
                    '20-digit access code printed on the back, or the 16-character FeliCa IDm of an Amusement IC card / phone.',
                  )
                : parsedCard.valid
                  ? parsedCard.kind === 'felica'
                    ? bi(`FeliCa IDm：${parsedCard.value}`, `FeliCa IDm: ${parsedCard.value}`, `FeliCa IDm: ${parsedCard.value}`)
                    : bi(`Access Code：${parsedCard.value}`, `Access code: ${parsedCard.value}`, `アクセスコード: ${parsedCard.value}`)
                  : bi(
                      `已输入 ${parsedCard.digits} 位，Access Code 需要 20 位数字，FeliCa IDm 需要 16 位十六进制。`,
                      `${parsedCard.digits} characters so far. Access codes are 20 digits; FeliCa IDm is 16 hex characters.`,
                      `${parsedCard.digits} 文字入力済み。アクセスコードは 20 桁の数字、FeliCa IDm は 16 桁の 16 進数です。`,
                    )
            }
          >
            <Input
              id="link-luid"
              className="font-mono"
              value={linkCardId}
              onChange={(e) => {
                setLinkCardId(e.target.value)
                setLinkMigrate(null)
              }}
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="0000 0000 0000 0000 0000"
            />
          </Field>

          {parsedCard.valid ? (
            linkPreviewQuery.isFetching ? (
              <div className="text-xs text-fg-subtle">{bi('正在查询这张卡…', 'Looking up this card…')}</div>
            ) : linkIsNewCard ? (
              <div className="rounded-md bg-surface-subtle/60 px-3 py-2 text-xs text-fg-muted">
                {bi('这是一张新卡，绑定后用它刷卡的成绩会记到你的账号上。', 'This card is new here. Plays with it will be saved to your account once linked.')}
              </div>
            ) : linkPreviewQuery.data ? (
              linkCardGames.length === 0 ? (
                <div className="rounded-md bg-surface-subtle/60 px-3 py-2 text-xs text-fg-muted">
                  {bi('这张卡上还没有存档。', 'This card has no saves yet.')}
                </div>
              ) : (
                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium text-fg-muted">
                    {bi('把卡上的存档迁到账号', 'Move saves from this card to your account')}
                  </legend>
                  <p className="text-[11px] text-fg-subtle">
                    {bi(
                      '勾选的游戏会用卡上的存档；如果账号已有该游戏存档，账号原来的存档会被替换。不勾选则两边保持不变。',
                      "Checked games use the card's save. If your account already has a save for that game, it gets replaced. Unchecked games stay as they are.",
                    )}
                  </p>
                  {linkCardGames.map((g) => {
                    const info = linkPreviewQuery.data?.summary?.[g]
                    const conflict = Boolean(userGames.data?.[g])
                    const checked = migrateSelection.includes(g)
                    return (
                      <label
                        key={g}
                        className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-xs"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium text-fg">
                            {GAMES.find((x) => x.id === g)?.name}
                          </span>
                          <span className="block text-fg-subtle truncate">
                            <span className="inline-flex flex-wrap items-center gap-x-2">
                              <span>{info?.name}</span>
                              <span>{fmtRating(g, info?.rating)}</span>
                              {conflict ? <span>{bi('账号已有存档，会被替换', 'replaces your current save')}</span> : null}
                            </span>
                          </span>
                        </span>
                        <Switch
                          checked={checked}
                          onCheckedChange={(v) =>
                            setLinkMigrate(v ? [...migrateSelection, g] : migrateSelection.filter((x) => x !== g))
                          }
                          label={GAMES.find((x) => x.id === g)?.name}
                        />
                      </label>
                    )
                  })}
                </fieldset>
              )
            ) : linkPreviewQuery.error instanceof Error ? (
              <div role="alert" className="text-xs text-danger">
                {linkPreviewQuery.error.message}
              </div>
            ) : null
          ) : null}
        </form>
      </Dialog>

      {/* Card Summary Preview Dialog */}
      <Dialog
        open={Boolean(previewCardId)}
        onClose={() => setPreviewCardId(null)}
        title={bi('卡片数据摘要', 'Card Summary')}
        size="md"
      >
        {previewQuery.isLoading ? (
          <PageSkeleton />
        ) : previewQuery.data ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-fg-muted pb-3 border-b border-border">
              <span>{formatCardLuid(previewQuery.data.card.luid)}</span>
              <span>Ext #{previewQuery.data.card.extId ?? '—'}</span>
            </div>
            <div className="divide-y divide-border">
              {GAMES.map((g) => {
                const info = previewQuery.data.summary[g.id]
                return (
                  <div key={g.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: g.accent }}
                      />
                      <span className="font-medium text-fg">{g.name}</span>
                    </div>
                    {info ? (
                      <div className="flex items-center gap-3 text-xs tabular-nums">
                        <span className="text-fg-muted">{info.name}</span>
                        <Badge mono>{fmtRating(g.id, info.rating)}</Badge>
                        <span className="text-fg-subtle">{fmtRelative(info.lastLogin, locale)}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-fg-subtle">—</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <EmptyState title={t('common.empty')} />
        )}
      </Dialog>

      {/* SPAD0 Import Dialog */}
      <Dialog
        open={spad0Open}
        onClose={() => setSpad0Open(false)}
        title={bi('导入 FeliCa SPAD0', 'Import FeliCa SPAD0')}
        size="md"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setSpad0Open(false)}>
              {t('common.close')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={spad0Mutation.isPending}
              disabled={!idBlockHex.trim() || !spad0Hex.trim()}
              onClick={() => spad0Mutation.mutate()}
            >
              {bi('导入', 'Import')}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="ID Block (Hex)" htmlFor="spad0-idblock" required>
            <Input
              id="spad0-idblock"
              className="font-mono text-xs"
              value={idBlockHex}
              onChange={(e) => setIdBlockHex(e.target.value)}
              placeholder="012E456789ABCDEF..."
            />
          </Field>
          <Field label="SPAD0 (Hex)" htmlFor="spad0-hex" required>
            <Input
              id="spad0-hex"
              className="font-mono text-xs"
              value={spad0Hex}
              onChange={(e) => setSpad0Hex(e.target.value)}
              placeholder="0001020304050607..."
            />
          </Field>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-medium text-fg-muted">
              {bi('自动绑定到当前账号', 'Bind to current account')}
            </span>
            <Switch checked={bindToUser} onCheckedChange={setBindToUser} label={bi('自动绑定到当前账号', 'Bind to current account')} />
          </div>

          {spad0Result ? (
            <div className="rounded-md border border-success/20 bg-success-subtle p-3 space-y-1 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-fg-muted">Access Code</span>
                <span className="text-fg font-medium">{formatCardLuid(spad0Result.accessCode)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fg-muted">IDm</span>
                <span className="text-fg">{spad0Result.idm}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-fg-muted">Status</span>
                <span className="text-success">
                  {spad0Result.linked ? bi('已注册并绑定', 'Registered & Linked') : bi('已注册', 'Registered')}
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </Dialog>

      {/* Unlink Confirm */}
      <ConfirmDialog
        open={Boolean(unlinkTarget)}
        onClose={() => setUnlinkTarget(null)}
        onConfirm={() => {
          if (unlinkTarget) unlinkMutation.mutate(unlinkTarget.luid)
        }}
        title={bi('解绑卡片', 'Unlink Card')}
        confirmLabel={bi('解绑', 'Unlink')}
        cancelLabel={t('common.cancel')}
        danger
        loading={unlinkMutation.isPending}
      >
        <p className="text-xs font-mono text-fg-muted">
          {unlinkTarget ? formatCardLuid(unlinkTarget.luid) : ''}
        </p>
      </ConfirmDialog>
    </div>
  )
}

/**
 * Normalise what the user typed into the format AquaDX / SorutoDX accept:
 * 20-digit access codes as "xxxx xxxx xxxx xxxx xxxx", FeliCa IDm as "01:2e:…".
 * Sending bare digits gets "Invalid card ID" for cards the server has not seen yet.
 */
function parseCardInput(raw: string): { valid: boolean; value: string; kind?: 'access' | 'felica'; digits: number } {
  const compact = raw.replace(/[\s:-]/g, '')
  if (/^\d{20}$/.test(compact)) {
    return { valid: true, kind: 'access', value: compact.match(/.{4}/g)!.join(' '), digits: 20 }
  }
  if (/^[0-9a-fA-F]{16}$/.test(compact)) {
    return { valid: true, kind: 'felica', value: compact.toLowerCase().match(/.{2}/g)!.join(':'), digits: 16 }
  }
  return { valid: false, value: '', digits: compact.length }
}
