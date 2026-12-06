import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Image as ImageIcon, Layers, LockOpen, Save, Sparkles, Upload, User } from 'lucide-react'
import { apiV2, getPortraitUrl } from '@/api/client'
import type { GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { fmtNumber } from '@/lib/format'
import { usePageEnter } from '@/lib/motion'
import { GameIcon } from '@/components/GameIcon'
import { avatarSvg } from '@/mock/art'
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Select,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  toast,
} from '@/components/ui'
import { GameSwitcher, getErrMessage } from './shared'

type CollectibleGame = 'chu3' | 'mai2' | 'ongeki'

interface BoxItem {
  itemKind?: number
  itemId?: number
  stock?: number
}

interface CharacterRow {
  characterId: number
  level?: number
  awakening?: number
  useCount?: number
  intimateLevel?: number
  costumeId?: number
  attachmentId?: number
}

interface OngekiCardRow {
  cardId: number
  level?: number
  maxLevel?: number
  exp?: number
  digitalStock?: number
  kaikaDate?: string
  choKaikaDate?: string
  skillId?: number
}

interface OngekiDeckRow {
  deckId: number
  cardId1: number
  cardId2: number
  cardId3: number
}

interface GenericUserBox {
  user?: Record<string, unknown>
  items?: BoxItem[]
  characters?: number[]
  characterRows?: CharacterRow[]
  cards?: OngekiCardRow[]
  decks?: OngekiDeckRow[]
}

function resolveCollectibleGame(paramGame?: string, pathname = ''): CollectibleGame {
  if (paramGame === 'mai2' || paramGame === 'chu3' || paramGame === 'ongeki') return paramGame
  if (pathname.includes('/mai2')) return 'mai2'
  if (pathname.includes('/ongeki')) return 'ongeki'
  return 'chu3'
}

const EQUIP_FIELDS: Record<CollectibleGame, Array<{ field: string; label: string }>> = {
  chu3: [
    { field: 'characterId', label: 'Character' },
    { field: 'nameplateId', label: 'Nameplate' },
    { field: 'trophyId', label: 'Trophy' },
    { field: 'frameId', label: 'Frame' },
    { field: 'mapIconId', label: 'Map Icon' },
  ],
  mai2: [
    { field: 'iconId', label: 'Icon' },
    { field: 'plateId', label: 'Plate' },
    { field: 'titleId', label: 'Title' },
    { field: 'frameId', label: 'Frame' },
    { field: 'partnerId', label: 'Partner' },
  ],
  ongeki: [
    { field: 'cardId', label: 'Card' },
    { field: 'characterId', label: 'Character' },
    { field: 'nameplateId', label: 'Nameplate' },
    { field: 'trophyId', label: 'Trophy' },
  ],
}

export function CollectiblesPage() {
  const params = useParams<{ game?: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { bi, t } = useI18n()

  const derived = resolveCollectibleGame(params.game, location.pathname)
  const [game, setGame] = useState<CollectibleGame>(derived)
  const [prevDerived, setPrevDerived] = useState(derived)
  if (derived !== prevDerived) {
    setPrevDerived(derived)
    setGame(derived)
  }

  const [tab, setTab] = useState('items')
  const [equipField, setEquipField] = useState(EQUIP_FIELDS[derived][0].field)
  const [equipValue, setEquipValue] = useState('')
  const [unlockId, setUnlockId] = useState('')
  const [unlockLevel, setUnlockLevel] = useState('1')

  // ONGEKI modals
  const [trainingCard, setTrainingCard] = useState<{
    cardId: number
    level: number
    maxLevel: number
    exp: number
    digitalStock: number
    skillId: number
    kaika: boolean
    choKaika: boolean
  } | null>(null)

  const [outfitChar, setOutfitChar] = useState<{
    characterId: number
    intimateLevel: number
    costumeId: number
    attachmentId: number
  } | null>(null)

  const [deckEdit, setDeckEdit] = useState<OngekiDeckRow | null>(null)

  // mai2 portrait upload
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [portraitPreview, setPortraitPreview] = useState<string | null>(null)

  const boxQuery = useQuery({
    queryKey: ['collectibles', game, 'box'],
    queryFn: () => apiV2<GenericUserBox>(`/api/v2/game/${game}/user-box`),
  })

  const portraitQuery = useQuery({
    queryKey: ['mai2', 'portrait'],
    queryFn: () => apiV2<{ hasPortrait: boolean; updatedAtMs: number }>('/api/v2/game/mai2/my-portrait'),
    enabled: game === 'mai2',
  })

  const equipMut = useMutation({
    mutationFn: ({ field, value }: { field: string; value: string }) =>
      apiV2(`/api/v2/game/${game}/user-detail-set`, { query: { field, value } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collectibles', game] })
      toast.success(bi('已装备', 'Equipped'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const unlockCharMut = useMutation({
    mutationFn: ({ id, level }: { id: number; level?: number }) =>
      game === 'chu3'
        ? apiV2('/api/v2/game/chu3/user-character-unlock', { query: { characterId: id, level: level ?? 1 } })
        : apiV2('/api/v2/game/ongeki/user-character-unlock', { query: { characterId: id } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collectibles', game] })
      setUnlockId('')
      toast.success(bi('角色已解锁', 'Character unlocked'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const unlockCardMut = useMutation({
    mutationFn: (cardId: number) =>
      apiV2('/api/v2/game/ongeki/user-card-unlock', { query: { cardId } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collectibles', 'ongeki'] })
      setUnlockId('')
      toast.success(bi('卡牌已解锁', 'Card unlocked'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const saveTrainingMut = useMutation({
    mutationFn: (c: NonNullable<typeof trainingCard>) =>
      apiV2('/api/v2/game/ongeki/user-card-training-set', {
        query: {
          cardId: c.cardId,
          level: c.level,
          maxLevel: c.maxLevel,
          exp: c.exp,
          digitalStock: c.digitalStock,
          skillId: c.skillId,
          kaika: c.kaika ? 1 : 0,
          choKaika: c.choKaika ? 1 : 0,
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collectibles', 'ongeki'] })
      setTrainingCard(null)
      toast.success(bi('卡牌强化已保存', 'Card training saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const saveOutfitMut = useMutation({
    mutationFn: async (c: NonNullable<typeof outfitChar>) => {
      await apiV2('/api/v2/game/ongeki/user-character-intimate-set', {
        query: { characterId: c.characterId, intimateLevel: c.intimateLevel },
      })
      await apiV2('/api/v2/game/ongeki/user-character-outfit-set', {
        query: { characterId: c.characterId, costumeId: c.costumeId, attachmentId: c.attachmentId },
      })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collectibles', 'ongeki'] })
      setOutfitChar(null)
      toast.success(bi('角色亲密度与换装已保存', 'Character outfit & intimacy saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const saveDeckMut = useMutation({
    mutationFn: (d: OngekiDeckRow) =>
      apiV2('/api/v2/game/ongeki/user-deck-set', {
        query: { deckId: d.deckId, cardId1: d.cardId1, cardId2: d.cardId2, cardId3: d.cardId3 },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['collectibles', 'ongeki'] })
      setDeckEdit(null)
      toast.success(bi('编队已保存', 'Deck saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const uploadPortraitMut = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return apiV2('/api/v2/game/mai2/upload-portrait', { formData: fd })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['mai2', 'portrait'] })
      toast.success(bi('头像已上传', 'Portrait uploaded'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const handleGameChange = (next: GameId) => {
    if (next !== 'chu3' && next !== 'mai2' && next !== 'ongeki') return
    setGame(next)
    setTab('items')
    setEquipField(EQUIP_FIELDS[next][0].field)
    if (location.pathname.startsWith('/games/')) {
      navigate(`/games/${next}/collection`)
    } else if (location.pathname.startsWith('/collectibles')) {
      navigate(next === 'chu3' ? '/collectibles' : `/collectibles/${next}`)
    }
  }

  const handlePortraitFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPortraitPreview(URL.createObjectURL(file))
    uploadPortraitMut.mutate(file)
  }

  const box = boxQuery.data
  const items = box?.items ?? []
  const charRows = box?.characterRows ?? []
  const cards = box?.cards ?? []
  const decks = box?.decks ?? []

  const pageRef = useRef<HTMLDivElement>(null)
  usePageEnter(pageRef, [game, boxQuery.isLoading])

  if (boxQuery.isLoading) return <PageSkeleton />

  return (
    <div ref={pageRef} className="space-y-5">
      <PageHeader
        title={bi('收藏品与装扮', 'Collectibles & Loadout')}
        badge={<GameIcon game={game} size={20} />}
        actions={
          <GameSwitcher
            value={game}
            onChange={handleGameChange}
            allowedGames={['chu3', 'mai2', 'ongeki']}
          />
        }
      />

      {/* Quick Equip Bar */}
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <Select value={equipField} onChange={(e) => setEquipField(e.target.value)}>
              {EQUIP_FIELDS[game].map((opt) => (
                <option key={opt.field} value={opt.field}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
          <Input
            value={equipValue}
            onChange={(e) => setEquipValue(e.target.value)}
            placeholder={bi('输入物品 / 角色 ID', 'Enter item / character ID')}
            className="w-48 font-mono"
          />
          <Button
            size="sm"
            variant="primary"
            loading={equipMut.isPending}
            disabled={!equipValue.trim()}
            onClick={() => equipMut.mutate({ field: equipField, value: equipValue.trim() })}
          >
            <Check className="h-3.5 w-3.5" />
            {bi('快速装备', 'Equip')}
          </Button>
        </div>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabList>
          <Tab value="items" badge={items.length}>
            <Layers className="h-3.5 w-3.5" />
            {bi('道具', 'Items')}
          </Tab>
          <Tab value="characters" badge={charRows.length}>
            <User className="h-3.5 w-3.5" />
            {bi('角色', 'Characters')}
          </Tab>
          {game === 'ongeki' ? (
            <Tab value="decks" badge={decks.length}>
              <Sparkles className="h-3.5 w-3.5" />
              {bi('卡组与强化', 'Decks & Cards')}
            </Tab>
          ) : null}
          {game === 'mai2' ? (
            <Tab value="portrait">
              <ImageIcon className="h-3.5 w-3.5" />
              {bi('自定义头像', 'Portrait')}
            </Tab>
          ) : null}
        </TabList>

        {/* ── ITEMS ── */}
        <TabPanel value="items" className="space-y-4">
          {items.length === 0 ? (
            <EmptyState title={bi('暂无道具记录', 'No collectible items')} />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {items.map((item, idx) => (
                <Card key={`${item.itemKind}-${item.itemId}-${idx}`} padding="sm" className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-fg">
                      ID #{item.itemId ?? idx}
                    </div>
                    <div className="text-[11px] text-fg-subtle tabular-nums">
                      Kind {item.itemKind ?? 0} · Stock {fmtNumber(item.stock ?? 1)}
                    </div>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      if (item.itemId != null) {
                        equipMut.mutate({ field: equipField, value: String(item.itemId) })
                      }
                    }}
                  >
                    {bi('装备', 'Equip')}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </TabPanel>

        {/* ── CHARACTERS ── */}
        <TabPanel value="characters" className="space-y-4">
          {game !== 'mai2' ? (
            <Card padding="sm" className="flex flex-wrap items-center gap-2">
              <Input
                value={unlockId}
                onChange={(e) => setUnlockId(e.target.value)}
                placeholder={bi('角色 ID', 'Character ID')}
                className="w-36 font-mono"
              />
              {game === 'chu3' ? (
                <Input
                  value={unlockLevel}
                  onChange={(e) => setUnlockLevel(e.target.value)}
                  placeholder="Lv"
                  className="w-20 font-mono"
                />
              ) : null}
              <Button
                size="sm"
                variant="outline"
                loading={unlockCharMut.isPending}
                disabled={!Number(unlockId)}
                onClick={() => unlockCharMut.mutate({ id: Number(unlockId), level: Number(unlockLevel) || 1 })}
              >
                <LockOpen className="h-3.5 w-3.5" />
                {bi('解锁角色', 'Unlock Character')}
              </Button>
            </Card>
          ) : null}

          {charRows.length === 0 ? (
            <EmptyState title={bi('暂无已解锁角色', 'No characters unlocked')} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {charRows.map((c) => (
                <Card key={c.characterId} padding="sm" className="flex items-center gap-3">
                  <img
                    src={avatarSvg(c.characterId, `C${c.characterId % 100}`)}
                    alt={`#${c.characterId}`}
                    className="h-11 w-11 rounded-md border border-border shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono font-semibold text-fg">#{c.characterId}</span>
                      {c.level != null ? <Badge tone="neutral" mono>Lv.{c.level}</Badge> : null}
                      {c.awakening != null ? <Badge tone="info" mono>★{c.awakening}</Badge> : null}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-subtle tabular-nums">
                      {c.intimateLevel != null ? `${bi('亲密度', 'Intimacy')} ${c.intimateLevel}` : null}
                      {c.useCount != null ? ` · ${c.useCount} ${bi('次', 'uses')}` : null}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        equipMut.mutate({
                          field: game === 'mai2' ? 'partnerId' : 'characterId',
                          value: String(c.characterId),
                        })
                      }
                    >
                      {bi('装备', 'Equip')}
                    </Button>
                    {game === 'ongeki' ? (
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() =>
                          setOutfitChar({
                            characterId: c.characterId,
                            intimateLevel: c.intimateLevel ?? 0,
                            costumeId: c.costumeId ?? 0,
                            attachmentId: c.attachmentId ?? 0,
                          })
                        }
                      >
                        {bi('换装', 'Outfit')}
                      </Button>
                    ) : null}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabPanel>

        {/* ── ONGEKI DECKS & CARDS ── */}
        {game === 'ongeki' ? (
          <TabPanel value="decks" className="space-y-5">
            <Card className="space-y-3">
              <SectionHeader
                title={bi('编队配置', 'Decks')}
                action={
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setDeckEdit({ deckId: decks.length + 1, cardId1: 1001, cardId2: 1002, cardId3: 1003 })}
                  >
                    {bi('编辑编队', 'Edit Deck')}
                  </Button>
                }
              />
              {decks.length === 0 ? (
                <div className="text-xs text-fg-subtle">{t('common.empty')}</div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {decks.map((d) => (
                    <div
                      key={d.deckId}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-subtle/40 p-2.5"
                    >
                      <div>
                        <div className="text-xs font-semibold text-fg">Deck #{d.deckId}</div>
                        <div className="mt-1 flex items-center gap-1 font-mono text-[11px] text-fg-muted">
                          <Badge tone="neutral" mono>#{d.cardId1}</Badge>
                          <Badge tone="neutral" mono>#{d.cardId2}</Badge>
                          <Badge tone="neutral" mono>#{d.cardId3}</Badge>
                        </div>
                      </div>
                      <Button size="xs" variant="outline" onClick={() => setDeckEdit({ ...d })}>
                        {t('common.edit')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <SectionHeader
                title={bi('已拥有卡牌与强化', 'Owned Cards & Training')}
                action={
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={unlockId}
                      onChange={(e) => setUnlockId(e.target.value)}
                      placeholder="Card ID"
                      className="w-28 h-7 text-xs font-mono"
                    />
                    <Button
                      size="xs"
                      variant="outline"
                      loading={unlockCardMut.isPending}
                      disabled={!Number(unlockId)}
                      onClick={() => unlockCardMut.mutate(Number(unlockId))}
                    >
                      <LockOpen className="h-3 w-3" />
                      {bi('解锁', 'Unlock')}
                    </Button>
                  </div>
                }
              />
              {cards.length === 0 ? (
                <EmptyState title={bi('暂无卡牌数据', 'No cards')} />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {cards.map((card) => (
                    <div
                      key={card.cardId}
                      className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5"
                    >
                      <div>
                        <div className="text-xs font-mono font-semibold text-fg">Card #{card.cardId}</div>
                        <div className="text-[11px] text-fg-subtle tabular-nums">
                          Lv.{card.level ?? 1}/{card.maxLevel ?? 70} · Stock {card.digitalStock ?? 1}
                        </div>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          setTrainingCard({
                            cardId: card.cardId,
                            level: card.level ?? 70,
                            maxLevel: card.maxLevel ?? 70,
                            exp: card.exp ?? 0,
                            digitalStock: card.digitalStock ?? 5,
                            skillId: card.skillId ?? 1,
                            kaika: Boolean(card.kaikaDate),
                            choKaika: Boolean(card.choKaikaDate),
                          })
                        }
                      >
                        {bi('强化', 'Train')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabPanel>
        ) : null}

        {/* ── MAI2 PORTRAIT ── */}
        {game === 'mai2' ? (
          <TabPanel value="portrait">
            <Card className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="h-36 w-36 rounded-lg border border-border bg-surface-subtle overflow-hidden shrink-0 flex items-center justify-center">
                {portraitPreview || portraitQuery.data?.hasPortrait ? (
                  <img
                    src={portraitPreview ?? getPortraitUrl(portraitQuery.data?.updatedAtMs)}
                    alt="Portrait"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-8 w-8 text-fg-subtle" />
                )}
              </div>
              <div className="space-y-3">
                <div>
                  <div className="text-sm font-semibold text-fg">
                    {bi('机台自定义头像', 'Cabinet Portrait')}
                  </div>
                  <div className="mt-0.5 text-xs text-fg-subtle">
                    {portraitQuery.data?.hasPortrait
                      ? bi('已上传自定义头像，可随时替换。', 'Custom portrait active. Upload a new image to replace.')
                      : bi('尚未上传自定义头像。', 'No custom portrait uploaded yet.')}
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePortraitFile}
                />
                <Button
                  size="sm"
                  variant="primary"
                  loading={uploadPortraitMut.isPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {bi('上传头像', 'Upload Portrait')}
                </Button>
              </div>
            </Card>
          </TabPanel>
        ) : null}
      </Tabs>

      {/* ONGEKI Card Training Dialog */}
      <Dialog
        open={trainingCard != null}
        onClose={() => setTrainingCard(null)}
        title={trainingCard ? `Card #${trainingCard.cardId} · ${bi('强化', 'Training')}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setTrainingCard(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveTrainingMut.isPending}
              onClick={() => trainingCard && saveTrainingMut.mutate(trainingCard)}
            >
              <Save className="h-3.5 w-3.5" />
              {t('common.save')}
            </Button>
          </>
        }
      >
        {trainingCard ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Level">
                <Input
                  type="number"
                  className="font-mono"
                  value={trainingCard.level}
                  onChange={(e) => setTrainingCard({ ...trainingCard, level: Number(e.target.value) || 1 })}
                />
              </Field>
              <Field label="Max Level">
                <Input
                  type="number"
                  className="font-mono"
                  value={trainingCard.maxLevel}
                  onChange={(e) => setTrainingCard({ ...trainingCard, maxLevel: Number(e.target.value) || 1 })}
                />
              </Field>
              <Field label="Digital Stock">
                <Input
                  type="number"
                  className="font-mono"
                  value={trainingCard.digitalStock}
                  onChange={(e) => setTrainingCard({ ...trainingCard, digitalStock: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Skill ID">
                <Input
                  type="number"
                  className="font-mono"
                  value={trainingCard.skillId}
                  onChange={(e) => setTrainingCard({ ...trainingCard, skillId: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-fg-muted">{bi('解花 (Kaika)', 'Kaika')}</span>
              <Switch
                checked={trainingCard.kaika}
                onCheckedChange={(v) => setTrainingCard({ ...trainingCard, kaika: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-fg-muted">{bi('超解花 (Cho-Kaika)', 'Cho-Kaika')}</span>
              <Switch
                checked={trainingCard.choKaika}
                onCheckedChange={(v) => setTrainingCard({ ...trainingCard, choKaika: v })}
              />
            </div>
          </div>
        ) : null}
      </Dialog>

      {/* ONGEKI Character Outfit & Intimacy Dialog */}
      <Dialog
        open={outfitChar != null}
        onClose={() => setOutfitChar(null)}
        title={outfitChar ? `Character #${outfitChar.characterId}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOutfitChar(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveOutfitMut.isPending}
              onClick={() => outfitChar && saveOutfitMut.mutate(outfitChar)}
            >
              <Save className="h-3.5 w-3.5" />
              {t('common.save')}
            </Button>
          </>
        }
      >
        {outfitChar ? (
          <div className="space-y-3">
            <Field label={bi('亲密度等级', 'Intimate Level')}>
              <Input
                type="number"
                className="font-mono"
                value={outfitChar.intimateLevel}
                onChange={(e) => setOutfitChar({ ...outfitChar, intimateLevel: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label={bi('服装 ID', 'Costume ID')}>
              <Input
                type="number"
                className="font-mono"
                value={outfitChar.costumeId}
                onChange={(e) => setOutfitChar({ ...outfitChar, costumeId: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label={bi('饰品 ID', 'Attachment ID')}>
              <Input
                type="number"
                className="font-mono"
                value={outfitChar.attachmentId}
                onChange={(e) => setOutfitChar({ ...outfitChar, attachmentId: Number(e.target.value) || 0 })}
              />
            </Field>
          </div>
        ) : null}
      </Dialog>

      {/* ONGEKI Deck Dialog */}
      <Dialog
        open={deckEdit != null}
        onClose={() => setDeckEdit(null)}
        title={deckEdit ? `Deck #${deckEdit.deckId}` : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setDeckEdit(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saveDeckMut.isPending}
              onClick={() => deckEdit && saveDeckMut.mutate(deckEdit)}
            >
              <Save className="h-3.5 w-3.5" />
              {t('common.save')}
            </Button>
          </>
        }
      >
        {deckEdit ? (
          <div className="space-y-3">
            <Field label="Deck ID">
              <Input
                type="number"
                className="font-mono"
                value={deckEdit.deckId}
                onChange={(e) => setDeckEdit({ ...deckEdit, deckId: Number(e.target.value) || 1 })}
              />
            </Field>
            <Field label="Card Slot 1">
              <Input
                type="number"
                className="font-mono"
                value={deckEdit.cardId1}
                onChange={(e) => setDeckEdit({ ...deckEdit, cardId1: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="Card Slot 2">
              <Input
                type="number"
                className="font-mono"
                value={deckEdit.cardId2}
                onChange={(e) => setDeckEdit({ ...deckEdit, cardId2: Number(e.target.value) || 0 })}
              />
            </Field>
            <Field label="Card Slot 3">
              <Input
                type="number"
                className="font-mono"
                value={deckEdit.cardId3}
                onChange={(e) => setDeckEdit({ ...deckEdit, cardId3: Number(e.target.value) || 0 })}
              />
            </Field>
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}
